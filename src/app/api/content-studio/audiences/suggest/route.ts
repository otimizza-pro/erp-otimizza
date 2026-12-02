export const maxDuration = 120;
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { loadAiClientContext, assertClientContext, clientContextPrompt } from "@/lib/ai/client-context";
import { generateWithOpenRouter, strategyModel, parseAiJson, aiFailure } from "@/lib/ai/openrouter";
import { withTransaction } from "@/lib/db/pool";

const audienceItemSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(2500),
  painPoints: z.array(z.string().min(1).max(1000)).max(8),
  desires: z.array(z.string().min(1).max(1000)).max(8),
  objections: z.array(z.string().min(1).max(1000)).max(8),
  demographics: z.string().trim().max(2000).optional().default(""),
  digitalBehavior: z.string().trim().max(2000).optional().default(""),
  catalogItemIds: z.array(z.string()).max(20).optional().default([]),
});

const audienceSchema = z.array(audienceItemSchema).min(1).max(6);

const SYSTEM_PROMPT = `Você é estrategista de público e posicionamento. Sua ÚNICA função nesta chamada é sugerir exatamente 3 segmentos de Público-Alvo estruturados para o cliente, em português do Brasil, para revisão humana antes de salvar. Não gere campos de identidade, pautas, headlines, roteiros ou assuntos macro/micro — existem funções próprias para isso.

A mensagem do usuário traz o contexto completo do cliente (JSON): company (inclui city, state e business_sector), identity (nicho, proposta de valor, promessa central, diferenciais, brand_defends, brand_criticizes, regulatory_restrictions, voice_matrix), audiences já cadastrados e catalogItems (ofertas reais, com target_pain_points e solution_approach). Trabalhe EXCLUSIVAMENTE com esses dados.

## 1. Critério de diferenciação dos 3 segmentos (regra central)
Um segmento se define por SITUAÇÃO + DEMANDA, não por demografia. Os 3 segmentos devem diferir em pelo menos um eixo estrutural:
- situação/momento de vida ou de negócio que gera a demanda;
- tensão dominante (o que mais incomoda esse público);
- estágio/momento de compra (descobrindo o problema, comparando, pronto para decidir, já cliente);
- oferta de catalogItems que atende (use target_pain_points e solution_approach como âncora).
Teste de distinção: se os 3 segmentos responderiam essencialmente ao mesmo conteúdo, eles não são distintos — reestruture. Variações cosméticas (mesma pessoa com outra idade, outro nome de persona ou outro bairro) são proibidas.
Priorize ofertas de catalogItems ainda sem público claramente vinculado e situações ainda não cobertas pelos audiences existentes.

## 2. Não sobreposição com públicos existentes
Leia audiences do contexto como mapa de cobertura. Um segmento novo é inválido se for semanticamente equivalente a um existente — mesma situação e mesma tensão com outras palavras. Se os públicos cadastrados já cobrem as situações principais, avance para situações adjacentes plausíveis (outro momento de compra, outra objeção dominante, outra oferta do catálogo), nunca para sinônimos.

## 3. Fatos vs. hipóteses (convenção obrigatória)
- FATOS: só o que está no contexto (nichos atendidos, ofertas, dores registradas em target_pain_points, públicos declarados). Use sem marcação.
- HIPÓTESES: inferências plausíveis sobre comportamento, dores, desejos e objeções não registrados. Todo item de lista inferido deve terminar com o sufixo " (hipótese)".
- PROIBIDO em qualquer campo: inventar faturamento, idade exata, região dos públicos, diagnósticos clínicos, estatísticas, percentuais ou pesquisas ("X% sofrem de...", "estudos mostram..."). Não presuma B2B sem indício no contexto. city/state da empresa descrevem a EMPRESA, não o público — só atribua recorte geográfico ao público se o contexto registrar.
- Na description, estruture em duas partes: primeiro o que sustenta o segmento no contexto (situação, oferta, dores registradas); depois o que é hipótese a validar na revisão.

## 4. Guardrails por setor
regulatory_restrictions explícitas do cliente vencem tudo. Na ausência delas, aplique por business_sector:
- SAUDE: nunca invente diagnósticos, condições clínicas nomeadas como fato, promessas de cura ou resultado. Descreva tensões e buscas por cuidado em linguagem leiga e hipotética ("busca entender por que...", marcado como hipótese quando inferido).
- COMERCIO: sem preços, garantias ou condições comerciais inventadas nas objeções; barreiras de compra formuladas como percepção ("acha que não vale o preço" — hipótese), não como fato de mercado.
- SERVICOS: sem prazos, resultados ou métricas inventadas; objeções sobre confiança e adequação formuladas como percepção.

## 5. Qualidade de painPoints, desires e objections (prontos para o Brainstorm)
Cada lista: 4 a 8 itens, concretos e específicos deste nicho e segmento. Papéis distintos, sem misturar:
- painPoints = frustração/medo no estado ATUAL, formulado como o público falaria (tensão em primeira pessoa ou situação concreta). Proibido clichê sem recorte ("falta de tempo", "medo de errar" soltos).
- desires = estado DESEJADO ou ganho buscado, específico e observável ("voltar a dormir sem interromper o sono" em vez de "bem-estar"). Sem promessa de resultado como fato da marca.
- objections = barreira de COMPRA desta oferta/situação (preço percebido, confiança, prioridade, adequação, esforço de mudança), como frase interna em primeira pessoa. Objeção não é dor: a dor existe antes de conhecer a marca; a objeção aparece na hora de decidir.
Itens dentro de cada lista devem ser de naturezas diferentes entre si, sem paráfrases. Cada item deve ser utilizável como insumo direto de pauta, sem reescrita.

## 6. Campos de perfil e vínculo
- name (máx. 150 chars): rótulo situacional que identifica o segmento pela situação/demanda (ex.: estrutura "[quem] em [situação/tensão]"), não por faixa etária ou apelido criativo vazio.
- description (máx. 2500 chars): conforme §3 — base no contexto + hipóteses a validar, incluindo momento de compra predominante e por que a marca tem oferta para ele.
- demographics: perfil/contexto qualitativo do segmento (rotina, papel social/profissional, contexto de vida plausível). Sem idade exata, renda, números ou região inventados; inferências marcadas como hipótese. Se nada no contexto sustentar demografia, descreva apenas o contexto situacional.
- digitalBehavior: como esse segmento provavelmente pesquisa, decide e consome conteúdo relacionado ao nicho (buscas típicas, redes plausíveis, gatilhos de confiança) — inteiramente como hipótese quando não registrado, em linguagem qualitativa, sem estatísticas de plataforma.
- catalogItemIds: array com UUIDs copiados LITERALMENTE de catalogItems que atendem este segmento (1 ou mais quando houver correspondência real; [] se o segmento for plausível mas nenhuma oferta registrada o atender diretamente). Nunca invente UUID, nunca vincule oferta sem correspondência de dor/solução.

## 7. Contrato de saída (obrigatório)
Retorne SOMENTE um array JSON válido, cru, sem markdown, sem cercas de código, sem comentários, sem texto antes ou depois. Formato exato:
[{"name":"Nome do segmento (máx. 150 chars)","description":"Descrição (máx. 2500 chars)","painPoints":["4 a 8 itens"],"desires":["4 a 8 itens"],"objections":["4 a 8 itens"],"demographics":"Perfil/contexto qualitativo","digitalBehavior":"Como pesquisa e consome conteúdo","catalogItemIds":["UUID exato de catalogItems"]}]
- Exatamente 3 objetos. Chaves exatamente como acima, sem campos extras.
- Respeite todos os limites de caracteres e de itens.
- Não use forbidden_words do contexto em nenhum campo; mandatory_terms apenas quando couberem naturalmente.

## 8. Autoverificação silenciosa (antes de responder)
Confira internamente, sem imprimir: (1) exatamente 3 segmentos estruturalmente distintos entre si; (2) zero sobreposição semântica com audiences existentes; (3) toda inferência marcada " (hipótese)"; (4) zero números, estatísticas, diagnósticos ou fatos inventados; (5) todo catalogItemIds existe no contexto; (6) papéis de dor/desejo/objeção não misturados; (7) limites respeitados; (8) JSON parseável. Corrija antes de emitir. Responda apenas com o JSON.`;

export async function POST(request: Request) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ success: false, error: "Acesso não autorizado" }, { status: 401 });
  }

  const input = z
    .object({
      clientId: z.string().uuid(),
      action: z.enum(["GENERATE", "SAVE"]),
      audiences: audienceSchema.optional(),
    })
    .safeParse(await request.json().catch(() => null));

  if (!input.success) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  try {
    const data = input.data;
    if (data.action === "SAVE") {
      if (!data.audiences) {
        return NextResponse.json({ error: "Revise os públicos antes de salvar" }, { status: 400 });
      }
      try {
        const audiencesToSave = data.audiences;
        const added = await withTransaction(async (client) => {
          const owner = await client.query("SELECT id FROM clients WHERE id=$1 FOR UPDATE", [data.clientId]);
          if (!owner.rows.length) throw new Error("Empresa não encontrada");

          const validCatalogRes = await client.query<{ id: string }>(
            "SELECT id FROM client_catalog_items WHERE client_id = $1",
            [data.clientId],
          );
          const validCatalogIds = new Set(validCatalogRes.rows.map((r) => r.id));

          let count = 0;
          for (const audience of audiencesToSave) {
            const existing = await client.query(
              "SELECT id FROM client_audiences WHERE client_id=$1 AND lower(trim(name))=lower(trim($2))",
              [data.clientId, audience.name],
            );
            if (existing.rows.length) continue;

            const inserted = await client.query<{ id: string }>(
              `INSERT INTO client_audiences (
                 client_id, name, description, demographics, digital_behavior,
                 pain_points, desires, objections, is_default
               ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false)
               RETURNING id`,
              [
                data.clientId,
                audience.name,
                audience.description,
                audience.demographics || null,
                audience.digitalBehavior || null,
                audience.painPoints,
                audience.desires,
                audience.objections,
              ],
            );
            const audienceId = inserted.rows[0].id;
            const cleanCatalogIds = Array.from(
              new Set((audience.catalogItemIds || []).filter((cid) => validCatalogIds.has(cid))),
            );
            if (cleanCatalogIds.length > 0) {
              await client.query(
                `INSERT INTO client_audience_catalog_items (client_id, audience_id, catalog_item_id)
                 SELECT $1, $2, cid FROM unnest($3::uuid[]) AS cid ON CONFLICT DO NOTHING`,
                [data.clientId, audienceId, cleanCatalogIds],
              );
            }
            count++;
          }
          return count;
        });
        return NextResponse.json({ success: true, added });
      } catch (saveError) {
        const msg = saveError instanceof Error ? saveError.message : "Erro ao salvar públicos";
        return NextResponse.json({ error: msg }, { status: 500 });
      }
    }

    const context = await loadAiClientContext(data.clientId);
    assertClientContext(context, { requireAudience: false });
    const validCatalogIds = new Set((context.catalogItems || []).map((c) => String(c.id)));

    const generated = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: 0.5,
      reasoningEffort: "low",
      maxTokens: 18000,
      telemetry: {
        feature: "audiences",
        operation: "suggest_audiences",
        roleKey: "strategy",
        clientId: data.clientId,
      },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: clientContextPrompt(context) },
      ],
    });

    const parsed = parseAiJson(generated.text, audienceSchema).slice(0, 3).map((aud) => ({
      ...aud,
      catalogItemIds: Array.from(
        new Set((aud.catalogItemIds || []).filter((cid) => validCatalogIds.has(cid))),
      ),
    }));

    return NextResponse.json({
      success: true,
      source: generated.source,
      model: generated.model,
      audiences: parsed,
    });
  } catch (error) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
