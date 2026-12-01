import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { z } from "zod";
import * as brainstormService from "@/modules/headlines/brainstorm-service";
import { listDailyNewsAndTrends, listUpcomingSeasonalSources } from "@/modules/headlines/brainstorm-sources";
import { buildWeeklyReview, getWeeklyReview } from "@/modules/headlines/brainstorm-weekly";
import { ensureSystemEditorialPillarsForClient } from "@/modules/clients/system-editorial-pillars";

export const maxDuration = 120;

const uuidSchema = z.string().uuid();
const searchSchema = z.object({
  clientId: uuidSchema,
  mode: z.enum(["PILLARS", "NEWS", "TRENDS", "SEASONAL", "FREE"]).default("PILLARS"),
  pillarId: uuidSchema.optional(),
  editorialLineId: uuidSchema.optional(),
  macroTopicId: uuidSchema.optional(),
  microTopicId: uuidSchema.optional(),
  direction: z.string().trim().max(1000).optional(),
  format: z.enum(["Carrossel", "Reels", "Post estático", "Stories"]).optional(),
  count: z.number().int().min(1).max(10).default(5),
  team: z.enum(["A", "B", "BOTH"]).default("BOTH"),
  refineWithOpposingTeam: z.boolean().default(true),
  offerName: z.string().trim().max(255).optional(),
  offerId: uuidSchema.optional(),
  audienceAngle: z.string().trim().max(255).optional(),
  angleFocus: z.string().trim().max(1000).optional(),
  customTopic: z.string().trim().max(1500).optional(),
  sourceUrl: z.string().trim().max(500).optional(),
  modeContext: z.string().trim().max(1000).optional(),
  styleChoice: z.string().trim().max(120).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");

  if (!clientId) {
    return NextResponse.json({ error: "clientId é obrigatório." }, { status: 400 });
  }

  try {
    const validClientId = uuidSchema.parse(clientId);
    const pillarId = searchParams.get("pillarId") || undefined;
    const format = searchParams.get("format") || undefined;
    const status = searchParams.get("status") || undefined;

    await ensureSystemEditorialPillarsForClient(validClientId);

    const [pillarsAndLines, macroAndMicro, ideas, inboxIdeas, rejectedIdeas, weeklyReview, upcomingSeasonalDates, newsAndTrends] = await Promise.all([
      brainstormService.listPillarsAndLines(validClientId),
      brainstormService.listMacroAndMicroTopics(validClientId),
      brainstormService.listBrainstormIdeas(validClientId, { pillarId, format, status }),
      brainstormService.listBrainstormIdeas(validClientId, { status: "INBOX" }),
      brainstormService.listRejectedIdeas(validClientId),
      getWeeklyReview(validClientId),
      listUpcomingSeasonalSources(validClientId).catch(() => []),
      listDailyNewsAndTrends(validClientId).catch(() => ({ news: [], trends: [] })),
    ]);

    return NextResponse.json({
      pillars: pillarsAndLines.pillars,
      lines: pillarsAndLines.lines,
      macroTopics: macroAndMicro.macroTopics,
      microTopics: macroAndMicro.microTopics,
      ideas,
      inboxIdeas,
      rejectedIdeas,
      weeklyReview,
      upcomingSeasonalDates,
      upcomingNews: newsAndTrends.news,
      upcomingTrends: newsAndTrends.trends,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar dados do brainstorm.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let user;
  try {
    user = await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = body.action;

    if (action === "CAPTURE_INBOX") {
      const clientId = uuidSchema.parse(body.clientId);
      if (!body.title || !String(body.title).trim()) {
        return NextResponse.json({ error: "Informe o gancho ou ideia bruta." }, { status: 400 });
      }
      const idea = await brainstormService.captureInboxIdea({
        clientId,
        userId: user.id,
        title: String(body.title),
        originType: body.originType,
        ideaScope: body.ideaScope === "BIG_IDEA" ? "BIG_IDEA" : "POST",
        audienceQuestion: body.audienceQuestion,
        rawNote: body.rawNote,
        sourceUrl: body.sourceUrl,
        sourceTitle: body.sourceTitle,
      });
      return NextResponse.json({ success: true, idea });
    }

    if (action === "LAPIDATE") {
      const clientId = uuidSchema.parse(body.clientId);
      const ideaId = uuidSchema.parse(body.ideaId);
      const idea = await brainstormService.lapidateIdea(clientId, ideaId);
      return NextResponse.json({ success: true, idea });
    }

    if (action === "TECHNIQUE_GENERATE") {
      const clientId = uuidSchema.parse(body.clientId);
      const technique = z
        .enum(["STANDARD", "REVERSE", "ANALOGY", "WHAT_IF_LADDER", "SLICE_4", "RECYCLE"])
        .parse(body.technique || "STANDARD");
      const ideas = await brainstormService.generateIdeasWithTechnique({
        clientId,
        userId: user.id,
        technique,
        seedText: typeof body.seedText === "string" ? body.seedText : undefined,
        parentIdeaId: body.parentIdeaId ? uuidSchema.parse(body.parentIdeaId) : undefined,
      });
      return NextResponse.json({ success: true, ideas });
    }

    if (action === "REFRESH_WEEKLY_REVIEW") {
      const clientId = uuidSchema.parse(body.clientId);
      await buildWeeklyReview(clientId);
      return NextResponse.json({ success: true, weeklyReview: await getWeeklyReview(clientId) });
    }

    if (action === "REFRESH_NEWS_TRENDS") {
      const clientId = uuidSchema.parse(body.clientId);
      const data = await listDailyNewsAndTrends(clientId, true);
      return NextResponse.json({ success: true, upcomingNews: data.news, upcomingTrends: data.trends });
    }

    if (action === "SUGGEST_FOCUS") {
      const clientId = uuidSchema.parse(body.clientId);
      const res = await brainstormService.suggestFocus(clientId, {
        offerName: typeof body.offerName === "string" ? body.offerName : undefined,
        offerId: typeof body.offerId === "string" ? body.offerId : undefined,
        macroTopicId: typeof body.macroTopicId === "string" ? body.macroTopicId : undefined,
        microTopicId: typeof body.microTopicId === "string" ? body.microTopicId : undefined,
      });
      return NextResponse.json({ success: true, ...res });
    }

    if (action === "GENERATE") {
      const input = searchSchema.safeParse(body);
      if (!input.success) return NextResponse.json({ error: "Confira os filtros do Brainstorm." }, { status: 400 });
      const result = await brainstormService.searchBrainstormIdeas({ ...input.data, userId: user.id });
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "ENHANCE_MANUAL_HOOK") {
      const clientId = uuidSchema.parse(body.clientId);
      if (!body.title || !String(body.title).trim()) {
        return NextResponse.json({ error: "Escreva a ideia ou tema antes de gerar o gancho." }, { status: 400 });
      }
      const suggestion = await brainstormService.enhanceManualIdeaHook({
        clientId,
        title: String(body.title).trim(),
        note: typeof body.note === "string" ? body.note.trim() : undefined,
        sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : undefined,
      });
      return NextResponse.json({ success: true, suggestion });
    }

    if (action === "SAVE_FOR_LATER" || action === "SAVE_MANUAL") {
      const clientId = uuidSchema.parse(body.clientId);
      if (action === "SAVE_FOR_LATER" && body.ideaId) {
        const idea = await brainstormService.keepBrainstormIdea(clientId, uuidSchema.parse(body.ideaId));
        return NextResponse.json({ success: true, idea });
      }
      if (!body.title || !body.title.trim()) {
        return NextResponse.json({ error: "O título/tema do conteúdo é obrigatório." }, { status: 400 });
      }

      const idea = await brainstormService.saveBrainstormIdea({
        clientId,
        userId: user.id,
        title: body.title,
        pillarId: body.pillarId || null,
        editorialLineId: body.editorialLineId || null,
        pillarName: body.pillarName || "",
        themeName: body.themeName || "",
        angle: body.angle || "",
        format: body.format || "Carrossel",
        targetAudience: body.targetAudience || "",
        painOrDesire: body.painOrDesire || "",
        goal: body.goal || "",
        rationale: body.rationale || "",
        team: body.team || "A",
        status: "SAVED_FOR_LATER",
        sourceUrl: typeof body.sourceUrl === "string" ? body.sourceUrl : null,
        sourceTitle: typeof body.sourceTitle === "string" ? body.sourceTitle : (typeof body.sourceUrl === "string" && body.sourceUrl.trim() ? "Referência manual" : null),
        rawNote: typeof body.rawNote === "string" ? body.rawNote : null,
      });
      return NextResponse.json({ success: true, idea });
    }

    if (action === "SAVE_MULTIPLE") {
      const clientId = uuidSchema.parse(body.clientId);
      const ideasList = Array.isArray(body.ideas) ? body.ideas : [];
      if (!ideasList.length) {
        return NextResponse.json({ error: "Nenhuma ideia para salvar." }, { status: 400 });
      }

      const saved = [];
      for (const idea of ideasList) {
        const item = await brainstormService.saveBrainstormIdea({
          clientId,
          userId: user.id,
          title: idea.title,
          pillarId: idea.pillar_id,
          editorialLineId: idea.editorial_line_id,
          pillarName: idea.pillar_name,
          themeName: idea.theme_name,
          angle: idea.angle,
          format: idea.format,
          targetAudience: idea.target_audience,
          painOrDesire: idea.pain_or_desire,
          goal: idea.goal,
          rationale: idea.rationale,
          status: "SAVED_FOR_LATER",
        });
        saved.push(item);
      }
      return NextResponse.json({ success: true, saved });
    }

    if (action === "REJECT") {
      const clientId = uuidSchema.parse(body.clientId);
      const ideaId = body.ideaId ? uuidSchema.parse(body.ideaId) : null;

      // Se a ideia foi rejeitada direto da geração da IA (ainda não salva no banco), cria como rejeitada
      if (!ideaId) {
        const created = await brainstormService.saveBrainstormIdea({
          clientId,
          userId: user.id,
          title: body.title,
          pillarId: body.pillarId || null,
          editorialLineId: body.editorialLineId || null,
          pillarName: body.pillarName || "",
          themeName: body.themeName || "",
          angle: body.angle || "",
          format: body.format || "Carrossel",
          targetAudience: body.targetAudience || "",
          painOrDesire: body.painOrDesire || "",
          goal: body.goal || "",
          rationale: body.rationale || "",
          status: "REJECTED",
          rejectionReason: body.reason || "Rejeitado pelo usuário",
        });
        return NextResponse.json({ success: true, idea: created });
      }

      await brainstormService.rejectBrainstormIdea(ideaId, body.reason);
      return NextResponse.json({ success: true });
    }

    if (action === "RESTORE") {
      const ideaId = uuidSchema.parse(body.ideaId);
      await brainstormService.restoreBrainstormIdea(ideaId);
      return NextResponse.json({ success: true });
    }

    if (action === "DELETE") {
      const ideaId = uuidSchema.parse(body.ideaId);
      await brainstormService.deleteBrainstormIdea(ideaId);
      return NextResponse.json({ success: true });
    }

    if (action === "USE_NOW" || action === "CONVERT_TO_HEADLINES" || action === "LINK_TO_POST") {
      const projectPost = body.projectPostId ? {
        id: uuidSchema.parse(body.projectPostId),
        clientId: uuidSchema.parse(body.clientId),
      } : undefined;
      const selection: Parameters<typeof brainstormService.convertIdeaToHeadlines>[0] =
        body.ideaId ? uuidSchema.parse(body.ideaId) : {
          clientId: uuidSchema.parse(body.clientId),
          userId: user.id,
          title: body.title,
          pillarId: body.pillarId || null,
          editorialLineId: body.editorialLineId || null,
          pillarName: body.pillarName || "",
          themeName: body.themeName || "",
          angle: body.angle || "",
          format: body.format || "Carrossel",
          targetAudience: body.targetAudience || "",
          painOrDesire: body.painOrDesire || "",
          goal: body.goal || "",
          rationale: body.rationale || "",
          status: "HEADLINES_IN_PROGRESS",
        };

      const result = await brainstormService.convertIdeaToHeadlines(selection, user.id, projectPost, action === "LINK_TO_POST");
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json({ error: "Ação não reconhecida." }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao processar solicitação de brainstorm.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
