export const maxDuration = 120;
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db/pool";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { loadAiClientContext, assertClientContext, clientContextPrompt } from "@/lib/ai/client-context";
import { generateWithOpenRouter, strategyModel, parseAiJson, aiFailure, STRATEGY_TEMPERATURE } from "@/lib/ai/openrouter";
import { createInstitutionalMacroTopic } from "@/modules/clients/system-editorial-pillars";

const requestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("MACRO"),
    clientId: z.string().uuid(),
  }),
  z.object({
    mode: z.literal("MICRO"),
    clientId: z.string().uuid(),
    macroTopicId: z.string().uuid(),
  }),
  z.object({
    mode: z.literal("INSTITUTIONAL"),
    clientId: z.string().uuid(),
  }),
]);

const journeyEnum = z.enum(["DISCOVERY", "PROBLEM", "CONSIDERATION", "DECISION", "RETENTION"]);

const microItemSchema = z.object({
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(400).default(""),
  journeyStage: journeyEnum.default("PROBLEM"),
  targetAudienceId: z.string().uuid().nullable().optional(),
});

const macroAiResponseSchema = z.array(
  z.object({
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().max(400).default(""),
    catalogItemId: z.string().uuid().nullable().optional(),
    microTopics: z.array(microItemSchema).min(2).max(5),
  }),
).min(1).max(4);

const microAiResponseSchema = z.array(microItemSchema).min(2).max(6);

export async function POST(request: NextRequest) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Parâmetros inválidos para geração." }, { status: 400 });
  }

  const input = parsed.data;

  try {
    if (input.mode === "INSTITUTIONAL") {
      await createInstitutionalMacroTopic(input.clientId);
      return NextResponse.json({
        success: true,
        message: 'Território "Institucional" adicionado com 3 Micro Assuntos de fábrica.',
      });
    }

    const context = await loadAiClientContext(input.clientId);
    assertClientContext(context, { requireAudience: false });

    if (input.mode === "MACRO") {
      const existingMacros = (context.macroTopics || []) as Array<{
        id: string;
        name: string;
        catalog_item_id?: string | null;
      }>;
      const slotsAvailable = Math.max(0, 5 - existingMacros.length);
      if (slotsAvailable === 0) {
        return NextResponse.json(
          {
            error:
              "Já existem 5 Assuntos Macro ativos (limite recomendado para não diluir o posicionamento). Arquive algum antes de gerar novos.",
          },
          { status: 400 },
        );
      }

      const targetCount = Math.min(3, slotsAvailable);
      const validCatalogIds = new Set((context.catalogItems || []).map((c) => String(c.id)));
      const validAudienceIds = new Set((context.audiences || []).map((a) => String(a.id)));

      const generated = await generateWithOpenRouter({
        model: strategyModel(),
        temperature: STRATEGY_TEMPERATURE,
        reasoningEffort: "low",
        maxTokens: 12000,
        messages: [
          {
            role: "system",
            content:
              `Você é estrategista de conteúdo sênior. Crie exatamente ${targetCount} Assuntos Macro inéditos para a Árvore Temática do cliente (em português do Brasil), sem repetir os já existentes em macroTopics. ` +
              `Priorize cobrir ofertas de catalogItems que ainda não têm Assunto Macro vinculado (use catalogItemId exato do contexto ou null se for território institucional/geral). ` +
              `Para cada Assunto Macro, gere 3 Micro Assuntos concretos (dúvidas reais, objeções, comparações ou recortes de público). ` +
              `Use targetAudienceId exato de audiences do contexto ou null. Use journeyStage dentre: DISCOVERY, PROBLEM, CONSIDERATION, DECISION, RETENTION. ` +
              `Não invente produtos, promessas ou resultados. Retorne SOMENTE array JSON: ` +
              `[{"name":"Nome do Macro","description":"Resumo curto","catalogItemId":null,"microTopics":[{"name":"Micro assunto","description":"Recorte","journeyStage":"PROBLEM","targetAudienceId":null}]}]`,
          },
          { role: "user", content: clientContextPrompt(context) },
        ],
      });

      const items = parseAiJson(generated.text, macroAiResponseSchema);
      const existingNames = new Set(existingMacros.map((m) => m.name.trim().toLowerCase()));

      const created = await withTransaction(async (db) => {
        let macrosCount = 0;
        let microsCount = 0;
        let orderIdx = existingMacros.length;

        for (const macro of items.slice(0, slotsAvailable)) {
          if (existingNames.has(macro.name.trim().toLowerCase())) continue;
          existingNames.add(macro.name.trim().toLowerCase());

          const catalogId =
            macro.catalogItemId && validCatalogIds.has(macro.catalogItemId)
              ? macro.catalogItemId
              : null;

          const insertedMacro = await db.query<{ id: string }>(
            `INSERT INTO client_macro_topics (client_id, catalog_item_id, name, description, weight_percent, order_index)
             VALUES ($1, $2, $3, $4, NULL, $5)
             RETURNING id`,
            [input.clientId, catalogId, macro.name, macro.description, orderIdx++],
          );
          const macroId = insertedMacro.rows[0].id;
          macrosCount++;

          for (const micro of macro.microTopics) {
            const audienceId =
              micro.targetAudienceId && validAudienceIds.has(micro.targetAudienceId)
                ? micro.targetAudienceId
                : null;
            await db.query(
              `INSERT INTO client_micro_topics (client_id, macro_topic_id, target_audience_id, name, description, journey_stage)
               VALUES ($1, $2, $3, $4, $5, $6)`,
              [input.clientId, macroId, audienceId, micro.name, micro.description, micro.journeyStage],
            );
            microsCount++;
          }
        }
        return { macrosCount, microsCount };
      });

      return NextResponse.json({
        success: true,
        ...created,
        message: `${created.macrosCount} Assunto(s) Macro e ${created.microsCount} Micro Assunto(s) gerados pela IA.`,
      });
    }

    // mode === "MICRO"
    const macroRes = await query<{
      id: string;
      name: string;
      description: string | null;
      catalog_item_id: string | null;
      archived_at: string | null;
    }>(
      `SELECT id, name, description, catalog_item_id, archived_at
       FROM client_macro_topics
       WHERE id = $1 AND client_id = $2`,
      [input.macroTopicId, input.clientId],
    );

    const targetMacro = macroRes.rows[0];
    if (!targetMacro) {
      return NextResponse.json({ error: "Assunto Macro não encontrado." }, { status: 404 });
    }
    if (targetMacro.archived_at) {
      return NextResponse.json({ error: "Restaure o Assunto Macro antes de gerar Micro Assuntos." }, { status: 400 });
    }

    const existingMicrosRes = await query<{ name: string }>(
      `SELECT name FROM client_micro_topics WHERE macro_topic_id = $1 AND client_id = $2`,
      [input.macroTopicId, input.clientId],
    );
    const existingMicroNames = existingMicrosRes.rows.map((r) => r.name);
    const validAudienceIds = new Set((context.audiences || []).map((a) => String(a.id)));

    const generated = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: STRATEGY_TEMPERATURE,
      reasoningEffort: "low",
      maxTokens: 8000,
      messages: [
        {
          role: "system",
          content:
            `Você é estrategista de conteúdo sênior. Gere exatamente 4 Micro Assuntos inéditos e específicos para o Assunto Macro informado (em português do Brasil). ` +
            `Não repita os Micro Assuntos já existentes listados. Varie entre dúvidas práticas, objeções de compra, erros comuns e critérios de decisão. ` +
            `Use targetAudienceId exato de audiences do contexto ou null. Use journeyStage dentre: DISCOVERY, PROBLEM, CONSIDERATION, DECISION, RETENTION. ` +
            `Retorne SOMENTE array JSON: [{"name":"Título do micro assunto","description":"Recorte prático em 1 frase","journeyStage":"PROBLEM","targetAudienceId":null}]`,
        },
        {
          role: "user",
          content:
            `${clientContextPrompt(context)}\n\nASSUNTO MACRO ALVO: ${JSON.stringify({
              name: targetMacro.name,
              description: targetMacro.description,
              catalogItemId: targetMacro.catalog_item_id,
              existingMicroTopics: existingMicroNames,
            })}`,
        },
      ],
    });

    const micros = parseAiJson(generated.text, microAiResponseSchema);
    const seen = new Set(existingMicroNames.map((n) => n.trim().toLowerCase()));

    const microsCount = await withTransaction(async (db) => {
      let count = 0;
      for (const micro of micros) {
        if (seen.has(micro.name.trim().toLowerCase())) continue;
        seen.add(micro.name.trim().toLowerCase());

        const audienceId =
          micro.targetAudienceId && validAudienceIds.has(micro.targetAudienceId)
            ? micro.targetAudienceId
            : null;
        await db.query(
          `INSERT INTO client_micro_topics (client_id, macro_topic_id, target_audience_id, name, description, journey_stage)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [input.clientId, input.macroTopicId, audienceId, micro.name, micro.description, micro.journeyStage],
        );
        count++;
      }
      return count;
    });

    return NextResponse.json({
      success: true,
      microsCount,
      message: `${microsCount} Micro Assunto(s) gerados para "${targetMacro.name}".`,
    });
  } catch (error) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
