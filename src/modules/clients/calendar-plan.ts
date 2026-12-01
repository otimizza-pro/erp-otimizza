import { z } from "zod";
import { contentBriefSchema } from "./content-brief";
import type { AiClientContext } from "@/lib/ai/client-context";
import { normalizeBrainstormText, shiftBrainstormDay } from "@/modules/headlines/brainstorm-sources";
import { socialFormats } from "./content-delivery";
import { getCompatibleFormatsForClient, type CaptureProfile } from "./editorial-angles-catalog";

export const calendarPlanItemSchema = z.object({
  editorialBrief: contentBriefSchema,
  title: z.string().trim().min(1).max(255),
  centralIdea: z.string().trim().min(1).max(4000),
  scheduledDate: z.string().date(),
  scheduledTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
  format: z.enum(socialFormats),
  editorialLineId: z.string().uuid().nullable().default(null),
  notes: z.string().max(3000).default(""),
  brainstormIdeaId: z.uuid().optional(),
});

export const calendarPlanSchema = z.array(calendarPlanItemSchema).min(1).max(31);
export type CalendarPlanItem = z.infer<typeof calendarPlanItemSchema>;

const VALID_FUNNEL_JOURNEYS: Record<string, readonly string[]> = {
  TOP: ["DISCOVERY", "PROBLEM"],
  MIDDLE: ["PROBLEM", "CONSIDERATION"],
  BOTTOM: ["DECISION"],
  AFTER_SALE: ["RETENTION"],
};

export function validateCalendarMonth(items: { scheduledDate: string }[], month: string) {
  return items.every((item) => item.scheduledDate.slice(0, 7) === month);
}

export function getEligibleCalendarDays(month: string, today: string): string[] {
  const first = `${month}-01`;
  return Array.from({ length: 31 }, (_, index) => shiftBrainstormDay(first, index))
    .filter((day) => day.startsWith(month) && (today.slice(0, 7) !== month || day >= today));
}

export function getCalendarLiteralOptions(context: AiClientContext) {
  const speakers = context.communicationProfile?.speakerTypes || [];
  const voices = context.communicationProfile?.contentVoices || [];
  const audiences = Array.from(
    new Set(
      [
        ...context.audiences.map((a) => String(a.name)),
        ...(Array.isArray(context.identity.target_audiences) ? context.identity.target_audiences.map(String) : []),
        ...(context.communicationProfile?.audienceTypes || []),
      ]
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  );
  const pains = Array.from(
    new Set(
      [
        ...(Array.isArray(context.identity.pain_points) ? context.identity.pain_points.map(String) : []),
        ...context.audiences.flatMap((a) => (Array.isArray(a.pain_points) ? a.pain_points.map(String) : [])),
      ].filter((v) => v.trim().length > 0),
    ),
  );
  const captureProfile = (context.identity.capture_profile as Partial<CaptureProfile> | undefined) ?? null;
  const allowedFormats = getCompatibleFormatsForClient(["Post estático", "Reels", "Carrossel", "Stories"], captureProfile);
  return { speakers, voices, audiences, pains, allowedFormats };
}

function normalizeLiteralKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function diceSimilarity(a: string, b: string): number {
  const s1 = normalizeLiteralKey(a);
  const s2 = normalizeLiteralKey(b);
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;
  const bigrams = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i++) {
    const bg = s1.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bg = s2.slice(i, i + 2);
    const count = bigrams.get(bg) || 0;
    if (count > 0) {
      bigrams.set(bg, count - 1);
      hits++;
    }
  }
  return (2 * hits) / (s1.length - 1 + (s2.length - 1));
}

export function matchLiteralOption(raw: string, validList: string[], minSimilarity = 0.95): string | null {
  if (validList.includes(raw)) return raw;
  const normalizedRaw = normalizeLiteralKey(raw);
  const spaceCaseMatch = validList.find((item) => normalizeLiteralKey(item) === normalizedRaw);
  if (spaceCaseMatch) return spaceCaseMatch;

  let bestItem: string | null = null;
  let bestScore = 0;
  for (const item of validList) {
    const score = diceSimilarity(raw, item);
    if (score >= minSimilarity && score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  return bestItem;
}

export function validateAndRepairCalendarItems(params: {
  candidates: Array<Omit<CalendarPlanItem, "brainstormIdeaId">>;
  context: AiClientContext;
  eligibleDays: string[];
  existingTitles: Set<string>;
  lineCounts: Map<string, number>;
  hasSeasonalDates: boolean;
}): Array<Omit<CalendarPlanItem, "brainstormIdeaId">> {
  const { candidates, context, eligibleDays, existingTitles, lineCounts, hasSeasonalDates } = params;
  const options = getCalendarLiteralOptions(context);
  const eligibleSet = new Set(eligibleDays);
  const linesById = new Map(context.editorialLines.map((l) => [String(l.id), l]));
  const macroIds = new Set((context.macroTopics || []).map((m) => String(m.id)));
  const microsById = new Map((context.microTopics || []).map((mi) => [String(mi.id), mi]));

  const accepted: Array<Omit<CalendarPlanItem, "brainstormIdeaId">> = [];

  for (const rawItem of candidates) {
    const lineId = rawItem.editorialLineId || rawItem.editorialBrief.themeId;
    const line = lineId ? linesById.get(lineId) : undefined;
    if (!line || (rawItem.editorialLineId && rawItem.editorialBrief.themeId !== rawItem.editorialLineId)) {
      continue;
    }
    if (!eligibleSet.has(rawItem.scheduledDate)) {
      continue;
    }

    const titleKey = normalizeBrainstormText(rawItem.title);
    if (!titleKey || existingTitles.has(titleKey)) {
      continue;
    }

    if (!VALID_FUNNEL_JOURNEYS[rawItem.editorialBrief.funnel]?.includes(rawItem.editorialBrief.journey)) {
      continue;
    }

    // Verifica dia da semana em séries fixas
    if (line.is_fixed_series && line.recurrence_weekday != null) {
      const weekday = new Date(`${rawItem.scheduledDate}T12:00:00Z`).getUTCDay();
      if (weekday !== Number(line.recurrence_weekday)) {
        continue;
      }
    }

    // Verifica cota numérica quando frequency_per_month for número positivo explícito
    const rawFreq = line.frequency_per_month;
    const numericQuota = typeof rawFreq === "number"
      ? rawFreq
      : (/^\d+$/.test(String(rawFreq || "").trim()) ? Number(rawFreq) : null);
    const currentLineCount = lineCounts.get(lineId) || 0;
    if (numericQuota != null && numericQuota > 0 && currentLineCount >= numericQuota) {
      continue;
    }

    const repairedSpeaker = matchLiteralOption(rawItem.editorialBrief.speaker, options.speakers, 0.85) || options.speakers[0];
    const repairedVoice = matchLiteralOption(rawItem.editorialBrief.voice, options.voices, 0.85) || options.voices[0];
    const repairedAudience = matchLiteralOption(rawItem.editorialBrief.audience, options.audiences, 0.9);
    if (!repairedSpeaker || !repairedVoice || !repairedAudience) {
      continue;
    }

    let repairedPain = "NOT_APPLICABLE";
    if (rawItem.editorialBrief.pain !== "NOT_APPLICABLE") {
      const matchedPain = matchLiteralOption(rawItem.editorialBrief.pain, options.pains, 0.95);
      if (matchedPain) {
        repairedPain = matchedPain;
      } else {
        console.warn("[calendar/plan] Pain fora da lista literal convertida para NOT_APPLICABLE:", rawItem.editorialBrief.pain.slice(0, 80));
      }
    }

    const sanitizedFormat = (options.allowedFormats as readonly string[]).includes(rawItem.format)
      ? rawItem.format
      : (options.allowedFormats[0] || "Carrossel");

    const rawMicroId = rawItem.editorialBrief.microTopicId || null;
    const validMicro = rawMicroId ? microsById.get(rawMicroId) || null : null;
    const rawMacroId = rawItem.editorialBrief.macroTopicId || null;
    const validMacroId = validMicro
      ? (macroIds.has(String(validMicro.macro_topic_id)) ? String(validMicro.macro_topic_id) : null)
      : (rawMacroId && macroIds.has(rawMacroId) ? rawMacroId : null);

    existingTitles.add(titleKey);
    lineCounts.set(lineId, currentLineCount + 1);

    accepted.push({
      ...rawItem,
      format: sanitizedFormat as CalendarPlanItem["format"],
      editorialLineId: lineId,
      editorialBrief: {
        ...rawItem.editorialBrief,
        themeId: lineId,
        speaker: repairedSpeaker,
        voice: repairedVoice,
        audience: repairedAudience,
        pain: repairedPain,
        macroTopicId: validMacroId,
        microTopicId: validMicro ? String(validMicro.id) : null,
        hookType: hasSeasonalDates ? (rawItem.editorialBrief.hookType ?? null) : null,
        hookLabel: hasSeasonalDates && rawItem.editorialBrief.hookType ? (rawItem.editorialBrief.hookLabel ?? null) : null,
      },
    });
  }

  return accepted;
}

type SavedIdea = {
  id: string;
  title: string;
  angle: string;
  target_audience: string;
  editorial_line_id: string;
  format: string;
  goal: string;
  rationale: string;
  source_date: string | null;
};

export function reuseCalendarIdeas(
  context: AiClientContext,
  ideas: SavedIdea[],
  existing: { title: string; scheduled_date: string }[],
  month: string,
  count: number,
  today: string,
) {
  const days = getEligibleCalendarDays(month, today);
  const booked = new Set(existing.map((item) => item.scheduled_date));
  const titles = new Set(existing.map((item) => normalizeBrainstormText(item.title)));
  const results: CalendarPlanItem[] = [];
  const firstText = (value: unknown) =>
    Array.isArray(value) ? value.find((entry) => typeof entry === "string" && entry.trim()) : value;
  const { audiences, allowedFormats } = getCalendarLiteralOptions(context);
  const audienceOptions = new Set(audiences);

  for (const idea of ideas) {
    if (results.length >= count) break;
    const title = idea.title.trim().slice(0, 255);
    const normalized = normalizeBrainstormText(title);
    const theme = context.editorialLines.find((line) => line.id === idea.editorial_line_id);
    if (!theme || !normalized || titles.has(normalized) || !audienceOptions.has(idea.target_audience)) continue;
    const preferred = idea.source_date || days[Math.floor((results.length * days.length) / count)];
    const date = days
      .filter((day) => !booked.has(day) && (!idea.source_date || day <= idea.source_date))
      .sort((a, b) => Math.abs(Date.parse(a) - Date.parse(preferred)) - Math.abs(Date.parse(b) - Date.parse(preferred)))[0];
    if (!date) continue;

    const safeFormat = (allowedFormats as readonly string[]).includes(idea.format)
      ? idea.format
      : (allowedFormats[0] || "Carrossel");

    const item = calendarPlanItemSchema.safeParse({
      brainstormIdeaId: idea.id,
      title,
      centralIdea: [idea.title, idea.angle].filter(Boolean).join("\n"),
      scheduledDate: date,
      scheduledTime: "18:00",
      format: safeFormat,
      editorialLineId: theme.id,
      notes: idea.rationale,
      editorialBrief: {
        themeId: theme.id,
        speaker: context.communicationProfile?.speakerTypes[0],
        voice: context.communicationProfile?.contentVoices[0],
        audience: idea.target_audience,
        funnel: "TOP",
        journey: "DISCOVERY",
        goal: idea.goal,
        pain: "NOT_APPLICABLE",
        tone: firstText(context.identity.tone_of_voice) || "Tom da marca",
        cta: firstText(context.identity.default_ctas) || "Definir CTA na revisão",
      },
    });
    if (!item.success) continue;
    results.push(item.data);
    titles.add(normalized);
    booked.add(date);
  }
  return results;
}
