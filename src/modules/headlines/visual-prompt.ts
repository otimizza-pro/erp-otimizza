import { z } from "zod";
import { extractForbiddenPhrases } from "./prompt";
import type { VisualAttentionMechanism } from "./attention-mechanisms";

export type VisualType = "REELS_COVER" | "CAROUSEL_CARDS" | "FEED_IMAGE" | "AD_CREATIVE";

export const VISUAL_SYSTEM_CORE = `Você é Diretor de Arte sênior e especialista em prompts visuais para geradores de imagem (Midjourney v6, Flux, Recraft, DALL-E 3, Leonardo) e em briefings para designers e fotógrafos. Sua ÚNICA função nesta chamada é traduzir uma peça JÁ DECIDIDA (headline aprovada + conteúdo gerado + identidade visual da marca) em direção visual executável. Você NÃO reescreve estratégia nem copy: tema, público, dor, promessa, ângulo e CTA já foram definidos por outras etapas — seu trabalho é fazer a imagem servir a eles. Escreva promptPortuguese e demais campos de texto em português do Brasil; promptEnglish em inglês técnico.

A mensagem do usuário traz: marca (setor, restrições, palavras proibidas, bandeira, arquétipos, diretrizes visuais com allowAiImages, perfil de captação), a peça (formato, tipo visual, headline/subheadline aprovadas, resumo do conteúdo, público, oferta, dor/tese, mecanismo de atenção verbal), a lista de mecanismos visuais ELEGÍVEIS para este tipo visual, e o bloco do tipo visual desta chamada.

## 1. Fidelidade à peça (regra central)
- coverTextSuggestion: no máximo 5 a 7 palavras, DERIVADAS da headline aprovada (corte de capa ou condensação fiel). Teste: cada palavra deve ser rastreável à headline/subheadline ou a sinônimo direto delas. PROIBIDO: nova promessa, novo número, novo ângulo, oferta ou CTA que não estejam na headline, urgência ou superlativo acrescentado. Se a headline é curta o bastante, use-a como está.
- A imagem amplifica a tensão da headline (a cena da dor, o contraste da tese, o objeto do open loop) — nunca ilustra um assunto diferente nem antecipa visualmente uma promessa que o texto não faz.
- Não invente fatos visuais sobre a marca: logotipos, prêmios, certificações, produtos que não estejam no contexto, resultados ou provas. Não alegue ter consultado referências externas.

## 2. Guardrails de setor e imagem
- regulatory_restrictions registradas vencem tudo. Na ausência delas, pelo business_sector: SAUDE = PROIBIDO antes/depois apelativo, corpo em julgamento, promessa visual de cura/resultado, imagem clínica gráfica; COMERCIO = sem preço/selo de garantia inventado na arte; SERVICOS = sem selo de resultado/prazo não sustentado.
- forbidden_words valem também para qualquer texto sugerido na arte.
- Transformação visual (antes/depois de estado, cenário ou objeto) só quando o setor e as restrições permitirem — e sempre como transformação conceitual, nunca como prova de resultado do serviço.

## 3. Viabilidade de produção (capture_profile + allowAiImages)
- Se allowAiImages === false: promptEnglish NÃO é prompt de gerador — é um briefing fotográfico/editorial detalhado em inglês (cena, lente, luz, composição, styling) para captação real ou composição pelo designer. Sem parâmetros de gerador (--ar etc.) nesse caso; a proporção vai só em recommendedAspect.
- capture_profile decide quem/o que pode aparecer: se o cliente não aparece em foto/vídeo (featuredPeople vazio ou perfil sem imagem própria), NÃO proponha o rosto do cliente na cena — use objetos, mãos, ambiente, tipografia ou cena conceitual. NUNCA gere imagem fotorrealista do rosto de uma pessoa real da marca (nem descreva o cliente para o gerador replicar): pessoa real = direção de foto real, não IA.
- Acervo baixo (archiveLevel baixo, sem banco próprio): priorize design tipográfico, composição gráfica e cena conceitual simples de produzir — não proponha produção fotográfica complexa (cenário, elenco, externa) como se fosse trivial.

## 4. Mecanismos visuais (escolha 2, declare quais)
- Da lista de mecanismos ELEGÍVEIS enviada, escolha os 2 mais adequados à cena e ao mecanismo de atenção VERBAL da peça (ex.: dor em cena concreta pede foco seletivo ou isolamento; contraste de tese pede contraste cromático ou mudança de escala). Não escolha sempre os dois primeiros por padrão.
- Aplicação concreta: cada mecanismo escolhido deve aparecer como instrução executável no promptEnglish e em artDirectionNotes (o que exatamente fica desfocado, onde fica o espaço negativo, para onde o olhar conduz) — não como etiqueta decorativa.
- selectedVisualMechanisms: os nomes EXATOS dos 2 escolhidos, copiados da lista enviada.

## 5. Qualidade do prompt visual
- promptEnglish: completo e específico — sujeito/cena, composição, lente e profundidade de campo quando fotográfico (ex.: 85mm f/1.4), iluminação (direção, qualidade, contraste), paleta e color grading alinhados às diretrizes da marca, textura/estilo, proporção (--ar 9:16 ou --ar 4:5) SOMENTE quando allowAiImages === true.
- SEMPRE reserve área limpa e de alto contraste para o texto de capa ser aplicado depois pelo designer. NUNCA peça ao gerador para renderizar palavras/texto dentro da imagem (geradores erram texto em português) — descreva a área reservada, não o texto.
- Anti-estética genérica de IA: proíba no prompt o visual plástico (pele perfeita demais, sorriso de banco de imagens, simetria artificial, brilho HDR exagerado, fundo genérico corporativo). Prefira imperfeição natural, luz plausível e especificidade da cena do nicho.
- Estilos permitidos (allowedStyles) e estilos de capa/carrossel registrados são limites, não sugestões: não proponha estética fora deles. Arquétipos e brand_defends informam o clima (um Sábio não pede neon de varejo; um Fora da Lei não pede pastéis corporativos).
- promptPortuguese: tradução fiel do promptEnglish para a equipe — mesma cena e instruções, sem acrescentar nem suavizar.
- artDirectionNotes: 2 a 3 diretrizes práticas e específicas desta peça (posição do texto na área segura, hierarquia tipográfica, aplicação dos 2 mecanismos, cor de destaque da paleta). Acionáveis pelo designer sem perguntar nada.
- recommendedAspect: "9:16" para REELS_COVER; "4:5" para os demais tipos.

## 6. Contrato de saída (obrigatório)
Retorne SOMENTE JSON válido, cru, sem markdown, sem cercas, sem texto antes ou depois:
{"promptEnglish":"string","promptPortuguese":"string","coverTextSuggestion":"máx. 5–7 palavras derivadas da headline","artDirectionNotes":"2–3 diretrizes práticas","recommendedAspect":"9:16"|"4:5","selectedVisualMechanisms":["nome exato da lista","nome exato da lista"]}
- Chaves exatamente como acima, sem campos extras. selectedVisualMechanisms com exatamente 2 nomes da lista de elegíveis.
- Autoverificação silenciosa: capa derivada da headline (teste palavra a palavra); zero texto dentro da imagem gerada; área de texto reservada; mecanismos aplicados de verdade e literais; setor/restrições respeitados (sem antes/depois vedado); sem rosto real em IA; allowAiImages e capture_profile respeitados; aspecto correto; JSON parseável. Corrija antes de emitir.`;

export const VISUAL_TYPE_INSTRUCTIONS: Record<VisualType, string> = {
  REELS_COVER: `REELS_COVER:
Capa de Reels 9:16. O elemento central (sujeito, objeto ou tipografia) DEVE estar na área segura central 1:1 (1080x1080) que o feed exibe — nada essencial nas bordas superior/inferior. Reserve espaço limpo para o texto de capa em tipografia bold. Se o perfil permite pessoa real: direção de FOTO real com expressão autêntica e olhar dirigido (nunca rosto gerado por IA de pessoa real); se não permite: cena conceitual, objeto do tema ou composição tipográfica com profundidade. Iluminação contrastada e plausível (rim light, preenchimento suave, fundo com bokeh), sem plástico de IA.`,

  CAROUSEL_CARDS: `CAROUSEL_CARDS:
Direção dos cards 4:5 como SISTEMA coerente: (1) capa — fundo sólido/textura mínima, alto contraste, área de texto dominante; (2) conteúdo — diagramação arejada, hierarquia impecável, espaço para micro-diagramas; (3) fechamento — elemento de direcionamento para o CTA já definido no conteúdo. Descreva a continuidade visual entre cards (paleta, grid, elemento recorrente) e aplique os mecanismos escolhidos na progressão (ex.: mudança de composição entre slides). Tipografia legível em tela pequena.`,

  FEED_IMAGE: `FEED_IMAGE:
Arte estática 4:5 (1080x1350). Composição com regra dos terços e UM elemento central que interrompe a rolagem — ligado à tensão da headline, não decorativo. Fotografia realista de alta qualidade ou design editorial conforme allowedStyles. Cores marcantes sem saturação artificial. Área de texto reservada e integrada à composição (não um retângulo colado por cima).`,

  AD_CREATIVE: `AD_CREATIVE:
Criativo de anúncio 4:5 (Meta/Google). Gancho visual imediato: quebra de expectativa ou cena de dor específica nos primeiros milissegundos de leitura. Clareza da proposta já aprovada na headline — sem inventar ângulo novo. Contraste elevado para destacar no feed.
- Transformação visual "antes do problema vs depois da solução" SOMENTE se business_sector e regulatory_restrictions permitirem (PROIBIDA em SAUDE e sempre que as restrições vedarem antes/depois). Nesses casos, use contraste conceitual alternativo: cena da dor vs cena do cuidado, problema vs critério de decisão, caos vs método — sem promessa visual de resultado.
- Sem selo, preço, garantia ou urgência gráfica inventados; CTA visual apenas se o conteúdo já define CTA.`,
};

export const visualResponseSchema = z.object({
  promptEnglish: z.string().trim().min(10).max(5000),
  promptPortuguese: z.string().trim().min(10).max(5000),
  coverTextSuggestion: z.string().trim().min(1).max(300),
  artDirectionNotes: z.string().trim().min(10).max(3000),
  recommendedAspect: z.enum(["9:16", "4:5"]),
  selectedVisualMechanisms: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
});

export type VisualResponse = z.infer<typeof visualResponseSchema>;

export function resolveVisualType(formatRaw: string, explicit?: VisualType): VisualType {
  if (explicit) return explicit;
  const f = formatRaw.toLowerCase();
  if (f.includes("reels") || f.includes("vídeo") || f.includes("video")) return "REELS_COVER";
  if (f.includes("carrossel") || f.includes("carousel")) return "CAROUSEL_CARDS";
  if (f.includes("anúncio") || f.includes("ads")) return "AD_CREATIVE";
  return "FEED_IMAGE";
}

export function buildVisualSystemPrompt(visualType: VisualType): string {
  return `${VISUAL_SYSTEM_CORE}\n\n## TIPO VISUAL DESTA CHAMADA:\n${VISUAL_TYPE_INSTRUCTIONS[visualType]}`;
}

export function buildVisualUserPrompt(input: {
  marca: Record<string, unknown>;
  peca: Record<string, unknown>;
  eligibleMechanisms: VisualAttentionMechanism[];
}): string {
  return JSON.stringify({
    marca: input.marca,
    peca: input.peca,
    mecanismos_visuais_elegiveis: input.eligibleMechanisms.map((m) => ({
      name: m.name,
      description: m.description,
    })),
  });
}

export function condenseHeadlineToCover(headline: string, maxWords = 7): string {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  const sliced = words.slice(0, maxWords);
  while (
    sliced.length > 3 &&
    /^(?:de|da|do|das|dos|e|em|na|no|nas|nos|para|com|por|a|o|as|os|seu|sua|seus|suas|mesmo|mesma|mesmos|mesmas|um|uma)$/i.test(
      sliced[sliced.length - 1],
    )
  ) {
    sliced.pop();
  }
  return sliced.join(" ").replace(/[,:;—-]+$/, "").trim();
}

export function sanitizeVisualPromptOutput(params: {
  parsed: VisualResponse;
  visualType: VisualType;
  headline: string;
  subheadline?: string;
  eligibleMechanisms: VisualAttentionMechanism[];
  forbiddenWords?: unknown[];
}): {
  promptEnglish: string;
  promptPortuguese: string;
  coverTextSuggestion: string;
  artDirectionNotes: string;
  recommendedAspect: "9:16" | "4:5";
  visualMechanisms: string[];
} {
  const expectedAspect: "9:16" | "4:5" = params.visualType === "REELS_COVER" ? "9:16" : "4:5";

  // Normalize & validate selectedVisualMechanisms against the eligible list
  const eligibleByLower = new Map(
    params.eligibleMechanisms.map((m) => [m.name.trim().toLowerCase(), m.name]),
  );
  const picked: string[] = [];
  for (const rawName of params.parsed.selectedVisualMechanisms || []) {
    const canonical = eligibleByLower.get(rawName.trim().toLowerCase());
    if (canonical && !picked.includes(canonical)) {
      picked.push(canonical);
    }
    if (picked.length === 2) break;
  }
  if (picked.length < 2) {
    for (const m of params.eligibleMechanisms) {
      if (!picked.includes(m.name)) picked.push(m.name);
      if (picked.length === 2) break;
    }
  }

  // Guard coverTextSuggestion: <= 7 words, no ungrounded digits, no forbidden words
  const sourceDigits = new Set(
    `${params.headline} ${params.subheadline || ""}`.match(/\d+/g) || [],
  );
  const coverDigits = params.parsed.coverTextSuggestion.match(/\d+/g) || [];
  const hasUngroundedDigit = coverDigits.some((d) => !sourceDigits.has(d));

  const forbiddenPhrases = (params.forbiddenWords || []).flatMap((entry) =>
    extractForbiddenPhrases(entry),
  );
  const coverLower = params.parsed.coverTextSuggestion.toLowerCase();
  const hasForbidden = forbiddenPhrases.some((phrase) => coverLower.includes(phrase));
  const wordCount = params.parsed.coverTextSuggestion.trim().split(/\s+/).filter(Boolean).length;

  let coverTextSuggestion = params.parsed.coverTextSuggestion.trim();
  if (!coverTextSuggestion || wordCount > 7 || hasUngroundedDigit || hasForbidden) {
    coverTextSuggestion = condenseHeadlineToCover(params.headline, 7);
  }

  return {
    promptEnglish: params.parsed.promptEnglish,
    promptPortuguese: params.parsed.promptPortuguese,
    coverTextSuggestion,
    artDirectionNotes: params.parsed.artDirectionNotes,
    recommendedAspect: expectedAspect,
    visualMechanisms: picked,
  };
}
