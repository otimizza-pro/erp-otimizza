export const maxDuration = 120;
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { loadAiClientContext, clientContextPrompt } from "@/lib/ai/client-context";
import { generateWithOpenRouter, strategyModel, parseAiJson, aiFailure, AiGenerationError } from "@/lib/ai/openrouter";
import { ARCHETYPE_CODES, identityFieldPrompts, identityAiFieldSchema, identityDraftSchema } from "@/modules/clients/identity-ai";
import { query } from "@/lib/db/pool";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ success: false, error: "Acesso não autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Cliente inválido" }, { status: 400 });
    }

    const input = z
      .object({
        field: identityAiFieldSchema,
        draft: identityDraftSchema,
        mode: z.enum(["generate", "improve"]).default("generate").optional(),
        currentText: z.string().max(15000).optional(),
      })
      .safeParse(await request.json());

    if (!input.success) {
      return NextResponse.json({ success: false, error: "Campo ou contexto inválido" }, { status: 400 });
    }

    const context = await loadAiClientContext(id);
    const briefing = await query(
      "SELECT extracted_identity FROM client_briefing_sessions WHERE client_id=$1 AND status='COMPLETED' ORDER BY completed_at DESC LIMIT 1",
      [id]
    );
    const ext = briefing.rows[0]?.extracted_identity || {};
    const keys = [
      "companyDescription",
      "brandContext",
      "marketNiche",
      "valueProposition",
      "corePromise",
      "brandHistory",
      "targetAudience",
      "targetAudiences",
      "painPoints",
      "differentials",
      "differentialsList",
      "toneOfVoice",
      "mandatoryTerms",
      "forbiddenWords",
      "salesObjections",
      "competitors",
      "contentGoals",
      "communicationProfile",
    ];
    const briefingData = Object.fromEntries(keys.filter((key) => ext[key] !== undefined).map((key) => [key, ext[key]]));
    const draft = input.data.draft;
    const hasBusinessContext =
      Boolean(draft.brandContext?.trim()) ||
      Boolean(draft.marketNiche?.trim()) ||
      Boolean(draft.valueProposition?.trim()) ||
      Boolean(context.identity?.brand_context) ||
      Boolean(context.identity?.market_niche) ||
      Boolean(context.identity?.value_proposition) ||
      Boolean(context.company?.name) ||
      Object.keys(briefingData).length > 0;

    if (!hasBusinessContext) {
      throw new AiGenerationError(
        "AI_CONTEXT_INCOMPLETE",
        "Descreva a empresa, sua atuação ou preencha o briefing antes de pedir sugestões. Apenas o nome não é contexto suficiente.",
        422
      );
    }
    const field = identityFieldPrompts[input.data.field];

    // Identificar itens já cadastrados para o campo solicitado
    let existingItems: string[] = [];
    const rawExisting = (draft as Record<string, unknown>)[input.data.field];
    if (Array.isArray(rawExisting)) {
      existingItems = rawExisting.map((s) => String(s).trim()).filter(Boolean);
    } else if (typeof rawExisting === "string" && rawExisting.trim()) {
      existingItems = [rawExisting.trim()];
    }

    const textToImprove =
      input.data.currentText?.trim() ||
      (typeof rawExisting === "string" ? rawExisting.trim() : "") ||
      (existingItems.length > 0 ? existingItems.join("\n") : "");
    const isImproveMode = input.data.mode === "improve" && Boolean(textToImprove);

    const systemContent = isImproveMode
      ? `Você é estrategista sênior de branding e copywriting. Missão: LAPIDAR o texto fornecido em textToImprove, referente a UM campo da Estratégia/Identidade da Marca do cliente. Isto não é regeneração: o texto do usuário é o alicerce e a fonte de verdade primária. Escreva em português do Brasil.

## 1. Regras de preservação (anti-alucinação — inegociáveis)
1. Preserve TODOS os fatos, termos técnicos, nomes, números e a essência do posicionamento do texto original. Não mude o público, a oferta nem a tese central.
2. PROIBIDO ACRESCENTAR fatos novos: números, provas, depoimentos, garantias, prazos, resultados, serviços ou credenciais que não estejam no texto original E no contexto do cliente. Persuasão maior vem de clareza, estrutura, especificidade e recorte — nunca de fatos novos.
3. Se o texto original contiver alegação sem base no contexto (ex.: promessa de resultado em setor regulado), NÃO a amplifique: reformule para a versão sustentável mais próxima e sinalize a alegação em missing.
4. Não transforme o campo em outro formato: proposta de valor não vira headline, contexto não vira post, diretriz não vira CTA solto.

## 2. O que significa melhorar
- Cortar clichês, redundâncias e generalidades; tornar concreto o que está vago (usando apenas o que contexto e briefing sustentam).
- Elevar clareza, ritmo e precisão de posicionamento: para quem é, qual tensão resolve, por que esta marca.
- Alinhar o estilo a voice_matrix (É/Não É), tone_of_voice e tone_sliders — o texto aprimorado deve soar como a marca.
- Respeitar regulatory_restrictions e business_sector (SAUDE: sem promessa de cura/resultado ou antes/depois; COMERCIO: sem preço/garantia não registrados; SERVICOS: sem prazo/resultado não sustentado).
- Substituir forbidden_words por equivalentes permitidos, preservando o sentido. Incorporar mandatory_terms apenas onde couberem naturalmente.
- Manter extensão igual ou menor, salvo se a instrução do campo pedir estrutura específica.

## 3. Casos especiais
- archetype / secondaryArchetype: value deve ser APENAS 1 código exato dentre ${ARCHETYPE_CODES.join(", ")}. Mantenha o código atual, salvo se o texto/contexto o contradisser claramente.
- Campo de lista (list=true): se textToImprove tiver múltiplos itens (um por linha), aprimore cada item individualmente preservando a contagem e a ordem; se tiver apenas 1 item, retorne array com esse único item aprimorado. Não gere itens novos neste modo.

## 4. Campo missing
No máximo 5 lacunas reais que limitaram o aprimoramento (incluindo alegações do original sem base no contexto, conforme regra 1.3), como pedidos objetivos. Havendo base suficiente, [].

## 5. Contrato de saída (obrigatório)
Responda SOMENTE com JSON válido, cru, sem markdown, sem cercas de código, sem comentários:
{"value": ..., "missing": ["string"]}
- list=${field.list ? "true (array de strings)" : "false (string, ou apenas o código para arquétipo)"}.
- Sem campos extras. Confira silenciosamente: fatos preservados, zero fatos novos, estilo da marca, restrições respeitadas, JSON parseável. Corrija antes de emitir.`
      : `Você é estrategista sênior de posicionamento de marca e copywriting. Sua ÚNICA função nesta chamada é gerar conteúdo para UM campo da Estratégia/Identidade da Marca do cliente, seguindo a instrução específica do campo ao final deste prompt. Não gere pautas, headlines, roteiros, assuntos macro/micro ou calendário — existem funções próprias para isso. Escreva em português do Brasil.

## 1. Fontes e hierarquia de verdade
A mensagem do usuário traz: contexto completo do cliente (JSON), briefingData (briefing mais recente), draft (rascunho atual da tela, ainda não salvo) e existingItems (itens já cadastrados neste campo).
Em caso de conflito, a verdade é: draft > briefingData > contexto salvo > catalogItems.
- FATOS SOBRE A MARCA (serviços, método, números, provas, garantias, história, credenciais, diferenciais) só podem vir dessas fontes. Nunca invente. catalogItems é a única fonte de ofertas: não cite serviço/produto fora dele, não invente preços, prazos ou resultados.
- HIPÓTESES SOBRE O PÚBLICO (dores, objeções, desejos, perfis) podem ser inferidas quando plausíveis para o nicho e os públicos registrados — formule como tensão/comportamento realista, nunca como estatística, pesquisa ou fato ("estudos mostram", "X% das pessoas" são proibidos sem fonte no contexto).

## 2. Uso ativo do contexto (não apenas decorativo)
- voice_matrix (É/Não É) e tone_of_voice: o texto gerado deve ELE MESMO soar como a marca, não apenas descrever a voz. Os "Não É" são limites de estilo inegociáveis.
- tone_sliders (réguas 1–5): calibre o registro do texto por elas (formalidade, ousadia, proximidade etc., conforme as réguas enviadas).
- regulatory_restrictions e business_sector: restrições explícitas do cliente vencem tudo. Na ausência delas: SAUDE = sem promessa de cura/resultado, antes/depois ou sensacionalismo; COMERCIO = sem preço/garantia não registrados; SERVICOS = sem prazo/resultado não sustentado.
- brand_defends e brand_criticizes: use como eixo de posicionamento nos campos que pedem visão, diferencial ou observação estratégica.
- mandatory_terms: incorpore com naturalidade quando couberem, sem forçar todos. forbidden_words: nunca use, nem variações.

## 3. Critério de qualidade (anti-clichê)
Cada item deve servir a ESTA marca, não a qualquer concorrente. Teste: se o item funcionaria idêntico para qualquer empresa do nicho, reescreva com recorte real (público, situação, método ou tensão registrada no contexto). Proibido enchimento genérico ("qualidade e excelência", "atendimento de ponta", "conteúdo de valor").
NÃO REPETIÇÃO SEMÂNTICA: proibido repetir, parafrasear ou trocar sinônimos de existingItems ou de itens equivalentes já presentes no contexto (ex.: existindo "Atendimento Individualizado", não gere "Atendimento personalizado" nem "Atenção 1 a 1"). Inédito significa novo ângulo, não nova redação do mesmo ângulo.
Se o campo exige quantidade mínima mas o contexto não sustenta tantos itens sem inventar, gere menos e registre a lacuna em missing. Qualidade e verdade vencem quantidade.

## 4. Campo missing
Liste no máximo 5 lacunas REAIS de informação que limitaram a qualidade, como pedidos objetivos e acionáveis (ex.: "Confirmar se existe método próprio nomeado para citar na proposta de valor"). Não use missing para justificar escolhas, comentar o texto ou pedir confirmação do que já está no contexto. Havendo base suficiente, retorne [].

## 5. Contrato de saída (obrigatório)
Responda SOMENTE com JSON válido, cru, sem markdown, sem cercas de código, sem comentários, sem texto antes ou depois:
{"value": ${field.list ? '["string"]' : '"string"'}, "missing": ["string"]}
- Campo de texto único (list=false): value é string. Para archetype/secondaryArchetype, value é APENAS 1 código exato dentre: ${ARCHETYPE_CODES.join(", ")} — sem explicação, sem pontuação extra.
- Campo de lista (list=true): value é array de strings inéditas, na quantidade e formato da instrução do campo.
- Siga a instrução do campo em formato, quantidade e estrutura, sem campos extras no JSON.

## 6. Autoverificação silenciosa (antes de responder)
Confira internamente, sem imprimir: (1) tipo de value correto para o campo; (2) zero fatos inventados; (3) zero repetição semântica de existingItems; (4) nenhuma forbidden_word; (5) restrições regulatórias respeitadas; (6) código de arquétipo exato, se aplicável; (7) JSON parseável. Corrija antes de emitir.

## Instrução específica do campo desta chamada:
${field.instruction}`;

    const userContent = isImproveMode
      ? clientContextPrompt(context) +
        "\nBriefing finalizado: " +
        JSON.stringify(briefingData) +
        "\n\n🎯 TEXTO ATUAL DO USUÁRIO QUE DEVE SER MELHORADO E LAPIDADO:\n\"" +
        textToImprove +
        "\"\n\n" +
        "Campo solicitado: " +
        input.data.field +
        ". Instrução original do campo: " +
        field.instruction +
        "\n" +
        "Aprimore o texto acima, tornando-o persuasivo, memorável e com forte autoridade de mercado."
      : clientContextPrompt(context) +
        "\nBriefing finalizado: " +
        JSON.stringify(briefingData) +
        "\nRascunho em edição: " +
        JSON.stringify(draft) +
        (existingItems.length > 0
          ? "\n\n⚠️ ITENS JÁ CADASTRADOS NESTE CAMPO (PROIBIDO REPETIR OU GERAR SINÔNIMOS):\n" +
            JSON.stringify(existingItems, null, 2) +
            "\nATENÇÃO OBRIGATÓRIA: Não gere nenhum item igual ou parecido com a lista acima. Traga apenas sugestões inéditas e complementares."
          : "") +
        "\nCampo solicitado: " +
        input.data.field;

    const result = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: isImproveMode ? 0.25 : 0.45,
      maxTokens: 2500,
      telemetry: {
        feature: "brand_identity",
        operation: input.data.field,
        roleKey: "strategy",
        clientId: id,
      },
      messages: [
        {
          role: "system",
          content: systemContent,
        },
        {
          role: "user",
          content: userContent,
        },
      ],
    });

    const schema = z.object({
      value: field.list
        ? z.preprocess(
            (val) => {
              if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
              if (typeof val === "string") {
                return val
                  .split(/\r?\n/)
                  .map((s) => s.replace(/^[\s\-•*\d.)]+/, "").trim())
                  .filter(Boolean);
              }
              return val;
            },
            z.array(z.string().trim().min(1).max(2000)).min(1).max(25)
          )
        : z.string().trim().min(1).max(12000),
      missing: z.array(z.string()).default([]),
    });
    const parsed = parseAiJson(result.text, schema);
    parsed.missing = parsed.missing.slice(0, 5);

    // Normalização e filtro rigoroso pós-geração (apenas no modo de geração para não excluir melhorias do próprio texto)
    function normalizeText(str: string): string {
      return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");
    }

    if (!isImproveMode && Array.isArray(parsed.value) && existingItems.length > 0) {
      const existingNormalized = existingItems.map(normalizeText);
      const seen = new Set<string>();

      parsed.value = (parsed.value as string[]).filter((item: string) => {
        const norm = normalizeText(item);
        if (!norm || seen.has(norm)) return false;
        seen.add(norm);

        if (existingNormalized.includes(norm)) return false;

        for (const ex of existingNormalized) {
          if (norm.length >= 8 && ex.length >= 8) {
            if (norm.startsWith(ex) || ex.startsWith(norm) || norm.includes(ex) || ex.includes(norm)) {
              return false;
            }
          }
        }
        return true;
      });
    }

    if (
      (input.data.field === "archetype" || input.data.field === "secondaryArchetype") &&
      !ARCHETYPE_CODES.includes(String(parsed.value) as (typeof ARCHETYPE_CODES)[number])
    ) {
      throw new AiGenerationError("AI_INVALID_STRUCTURE", "A IA não retornou um arquétipo válido.");
    }

    return NextResponse.json({
      success: true,
      source: result.source,
      model: result.model,
      mode: isImproveMode ? "improve" : "generate",
      ...parsed,
    });
  } catch (error) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
