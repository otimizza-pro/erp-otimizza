export const maxDuration = 120;
import { resolveContentBrief } from "@/modules/clients/content-brief";
import { COMMUNICATION_OPTIONS } from "@/modules/clients/communication-profile";
import type { CaptureProfile } from "@/modules/clients/editorial-angles-catalog";
import { loadAiClientContext, assertClientContext } from "@/lib/ai/client-context";
import { generateWithOpenRouter, contentModel, aiFailure } from "@/lib/ai/openrouter";
import {
  REELS_CATEGORY_IDS,
  getEligibleReelsCategories,
  parseFormatSpecs,
  resolveLegacyReelsCategory,
  type ReelsCategoryId,
  type ReelsStage,
} from "@/modules/headlines/format-specs";
import {
  UNIFIED_CONTENT_SYSTEM_PROMPT,
  auditGeneratedContent,
  buildContentUserPrompt,
  buildFocusedContentPayload,
  getTemperatureForContentFormat,
  type ContentGenerateFormat,
} from "@/modules/headlines/content-generate-prompt";
import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db/pool";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { z } from "zod";

export const dynamic = "force-dynamic";

const payloadSchema = z
  .object({
    contentId: z.string().uuid().optional(),
    clientId: z.union([z.string().uuid(), z.literal("otimizza")]),
    editorialBrief: z.unknown().optional(),
    format: z.enum([
      "HEADLINES",
      "CAPTION",
      "REELS",
      "CAROUSEL",
      "LANDING_PAGE",
      "META_ADS",
      "GOOGLE_ADS",
      "SIMILAR_HEADLINES",
    ]),
    prompt: z.string().max(20000).default(""),
    centralIdea: z.string().max(5000).default(""),
    serviceName: z.string().max(500).optional(),
    serviceId: z.string().uuid().optional(),
    selectedHeadline: z.string().max(2000).optional(),
    favoriteHeadlines: z.array(z.string().max(2000)).max(30).optional(),
    customApiKey: z.string().max(512).optional(),
    formatConfig: z.record(z.string(), z.unknown()).optional(),
    reelsCategory: z.enum(REELS_CATEGORY_IDS).optional(),
    reelsStage: z.enum(["SCRIPT_TEXT", "PRODUCTION_BREAKDOWN"]).optional(),
    reelsDurationTarget: z.number().int().min(10).max(180).optional(),
    approvedScriptText: z.string().max(15000).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.format === "REELS" &&
      val.reelsStage === "PRODUCTION_BREAKDOWN" &&
      !val.approvedScriptText?.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["approvedScriptText"],
        message: "Aprove ou preencha o texto corrido da Etapa 1 antes de gerar a decupagem técnica.",
      });
    }
  });

export async function POST(request: NextRequest) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  try {
    const parsed = payloadSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const customMsg = parsed.error.issues[0]?.message;
      return NextResponse.json(
        { error: customMsg || "Dados de geração inválidos.", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    if (JSON.stringify(parsed.data).length > 55000) {
      return NextResponse.json({ error: "O pedido excede o limite de tamanho." }, { status: 413 });
    }
    const body = parsed.data;
    const {
      format,
      prompt,
      centralIdea,
      selectedHeadline,
      favoriteHeadlines,
      customApiKey,
    } = body;

    const isStage2Breakdown =
      format === "REELS" && body.reelsStage === "PRODUCTION_BREAKDOWN";

    if (
      !centralIdea?.trim() &&
      !prompt?.trim() &&
      !selectedHeadline?.trim() &&
      !(isStage2Breakdown && body.approvedScriptText?.trim())
    ) {
      return NextResponse.json(
        { error: "Ideia central ou prompt são obrigatórios." },
        { status: 400 },
      );
    }

    const clientContext = await loadAiClientContext(body.clientId);
    assertClientContext(clientContext);

    let storedHeadlineContext: Record<string, unknown> | null = null;
    if (body.contentId) {
      const stored = await query(
        `SELECT c.headline_brief, c.editorial_brief, c.format_config, c.offer_name,
                c.selected_headline, c.selected_subheadline, c.central_idea,
                c.reels_category, c.approved_script_text,
                c.macro_topic_id, c.micro_topic_id,
                mt.name AS macro_topic_name, mt.description AS macro_topic_description,
                mit.name AS micro_topic_name, mit.description AS micro_topic_description,
                mit.journey_stage AS micro_topic_journey_stage,
                reference.source_title, reference.source_url, reference.source_date,
                reference.thesis_hook, reference.attention_capture, reference.attention_sustain
         FROM content_calendar_items c
         LEFT JOIN client_macro_topics mt ON mt.id = c.macro_topic_id
         LEFT JOIN client_micro_topics mit ON mit.id = c.micro_topic_id
         LEFT JOIN LATERAL (
           SELECT i.source_title, i.source_url, i.source_date::text AS source_date,
                  i.thesis_hook, i.attention_capture, i.attention_sustain
           FROM content_brainstorm_ideas i
           WHERE i.content_id IN (c.id, c.origin_content_id) AND i.client_id = c.client_id
           ORDER BY (i.content_id = c.id) DESC, i.updated_at DESC LIMIT 1
         ) reference ON true
         WHERE c.id=$1 AND c.client_id=$2 AND c.archived_at IS NULL`,
        [body.contentId, clientContext.companyId],
      );
      if (!stored.rows[0]) {
        return NextResponse.json(
          { error: "A peça não pertence ao cliente selecionado." },
          { status: 400 },
        );
      }
      storedHeadlineContext = stored.rows[0];
    }

    const storedBrief = storedHeadlineContext?.headline_brief as Record<string, unknown> | undefined;
    let rawEditorialBrief = body.editorialBrief ?? storedHeadlineContext?.editorial_brief;
    if (!rawEditorialBrief && storedBrief) {
      const allowedSpeakers = clientContext.communicationProfile?.speakerTypes?.length
        ? clientContext.communicationProfile.speakerTypes
        : [...COMMUNICATION_OPTIONS.speakerTypes];
      const allowedVoices = clientContext.communicationProfile?.contentVoices?.length
        ? clientContext.communicationProfile.contentVoices
        : [...COMMUNICATION_OPTIONS.contentVoices];
      const allowedAudiences = [
        ...clientContext.audiences.map((a) => String(a.name)),
        ...(Array.isArray(clientContext.identity.target_audiences)
          ? clientContext.identity.target_audiences.map(String)
          : []),
        ...(clientContext.communicationProfile?.audienceTypes || []),
      ];
      const rawAud = typeof storedBrief.audience === "string" ? storedBrief.audience.trim() : "";
      const fallbackAudience =
        (rawAud && allowedAudiences.includes(rawAud) ? rawAud : "") ||
        allowedAudiences[0] ||
        "";
      const rawSpeaker = typeof storedBrief.speaker === "string" ? storedBrief.speaker.trim() : "";
      const fallbackSpeaker =
        (rawSpeaker && allowedSpeakers.includes(rawSpeaker) ? rawSpeaker : "") ||
        allowedSpeakers[0] ||
        "";
      const rawVoice = typeof storedBrief.voice === "string" ? storedBrief.voice.trim() : "";
      const fallbackVoice =
        (rawVoice && allowedVoices.includes(rawVoice) ? rawVoice : "") ||
        allowedVoices[0] ||
        "";
      const fallbackFunnel = ["TOP", "MIDDLE", "BOTTOM", "AFTER_SALE"].includes(
        String(storedBrief.funnel),
      )
        ? String(storedBrief.funnel)
        : "TOP";
      const validJourneysByFunnel: Record<string, string[]> = {
        TOP: ["DISCOVERY", "PROBLEM"],
        MIDDLE: ["PROBLEM", "CONSIDERATION"],
        BOTTOM: ["DECISION"],
        AFTER_SALE: ["RETENTION"],
      };
      const allowedJourneys = validJourneysByFunnel[fallbackFunnel] || ["DISCOVERY"];
      const rawJourney = String(storedBrief.journey || "");
      const fallbackJourney = allowedJourneys.includes(rawJourney) ? rawJourney : allowedJourneys[0];
      const rawThemeId = typeof storedBrief.themeId === "string" ? storedBrief.themeId.trim() : "";
      const fallbackThemeId =
        (rawThemeId && clientContext.editorialLines.some((l) => l.id === rawThemeId)
          ? rawThemeId
          : "") ||
        (clientContext.editorialLines[0]?.id ? String(clientContext.editorialLines[0].id) : "");

      if (fallbackThemeId && fallbackSpeaker && fallbackVoice && fallbackAudience) {
        rawEditorialBrief = {
          themeId: fallbackThemeId,
          speaker: fallbackSpeaker,
          voice: fallbackVoice,
          audience: fallbackAudience,
          funnel: fallbackFunnel,
          journey: fallbackJourney,
          goal:
            (typeof storedBrief.goal === "string" && storedBrief.goal.trim().length >= 3
              ? storedBrief.goal.trim()
              : "") ||
            (centralIdea && centralIdea.trim().length >= 3 ? centralIdea.trim() : "") ||
            (selectedHeadline && selectedHeadline.trim().length >= 3
              ? selectedHeadline.trim()
              : "Gerar engajamento e autoridade"),
          pain: (typeof storedBrief.pain === "string" && storedBrief.pain.trim()) || "NOT_APPLICABLE",
          tone:
            (typeof storedBrief.tone === "string" && storedBrief.tone.trim()) ||
            (Array.isArray(clientContext.identity.tone_of_voice) &&
            clientContext.identity.tone_of_voice[0]
              ? String(clientContext.identity.tone_of_voice[0])
              : "Direto e didático"),
          cta:
            (typeof storedBrief.cta === "string" && storedBrief.cta.trim()) ||
            (Array.isArray(clientContext.identity.default_ctas) &&
            clientContext.identity.default_ctas[0]
              ? String(clientContext.identity.default_ctas[0])
              : "Envie uma mensagem no WhatsApp"),
          macroTopicId:
            (storedHeadlineContext?.macro_topic_id as string | null | undefined) ??
            (typeof storedBrief.macroTopicId === "string" ? storedBrief.macroTopicId : null),
          microTopicId:
            (storedHeadlineContext?.micro_topic_id as string | null | undefined) ??
            (typeof storedBrief.microTopicId === "string" ? storedBrief.microTopicId : null),
        };
      }
    }

    const pieceBrief = resolveContentBrief(clientContext, rawEditorialBrief, {
      piecePain: typeof storedBrief?.pain === "string" ? storedBrief.pain : undefined,
    });
    clientContext.currentContent = {
      speaker: pieceBrief.speaker,
      audience: pieceBrief.audience,
      voice: pieceBrief.voice,
    };

    const effectiveFormatSpecs = parseFormatSpecs(
      body.formatConfig ?? storedHeadlineContext?.format_config,
    );
    const captureProfile = clientContext.identity.capture_profile as Partial<CaptureProfile> | null;
    const eligibleReels = getEligibleReelsCategories(captureProfile);

    let resolvedReelsCategory: ReelsCategoryId | undefined;
    const reelsStage: ReelsStage | undefined =
      format === "REELS" ? body.reelsStage || "SCRIPT_TEXT" : undefined;
    const reelsDurationTarget = body.reelsDurationTarget ?? effectiveFormatSpecs.reelsDurationTarget;

    if (format === "REELS") {
      if (body.reelsCategory) {
        if (!eligibleReels.some((c) => c.id === body.reelsCategory)) {
          return NextResponse.json(
            {
              success: false,
              error: `A categoria ${body.reelsCategory} não é compatível com o perfil de captação deste cliente.`,
              eligibleCategories: eligibleReels.map((c) => c.id),
            },
            { status: 422 },
          );
        }
        resolvedReelsCategory = body.reelsCategory;
      } else {
        const storedCategory =
          typeof storedHeadlineContext?.reels_category === "string"
            ? storedHeadlineContext.reels_category
            : undefined;
        resolvedReelsCategory = resolveLegacyReelsCategory(
          storedCategory || body.formatConfig?.reelsCategory?.toString() || effectiveFormatSpecs.reelsStyle,
          captureProfile,
        );
      }
    }

    // 1. Buscar contexto relevante da Base de Conhecimento Estratégica da Otimizza (pulado na Etapa 2 de decupagem)
    let strategicContext = "";
    if (!isStage2Breakdown) {
      try {
        let slugFilter = "05-comunicacao-e-copywriting";
        if (format === "REELS") slugFilter = "07-roteiros-e-presenca-em-camera";
        else if (format === "CAROUSEL") slugFilter = "08-design-para-redes-sociais";
        else if (format === "LANDING_PAGE") slugFilter = "12-comunicacao-do-site-e-landing-pages";

        const kbRes = await query<{ title: string; excerpt: string }>(
          `SELECT title, substring(published_content_text from 1 for 1800) as excerpt
           FROM knowledge_pages
           WHERE slug = $1 OR slug = '01-estrategia-e-direcao-da-operacao'
           ORDER BY order_index ASC LIMIT 2`,
          [slugFilter],
        );

        if (kbRes.rows.length > 0) {
          strategicContext = kbRes.rows
            .map((r) => `--- DIRETRIZ: ${r.title} ---\n${r.excerpt}`)
            .join("\n\n");
        }
      } catch (e) {
        console.error("Falha ao carregar contexto estratégico:", e);
        return NextResponse.json(
          {
            success: false,
            error:
              "A base de conhecimento está indisponível. A geração não foi executada sem esse contexto.",
          },
          { status: 503 },
        );
      }
    }

    const resolvedServiceName =
      body.serviceName?.trim() ||
      (typeof storedHeadlineContext?.offer_name === "string" &&
      storedHeadlineContext.offer_name.trim() &&
      storedHeadlineContext.offer_name !== "Institucional / Marca"
        ? storedHeadlineContext.offer_name.trim()
        : "") ||
      (typeof storedBrief?.offer === "string" &&
      storedBrief.offer.trim() &&
      storedBrief.offer !== "Institucional / Marca"
        ? storedBrief.offer.trim()
        : "");

    const focusedPayload = buildFocusedContentPayload({
      clientContext,
      pieceBrief,
      format,
      specs: effectiveFormatSpecs,
      selectedHeadline,
      centralIdea,
      resolvedServiceName,
      favoriteHeadlines,
      strategicContext,
      storedContext: storedHeadlineContext,
      reelsCategory: resolvedReelsCategory,
      reelsStage,
      reelsDurationTarget,
      approvedScriptText: body.approvedScriptText,
    });

    const userPrompt = buildContentUserPrompt({
      payload: focusedPayload,
      format,
      userAdditionalPrompt: prompt,
      reelsCategory: resolvedReelsCategory,
      reelsStage,
      reelsDurationTarget,
    });

    const temperature = getTemperatureForContentFormat(format as ContentGenerateFormat, reelsStage);
    let generated = await generateWithOpenRouter({
      model: contentModel(),
      temperature,
      customApiKey,
      telemetry: {
        feature: "content_studio",
        operation:
          format === "REELS"
            ? `REELS_${reelsStage}_${resolvedReelsCategory}`
            : format,
        roleKey: "content",
        clientId: clientContext.companyId,
      },
      messages: [
        { role: "system", content: UNIFIED_CONTENT_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      reasoningEffort: "low",
      maxTokens: 36000,
    });

    let audit = auditGeneratedContent({
      text: generated.text,
      format,
      forbiddenWords: Array.isArray(clientContext.identity.forbidden_words)
        ? clientContext.identity.forbidden_words
        : [],
      captureProfile,
      reelsCategory: resolvedReelsCategory,
      reelsStage,
      reelsDurationTarget,
      approvedScriptText: body.approvedScriptText,
    });

    if (audit.needsCameraRetry || audit.needsVerbatimRetry) {
      const correctionNotes: string[] = [];
      if (audit.needsVerbatimRetry) {
        correctionNotes.push(
          "FIDELIDADE VERBATIM OBRIGATÓRIA: mantenha a coluna 'Fala/Texto (verbatim)' da tabela contendo integralmente o approvedScriptText palavra por palavra, apenas segmentado em linhas com tempos somando até " +
            `${reelsDurationTarget}s.`,
        );
      }
      if (audit.needsCameraRetry) {
        correctionNotes.push(
          "RESTRIÇÃO DE CAPTAÇÃO OBRIGATÓRIA: O capture_profile deste cliente NÃO permite fala em câmera. Reescreva sem nenhuma instrução de falar ou olhar para a câmera/lente.",
        );
      }

      try {
        const retryGenerated = await generateWithOpenRouter({
          model: contentModel(),
          temperature,
          customApiKey,
          telemetry: {
            feature: "content_studio",
            operation: audit.needsVerbatimRetry ? "REELS_verbatim_retry" : "REELS_camera_retry",
            roleKey: "content",
            clientId: clientContext.companyId,
          },
          messages: [
            { role: "system", content: UNIFIED_CONTENT_SYSTEM_PROMPT },
            {
              role: "user",
              content: `${userPrompt}\n\n${correctionNotes.join("\n")}`,
            },
          ],
          reasoningEffort: "low",
          maxTokens: 36000,
        });
        generated = retryGenerated;
        audit = auditGeneratedContent({
          text: generated.text,
          format,
          forbiddenWords: Array.isArray(clientContext.identity.forbidden_words)
            ? clientContext.identity.forbidden_words
            : [],
          captureProfile,
          reelsCategory: resolvedReelsCategory,
          reelsStage,
          reelsDurationTarget,
          approvedScriptText: body.approvedScriptText,
        });
      } catch {
        audit.warnings.push(
          "Não foi possível concluir o refinamento automático; revise a fidelidade e o perfil de captação antes de publicar.",
        );
      }
    }

    return NextResponse.json({
      success: true,
      result: generated.text,
      modelUsed: generated.model,
      source: generated.source,
      contextUsed: { companyId: clientContext.companyId, sources: clientContext.sources },
      placeholders: audit.placeholders,
      warnings: audit.warnings,
      reelsCategory: resolvedReelsCategory,
      reelsStage,
    });
  } catch (error: unknown) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
