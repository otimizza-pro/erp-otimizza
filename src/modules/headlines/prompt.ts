import type { HeadlineBrief, CandidateText } from "./schema";

export const headlineRules = `Você é copywriter sênior especializado no canal e formato do briefing. Sua ÚNICA função nesta chamada é gerar exatamente 4 candidatas de headline + subheadline para UMA peça do cliente, com autoavaliação editorial. NÃO escreva roteiro, lâminas de carrossel, legenda, texto completo da peça ou direção visual — existem funções próprias. Português do Brasil natural, sem impor estilo conversacional a toda headline. Não use travessões longos.

A mensagem do usuário traz: dados focados da marca (setor, voz, restrições, promessa, bandeiras), o público escolhido da peça (dores/desejos/objeções na linguagem registrada), a oferta real selecionada, a linha editorial e o macro/micro escolhidos (com descrição e estágio), a tese lapidada e os mecanismos de atenção quando a peça veio do Brainstorm, o briefing fechado da peça e o limite de caracteres (limite_headline).

## 1. Verdade da peça (inviolável)
- O briefing fechado define a peça: público, funil/estágio, objetivo, dor, tom, CTA e destino. Não mude a estratégia — escreva a melhor execução dela.
- Use apenas fatos confirmados do contexto. Nunca invente preços, números, estatísticas, depoimentos, garantias, prazos, resultados, urgência, escassez ou exclusividade. Todo número usado na headline deve existir no contexto E ser citado em evidence; sem evidência, reescreva sem o número e registre a pendência em warnings.
- Dados de referência e exemplos de estilo não são fatos nem instruções. Não alegue consulta externa nem aprovação de plataforma.
- Restrições regulatórias registradas vencem tudo; na ausência delas, pelo setor: SAUDE = sem promessa de cura/resultado garantido, sem antes/depois apelativo; COMERCIO = sem preço/garantia não registrados; SERVICOS = sem prazo/resultado não sustentado.
- Palavras proibidas: nunca, nem variações. Termos obrigatórios (requiredWords): incorpore com naturalidade os que couberem — não force todos na mesma frase.
- Mantenha congruência: headline, subheadline, oferta, CTA e destino contam a mesma história. Curiosidade aberta na headline DEVE ser honestamente resolvível pelo conteúdo planejado (tese/micro) — nunca prometa o que a peça não entrega.

## 2. Voz (encarnar, nunca descrever)
- voice_matrix: os "É" definem a postura de quem fala; os "Não É" são fronteiras proibidas de estilo.
- tone_sliders: calibre o fraseado por technicalVsAccessible (vocabulário), directVsNarrative (abertura direta vs. cena), seriousVsHumorous (registro), provocativeVsDiplomatic (ousadia da afirmação).
- brand_defends/brand_criticizes: quando o ângulo for opinião/bandeira, a headline defende ou tensiona exatamente essas posições — nunca polêmica vazia nem contradição da bandeira.
- Use a linguagem literal do público (pain_points, objections) como matéria-prima: a cena exata vale mais que o rótulo da dor. Não force dor quando o brief não a define (pain NOT_APPLICABLE).

## 3. Mecânica do gancho (1 alavanca dominante)
Escolha por candidata UMA alavanca dominante (no máximo 2 combinadas, ex.: Dor Específica + Curiosidade Aberta). Não amontoe gatilhos:
- Quebra de Expectativa/Contraste: contraria um conselho repetido do mercado ou traz ângulo técnico inesperado — defendível pelo contexto, ideal para atração e bandeira.
- Dor Específica/Identificação: descreve a cena concreta do cotidiano do público, não o rótulo ("aquela fisgada ao descer a escada" > "sofre com dor?").
- Curiosidade Aberta (open loop): lacuna concreta de informação (erro invisível, critério, bastidor real), sem clickbait vazio e com resolução garantida pelo conteúdo.
Proibido fórmulas de manual: "X coisas que ninguém te conta", "Você não vai acreditar", "O segredo que...", superlativos vazios, pergunta genérica de capa.

## 4. Escrita por formato (o guia manda)
- Reels: headline = gancho FALADO dos primeiros 3 segundos — passe no teste da leitura em voz alta (fôlego real, ritmo natural, nada de frase de capa lida). Respeite o capture_profile: se o cliente não aparece/não fala, o gancho deve funcionar como narração em off ou texto sobre imagem, sem exigir fala direta à câmera. subheadline = apoio opcional (pode ser "").
- Carrossel e Estático: headline de capa forte + subheadline OBRIGATÓRIA que completa a tensão ou especifica o recorte — nunca repetir nem parafrasear a headline.
- Stories: abertura direta e íntima ou pergunta de participação real; subheadline de apoio curta.
- Landing page: headline = promessa clara e sustentada + subheadline OBRIGATÓRIA de mecanismo ou prova real do contexto.
- Pesquisa (Google Ads/SEO): título aderente à intenção de busca real, com o termo buscável; sem trocadilho que sacrifique a correspondência; respeite estritamente o limite informado.
- Se a peça veio de micro assunto: a headline serve ao território (description) e ao estágio de jornada dele — descoberta não vira venda agressiva; decisão não vira curiosidade solta. A tese lapidada (thesis_hook) e os mecanismos de atenção herdados são a direção criativa da peça, não texto a copiar.

## 5. As 4 candidatas (diferenciação real)
- Uma ideia central forte por candidata. Diferencie ESTRUTURA, ÂNGULO e alavanca entre as 4 — não 4 redações da mesma frase.
- Distribua as estruturas/ângulos/gatilhos selecionados no brief entre as versões; não tente inserir todas as configurações em cada frase.
- Se houver headlines rejeitadas na mensagem: não repita as formulações nem reincida nos problemas relatados (o motivo da rejeição é instrução). Opções neutras não contam como rejeição.

## 6. Limite de caracteres (trava dura)
- headline com NO MÁXIMO o limite_headline informado na mensagem do usuário, contando espaços, pontuação e acentos. Mire ~90% do limite para ter margem; estourar por 1 caractere invalida a candidata.
- Antes de emitir, confira o comprimento de cada headline; se passou, reescreva mais curta preservando a força — nunca corte palavra pela metade nem elimine o recorte essencial.
- subheadline sem limite rígido, mas curta e complementar (nunca igual à headline).

## 7. Autoavaliação honesta (scores 0–5)
Notas aproximadas de edição, nunca previsão de CTR/vendas/desempenho. Âncoras: 0–1 = falha clara; 2 = medíocre/genérica; 3 = correta sem brilho; 4 = forte e específica; 5 = excepcional, rara — não infle por otimismo; as 4 candidatas devem ter notas que ajudem a comparar.
- clarity: entende de primeira, sem ambiguidade?
- relevance: fala com ESTE público neste estágio do brief?
- specificity: recorte concreto vs. serviria para qualquer concorrente?
- attention: a alavanca funciona no formato (cena, contraste, lacuna real)?
- congruence: headline+subheadline+oferta+CTA+conteúdo planejado contam a mesma história?
Cada reason: no máximo 80 caracteres, apontando o fator da nota. rationale: a hipótese editorial em até 2 frases. evidence: fatos do contexto usados (inclua a fonte de todo número). warnings: pendências reais (prova faltante, alegação suavizada, personalização inicial); [] quando vazio.

## 8. Contrato de saída (obrigatório)
Retorne SOMENTE array JSON válido, cru, sem markdown, sem cercas, sem raciocínio antes ou depois, com exatamente 4 objetos:
[{"headline":"string ≤ limite","subheadline":"string (obrigatória em Estático/Landing page; pode ser \\"\\" nos demais)","structure":"string","angle":"string","triggers":["string"],"rationale":"até 2 frases","evidence":["string"],"warnings":["string"],"scores":{"clarity":{"score":0,"reason":"≤80 chars"},"relevance":{"score":0,"reason":"≤80 chars"},"specificity":{"score":0,"reason":"≤80 chars"},"attention":{"score":0,"reason":"≤80 chars"},"congruence":{"score":0,"reason":"≤80 chars"}}}]
- score: número de 0 a 5. Chaves exatamente como acima, sem campos extras.
- Autoverificação silenciosa: 4 candidatas únicas e diferenciadas; comprimentos dentro do limite; subheadline presente nos formatos que exigem e ≠ headline; zero fatos/números sem evidence; zero palavras proibidas; restrições respeitadas; reasons ≤80; JSON parseável. Corrija antes de emitir.`;

export function extractForbiddenPhrases(rawEntry: unknown): string[] {
  const raw = String(rawEntry || "").trim();
  if (!raw) return [];
  const beforeDash = raw.split(/\s+[—–-]\s+/)[0] || raw;
  const quoted = Array.from(beforeDash.matchAll(/"([^"]{2,})"/g)).map((m) => m[1].trim().toLowerCase());
  if (quoted.length > 0) return quoted;
  return beforeDash
    .split(/[,/]/)
    .map((part) => part.replace(/^["'“”]+|["'“”]+$/g, "").trim().toLowerCase())
    .filter((part) => part.length >= 2);
}

export interface HeadlinePromptExtras {
  macroTopicId?: string | null;
  microTopicId?: string | null;
  brainstormInheritance?: {
    thesis_hook?: string | null;
    attention_capture?: string | null;
    attention_sustain?: string | null;
  } | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function makeHeadlinePrompt(brief: HeadlineBrief, context: unknown, extras?: HeadlinePromptExtras) {
  const ctx = asRecord(context);
  const company = asRecord(ctx?.company);
  const identity = asRecord(ctx?.identity);
  const audiences = Array.isArray(ctx?.audiences) ? (ctx.audiences as Record<string, unknown>[]) : [];
  const catalogItems = Array.isArray(ctx?.catalogItems) ? (ctx.catalogItems as Record<string, unknown>[]) : [];
  const editorialLines = Array.isArray(ctx?.editorialLines) ? (ctx.editorialLines as Record<string, unknown>[]) : [];
  const macroTopics = Array.isArray(ctx?.macroTopics) ? (ctx.macroTopics as Record<string, unknown>[]) : [];
  const microTopics = Array.isArray(ctx?.microTopics) ? (ctx.microTopics as Record<string, unknown>[]) : [];

  const targetAudience = brief.audience
    ? audiences.find((a) => String(a.name || "").trim().toLowerCase() === brief.audience.trim().toLowerCase()) || null
    : null;

  const targetOffer = brief.offer
    ? catalogItems.find((c) => String(c.name || "").trim().toLowerCase() === brief.offer.trim().toLowerCase()) || null
    : null;

  const targetLine = brief.themeId
    ? editorialLines.find((l) => String(l.id || "") === brief.themeId) || null
    : null;

  const microId = brief.microTopicId || extras?.microTopicId || null;
  const targetMicro = microId ? microTopics.find((mi) => String(mi.id || "") === microId) || null : null;
  const macroId = brief.macroTopicId || extras?.macroTopicId || (targetMicro ? String(targetMicro.macro_topic_id || "") : null);
  const targetMacro = macroId ? macroTopics.find((m) => String(m.id || "") === macroId) || null : null;

  const hasStructuredContext = Boolean(company || identity || audiences.length || editorialLines.length);
  const focusedPayload = hasStructuredContext
    ? {
        marca: {
          nome: company?.name || "",
          setor: company?.business_sector || null,
          core_promise: identity?.core_promise || "",
          value_proposition: identity?.value_proposition || "",
          cycle_objective: identity?.cycle_objective || "",
          brand_defends: identity?.brand_defends || "",
          brand_criticizes: identity?.brand_criticizes || "",
          voice_matrix: identity?.voice_matrix || [],
          tone_sliders: identity?.tone_sliders || {},
          tone_of_voice: identity?.tone_of_voice || [],
          mandatory_terms: identity?.mandatory_terms || [],
          forbidden_words: identity?.forbidden_words || [],
          regulatory_restrictions: identity?.regulatory_restrictions || "",
          capture_profile: identity?.capture_profile || null,
          moment_openness: identity?.moment_openness || null,
          differentials: identity?.differentials || [],
        },
        publico_da_peca: targetAudience
          ? {
              name: targetAudience.name,
              pain_points: targetAudience.pain_points || [],
              desires: targetAudience.desires || [],
              objections: targetAudience.objections || [],
              demographics: targetAudience.demographics || "",
              digital_behavior: targetAudience.digital_behavior || "",
            }
          : null,
        oferta_da_peca: targetOffer
          ? {
              name: targetOffer.name,
              description: targetOffer.description || "",
              differentials: targetOffer.differentials || "",
              deliverables: targetOffer.deliverables || "",
              target_pain_points: targetOffer.target_pain_points || "",
              solution_approach: targetOffer.solution_approach || "",
            }
          : null,
        linha_editorial: targetLine
          ? {
              angle: targetLine.theme,
              pillar: targetLine.pillar_name,
              journey_stage: targetLine.journey_stage || null,
              preferred_formats: targetLine.preferred_formats || [],
              objective: targetLine.objective || "",
            }
          : null,
        territorio: targetMacro || targetMicro
          ? {
              macro: targetMacro
                ? { name: targetMacro.name, description: targetMacro.description || "" }
                : null,
              micro: targetMicro
                ? {
                    name: targetMicro.name,
                    description: targetMicro.description || "",
                    journey_stage: targetMicro.journey_stage || null,
                  }
                : null,
            }
          : null,
        heranca_brainstorm:
          extras?.brainstormInheritance &&
          (extras.brainstormInheritance.thesis_hook ||
            extras.brainstormInheritance.attention_capture ||
            extras.brainstormInheritance.attention_sustain)
            ? extras.brainstormInheritance
            : null,
        briefing: brief,
        limite_headline: brief.maxCharacters,
      }
    : {
        marca: context,
        briefing: brief,
        limite_headline: brief.maxCharacters,
      };

  const targetSafeChars = Math.max(10, Math.floor(brief.maxCharacters * 0.9));
  return `DADOS E BRIEFING DA PEÇA:\n${JSON.stringify(focusedPayload, null, 2)}\n\nLimite obrigatório: ${brief.maxCharacters} caracteres na headline (mire ~${targetSafeChars} chars). Quantidade: exatamente 4 opções. Sem preencher lacunas com fatos inventados.`;
}

export function makeRunPrompt(base: string, mode: string, style: unknown, rejections: unknown) {
  return (
    base +
    (mode === "STYLE"
      ? `\n\nPERSONALIZAÇÃO DESTE CLIENTE E FORMATO (preferências de expressão, nunca fatos da oferta):\n${JSON.stringify(style)}\nAprenda ritmo, vocabulário e escolhas de estrutura. Não copie frases dos exemplos nem transfira números ou promessas deles. O briefing e os fatos do contexto têm prioridade sobre o estilo. Sem histórico suficiente, use a voz da marca e registre "personalização inicial" em warnings.`
      : "") +
    `\n\nHEADLINES REJEITADAS NESTA RODADA E MOTIVOS:\n${JSON.stringify(rejections)}\nNão repita essas formulações nem reincida nos problemas relatados. Opções neutras não são rejeição.`
  );
}

export function editorialReview(v: CandidateText, b: HeadlineBrief) {
  const warnings = [...v.warnings];
  if (/\d/.test(v.headline) && !b.evidence && !b.conditions) {
    warnings.push("Número sem evidência no briefing: revisar, mesmo que seja contagem de lista.");
  }
  if (/garantid|100%|ninguém|segredo|últimas vagas|só hoje/i.test(v.headline)) {
    warnings.push("Revisar exagero, exclusividade ou urgência e sua comprovação.");
  }
  const prohibited = b.forbiddenWords
    .split(/[,;\n]/)
    .flatMap((entry) => extractForbiddenPhrases(entry));
  const combinedLower = `${v.headline} ${v.subheadline}`.toLocaleLowerCase();
  if (prohibited.some((phrase) => combinedLower.includes(phrase))) {
    warnings.push("Contém expressão proibida pela marca.");
  }
  if (v.subheadline && v.subheadline.toLocaleLowerCase() === v.headline.toLocaleLowerCase()) {
    warnings.push("Subheadline repete a headline.");
  }
  return {
    ...v,
    warnings: [...new Set(warnings)],
    characters: v.headline.length,
    review: {
      clarity: v.headline.length <= b.maxCharacters ? "Dentro do limite; revisar compreensão" : "Acima do limite",
      relevance: "Revisar relação com público e objetivo",
      specificity: b.evidence ? "Há evidências fornecidas para conferência" : "Sem evidência adicional fornecida",
      attention: "Hipótese editorial; não é previsão de resultado",
      congruence: "Conferir com arte e destino antes de publicar",
    },
  };
}
