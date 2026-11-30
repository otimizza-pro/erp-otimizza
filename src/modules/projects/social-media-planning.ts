import type { PoolClient } from "pg";
import { projectPostSlots, type SocialMediaSchedule } from "./social-media-schedule";
import {
  getCompatibleFormatsForClient,
  type CaptureProfile,
} from "@/modules/clients/editorial-angles-catalog";
import { calculateHamiltonQuotas } from "@/modules/clients/editorial-guardrails";

export async function saveSocialMediaSchedule(db: PoolClient, projectId: string, schedule: SocialMediaSchedule) {
  await db.query(
    `INSERT INTO project_social_media_plans (project_id, posts_per_month, weekdays)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id) DO UPDATE
     SET posts_per_month = EXCLUDED.posts_per_month, weekdays = EXCLUDED.weekdays`,
    [projectId, schedule.postsPerMonth, schedule.weekdays],
  );
}

export async function createSocialMediaMonth(
  db: PoolClient,
  project: { id: string; clientId: string; company: string },
  month: string,
  schedule: SocialMediaSchedule,
) {
  const monthDate = month + "-01";
  const existing = await db.query(
    "SELECT 1 FROM project_social_media_months WHERE project_id = $1 AND month = $2",
    [project.id, monthDate],
  );
  if (existing.rows.length) return;

  const slots = projectPostSlots(month, schedule, project.company);
  await db.query("INSERT INTO project_social_media_months (project_id, month) VALUES ($1, $2)", [project.id, monthDate]);
  await db.query(
    `INSERT INTO content_calendar_items
       (project_id, project_month, project_post_number, client_id, scheduled_date, title, central_idea, status, content_type)
     SELECT $1, $2, slot.number, $3, slot.date, slot.title, '', 'PLANNED', 'SOCIAL_MEDIA'
     FROM unnest($4::integer[], $5::date[], $6::text[]) AS slot(number, date, title)`,
    [project.id, monthDate, project.clientId, slots.map(slot => slot.number), slots.map(slot => slot.date), slots.map(slot => slot.title)],
  );
}

export const SOCIAL_MEDIA_POST_FORMATS = ["Carrossel", "Reels", "Post estático", "Stories"] as const;

export type EditorialOption = {
  id: string;
  pillarId: string | null;
  pillarName: string;
  theme: string;
  preferredFormats?: string[];
  isFixedSeries?: boolean;
  recurrenceWeekday?: number | null;
};

export type PillarQuotaInput = {
  id: string;
  name: string;
  weightPercent: number;
};

export type MacroTopicInput = {
  id: string;
  name: string;
  weightPercent?: number | null;
  catalogItemId?: string | null;
};

export type MicroTopicInput = {
  id: string;
  macroTopicId: string;
  name: string;
};

export type PostSlotInput = {
  id: string;
  scheduledDate?: string | null;
  status?: string | null;
  centralIdea?: string | null;
  editorialLineId?: string | null;
  macroTopicId?: string | null;
};

export type AutoOrganizeAssignment = {
  postId: string;
  editorialLineId: string | null;
  macroTopicId: string | null;
  microTopicId: string | null;
  offerName: string;
  format: string;
};

/**
 * Distributes editorial pillars (via Hamilton percentage quotas), fixed weekly series,
 * macro/micro topics, offers, and capture-compatible formats across editable PLANNED slots,
 * while protecting posts that already have content or left PLANNED status.
 */
export function buildAutoOrganizedPostAssignments(params: {
  postIds?: string[];
  posts?: PostSlotInput[];
  pillars?: PillarQuotaInput[];
  editorialLines: EditorialOption[];
  offers: { id?: string; name: string }[];
  macroTopics?: MacroTopicInput[];
  microTopics?: MicroTopicInput[];
  captureProfile?: Partial<CaptureProfile> | null;
  previousMonthPillarCounts?: Record<string, number>;
}): AutoOrganizeAssignment[] {
  const {
    postIds,
    posts,
    pillars = [],
    editorialLines,
    offers,
    macroTopics = [],
    microTopics = [],
    captureProfile,
    previousMonthPillarCounts = {},
  } = params;

  const normalizedPosts: PostSlotInput[] =
    posts ?? (postIds ?? []).map((id) => ({ id, status: "PLANNED", centralIdea: "" }));

  // Protect posts already in creation/approved/published or with a defined centralIdea
  const isProtected = (p: PostSlotInput) =>
    (p.status && p.status !== "PLANNED") || Boolean(p.centralIdea && p.centralIdea.trim().length > 0);

  const protectedPosts = normalizedPosts.filter(isProtected);
  const editablePosts = normalizedPosts.filter((p) => !isProtected(p));

  if (editablePosts.length === 0) return [];

  const offerPool = offers.length > 0
    ? [...offers.map((o) => o.name), "Institucional / Marca"]
    : ["Institucional / Marca"];

  const lineById = new Map(editorialLines.map((l) => [l.id, l]));
  const totalSlots = normalizedPosts.length;

  // Build pillar quota pool
  const activeWeightedPillars = pillars.filter((p) => p.weightPercent > 0);
  const pillarQueue: string[] = [];

  if (activeWeightedPillars.length > 0) {
    const quotas = calculateHamiltonQuotas(
      activeWeightedPillars.map((p) => ({ id: p.id, weightPercent: p.weightPercent })),
      totalSlots,
      previousMonthPillarCounts,
    );
    // Subtract quotas already fulfilled by protected posts
    for (const pp of protectedPosts) {
      if (!pp.editorialLineId) continue;
      const line = lineById.get(pp.editorialLineId);
      if (line?.pillarId && (quotas[line.pillarId] ?? 0) > 0) {
        quotas[line.pillarId] -= 1;
      }
    }
    for (const p of activeWeightedPillars) {
      const remaining = Math.max(0, quotas[p.id] ?? 0);
      for (let i = 0; i < remaining; i++) pillarQueue.push(p.id);
    }
  }

  // Build macro topic queue
  const macroQueue: string[] = [];
  if (macroTopics.length > 0) {
    const weightedMacros = macroTopics.map((m) => ({
      id: m.id,
      weightPercent: m.weightPercent && m.weightPercent > 0 ? m.weightPercent : Math.round(100 / macroTopics.length),
    }));
    const macroQuotas = calculateHamiltonQuotas(weightedMacros, totalSlots);
    for (const pp of protectedPosts) {
      if (pp.macroTopicId && (macroQuotas[pp.macroTopicId] ?? 0) > 0) {
        macroQuotas[pp.macroTopicId] -= 1;
      }
    }
    for (const m of macroTopics) {
      const remaining = Math.max(0, macroQuotas[m.id] ?? 0);
      for (let i = 0; i < remaining; i++) macroQueue.push(m.id);
    }
  }

  const assignedByPostId = new Map<string, AutoOrganizeAssignment>();
  const usedLineCounts = new Map<string, number>();
  const usedMicroCounts = new Map<string, number>();

  const pickLineForPillar = (pillarId: string | null, preferFixedWeekday?: number): EditorialOption | null => {
    const candidates = pillarId
      ? editorialLines.filter((l) => l.pillarId === pillarId)
      : editorialLines;
    const pool = candidates.length > 0 ? candidates : editorialLines;
    if (pool.length === 0) return null;

    if (preferFixedWeekday != null) {
      const fixedMatch = pool.find((l) => l.isFixedSeries && l.recurrenceWeekday === preferFixedWeekday);
      if (fixedMatch) return fixedMatch;
    }

    // Recency: pick the least-used line so angles rotate naturally
    const sorted = [...pool].sort(
      (a, b) => (usedLineCounts.get(a.id) ?? 0) - (usedLineCounts.get(b.id) ?? 0),
    );
    return sorted[0];
  };

  // Pass 1: Allocate Fixed Series on matching weekdays
  const fixedSeriesLines = editorialLines.filter(
    (l) => l.isFixedSeries && l.recurrenceWeekday !== null && l.recurrenceWeekday !== undefined,
  );
  for (const fixedLine of fixedSeriesLines) {
    for (const post of editablePosts) {
      if (assignedByPostId.has(post.id) || !post.scheduledDate) continue;
      const weekday = new Date(`${post.scheduledDate.slice(0, 10)}T00:00:00Z`).getUTCDay();
      if (weekday !== fixedLine.recurrenceWeekday) continue;

      // Consume one slot from pillarQueue if available
      if (fixedLine.pillarId) {
        const qIdx = pillarQueue.indexOf(fixedLine.pillarId);
        if (qIdx >= 0) pillarQueue.splice(qIdx, 1);
      }
      usedLineCounts.set(fixedLine.id, (usedLineCounts.get(fixedLine.id) ?? 0) + 1);
      const formatPool = getCompatibleFormatsForClient(fixedLine.preferredFormats || [], captureProfile);
      assignedByPostId.set(post.id, {
        postId: post.id,
        editorialLineId: fixedLine.id,
        macroTopicId: null,
        microTopicId: null,
        offerName: offerPool[assignedByPostId.size % offerPool.length],
        format: formatPool[assignedByPostId.size % formatPool.length],
      });
      break;
    }
  }

  // Pass 2: Fill remaining editable posts with pillar quotas, macro/micro topics, and formats
  let macroIdx = 0;
  let fallbackIdx = 0;

  return editablePosts.map((post, idx) => {
    const preAssigned = assignedByPostId.get(post.id);
    let line: EditorialOption | null = preAssigned?.editorialLineId
      ? lineById.get(preAssigned.editorialLineId) ?? null
      : null;

    if (!line) {
      const nextPillarId = pillarQueue.length > 0 ? pillarQueue.shift()! : null;
      line = nextPillarId
        ? pickLineForPillar(nextPillarId)
        : editorialLines.length > 0
          ? editorialLines[fallbackIdx++ % editorialLines.length]
          : null;
      if (line) usedLineCounts.set(line.id, (usedLineCounts.get(line.id) ?? 0) + 1);
    }

    // Pick Macro & Micro Topic
    let macroTopicId: string | null = null;
    let microTopicId: string | null = null;
    let offerName = preAssigned?.offerName ?? offerPool[idx % offerPool.length];

    if (macroTopics.length > 0) {
      macroTopicId =
        macroQueue.length > 0
          ? macroQueue.shift()!
          : macroTopics[macroIdx++ % macroTopics.length].id;

      const macroObj = macroTopics.find((m) => m.id === macroTopicId);
      if (macroObj?.catalogItemId) {
        const linkedOffer = offers.find((o) => o.id === macroObj.catalogItemId);
        if (linkedOffer) offerName = linkedOffer.name;
      }

      const microPool = microTopics.filter((mi) => mi.macroTopicId === macroTopicId);
      if (microPool.length > 0) {
        const sortedMicros = [...microPool].sort(
          (a, b) => (usedMicroCounts.get(a.id) ?? 0) - (usedMicroCounts.get(b.id) ?? 0),
        );
        microTopicId = sortedMicros[0].id;
        usedMicroCounts.set(microTopicId, (usedMicroCounts.get(microTopicId) ?? 0) + 1);
      }
    }

    const formatPool = getCompatibleFormatsForClient(line?.preferredFormats || [], captureProfile);
    const format = preAssigned?.format ?? formatPool[idx % formatPool.length];

    return {
      postId: post.id,
      editorialLineId: line?.id ?? null,
      macroTopicId,
      microTopicId,
      offerName,
      format,
    };
  });
}
