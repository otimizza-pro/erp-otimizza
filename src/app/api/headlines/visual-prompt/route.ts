import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { loadAiClientContext } from "@/lib/ai/client-context";
import { generateWithOpenRouter, strategyModel, parseAiJson, aiFailure } from "@/lib/ai/openrouter";
import { listEligibleVisualMechanisms } from "@/modules/headlines/attention-mechanisms";
import {
  buildVisualSystemPrompt,
  buildVisualUserPrompt,
  resolveVisualType,
  sanitizeVisualPromptOutput,
  visualResponseSchema,
} from "@/modules/headlines/visual-prompt";
import { query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

const inputSchema = z.object({
  clientId: z.string().uuid(),
  contentId: z.string().uuid().optional(),
  headline: z.string().min(1).max(2000),
  subheadline: z.string().max(4000).optional(),
  format: z.string().min(1).max(100),
  textContent: z.string().max(20000).optional(),
  draftOnly: z.boolean().optional(),
  visualType: z.enum(["REELS_COVER", "CAROUSEL_CARDS", "FEED_IMAGE", "AD_CREATIVE"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  const parsedInput = inputSchema.safeParse(await req.json().catch(() => null));
  if (!parsedInput.success) {
    return NextResponse.json(
      { success: false, error: "Dados inválidos para geração visual." },
      { status: 400 },
    );
  }
  const data = parsedInput.data;

  try {
    const context = await loadAiClientContext(data.clientId);
    let textContent = data.textContent;
    let pieceContextMeta: {
      publico_alvo: string | null;
      oferta: string | null;
      dor_ou_tese: string | null;
      attention_capture: string | null;
    } = {
      publico_alvo: null,
      oferta: null,
      dor_ou_tese: null,
      attention_capture: null,
    };

    if (data.contentId) {
      const {
        rows: [post],
      } = await query(
        `SELECT c.selected_reels, c.approved_script_text, c.selected_carousel, c.selected_caption,
                c.headline_brief, c.editorial_brief, c.offer_name,
                c.target_audience_name, c.central_idea,
                reference.thesis_hook, reference.attention_capture
         FROM content_calendar_items c
         LEFT JOIN LATERAL (
           SELECT i.thesis_hook, i.attention_capture
           FROM content_brainstorm_ideas i
           WHERE i.content_id IN (c.id, c.origin_content_id) AND i.client_id = c.client_id
           ORDER BY (i.content_id = c.id) DESC, i.updated_at DESC
           LIMIT 1
         ) reference ON true
         WHERE c.id = $1 AND c.client_id = $2 AND c.archived_at IS NULL`,
        [data.contentId, context.companyId],
      );
      if (!post) {
        return NextResponse.json({ error: "Peça indisponível para este cliente." }, { status: 404 });
      }
      const formatLower = data.format.toLowerCase();
      textContent ||=
        (formatLower.includes("reel")
          ? post.approved_script_text || post.selected_reels
          : /carrossel|carousel/.test(formatLower)
            ? post.selected_carousel
            : post.selected_caption) || undefined;

      const headlineBrief = (post.headline_brief || {}) as Record<string, unknown>;
      const editorialBrief = (post.editorial_brief || {}) as Record<string, unknown>;
      pieceContextMeta = {
        publico_alvo:
          (typeof headlineBrief.audience === "string" && headlineBrief.audience.trim()) ||
          (typeof editorialBrief.audience === "string" && editorialBrief.audience.trim()) ||
          (typeof post.target_audience_name === "string" && post.target_audience_name.trim()) ||
          null,
        oferta:
          (typeof headlineBrief.offer === "string" && headlineBrief.offer.trim()) ||
          (typeof post.offer_name === "string" && post.offer_name.trim()) ||
          null,
        dor_ou_tese:
          (typeof post.thesis_hook === "string" && post.thesis_hook.trim()) ||
          (typeof headlineBrief.pain === "string" && headlineBrief.pain.trim()) ||
          (typeof editorialBrief.pain === "string" && editorialBrief.pain !== "NOT_APPLICABLE" && editorialBrief.pain.trim()) ||
          (typeof post.central_idea === "string" && post.central_idea.trim()) ||
          null,
        attention_capture:
          (typeof post.attention_capture === "string" && post.attention_capture.trim()) || null,
      };
    }

    const visualType = resolveVisualType(data.format, data.visualType);
    const visualGuidelines = (context.identity.visual_guidelines || {}) as {
      allowedStyles?: string[];
      reelsCoverStyle?: string;
      carouselStyle?: string;
      allowAiImages?: boolean;
    };
    const businessSector =
      typeof context.company.business_sector === "string" ? context.company.business_sector : null;
    const regulatoryRestrictions =
      typeof context.identity.regulatory_restrictions === "string"
        ? context.identity.regulatory_restrictions
        : "";

    const eligibleMechanisms = listEligibleVisualMechanisms(visualType, {
      businessSector,
      regulatoryRestrictions,
    });

    const systemPrompt = buildVisualSystemPrompt(visualType);
    const userPrompt = buildVisualUserPrompt({
      marca: {
        nome: context.company.name || "",
        business_sector: businessSector,
        nicho: context.identity.market_niche || "",
        value_proposition: context.identity.value_proposition || "",
        archetype: context.identity.archetype || "",
        secondary_archetype: context.identity.secondary_archetype || null,
        brand_defends: context.identity.brand_defends || "",
        forbidden_words: Array.isArray(context.identity.forbidden_words)
          ? context.identity.forbidden_words
          : [],
        regulatory_restrictions: regulatoryRestrictions,
        capture_profile: context.identity.capture_profile || null,
        visual_guidelines: {
          allowedStyles: visualGuidelines.allowedStyles || [],
          reelsCoverStyle: visualGuidelines.reelsCoverStyle || "",
          carouselStyle: visualGuidelines.carouselStyle || "",
          allowAiImages: visualGuidelines.allowAiImages ?? true,
        },
      },
      peca: {
        format: data.format,
        visualType,
        headline: data.headline,
        subheadline: data.subheadline || "",
        textContent: textContent ? textContent.slice(0, 1500) : null,
        ...pieceContextMeta,
      },
      eligibleMechanisms,
    });

    const result = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: 0.5,
      reasoningEffort: "low",
      maxTokens: 10500,
      telemetry: {
        feature: "visual_prompt",
        operation: visualType,
        roleKey: "strategy",
        clientId: context.companyId,
      },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const parsed = parseAiJson(result.text, visualResponseSchema);
    const normalized = sanitizeVisualPromptOutput({
      parsed,
      visualType,
      headline: data.headline,
      subheadline: data.subheadline,
      eligibleMechanisms,
      forbiddenWords: Array.isArray(context.identity.forbidden_words)
        ? context.identity.forbidden_words
        : [],
    });

    let editVersion: string | undefined;
    if (data.contentId && !data.draftOnly) {
      const saved = await query<{ edit_version: string }>(
        `UPDATE content_calendar_items
         SET visual_prompt = $1, visual_format = $2, updated_at = NOW()
         WHERE id = $3 AND client_id = $4 AND archived_at IS NULL
         RETURNING xmin::text AS edit_version`,
        [normalized.promptEnglish, visualType, data.contentId, context.companyId],
      );
      if (!saved.rowCount) {
        return NextResponse.json(
          { error: "A peça mudou antes de salvar o visual." },
          { status: 409 },
        );
      }
      editVersion = saved.rows[0]?.edit_version;
    }

    return NextResponse.json({
      success: true,
      visualType,
      allowAiImages: Boolean(visualGuidelines.allowAiImages),
      editVersion,
      ...normalized,
    });
  } catch (error: unknown) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
