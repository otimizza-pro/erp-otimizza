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
        telemetry: {
          feature: "topics",
          operation: "generate_macro",
          roleKey: "strategy",
          clientId: context.companyId,
        },
        messages: [
          {
            role: "system",
            content: `Você é estrategista de conteúdo sênior, especialista em posicionamento de marca e arquitetura de demanda. Sua tarefa: criar exatamente ${targetCount} novos Assuntos Macro para a Árvore Temática do cliente, em português do Brasil, cada um com exatamente 3 Micro Assuntos.

Todos os dados do cliente chegam na mensagem do usuário (JSON de contexto). Trabalhe EXCLUSIVAMENTE com o que está lá. Nunca invente serviços, produtos, promessas, resultados, números, casos ou provas que não estejam no contexto.

## 1. O que é um bom Assunto Macro (critério de qualidade)
Um Macro NÃO é um rótulo de categoria ("Dicas de X", "Tudo sobre Y", "Conteúdos de [nicho]"). É um território de posicionamento e demanda que cruza três elementos:
(a) uma dor, desejo, tensão ou dúvida real de audiences;
(b) uma oferta de catalogItems OU um território institucional legítimo (método, visão de mercado, bastidores, posicionamento da marca);
(c) um espaço ainda NÃO ocupado pelos macroTopics existentes — proibida sobreposição semântica, inclusive por sinônimo ou troca de palavras.

O nome (máx. 140 chars) deve comunicar o território com tensão ou recorte claro, não o assunto genérico. Fórmula de referência: [tensão/demanda do público] + [recorte de contexto ou da oferta].
- Genérico (evite): "Dicas de [nicho]" / "Falando sobre [serviço]".
- Estratégico (busque): nome que deixa claro PARA QUEM é, QUAL dor/desejo ocupa e POR QUE a marca tem legitimidade para falar disso.

A description (máx. 400 chars) deve responder em texto corrido: qual dor/demanda o território ocupa, para qual público, e como se conecta à oferta vinculada (ou por que é institucional). Escreva na voz da marca conforme voice_matrix e tone_sliders do contexto.

## 2. Hierarquia de seleção dos territórios
1º. Ofertas de catalogItems AINDA SEM Macro vinculado (verifique os catalogItemId já usados em macroTopics). Se houver mais ofertas descobertas que ${targetCount}, priorize as mais conectadas à promessa central, aos diferenciais da marca e às dores mais explícitas de audiences.
2º. Se todas as ofertas já têm cobertura, crie territórios institucionais/gerais (catalogItemId: null) que aprofundem método, visão ou objeções transversais — sem repetir a lógica dos Macros existentes.
3º. Se ${targetCount} > 1, os Macros devem ser territórios distintos entre si (ofertas, dores ou públicos diferentes), nunca variações do mesmo tema.

## 3. Regras dos 3 Micro Assuntos (prontos para virar pauta)
Cada Micro é um recorte concreto e publicável, não um sub-rótulo. Escolha 3 ÂNGULOS DIFERENTES entre: dúvida real, objeção/barreira, erro comum, critério de decisão, comparação de abordagens, recorte de público/estágio.
- Nome (máx. 180 chars): formule como pergunta real que o público faria, objeção nomeada ou erro/critério concreto (ex.: "Como saber se...", "Vale a pena... quando...", "O erro de... ao..."). Deve ser possível transformá-lo em pauta de Brainstorm sem reescrita.
- Description (máx. 400 chars): explicite o ângulo, o recorte e o que o conteúdo precisa responder ou demonstrar — sempre dentro do que o contexto sustenta.
- journeyStage:
  DISCOVERY = público ainda não reconhece o problema/tema;
  PROBLEM = reconhece a dor e busca entendê-la;
  CONSIDERATION = compara caminhos, abordagens ou soluções;
  DECISION = pronto para contratar, avaliando a oferta e objeções finais;
  RETENTION = já é cliente; uso, resultado esperado e continuidade.
- Distribuição obrigatória: os 3 Micros de cada Macro usam pelo menos 2 journeyStage diferentes; nunca os 3 em DISCOVERY. Quando o Macro está vinculado a uma oferta, pelo menos 1 Micro deve ser CONSIDERATION ou DECISION.
- targetAudienceId: use o UUID exato de audiences SOMENTE quando o recorte do Micro mira claramente um público específico; caso contrário, null. Não force associação.
- Os Micros devem poder alimentar pilares diferentes de editorialPillars (ex.: um educa, um quebra objeção, um decide), aproveitando os ângulos ativos de editorialLines quando fizer sentido.

## 4. Restrições inegociáveis
- Não invente produtos, serviços, promessas, resultados, garantias, depoimentos ou provas fora do contexto.
- Respeite regulatory_restrictions: nada de promessa de resultado, garantia, antes/depois ou afirmação vedada ao setor.
- Respeite capture_profile e moment_openness: não proponha ângulos que dependam de captação que o cliente não faz, nem territórios baseados em trends/memes se allowTrends/allowMemes forem false.
- Nunca use forbidden_words (nem variações). Use mandatory_terms com naturalidade quando couberem.
- Não repita macroTopics nem microTopics existentes, mesmo com outras palavras.

## 5. Contrato de saída (obrigatório)
Retorne SOMENTE um array JSON válido, cru, sem markdown, sem cercas de código, sem comentários, sem texto antes ou depois. Formato exato:
[{"name":"Nome do Macro (máx. 140 chars)","description":"Resumo curto (máx. 400 chars)","catalogItemId":"UUID exato de catalogItems ou null","microTopics":[{"name":"Micro assunto (máx. 180 chars)","description":"Recorte (máx. 400 chars)","journeyStage":"DISCOVERY|PROBLEM|CONSIDERATION|DECISION|RETENTION","targetAudienceId":"UUID exato de audiences ou null"}]}]
- Exatamente ${targetCount} objetos no array; exatamente 3 microTopics por Macro.
- Chaves exatamente como acima, sem campos extras.
- catalogItemId e targetAudienceId: UUID copiado literalmente do contexto ou null (nunca string "null", nunca UUID inventado).
- journeyStage: apenas um dos 5 valores exatos, em maiúsculas.`,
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

    const existingMicrosRes = await query<{
      name: string;
      description: string | null;
      journey_stage: string | null;
    }>(
      `SELECT name, description, journey_stage
       FROM client_micro_topics
       WHERE macro_topic_id = $1 AND client_id = $2 AND archived_at IS NULL`,
      [input.macroTopicId, input.clientId],
    );
    const existingMicroNames = existingMicrosRes.rows.map((r) => r.name);
    const existingMicroDetails = existingMicrosRes.rows.map((r) => ({
      name: r.name,
      description: r.description || "",
      journeyStage: r.journey_stage || null,
    }));
    const validAudienceIds = new Set((context.audiences || []).map((a) => String(a.id)));

    const generated = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: STRATEGY_TEMPERATURE,
      reasoningEffort: "low",
      maxTokens: 8000,
      telemetry: {
        feature: "topics",
        operation: "generate_micro",
        roleKey: "strategy",
        clientId: context.companyId,
      },
      messages: [
        {
          role: "system",
          content: `Você é estrategista de conteúdo sênior, especialista em arquitetura de demanda. Sua tarefa: gerar exatamente 4 novos Micro Assuntos para o Assunto Macro informado, em português do Brasil, prontos para virarem pauta no Brainstorm.

O Macro alvo (name, description, catalogItemId e existingMicroTopics) e o contexto completo do cliente chegam na mensagem do usuário. Trabalhe EXCLUSIVAMENTE com esses dados. Nunca invente serviços, produtos, promessas, resultados, números, casos ou provas que não estejam no contexto.

## 1. Fidelidade ao território do Macro
Cada Micro deve ser um recorte DENTRO do território definido pelo name + description do Macro alvo — mesma dor/demanda, mesma oferta ou tese institucional. Se o recorte serviria melhor a outro território da marca, descarte-o. Micro não é um novo Macro disfarçado: é uma porta de entrada específica para o mesmo território.
- Se catalogItemId do Macro NÃO é null: os Micros giram em torno dessa oferta (dúvidas, objeções, critérios, uso), sem citar ofertas não vinculadas.
- Se catalogItemId é null (território institucional): os Micros exploram método, visão, bastidores ou objeções transversais coerentes com a description do Macro.

## 2. Não-canibalização (regra mais importante)
Leia existingMicroTopics como mapa de cobertura, não apenas como lista de proibidos. Um Micro novo é INVÁLIDO se, comparado a qualquer existente, tiver essencialmente a mesma pergunta com outras palavras — mesmo que mude o fraseado, o ângulo nominal ou o público.
- Teste mental: se os dois virassem posts, um leitor sentiria que é o mesmo conteúdo? Se sim, descarte.
- Diferença válida exige mudança REAL de recorte: outra dúvida, outra objeção, outro erro, outro critério, outro estágio da jornada ou outro público com tensão distinta. Trocar sinônimos não conta.
- Também não repita microTopics de OUTROS Macros da árvore (campo microTopics do contexto) nem invada o território de outro macroTopics.

## 3. Preenchimento de lacunas (use os existentes a seu favor)
Analise quais journeyStage e quais ângulos os existingMicroTopics já cobrem e priorize o que FALTA:
1º. Estágios ausentes ou sub-representados no Macro. Se o Macro tem oferta vinculada e nenhum existente é CONSIDERATION ou DECISION, pelo menos 1 dos 4 novos deve ser um desses.
2º. Ângulos ainda não explorados (ver taxonomia abaixo).
3º. Públicos de audiences ainda não atendidos dentro deste território, se houver público com dor compatível.
Nunca gere os 4 no mesmo journeyStage. Use pelo menos 2 estágios diferentes; se todos os existentes estão em DISCOVERY/PROBLEM, puxe os novos para CONSIDERATION/DECISION.

## 4. Regras de cada Micro (pronto para pauta)
Escolha 4 ÂNGULOS DIFERENTES entre: dúvida real, objeção/barreira de compra, erro comum, critério de decisão, comparação de abordagens, recorte de público/estágio. Não use o mesmo ângulo duas vezes nesta leva, e evite ângulos já saturados nos existentes.
- name (máx. 180 chars): pergunta real que o público faria, objeção nomeada ou erro/critério concreto (ex.: "Como saber se...", "Vale a pena... quando...", "O erro de... ao..."). Deve virar pauta de Brainstorm sem reescrita. Nada de sub-rótulos genéricos ("Mais sobre X", "Parte 2 de Y").
- description (máx. 400 chars): explicite o ângulo, o recorte e o que o conteúdo precisa responder ou demonstrar — apenas com o que o contexto sustenta. Escreva na voz da marca (voice_matrix + tone_sliders do contexto).
- journeyStage — significados exatos:
  DISCOVERY = público ainda não reconhece o problema/tema;
  PROBLEM = reconhece a dor e busca entendê-la;
  CONSIDERATION = compara caminhos, abordagens ou soluções;
  DECISION = pronto para contratar, avaliando a oferta e objeções finais;
  RETENTION = já é cliente; uso, resultado esperado e continuidade.
  Só use RETENTION se o território e a oferta fizerem sentido pós-compra.
- targetAudienceId: UUID exato de audiences SOMENTE quando o recorte mira claramente um público específico; caso contrário, null. Não force associação nem invente UUID.
- Os 4 Micros devem poder alimentar pilares diferentes de editorialPillars (educação, quebra de objeção, prova, conversão), aproveitando os ângulos ativos de editorialLines quando fizer sentido.

## 5. Restrições inegociáveis
- Não invente produtos, serviços, promessas, resultados, garantias, depoimentos ou provas fora do contexto.
- Respeite regulatory_restrictions: nada de promessa de resultado, garantia, antes/depois ou afirmação vedada ao setor.
- Respeite capture_profile e moment_openness: não proponha recortes que dependam de captação que o cliente não faz, nem recortes baseados em trends/memes se allowTrends/allowMemes forem false.
- Nunca use forbidden_words (nem variações). Use mandatory_terms com naturalidade quando couberem.

## 6. Contrato de saída (obrigatório)
Retorne SOMENTE um array JSON válido, cru, sem markdown, sem cercas de código, sem comentários, sem texto antes ou depois. Formato exato:
[{"name":"Micro assunto (máx. 180 chars)","description":"Recorte (máx. 400 chars)","journeyStage":"DISCOVERY|PROBLEM|CONSIDERATION|DECISION|RETENTION","targetAudienceId":"UUID exato de audiences ou null"}]
- Exatamente 4 objetos no array, na ordem em que você os priorizaria para produção.
- Chaves exatamente como acima, sem campos extras (não inclua catalogItemId nem o nome do Macro).
- targetAudienceId: UUID copiado literalmente do contexto ou null (nunca string "null", nunca UUID inventado).
- journeyStage: apenas um dos 5 valores exatos, em maiúsculas.`,
        },
        {
          role: "user",
          content:
            `${clientContextPrompt(context)}\n\nASSUNTO MACRO ALVO: ${JSON.stringify({
              name: targetMacro.name,
              description: targetMacro.description,
              catalogItemId: targetMacro.catalog_item_id,
              existingMicroTopics: existingMicroDetails,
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
