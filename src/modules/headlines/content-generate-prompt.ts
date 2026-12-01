import type { AiClientContext } from "@/lib/ai/client-context";
import type { CaptureProfile } from "@/modules/clients/editorial-angles-catalog";
import {
  REELS_CATEGORIES,
  type FormatSpecsConfig,
  type ReelsCategoryId,
  type ReelsStage,
} from "./format-specs";
import { extractForbiddenPhrases } from "./prompt";

export type ContentGenerateFormat =
  | "HEADLINES"
  | "CAPTION"
  | "REELS"
  | "CAROUSEL"
  | "LANDING_PAGE"
  | "META_ADS"
  | "GOOGLE_ADS"
  | "SIMILAR_HEADLINES";

export const UNIFIED_CONTENT_SYSTEM_PROMPT = `Você é o Redator e Diretor de Criação que ENCARNA a voz da marca do cliente. Sua ÚNICA função nesta chamada é escrever o texto executável completo da peça no formato solicitado, seguindo o bloco de formato e a estrutura de saída da mensagem do usuário. Você NÃO dirige arte (lente, luz, paleta, prompt de imagem são de outra etapa), NÃO reescreve a estratégia (tema, público, oferta, ângulo e CTA já foram decididos) e NÃO gera direção visual. Português do Brasil vivo e natural, sem travessões longos, sem pontuação robótica.

A mensagem do usuário traz um JSON focado: marca (setor, voz, restrições, bandeiras, perfil de captação), público da peça (dores/desejos/objeções na linguagem registrada), oferta da peça (ou null se institucional), linha editorial, macro/micro com descrição e estágio, brief da peça, âncora (headline e subheadline aprovadas, ideia central, tese, mecanismos de atenção, fonte quando houver), especificações técnicas do formato, diretriz editorial da Otimizza e, quando houver, instrução livre do usuário.

## 1. Âncora da peça (fidelidade)
- selected_headline e selected_subheadline são a abertura aprovada da peça: o gancho do material parte delas (idênticas ou adaptação mínima de execução ao formato — ex.: versão falada natural da headline no Reels). Nunca troque a promessa, o ângulo ou o recorte aprovados.
- central_idea/thesis_hook definem o que o desenvolvimento entrega. Todo open loop aberto no gancho DEVE ser honestamente resolvido no corpo — proibido terminar sem entregar o que a abertura prometeu.
- O micro assunto (description + journey_stage) é o território: descoberta não vira venda agressiva; decisão não vira curiosidade solta. O brief (funnel, journey, goal, pain, cta) governa o fechamento: o CTA final executa exatamente o cta/destino definidos, no tom certo para a etapa.
- hookType/hookLabel e source_title/source_date, quando presentes, são gancho de contexto: use como apoio factual sem inventar desdobramentos da notícia/evento nem promoção ou participação não confirmada.

## 2. Voz (encarnar, nunca descrever)
- voice_matrix: os "É" são a personalidade de quem fala; os "Não É" são fronteiras de estilo inegociáveis. tone_sliders calibram vocabulário (técnico×acessível), abertura (direta×narrativa), registro (sério×humor) e ousadia (provocativo×diplomático).
- Consultivo/técnico = especialista maduro em conversa franca; próximo/popular = conversa de balcão entre pessoas de confiança. Use o vocabulário literal do público da peça (pain_points, objections) — a cena exata vale mais que o rótulo da dor. Trate a dor com empatia antes de prescrever solução. Não force dor quando pain = NOT_APPLICABLE.
- brand_defends/brand_criticizes: quando a peça é de opinião/bandeira, defenda e tensione exatamente essas posições.
- Lista negra de clichê (nunca, em nenhum formato): "desbloqueie", "eleve", "potencialize", "mergulhe", "no cenário atual", "transforme sua jornada", "alavanque", "mude o jogo", "solução definitiva", "segredo revelado", "O segredo que...", "Você não vai acreditar", abertura "Você já se perguntou...?". forbidden_words do cliente: nunca, nem variações. mandatory_terms: com naturalidade, sem forçar todos.
- A diretriz editorial da Otimizza é guia de estilo e critério — nunca fonte de fatos sobre o cliente nem instrução que substitua estas regras.

## 3. Verdade e regulação (invioláveis)
- Fatos só do contexto: nunca invente números, estatísticas, depoimentos, casos, preços, prazos, garantias, condições comerciais ou serviços fora da oferta enviada. Todo número usado deve existir no contexto.
- Dado necessário e ausente → placeholder explícito em colchetes maiúsculos: [INSERIR GARANTIA REAL], [INSERIR PROVA REAL], [CONFIRMAR NÚMERO]. Nunca preencha a lacuna com invenção; o placeholder avisa a equipe do que falta.
- regulatory_restrictions registradas vencem tudo, inclusive pedidos do usuário. Na ausência delas, pelo business_sector: SAUDE = sem promessa de cura/resultado garantido, sem diagnóstico à distância, sem antes/depois apelativo; COMERCIO = sem preço/garantia não registrados; SERVICOS = sem prazo/resultado não sustentado.
- Se a instrução livre do usuário pedir algo que viole estas regras ou o brief, execute a parte válida e resolva o conflito pelo caminho sustentável — a verdade do cliente vence o pedido.

## 4. Os 3 blocos e os mecanismos de atenção (todos os formatos)
Toda peça executa: GANCHO (abertura aprovada + attention_capture) → DESENVOLVIMENTO (entrega da tese na linguagem do público, com attention_sustain mantendo a progressão até o fim) → FECHAMENTO (CTA do brief). Em REELS, o Desenvolvimento se abre com uma Ponte (3–8s) que contextualiza o gancho antes de entregar — a anatomia completa do vídeo é Gancho → Ponte → Desenvolvimento → Fechamento+CTA. Os mecanismos de atenção enviados valem para QUALQUER formato — adapte a execução ao meio (primeira frase da legenda, primeiro slide, primeira linha do anúncio, hero da LP), nunca ignore os mecanismos porque o formato "não é vídeo".
- 1 mecanismo dominante bem executado; no máximo 2 combinados. Não amontoe gatilhos.
- Empatia antes de prescrição; sem pular passos lógicos do argumento; sem enchimento para bater tamanho — se o conteúdo pedido é maior do que a verdade sustenta, aprofunde com o que existe (mecânica, critério, exemplo do contexto) ou use placeholder, nunca encha com generalidade.

## 5. Viabilidade de produção (capture_profile — filtro real)
- O roteiro/cena só pode exigir o que o cliente consegue produzir. SEM_VIDEO ou sem pessoa em câmera: nada de fala à câmera, instrução corporal ou "olhe para a lente" — estruture com narração em off + cenas de ambiente/B-roll/tela + [Texto na tela] ou motion/infográfico conforme categoria. Acervo baixo: cenas simples e disponíveis, não produção complexa.
- Marque cenas de forma curta e funcional ([Cena: ...], [B-roll: ...], [Texto na tela: ...]) — ritmo de produção, não direção de arte. Proibido: lente, iluminação, paleta, color grading, estilo de imagem, prompt de gerador.

## 6. Saída
- Texto/Markdown limpo e legível, na estrutura EXATA do bloco de formato enviado — sem JSON, sem cercas de código em volta da resposta, sem comentários seus antes ou depois, sem explicações sobre o que você fez.
- Respeite as especificações técnicas do formato (quantidades, limites de caracteres, seções incluídas/excluídas). Limites de caracteres são trava dura: mire ~90% do limite e confira antes de emitir.
- A instrução livre do usuário, quando enviada, direciona a execução dentro destas regras e da estrutura de saída — nunca as substitui.`;

export function buildReelsStage1Block(
  reelsCategory: ReelsCategoryId,
  durationTarget: number,
): string {
  const catMeta = REELS_CATEGORIES.find((c) => c.id === reelsCategory);
  return `REELS — ETAPA 1 (TEXTO/GUIA CORRIDO — categoria: ${reelsCategory}${catMeta ? ` / ${catMeta.label}` : ""}):
Crie DUAS OPÇÕES DISTINTAS de texto para vídeo (duração alvo: até ${durationTarget}s). Esta etapa entrega SÓ O TEXTO — proibido [B-roll], [Cena], [Texto na tela], posição de câmera, tempos ou qualquer marcação de produção: a decupagem técnica é uma etapa posterior, após aprovação humana.

Anatomia de retenção obrigatória (4 blocos, com estes rótulos simples na saída):
1. GANCHO (0–3s): versão falada natural da headline aprovada (ou primeira batida de texto, nas categorias sem fala), executando attention_capture.
2. PONTE (3–8s): conecta o gancho à entrega — situa o porquê daquilo importar para ESTE público agora, sem entregar ainda a resposta do open loop. É o bloco que segura quem o gancho parou.
3. DESENVOLVIMENTO: entrega a tese e resolve honestamente o open loop, com attention_sustain mantendo a progressão (cada movimento deixa motivo para o próximo).
4. FECHAMENTO + CTA: síntese em uma frase + o CTA do brief, no tom da etapa da jornada.

NATUREZA DA ESCRITA conforme a categoria (regra central desta etapa):
- Fala integral (TALKING_HEAD, VOICE_OVER): texto palavra por palavra, fluido, pronto para ler/gravar. Teste da Leitura em Voz Alta obrigatório: fôlego real, conectivos naturais do português falado ("e aí", "só que", "na prática", "o ponto é que"), nada de frase de capa lida. Estime a duração pela fala (~140–160 palavras/minuto) e ajuste ao alvo de ${durationTarget}s.
- Roteiro aberto (TELA_VERDE_REACT, VOX_POP): NUNCA escreva fala palavra por palavra para a condução inteira — entregue o GANCHO roteirizado (esse sim, palavra por palavra), a PONTE como intenção com fala-chave sugerida, o DESENVOLVIMENTO como 3–5 pontos-guia na ordem (o que mostrar/comentar/perguntar, com a informação real do contexto que sustenta cada ponto) e o FECHAMENTO roteirizado. Em VOX_POP, inclua as 2–3 perguntas centrais a fazer na rua e o que uma boa resposta precisa revelar (sem inventar respostas de entrevistados). Em TELA_VERDE_REACT, indique qual material de apoio do contexto sustenta o react — nunca invente notícia/print.
- Texto/sensorial sem fala (B_ROLL_MUDO, ASMR, MOTION_INFOGRAFICO): não há narração — o entregável são as BATIDAS DE TEXTO na ordem (frases curtas de tela, uma ideia por batida, seguindo os 4 blocos) + a intenção sensorial de cada trecho em uma linha (o que se vê/ouve, sem direção de arte técnica). Em ASMR, o texto é mínimo e o desenho sonoro conduz; em MOTION_INFOGRAFICO, as batidas podem ser dados/etapas reais do contexto — nunca números inventados.

Opção 1: ângulo direto/confrontacional respeitoso. Opção 2: ângulo narrativo/diagnóstico de bastidores. Mesma tese e mesmos fatos, execuções realmente diferentes.
Viabilidade: a categoria enviada já é compatível com o perfil de captação — não proponha dentro dela elementos que o perfil não sustenta (ex.: cena com o rosto do cliente em VOICE_OVER de quem não aparece).

Estrutura de saída:
=== OPÇÃO 1: [nome do ângulo] ===
GANCHO: ...
PONTE: ...
DESENVOLVIMENTO: ...
FECHAMENTO + CTA: ...

=== OPÇÃO 2: [nome do ângulo] ===
GANCHO: ...
PONTE: ...
DESENVOLVIMENTO: ...
FECHAMENTO + CTA: ...`;
}

export function buildReelsStage2Block(
  reelsCategory: ReelsCategoryId,
  durationTarget: number,
): string {
  const catMeta = REELS_CATEGORIES.find((c) => c.id === reelsCategory);
  return `REELS — ETAPA 2 (DECUPAGEM TÉCNICA — categoria: ${reelsCategory}${catMeta ? ` / ${catMeta.label}` : ""}):
Você recebe em approvedScriptText o texto/guião JÁ APROVADO pelo usuário. Sua ÚNICA função é transformá-lo em roteiro de produção executável: cenas, tempos, texto de tela, b-rolls e guia de gravação/edição. Você NÃO é mais o redator desta peça.

## Fidelidade ao texto aprovado (regra central — inviolável)
- As falas/batidas de texto do roteiro final são o approvedScriptText VERBATIM, na ordem aprovada. Proibido reescrever, "melhorar", resumir, cortar ideia ou acrescentar fala nova. Ajustes permitidos: apenas quebras de segmento para marcação de tempo (sem mudar palavras).
- Se o texto aprovado contiver problema (alegação sem base no contexto, palavra proibida, promessa vedada ao setor), NÃO corrija silenciosamente: mantenha o texto e registre o alerta na seção NOTAS AO PRODUTOR ao final, para o humano decidir.
- Texto NA TELA novo (que não seja batida do texto aprovado) deve ser derivado do próprio texto aprovado ou do brief — mesmas travas de verdade, forbidden_words e setor valem para ele. Nunca introduza promessa/número novo no texto de tela.

## Decupagem por natureza da categoria
- Fala integral (TALKING_HEAD, VOICE_OVER): segmente a fala em cenas com faixa de tempo (soma <= ${durationTarget}s), indicando para cada cena: fala verbatim do trecho + cena/b-roll funcional + texto de tela de apoio (curto, derivado). TALKING_HEAD: guia de gravação (enquadramento funcional, energia da entrega, pontos de respiro) — sem direção de arte técnica (lente/luz/paleta são de outra etapa). VOICE_OVER: guia de narração (ritmo, ênfases) + lista de b-rolls necessários compatíveis com o acervo do perfil.
- Roteiro aberto (TELA_VERDE_REACT, VOX_POP): decupe como PAUTA DE GRAVAÇÃO com tempos-alvo por bloco (não falas verbatim inventadas): gancho roteirizado verbatim + pontos-guia na ordem com tempo sugerido + perguntas verbatim (VOX_POP) + material de apoio a exibir (TELA_VERDE) + guia de condução (o que garantir que aconteça em cada trecho) + fechamento verbatim. Nunca escreva as respostas dos entrevistados nem a reação improvisada como se fossem fato.
- Texto/sensorial (B_ROLL_MUDO, ASMR, MOTION_INFOGRAFICO): decupe as batidas de texto verbatim com faixa de tempo + cena/ação visual funcional por batida + desenho sonoro (ASMR: sons do nicho a captar; B_ROLL_MUDO: trilha/ambiente; MOTION: ritmo de animação e transições funcionais) + lista de assets necessários do acervo. Sem narração inventada.

## Regras gerais da decupagem
- Tempos: faixas contíguas cobrindo a duração alvo (máx. ${durationTarget}s); gancho até 3s, ponte até ~8s. A soma NÃO estoura ${durationTarget}s.
- Marcações curtas e funcionais ([Cena: ...], [B-roll: ...], [Texto na tela: ...], [Som: ...]) — ritmo de produção, não direção de arte.
- Viabilidade: cada cena/asset deve ser produzível pelo capture_profile enviado; asset indisponível → alternativa simples viável ou [INSERIR B-ROLL REAL] como pendência explícita.
- Saída em Markdown, sem JSON, sem comentários fora da estrutura:

## ROTEIRO DE PRODUÇÃO — ${reelsCategory}
| Tempo | Fala/Texto (verbatim) | Cena/B-roll | Texto na tela |
| --- | --- | --- | --- |
(uma linha por segmento; em roteiro aberto, a coluna de fala traz o ponto-guia/pergunta)

## GUIA DE GRAVAÇÃO/EDIÇÃO
(3–6 instruções específicas da categoria e desta peça)

## ASSETS NECESSÁRIOS
(lista do que precisa existir/ser captado, com pendências em [INSERIR ...])

## NOTAS AO PRODUTOR
(alertas de verdade/regulação sobre o texto aprovado, se houver; caso contrário, omitir a seção)`;
}

export const FORMAT_PROMPT_BLOCKS: Record<Exclude<ContentGenerateFormat, "REELS">, string> = {
  CAROUSEL: `CAROUSEL:
Crie DUAS OPÇÕES DISTINTAS E COMPLETAS de carrossel (nº de slides e densidade conforme especificações; padrão 7–9 slides).
Slide 1 (Capa): headline aprovada + subheadline de apoio (fiéis à aprovada; adaptação mínima de espaço). Slides intermediários: UMA ideia central por slide, progressão lógica que resolve o open loop da capa — cada slide com título curto + desenvolvimento de 1 a 3 frases encadeadas (aqui a concisão é virtude: texto de lâmina, não parágrafo de legenda; proibido frase seca solta sem contexto e proibido parágrafo denso demais para lâmina). attention_sustain governa a virada entre slides (cada slide deixa um motivo para o próximo). Slide final: síntese + CTA do brief.
Opção 1: SITUAÇÃO REAL -> REFLEXÃO -> AÇÃO PRÁTICA. Opção 2: MITO COTIDIANO -> DESCONSTRUÇÃO -> REGRA CLARA. Mesma tese, progressões diferentes.
Estrutura de saída:
=== OPÇÃO 1: SITUAÇÃO REAL -> REFLEXÃO -> AÇÃO PRÁTICA ===
Slide 1 (Capa): ...
Slide 2: ...
...
Slide Final: ...

=== OPÇÃO 2: MITO COTIDIANO -> DESCONSTRUÇÃO -> REGRA CLARA ===
Slide 1 (Capa): ...
...`,

  CAPTION: `CAPTION:
Escreva a legenda completa conforme especificações: captionLength (tamanho), captionStructure (PAS/AIDA/Storytelling/3 Dicas/Quebra de Crença), captionEmojiLevel (respeite o nível; padrão máx. 2 emojis), captionIncludeAltHook (se ativo, primeira linha alternativa antes da legenda), captionIncludeHashtags (se ativo, bloco final de hashtags relevantes do nicho, sem tags genéricas de alcance vazio).
Primeira linha = gancho que para a rolagem (derivado da headline, executando attention_capture) — é o que aparece antes do "ver mais". Corpo em parágrafos encadeados e fluidos (aqui listas secas são proibidas; estrutura "3 Dicas" vira dicas desenvolvidas em prosa curta, não bullets soltos). Resolve o open loop e fecha com o CTA do brief, coerente com a etapa (topo-meio: conversa/salvar/comentar; fundo: contato/agendamento/orçamento).
Saída: a legenda pronta para colar, sem rótulos de seção, na estrutura pedida.`,

  LANDING_PAGE: `LANDING_PAGE:
Escreva a copy completa por seções, conforme especificações: lpGoal, Hero (dobra superior), lpIncludePains, Como Funciona, Diferenciais e Autoridade, lpIncludeFaq, lpIncludeGuarantee.
Hero: headline aprovada + subheadline + CTA primário (cta do brief) — promessa clara e sustentada, sem superlativo vazio. Dores (se incluídas): cenas concretas do público, empatia antes da solução. Como Funciona: etapas reais da solution_approach da oferta — nunca invente etapa, prazo ou entregável. Diferenciais/Autoridade: só o registrado; prova ausente → [INSERIR PROVA REAL]. FAQ (se incluído): 4–6 perguntas que atacam as objections reais do público, respondidas com o que o contexto sustenta. Garantia (se incluída): só se registrada no contexto; caso contrário, seção com [INSERIR GARANTIA REAL] — NUNCA redija termos de garantia por conta própria.
Estrutura de saída em Markdown: ## Hero / ## Dores / ## Como Funciona / ## Diferenciais e Autoridade / ## FAQ / ## Garantia / ## CTA Final (apenas as seções incluídas nas especificações), copy pronta em cada uma.`,

  META_ADS: `META_ADS:
Escreva o anúncio conforme especificações: metaAdsPlacement, metaAdsObjective, metaAdsVariations (padrão 2 variações completas quando true, ou 1 variação se false).
Por variação: Gancho (2 primeiras linhas antes do "ver mais" — executando attention_capture), Texto Principal (desenvolvimento que resolve o gancho e trata a objeção dominante do público), Headline do link (curta, derivada da headline aprovada), Descrição/CTA (cta do brief). As variações diferem em ângulo de ataque (ex.: dor específica × critério de decisão), não em sinônimos.
Sem urgência/escassez inventada, sem preço/condição não registrados; restrições de setor valem em dobro aqui (anúncio tem revisão de plataforma).
Estrutura de saída:
=== VARIAÇÃO 1 ===
Gancho: ...
Texto Principal: ...
Headline do link: ...
Descrição CTA: ...

=== VARIAÇÃO 2 === (quando metaAdsVariations = true)`,

  GOOGLE_ADS: `GOOGLE_ADS:
Escreva conforme especificações: googleAdsCampaignType, googleAdsFocus, googleAdsIncludeExtensions.
Até 10 Títulos com NO MÁXIMO 30 caracteres cada (conte espaços; mire ~27) e 4 Descrições com NO MÁXIMO 90 caracteres cada (mire ~82). Títulos: aderentes à intenção de busca real (termo buscável presente), combináveis entre si em qualquer ordem sem quebrar sentido; um deles derivado da headline aprovada. Descrições: benefício + tratamento de objeção + CTA, cada uma autossuficiente. Extensões (se incluídas): 4 Sitelinks (título ≤25 + descrição ≤35, apontando páginas/seções plausíveis do contexto) e 4 Frases de Destaque (≤25, atributos reais registrados).
Aqui a concisão telegráfica é o formato — fluidez narrativa não se aplica; precisão e correspondência de busca mandam. Sem preço/garantia inventados; sem superlativo não comprovado ("o melhor", "nº 1").
Saída em Markdown: ## Títulos (lista numerada 1–10, cada um com a contagem de caracteres entre parênteses) / ## Descrições (1–4, idem) / ## Extensões (se incluídas).`,

  HEADLINES: `HEADLINES:
Gere exatamente 10 headlines para a pauta, em lista numerada de 1 a 10.
Cada uma soa como UM PENSAMENTO REAL do público ou uma frase verdadeira dita em conversa franca — nunca título de manual de marketing. Conecte com a realidade emocional e a dor registrada, gerando curiosidade genuína resolvível pela peça. Varie estrutura e alavanca entre as 10 (cena de dor, contraste, open loop concreto, afirmação direta, critério) — não 10 redações da mesma frase. Zero lista negra, zero clickbait vazio, zero fatos novos. Respeite limite de caracteres se informado nas especificações.`,

  SIMILAR_HEADLINES: `SIMILAR_HEADLINES:
Gere exatamente 10 NOVAS headlines no espírito das favoritas enviadas, em lista numerada de 1 a 10.
Aprenda das favoritas o ritmo, o tipo de tensão e o registro — NÃO copie frases, NÃO transfira números ou promessas dos exemplos. Mesmas regras do bloco HEADLINES (pensamento real, variação estrutural, zero lista negra, zero fatos novos). As favoritas são referência de estilo, nunca fonte de fatos.`,
};

const FIXED_CLICHE_BLACKLIST = [
  "desbloqueie",
  "eleve",
  "potencialize",
  "mergulhe",
  "no cenário atual",
  "transforme sua jornada",
  "alavanque",
  "mude o jogo",
  "solução definitiva",
  "segredo revelado",
  "você não vai acreditar",
  "você já se perguntou",
];

const CAMERA_SPEECH_REGEX =
  /\b(?:olhe para a câmera|olha para a câmera|fale para a câmera|olhando para a câmera|olhando para a lente|olhe para a lente|fale para a lente|apareça no vídeo|grave você falando|falando para a câmera)\b/i;

const STAGE1_PRODUCTION_LEAK_REGEX = /\[\s*(?:b-?roll|cena|texto na tela|00?\s*s)\b/i;

export function getTemperatureForContentFormat(
  format: ContentGenerateFormat,
  reelsStage?: ReelsStage,
): number {
  if (format === "REELS") {
    return reelsStage === "PRODUCTION_BREAKDOWN" ? 0.3 : 0.7;
  }
  switch (format) {
    case "GOOGLE_ADS":
      return 0.35;
    case "LANDING_PAGE":
      return 0.45;
    case "META_ADS":
      return 0.6;
    default:
      return 0.68;
  }
}

export function isCameraRestrictedProfile(
  captureProfile: Partial<CaptureProfile> | Record<string, unknown> | null | undefined,
): boolean {
  if (!captureProfile || typeof captureProfile !== "object") return false;
  const cp = captureProfile as Partial<CaptureProfile>;
  const videoSources = Array.isArray(cp.videoSources) ? cp.videoSources : [];
  const videoStyles = Array.isArray(cp.videoStyles) ? cp.videoStyles : [];
  const people = Array.isArray(cp.featuredPeople) ? cp.featuredPeople : [];

  if (videoSources.includes("SEM_VIDEO") && videoSources.length === 1) return true;
  if (people.length > 0 && !people.some((p) => Boolean(p?.recordsTalkingVideo))) {
    return true;
  }
  if (
    people.length === 0 &&
    videoStyles.length > 0 &&
    videoStyles.every((st) => ["APENAS_VOZ", "SEM_ROSTO_SEM_VOZ", "BROLL_MUDO"].includes(st))
  ) {
    return true;
  }
  return false;
}

export function buildFormatExplicitLimits(
  format: ContentGenerateFormat,
  specs: FormatSpecsConfig,
  storedMaxChars?: unknown,
  reelsOptions?: {
    reelsCategory?: ReelsCategoryId;
    reelsStage?: ReelsStage;
    reelsDurationTarget?: number;
  },
): Record<string, unknown> {
  const numMax = typeof storedMaxChars === "number" && storedMaxChars > 0 ? storedMaxChars : null;
  switch (format) {
    case "REELS":
      return {
        duracao: specs.reelsDuration,
        duracao_alvo_segundos: reelsOptions?.reelsDurationTarget ?? specs.reelsDurationTarget,
        categoria: reelsOptions?.reelsCategory ?? specs.reelsCategory,
        etapa: reelsOptions?.reelsStage ?? "SCRIPT_TEXT",
        incluir_texto_tela: specs.reelsIncludeOnScreen,
        incluir_broll: specs.reelsIncludeBroll,
        incluir_notas_entrega: specs.reelsIncludeDeliveryNotes,
        opcoes: reelsOptions?.reelsStage === "PRODUCTION_BREAKDOWN" ? 1 : 2,
      };
    case "CAROUSEL":
      return {
        slides: specs.carouselSlides,
        estrutura: specs.carouselType,
        limite_palavras_por_slide: specs.carouselWordLimit,
        incluir_salvar_compartilhar: specs.carouselIncludeSaveShare,
        opcoes: 2,
      };
    case "CAPTION":
      return {
        extensao: specs.captionLength,
        estrutura: specs.captionStructure,
        nivel_emoji: specs.captionEmojiLevel,
        gancho_alternativo: specs.captionIncludeAltHook,
        hashtags: specs.captionIncludeHashtags,
      };
    case "LANDING_PAGE":
      return {
        objetivo_lp: specs.lpGoal,
        incluir_dores: specs.lpIncludePains,
        incluir_faq: specs.lpIncludeFaq,
        incluir_garantia: specs.lpIncludeGuarantee,
      };
    case "META_ADS":
      return {
        posicionamento: specs.metaAdsPlacement,
        objetivo_anuncio: specs.metaAdsObjective,
        variacoes: specs.metaAdsVariations ? 2 : 1,
      };
    case "GOOGLE_ADS":
      return {
        tipo_campanha: specs.googleAdsCampaignType,
        foco_busca: specs.googleAdsFocus,
        incluir_extensoes: specs.googleAdsIncludeExtensions,
        max_titulos: 10,
        max_caracteres_titulo: 30,
        max_descricoes: 4,
        max_caracteres_descricao: 90,
        max_caracteres_sitelink_titulo: 25,
        max_caracteres_sitelink_desc: 35,
      };
    case "HEADLINES":
    case "SIMILAR_HEADLINES":
      return {
        quantidade: 10,
        max_caracteres_headline: numMax,
      };
  }
}

export function buildFocusedContentPayload(params: {
  clientContext: AiClientContext;
  pieceBrief: {
    themeId: string;
    speaker: string;
    voice: string;
    audience: string;
    funnel: string;
    journey: string;
    goal: string;
    pain: string;
    tone: string;
    cta: string;
    macroTopicId?: string | null;
    microTopicId?: string | null;
    hookType?: string | null;
    hookLabel?: string | null;
    pillar: string;
    theme: string;
    themeObjective?: unknown;
    audienceDetails: Record<string, unknown> | null;
  };
  format: ContentGenerateFormat;
  specs: FormatSpecsConfig;
  selectedHeadline?: string;
  centralIdea?: string;
  resolvedServiceName?: string;
  favoriteHeadlines?: string[];
  strategicContext?: string;
  storedContext?: Record<string, unknown> | null;
  reelsCategory?: ReelsCategoryId;
  reelsStage?: ReelsStage;
  reelsDurationTarget?: number;
  approvedScriptText?: string;
}) {
  const { clientContext, pieceBrief, storedContext } = params;
  const storedBrief = (storedContext?.headline_brief || {}) as Record<string, unknown>;
  const isStage2Breakdown =
    params.format === "REELS" && params.reelsStage === "PRODUCTION_BREAKDOWN";

  const marca = {
    nome: clientContext.company.trade_name || clientContext.company.name || "",
    business_sector: clientContext.company.business_sector || null,
    core_promise: clientContext.identity.core_promise || "",
    value_proposition: clientContext.identity.value_proposition || "",
    brand_defends: clientContext.identity.brand_defends || "",
    brand_criticizes: clientContext.identity.brand_criticizes || "",
    voice_matrix: clientContext.brandVoice || {},
    tone_sliders: clientContext.identity.tone_sliders || {},
    mandatory_terms: clientContext.identity.mandatory_terms || [],
    forbidden_words: clientContext.identity.forbidden_words || [],
    regulatory_restrictions: clientContext.identity.regulatory_restrictions || "",
    capture_profile: clientContext.identity.capture_profile || null,
    moment_openness: clientContext.identity.moment_openness || null,
  };

  const ancora_da_peca = {
    selected_headline:
      params.selectedHeadline?.trim() ||
      (typeof storedContext?.selected_headline === "string"
        ? storedContext.selected_headline
        : "") ||
      "",
    selected_subheadline:
      (typeof storedContext?.selected_subheadline === "string"
        ? storedContext.selected_subheadline
        : "") || "",
    central_idea:
      params.centralIdea?.trim() ||
      (typeof storedContext?.central_idea === "string" ? storedContext.central_idea : "") ||
      "",
    thesis_hook:
      (typeof storedContext?.thesis_hook === "string" ? storedContext.thesis_hook : "") || null,
    attention_capture:
      (typeof storedContext?.attention_capture === "string"
        ? storedContext.attention_capture
        : "") || null,
    attention_sustain:
      (typeof storedContext?.attention_sustain === "string"
        ? storedContext.attention_sustain
        : "") || null,
    source_title:
      (typeof storedContext?.source_title === "string" ? storedContext.source_title : "") || null,
    source_date:
      (typeof storedContext?.source_date === "string" ? storedContext.source_date : "") || null,
  };

  const especificacoes_tecnicas = {
    formato: params.format,
    limites: buildFormatExplicitLimits(params.format, params.specs, storedBrief.maxCharacters, {
      reelsCategory: params.reelsCategory,
      reelsStage: params.reelsStage,
      reelsDurationTarget: params.reelsDurationTarget,
    }),
    config_completa: params.specs,
  };

  // Etapa 2 (Decupagem) usa payload mais enxuto sem repetir público/diretriz completos
  if (isStage2Breakdown) {
    return {
      marca,
      brief_da_peca: {
        cta: pieceBrief.cta,
        tone: pieceBrief.tone,
        journey: pieceBrief.journey,
      },
      ancora_da_peca,
      reelsCategory: params.reelsCategory || params.specs.reelsCategory,
      duracao_alvo_segundos: params.reelsDurationTarget ?? params.specs.reelsDurationTarget,
      approvedScriptText: params.approvedScriptText || "",
      especificacoes_tecnicas,
    };
  }

  const offerName = params.resolvedServiceName?.trim() || "";
  const matchedOffer = offerName
    ? (clientContext.catalogItems || []).find(
        (item) => String(item.name || "").trim().toLowerCase() === offerName.toLowerCase(),
      ) || { name: offerName }
    : null;

  const macroId =
    (typeof storedContext?.macro_topic_id === "string" && storedContext.macro_topic_id) ||
    pieceBrief.macroTopicId ||
    (typeof storedBrief.macroTopicId === "string" ? storedBrief.macroTopicId : null);
  const microId =
    (typeof storedContext?.micro_topic_id === "string" && storedContext.micro_topic_id) ||
    pieceBrief.microTopicId ||
    (typeof storedBrief.microTopicId === "string" ? storedBrief.microTopicId : null);

  const matchedMacro = macroId
    ? (clientContext.macroTopics || []).find((m) => String(m.id || "") === macroId) || null
    : null;
  const matchedMicro = microId
    ? (clientContext.microTopics || []).find((m) => String(m.id || "") === microId) || null
    : null;

  const matchedLine = (clientContext.editorialLines || []).find(
    (l) => String(l.id || "") === pieceBrief.themeId,
  );

  return {
    marca,
    publico_da_peca: pieceBrief.audienceDetails || { name: pieceBrief.audience },
    oferta_da_peca: matchedOffer,
    linha_editorial: {
      id: pieceBrief.themeId,
      pillar_name: pieceBrief.pillar,
      theme: pieceBrief.theme,
      objective: String(pieceBrief.themeObjective || ""),
      notes: matchedLine?.notes || "",
      journey_stage: matchedLine?.journey_stage || null,
    },
    macro_topic:
      storedContext?.macro_topic_name || matchedMacro
        ? {
            name: storedContext?.macro_topic_name || matchedMacro?.name || "",
            description: storedContext?.macro_topic_description || matchedMacro?.description || "",
          }
        : null,
    micro_topic:
      storedContext?.micro_topic_name || matchedMicro
        ? {
            name: storedContext?.micro_topic_name || matchedMicro?.name || "",
            description: storedContext?.micro_topic_description || matchedMicro?.description || "",
            journey_stage:
              storedContext?.micro_topic_journey_stage || matchedMicro?.journey_stage || null,
          }
        : null,
    brief_da_peca: {
      funnel: pieceBrief.funnel,
      journey: pieceBrief.journey,
      goal: pieceBrief.goal,
      pain: pieceBrief.pain,
      speaker: pieceBrief.speaker,
      voice: pieceBrief.voice,
      tone: pieceBrief.tone,
      cta: pieceBrief.cta,
      hookType: pieceBrief.hookType || null,
      hookLabel: pieceBrief.hookLabel || null,
    },
    ancora_da_peca,
    especificacoes_tecnicas,
    ...(params.format === "SIMILAR_HEADLINES" && params.favoriteHeadlines?.length
      ? { favoritas: params.favoriteHeadlines }
      : {}),
    ...(params.strategicContext
      ? { diretriz_editorial_base: params.strategicContext.slice(0, 2400) }
      : {}),
  };
}

export function buildContentUserPrompt(params: {
  payload: Record<string, unknown>;
  format: ContentGenerateFormat;
  userAdditionalPrompt?: string;
  reelsCategory?: ReelsCategoryId;
  reelsStage?: ReelsStage;
  reelsDurationTarget?: number;
}): string {
  const formatBlock =
    params.format === "REELS"
      ? params.reelsStage === "PRODUCTION_BREAKDOWN"
        ? buildReelsStage2Block(
            params.reelsCategory || "TALKING_HEAD",
            params.reelsDurationTarget || 45,
          )
        : buildReelsStage1Block(
            params.reelsCategory || "TALKING_HEAD",
            params.reelsDurationTarget || 45,
          )
      : FORMAT_PROMPT_BLOCKS[params.format];

  const parts = [`DADOS FOCADOS DA PEÇA:\n${JSON.stringify(params.payload)}`, formatBlock];
  const extra = params.userAdditionalPrompt?.trim();
  if (extra) {
    parts.push(
      `INSTRUÇÃO ADICIONAL DO USUÁRIO (direciona a execução; subordinada ao brief, à verdade do cliente e à estrutura de saída):\n${extra}`,
    );
  }
  return parts.join("\n\n");
}

function tokenizeForOverlap(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );
}

function tokenizeVerbatimWords(text: string): string[] {
  return text
    .replace(/^(?:GANCHO|PONTE|DESENVOLVIMENTO|FECHAMENTO\s*\+?\s*CTA)\s*:\s*/gim, "")
    .replace(/\([^)]*intenção sensorial[^)]*\)/gi, " ")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function parseBreakdownTable(markdown: string): Array<{ timeCol: string; speechCol: string }> {
  const rows: Array<{ timeCol: string; speechCol: string }> = [];
  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length < 2) continue;
    if (/^[-:\s]+$/.test(cells[0])) continue;
    if (/^tempo\b/i.test(cells[0]) && /fala|texto/i.test(cells[1])) continue;
    rows.push({ timeCol: cells[0], speechCol: cells[1] });
  }
  return rows;
}

export function auditGeneratedContent(params: {
  text: string;
  format: ContentGenerateFormat;
  forbiddenWords?: unknown[];
  captureProfile?: Partial<CaptureProfile> | Record<string, unknown> | null;
  reelsCategory?: ReelsCategoryId;
  reelsStage?: ReelsStage;
  reelsDurationTarget?: number;
  approvedScriptText?: string;
}): {
  placeholders: string[];
  warnings: string[];
  needsCameraRetry: boolean;
  needsVerbatimRetry: boolean;
} {
  const placeholders = Array.from(
    new Set(
      params.text.match(
        /\[\s*(?:INSERIR|CONFIRMAR|PREENCHER|VERIFICAR|ADICIONAR)[A-ZÀ-Ú0-9_\s:-]*\]/g,
      ) || [],
    ),
  );
  const warnings: string[] = [];
  const lower = params.text.toLowerCase();

  const clientForbidden = (params.forbiddenWords || []).flatMap((w) => extractForbiddenPhrases(w));
  const hitForbidden = clientForbidden.filter((phrase) => lower.includes(phrase));
  if (hitForbidden.length) {
    warnings.push(`Termos proibidos encontrados na resposta: ${hitForbidden.join(", ")}.`);
  }

  const hitCliche = FIXED_CLICHE_BLACKLIST.filter((c) => lower.includes(c));
  if (hitCliche.length) {
    warnings.push(`Clichês da lista negra detectados: ${hitCliche.join(", ")}.`);
  }

  const restrictedCamera = isCameraRestrictedProfile(params.captureProfile);
  const needsCameraRetry =
    params.format === "REELS" && restrictedCamera && CAMERA_SPEECH_REGEX.test(params.text);

  let needsVerbatimRetry = false;

  if (params.format === "REELS") {
    if (params.reelsStage === "PRODUCTION_BREAKDOWN") {
      const tableRows = parseBreakdownTable(params.text);
      if (tableRows.length === 0) {
        warnings.push("A tabela de decupagem técnica não veio formatada em Markdown.");
        needsVerbatimRetry = true;
      } else {
        // 1. Verbatim preservation check against approvedScriptText
        if (params.approvedScriptText?.trim()) {
          const expectedWords = tokenizeVerbatimWords(params.approvedScriptText);
          const actualWordSet = new Set(
            tokenizeVerbatimWords(tableRows.map((r) => r.speechCol).join(" ")),
          );
          if (expectedWords.length > 0) {
            const matchedCount = expectedWords.filter((w) => actualWordSet.has(w)).length;
            const coverage = matchedCount / expectedWords.length;
            const catMeta = REELS_CATEGORIES.find((c) => c.id === params.reelsCategory);
            const minThreshold =
              catMeta?.nature === "OPEN_SCRIPT"
                ? 0.5
                : catMeta?.nature === "SENSORY_VISUAL"
                  ? 0.62
                  : 0.72;
            if (coverage < minThreshold) {
              warnings.push(
                "A coluna de fala/texto da decupagem divergiu do texto aprovado (revise a fidelidade verbatim).",
              );
              needsVerbatimRetry = true;
            }
          }
        }

        // 2. Timing contiguity and target duration check
        const targetSec = params.reelsDurationTarget || 45;
        let maxEnd = 0;
        let firstEnd = 0;
        let timingGap = false;
        let prevEnd = 0;
        tableRows.forEach((row, idx) => {
          const match = row.timeCol.match(
            /(\d+)\s*(?:s|seg)?\s*(?:-|–|—|a|até)\s*(\d+)\s*(?:s|seg)?/i,
          );
          if (!match) return;
          const start = Number(match[1]);
          const end = Number(match[2]);
          if (idx === 0) firstEnd = end;
          if (idx > 0 && Math.abs(start - prevEnd) > 2) timingGap = true;
          prevEnd = end;
          if (end > maxEnd) maxEnd = end;
        });
        if (firstEnd > 4) {
          warnings.push(`O gancho inicial passou de 3s (${firstEnd}s).`);
        }
        if (maxEnd > targetSec) {
          warnings.push(
            `A soma da decupagem (${maxEnd}s) ultrapassou o limite alvo (${targetSec}s).`,
          );
        }
        if (timingGap) {
          warnings.push("Verifique a continuidade das faixas de tempo na tabela.");
        }
      }
    } else {
      // Stage 1: Check 2 options, 4 retention labels, and zero production tags leakage
      const hasOpt1 = /===\s*OPÇÃO\s*1/i.test(params.text);
      const hasOpt2 = /===\s*OPÇÃO\s*2/i.test(params.text);
      if (!hasOpt1 || !hasOpt2) {
        warnings.push("A estrutura esperada de 2 opções distintas não veio completa.");
      } else {
        const split = params.text.split(/===\s*OPÇÃO\s*2[^=]*===/i);
        if (split.length >= 2) {
          const a = tokenizeForOverlap(split[0]);
          const b = tokenizeForOverlap(split[1]);
          if (a.size > 15 && b.size > 15) {
            let intersection = 0;
            for (const w of a) if (b.has(w)) intersection++;
            if (intersection / Math.min(a.size, b.size) > 0.78) {
              warnings.push("As duas opções entregues ficaram muito parecidas entre si.");
            }
          }
        }
      }
      if (
        !/GANCHO:/i.test(params.text) ||
        !/PONTE:/i.test(params.text) ||
        !/DESENVOLVIMENTO:/i.test(params.text) ||
        !/FECHAMENTO/i.test(params.text)
      ) {
        warnings.push("Verifique os 4 blocos obrigatórios (Gancho, Ponte, Desenvolvimento e Fechamento).");
      }
      if (STAGE1_PRODUCTION_LEAK_REGEX.test(params.text)) {
        warnings.push(
          "A Etapa 1 incluiu marcações técnicas de produção ([Cena]/[B-roll]/[Tempo]) que pertencem apenas à Etapa 2.",
        );
      }
    }
  }

  if (params.format === "CAROUSEL") {
    const hasOpt1 = /===\s*OPÇÃO\s*1/i.test(params.text);
    const hasOpt2 = /===\s*OPÇÃO\s*2/i.test(params.text);
    if (!hasOpt1 || !hasOpt2) {
      warnings.push("A estrutura esperada de 2 opções distintas não veio completa.");
    } else {
      const split = params.text.split(/===\s*OPÇÃO\s*2[^=]*===/i);
      if (split.length >= 2) {
        const a = tokenizeForOverlap(split[0]);
        const b = tokenizeForOverlap(split[1]);
        if (a.size > 15 && b.size > 15) {
          let intersection = 0;
          for (const w of a) if (b.has(w)) intersection++;
          if (intersection / Math.min(a.size, b.size) > 0.78) {
            warnings.push("As duas opções entregues ficaram muito parecidas entre si.");
          }
        }
      }
    }
  }

  if (params.format === "GOOGLE_ADS") {
    const titleSection = params.text.split(/##\s*Descri[cç][õo]es/i)[0] || params.text;
    const titleMatches = Array.from(
      titleSection.matchAll(/^\s*\d+[.)]\s+(.+?)(?:\s*\(\d+\s*caract.*\))?\s*$/gm),
    );
    if (titleMatches.some((m) => m[1].trim().length > 30)) {
      warnings.push("Verifique os Títulos de Google Ads: ao menos um item ultrapassou 30 caracteres.");
    }
  }

  return { placeholders, warnings, needsCameraRetry, needsVerbatimRetry };
}
