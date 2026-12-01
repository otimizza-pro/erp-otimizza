import type { CaptureProfile } from "@/modules/clients/editorial-angles-catalog";

export type ContentChannelMode = "SOCIAL_MEDIA" | "ADS";

export type WriterFormatKey =
  | "REELS"
  | "CAPTION"
  | "CAROUSEL"
  | "LANDING_PAGE"
  | "META_ADS"
  | "GOOGLE_ADS";

export const REELS_CATEGORY_IDS = [
  "TALKING_HEAD",
  "VOICE_OVER",
  "TELA_VERDE_REACT",
  "VOX_POP",
  "B_ROLL_MUDO",
  "ASMR",
  "MOTION_INFOGRAFICO",
] as const;

export type ReelsCategoryId = (typeof REELS_CATEGORY_IDS)[number];
export type ReelsWritingNature = "INTEGRAL_SPEECH" | "OPEN_SCRIPT" | "SENSORY_VISUAL";
export type ReelsStage = "SCRIPT_TEXT" | "PRODUCTION_BREAKDOWN";

export interface ReelsCategoryMeta {
  id: ReelsCategoryId;
  label: string;
  groupLabel: string;
  nature: ReelsWritingNature;
  natureLabel: string;
  requirementNote: string;
  description: string;
}

export const REELS_CATEGORIES: ReelsCategoryMeta[] = [
  {
    id: "TALKING_HEAD",
    label: "Talking Head / Fala Direta & Autoridade",
    groupLabel: "1. Fala direta e autoridade",
    nature: "INTEGRAL_SPEECH",
    natureLabel: "Fala integral",
    requirementNote: "Exige pessoa em câmera e gravação de vídeo.",
    description: "Cabeça falante, câmera lateral, walk & talk, explicação no quadro/tablet ou depoimento.",
  },
  {
    id: "VOICE_OVER",
    label: "Voice-over / Narração em Off + B-roll",
    groupLabel: "3. Narrativos / 5. Demonstrativos",
    nature: "INTEGRAL_SPEECH",
    natureLabel: "Fala integral",
    requirementNote: "Exige gravação de voz/áudio + acervo ou B-rolls captáveis.",
    description: "Narração gravada separadamente sobre bastidores, gravação de tela ou cenas cotidianas.",
  },
  {
    id: "TELA_VERDE_REACT",
    label: "Tela Verde (React) / Remix / Comentário",
    groupLabel: "6. Edição e recursos da plataforma",
    nature: "OPEN_SCRIPT",
    natureLabel: "Roteiro aberto",
    requirementNote: "Exige pessoa em câmera + print, notícia ou material de apoio.",
    description: "Criador recortado reagindo a print, gráfico, comentário ou vídeo com condução espontânea.",
  },
  {
    id: "VOX_POP",
    label: "Vox Pop / Entrevista Rápida / Bate-papo",
    groupLabel: "2. Dinâmicos e de interação",
    nature: "OPEN_SCRIPT",
    natureLabel: "Roteiro aberto",
    requirementNote: "Exige gravação externa com pessoas e cadência ativa.",
    description: "Entrevista rápida com microfone, mesa redonda ou desafio ao vivo com perguntas-guia.",
  },
  {
    id: "B_ROLL_MUDO",
    label: "B-Roll com Texto na Tela / Mini-vlog / Timelapse",
    groupLabel: "4. Visuais e sensoriais",
    nature: "SENSORY_VISUAL",
    natureLabel: "Texto / sensorial",
    requirementNote: "Exige acervo de vídeo próprio ou B-roll simples captável.",
    description: "Clipes curtos de rotina ou processo conduzidos por frases fortes na tela e ritmo musical.",
  },
  {
    id: "ASMR",
    label: "ASMR / Som Ambiente / Unboxing Sensorial",
    groupLabel: "4. Visuais e sensoriais",
    nature: "SENSORY_VISUAL",
    natureLabel: "Texto / sensorial",
    requirementNote: "Exige captação de som ambiente e cena sensorial real do nicho.",
    description: "Planos fechados de textura/execução conduzidos pelos sons reais do processo e texto mínimo.",
  },
  {
    id: "MOTION_INFOGRAFICO",
    label: "Motion Design / Tipografia Cinética / Infográfico",
    groupLabel: "7. Animação e design (Sem aparecer)",
    nature: "SENSORY_VISUAL",
    natureLabel: "Texto / sensorial",
    requirementNote: "Sem captação de pessoas — viável até para perfil SEM_VIDEO.",
    description: "Animação gráfica, tipografia cinética, carrossel ou dados animados sem depender de gravação.",
  },
];

export interface FormatSpecsConfig {
  contentMode: ContentChannelMode;
  // Reels / Vídeo
  reelsDuration: string;
  reelsDurationTarget: number;
  reelsStyle: string;
  reelsCategory: ReelsCategoryId;
  reelsIncludeOnScreen: boolean;
  reelsIncludeBroll: boolean;
  reelsIncludeDeliveryNotes: boolean;
  // Legenda / Feed 4:5 / Post estático / Stories
  captionLength: string;
  captionStructure: string;
  captionEmojiLevel: string;
  captionIncludeAltHook: boolean;
  captionIncludeHashtags: boolean;
  // Carrossel
  carouselSlides: number;
  carouselType: string;
  carouselWordLimit: string;
  carouselIncludeSaveShare: boolean;
  // Site / Landing Page
  lpGoal: string;
  lpIncludePains: boolean;
  lpIncludeFaq: boolean;
  lpIncludeGuarantee: boolean;
  // Meta Ads
  metaAdsPlacement: string;
  metaAdsObjective: string;
  metaAdsVariations: boolean;
  // Google Ads
  googleAdsCampaignType: string;
  googleAdsFocus: string;
  googleAdsIncludeExtensions: boolean;
}

export const DEFAULT_FORMAT_SPECS: FormatSpecsConfig = {
  contentMode: "SOCIAL_MEDIA",
  reelsDuration: "30 a 45 segundos (Alta Retenção)",
  reelsDurationTarget: 45,
  reelsStyle: "Falando para câmera (Talking Head)",
  reelsCategory: "TALKING_HEAD",
  reelsIncludeOnScreen: true,
  reelsIncludeBroll: true,
  reelsIncludeDeliveryNotes: true,
  captionLength: "Média (~600 a 1.200 caracteres)",
  captionStructure: "PAS (Problema, Agitação, Solução)",
  captionEmojiLevel: "Mínimo (Executivo e sóbrio)",
  captionIncludeAltHook: true,
  captionIncludeHashtags: true,
  carouselSlides: 8,
  carouselType: "Passo a Passo / Guia Prático",
  carouselWordLimit: "Máx 25-30 palavras por slide (Design limpo)",
  carouselIncludeSaveShare: true,
  lpGoal: "Agendamento de Diagnóstico / Reunião Estratégica",
  lpIncludePains: true,
  lpIncludeFaq: true,
  lpIncludeGuarantee: true,
  metaAdsPlacement: "Feed & Stories (4:5 / 9:16)",
  metaAdsObjective: "Conversão Direta / Lead Qualificado",
  metaAdsVariations: true,
  googleAdsCampaignType: "Rede de Pesquisa (Search)",
  googleAdsFocus: "Intenção de Compra / Fundo de Funil",
  googleAdsIncludeExtensions: true,
};

export const REELS_DURATION_OPTIONS = [
  { id: "15 a 30s (Ultra Dinâmico / Viral)", label: "15-30s (Viral)" },
  { id: "30 a 45 segundos (Alta Retenção)", label: "30-45s (Padrão)" },
  { id: "45 a 60s (Aprofundado / Aula)", label: "45-60s (Aula)" },
  { id: "60 a 90s (Explicação Completa)", label: "60-90s (Profundo)" },
] as const;

export const REELS_STYLE_OPTIONS = [
  "Falando para câmera (Talking Head)",
  "Voz em Off com Cenas de Bastidores (B-roll)",
  "Diálogo / Encenação de 2 Personagens (Empresário vs Cliente)",
  "Tutorial Prático / Gravação de Tela",
  "Pergunta & Resposta / Análise de Caso Real",
] as const;

export const CAPTION_LENGTH_OPTIONS = [
  { value: "Curta (~300 a 500 caracteres)", label: "Curta (~300 a 500 carac.)" },
  { value: "Média (~600 a 1.200 caracteres)", label: "Média (~600 a 1.200 carac. - Padrão)" },
  { value: "Longa / Storytelling (~1.300 a 2.200 caracteres)", label: "Longa / Storytelling (~1.300 a 2.200 carac.)" },
] as const;

export const CAPTION_STRUCTURE_OPTIONS = [
  "PAS (Problema, Agitação, Solução)",
  "AIDA (Atenção, Interesse, Desejo, Ação)",
  "Storytelling de Bastidores Reais",
  "Direta ao Ponto / 3 Dicas Práticas",
  "Quebra de Crença + Reposicionamento",
] as const;

export const CAPTION_EMOJI_OPTIONS = [
  "Mínimo (Executivo e sóbrio)",
  "Moderado (Marcadores e tópicos)",
  "Nenhum (100% formal)",
] as const;

export const CAROUSEL_SLIDE_COUNTS = [5, 6, 8, 10, 12] as const;

export const CAROUSEL_TYPE_OPTIONS = [
  "Passo a Passo / Guia Prático",
  "5 Erros Fatais / Checklist",
  "Desconstrução de Mito / Opinião Impopular",
  "Estudo de Caso / Antes e Depois",
  "Comparação de Alternativas / Critérios",
] as const;

export const CAROUSEL_DENSITY_OPTIONS = [
  { value: "Máx 25-30 palavras por slide (Design limpo)", label: "Máx 25-30 palavras (Design limpo)" },
  { value: "Máx 45 palavras por slide (Mais explicativo)", label: "Máx 45 palavras (Mais explicativo)" },
] as const;

export const LP_GOAL_OPTIONS = [
  { value: "Agendamento de Diagnóstico / Reunião Estratégica", label: "Agendamento de Diagnóstico / Reunião" },
  { value: "Venda Direta de Serviço / Consultoria", label: "Venda Direta de Serviço / Consultoria" },
  { value: "Captura de Lead / Isca Digital / Download", label: "Captura de Lead / Isca Digital" },
] as const;

export const META_ADS_PLACEMENT_OPTIONS = [
  "Feed & Stories (4:5 / 9:16)",
  "Reels Ads (Vídeo Curto Dinâmico)",
  "Carrossel de Oferta / Catálogo",
] as const;

export const META_ADS_OBJECTIVE_OPTIONS = [
  "Conversão Direta / Lead Qualificado",
  "Quebra de Objeção + Prova Social",
  "Oferta Direta com Urgência Real",
  "Retargeting (Público Quente)",
] as const;

export const GOOGLE_ADS_CAMPAIGN_OPTIONS = [
  "Rede de Pesquisa (Search)",
  "Performance Max (PMax)",
  "YouTube Ads / Vídeo In-Stream",
] as const;

export const GOOGLE_ADS_FOCUS_OPTIONS = [
  "Intenção de Compra / Fundo de Funil",
  "Autoridade Local & Diagnóstico",
  "Comparação / Diferenciação de Serviço",
] as const;

export const DEFAULT_TONES = [
  "Direto e didático",
  "Confrontacional respeitoso",
  "Consultivo e técnico",
  "Narrativo de bastidores",
  "Provocador e reflexivo",
] as const;

export const DEFAULT_CTAS = [
  "Iniciar conversa qualificada no WhatsApp",
  "Enviar mensagem no Direct do Instagram",
  "Comente a palavra-chave abaixo",
  "Toque no link da bio para saber mais",
  "Salve este post para consultar com sua equipe",
] as const;

export function parseReelsDurationSeconds(raw?: string | number | null): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 10 && raw <= 180) {
    return Math.round(raw);
  }
  const text = String(raw || "");
  const matches = Array.from(text.matchAll(/\b(\d{2,3})\b/g)).map((m) => Number(m[1]));
  if (matches.length > 0) {
    const target = matches[matches.length - 1];
    if (target >= 15 && target <= 180) return target;
  }
  return 45;
}

export function isReelsCategoryEligible(
  category: ReelsCategoryId,
  captureProfile?: Partial<CaptureProfile> | Record<string, unknown> | null,
): boolean {
  if (!captureProfile || typeof captureProfile !== "object") return true;
  const cp = captureProfile as Partial<CaptureProfile>;
  const videoSources = Array.isArray(cp.videoSources) ? cp.videoSources : [];
  const videoStyles = Array.isArray(cp.videoStyles) ? cp.videoStyles : [];
  const photoAssets = Array.isArray(cp.photoAssets) ? cp.photoAssets : [];
  const people = Array.isArray(cp.featuredPeople) ? cp.featuredPeople : [];
  const archiveLevel = cp.archiveLevel || "MEDIO";
  const recordingCadence = String(cp.recordingCadence || "");

  const hasSignal =
    videoSources.length > 0 ||
    videoStyles.length > 0 ||
    photoAssets.length > 0 ||
    people.length > 0 ||
    recordingCadence === "Não grava";
  if (!hasSignal) return true;

  const noVideo =
    (videoSources.includes("SEM_VIDEO") && videoSources.length === 1) ||
    recordingCadence === "Não grava";

  const hasPersonCamera =
    !noVideo &&
    (people.some((p) => Boolean(p?.recordsTalkingVideo)) ||
      videoStyles.includes("PROFISSIONAL_FALANDO"));

  const hasVoiceAudio =
    !noVideo &&
    (hasPersonCamera ||
      people.some((p) => Boolean(p?.recordsVoiceOnly)) ||
      videoStyles.includes("APENAS_VOZ"));

  const hasCaptureOrArchive =
    !noVideo &&
    (videoSources.some((s) =>
      ["PRESENCIAL_EQUIPE", "CLIENTE_ENVIA", "HIBRIDO", "ACERVO_BRUTO"].includes(s),
    ) ||
      videoStyles.includes("BROLL_MUDO") ||
      videoStyles.includes("MAOS_NA_MASSA") ||
      archiveLevel !== "BAIXO");

  switch (category) {
    case "MOTION_INFOGRAFICO":
      return true;
    case "TALKING_HEAD":
    case "TELA_VERDE_REACT":
      return hasPersonCamera;
    case "VOICE_OVER":
      return hasVoiceAudio && (hasCaptureOrArchive || photoAssets.length > 0);
    case "VOX_POP":
      return (
        !noVideo &&
        recordingCadence !== "Não grava" &&
        (videoSources.includes("PRESENCIAL_EQUIPE") ||
          videoSources.includes("HIBRIDO") ||
          videoStyles.includes("BATE_PAPO") ||
          hasPersonCamera)
      );
    case "B_ROLL_MUDO":
      return hasCaptureOrArchive;
    case "ASMR":
      return (
        !noVideo &&
        (videoStyles.includes("MAOS_NA_MASSA") ||
          videoStyles.includes("BROLL_MUDO") ||
          hasCaptureOrArchive)
      );
  }
}

export function getEligibleReelsCategories(
  captureProfile?: Partial<CaptureProfile> | Record<string, unknown> | null,
): ReelsCategoryMeta[] {
  const list = REELS_CATEGORIES.filter((c) => isReelsCategoryEligible(c.id, captureProfile));
  return list.length ? list : [REELS_CATEGORIES[REELS_CATEGORIES.length - 1]];
}

export function resolveLegacyReelsCategory(
  rawStyle?: string | null,
  captureProfile?: Partial<CaptureProfile> | Record<string, unknown> | null,
): ReelsCategoryId {
  const s = String(rawStyle || "").trim().toUpperCase();
  let candidate: ReelsCategoryId = "TALKING_HEAD";
  if (REELS_CATEGORY_IDS.includes(s as ReelsCategoryId)) {
    candidate = s as ReelsCategoryId;
  } else if (s.includes("OFF") || s.includes("VOICE") || s.includes("TELA") || s.includes("SCREEN")) {
    candidate = "VOICE_OVER";
  } else if (s.includes("VERDE") || s.includes("REACT") || s.includes("REMIX")) {
    candidate = "TELA_VERDE_REACT";
  } else if (s.includes("VOX") || s.includes("ENTREVISTA") || s.includes("PERGUNTA") || s.includes("BATE-PAPO")) {
    candidate = "VOX_POP";
  } else if (s.includes("B-ROLL") || s.includes("BROLL") || s.includes("TIMELAPSE") || s.includes("VLOG")) {
    candidate = "B_ROLL_MUDO";
  } else if (s.includes("ASMR") || s.includes("UNBOXING")) {
    candidate = "ASMR";
  } else if (s.includes("MOTION") || s.includes("INFOGRAF") || s.includes("ANIMAD")) {
    candidate = "MOTION_INFOGRAFICO";
  }

  const eligible = getEligibleReelsCategories(captureProfile);
  if (eligible.some((c) => c.id === candidate)) return candidate;
  return eligible[0].id;
}

export function parseFormatSpecs(raw: unknown): FormatSpecsConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_FORMAT_SPECS };
  const record = raw as Record<string, unknown>;
  const numSlides = Number(record.carouselSlides);
  const reelsDuration =
    typeof record.reelsDuration === "string" && record.reelsDuration.trim()
      ? record.reelsDuration
      : DEFAULT_FORMAT_SPECS.reelsDuration;
  const rawCategory =
    typeof record.reelsCategory === "string" ? record.reelsCategory.trim().toUpperCase() : "";
  const reelsStyle =
    typeof record.reelsStyle === "string" && record.reelsStyle.trim()
      ? record.reelsStyle
      : DEFAULT_FORMAT_SPECS.reelsStyle;
  return {
    contentMode: record.contentMode === "ADS" ? "ADS" : "SOCIAL_MEDIA",
    reelsDuration,
    reelsDurationTarget: parseReelsDurationSeconds(
      typeof record.reelsDurationTarget === "number" ? record.reelsDurationTarget : reelsDuration,
    ),
    reelsStyle,
    reelsCategory: REELS_CATEGORY_IDS.includes(rawCategory as ReelsCategoryId)
      ? (rawCategory as ReelsCategoryId)
      : resolveLegacyReelsCategory(reelsStyle),
    reelsIncludeOnScreen:
      typeof record.reelsIncludeOnScreen === "boolean"
        ? record.reelsIncludeOnScreen
        : DEFAULT_FORMAT_SPECS.reelsIncludeOnScreen,
    reelsIncludeBroll:
      typeof record.reelsIncludeBroll === "boolean"
        ? record.reelsIncludeBroll
        : DEFAULT_FORMAT_SPECS.reelsIncludeBroll,
    reelsIncludeDeliveryNotes:
      typeof record.reelsIncludeDeliveryNotes === "boolean"
        ? record.reelsIncludeDeliveryNotes
        : DEFAULT_FORMAT_SPECS.reelsIncludeDeliveryNotes,
    captionLength:
      typeof record.captionLength === "string" && record.captionLength.trim()
        ? record.captionLength
        : DEFAULT_FORMAT_SPECS.captionLength,
    captionStructure:
      typeof record.captionStructure === "string" && record.captionStructure.trim()
        ? record.captionStructure
        : DEFAULT_FORMAT_SPECS.captionStructure,
    captionEmojiLevel:
      typeof record.captionEmojiLevel === "string" && record.captionEmojiLevel.trim()
        ? record.captionEmojiLevel
        : DEFAULT_FORMAT_SPECS.captionEmojiLevel,
    captionIncludeAltHook:
      typeof record.captionIncludeAltHook === "boolean"
        ? record.captionIncludeAltHook
        : DEFAULT_FORMAT_SPECS.captionIncludeAltHook,
    captionIncludeHashtags:
      typeof record.captionIncludeHashtags === "boolean"
        ? record.captionIncludeHashtags
        : DEFAULT_FORMAT_SPECS.captionIncludeHashtags,
    carouselSlides:
      Number.isFinite(numSlides) && numSlides >= 3 && numSlides <= 20
        ? Math.round(numSlides)
        : DEFAULT_FORMAT_SPECS.carouselSlides,
    carouselType:
      typeof record.carouselType === "string" && record.carouselType.trim()
        ? record.carouselType
        : DEFAULT_FORMAT_SPECS.carouselType,
    carouselWordLimit:
      typeof record.carouselWordLimit === "string" && record.carouselWordLimit.trim()
        ? record.carouselWordLimit
        : DEFAULT_FORMAT_SPECS.carouselWordLimit,
    carouselIncludeSaveShare:
      typeof record.carouselIncludeSaveShare === "boolean"
        ? record.carouselIncludeSaveShare
        : DEFAULT_FORMAT_SPECS.carouselIncludeSaveShare,
    lpGoal:
      typeof record.lpGoal === "string" && record.lpGoal.trim()
        ? record.lpGoal
        : DEFAULT_FORMAT_SPECS.lpGoal,
    lpIncludePains:
      typeof record.lpIncludePains === "boolean"
        ? record.lpIncludePains
        : DEFAULT_FORMAT_SPECS.lpIncludePains,
    lpIncludeFaq:
      typeof record.lpIncludeFaq === "boolean"
        ? record.lpIncludeFaq
        : DEFAULT_FORMAT_SPECS.lpIncludeFaq,
    lpIncludeGuarantee:
      typeof record.lpIncludeGuarantee === "boolean"
        ? record.lpIncludeGuarantee
        : DEFAULT_FORMAT_SPECS.lpIncludeGuarantee,
    metaAdsPlacement:
      typeof record.metaAdsPlacement === "string" && record.metaAdsPlacement.trim()
        ? record.metaAdsPlacement
        : DEFAULT_FORMAT_SPECS.metaAdsPlacement,
    metaAdsObjective:
      typeof record.metaAdsObjective === "string" && record.metaAdsObjective.trim()
        ? record.metaAdsObjective
        : DEFAULT_FORMAT_SPECS.metaAdsObjective,
    metaAdsVariations:
      typeof record.metaAdsVariations === "boolean"
        ? record.metaAdsVariations
        : DEFAULT_FORMAT_SPECS.metaAdsVariations,
    googleAdsCampaignType:
      typeof record.googleAdsCampaignType === "string" && record.googleAdsCampaignType.trim()
        ? record.googleAdsCampaignType
        : DEFAULT_FORMAT_SPECS.googleAdsCampaignType,
    googleAdsFocus:
      typeof record.googleAdsFocus === "string" && record.googleAdsFocus.trim()
        ? record.googleAdsFocus
        : DEFAULT_FORMAT_SPECS.googleAdsFocus,
    googleAdsIncludeExtensions:
      typeof record.googleAdsIncludeExtensions === "boolean"
        ? record.googleAdsIncludeExtensions
        : DEFAULT_FORMAT_SPECS.googleAdsIncludeExtensions,
  };
}

export function normalizeWriterFormat(raw?: string | null): WriterFormatKey {
  if (!raw) return "REELS";
  const f = raw.toUpperCase();
  if (f.includes("REEL") || f.includes("VIDEO") || f.includes("VÍDEO")) return "REELS";
  if (f.includes("CARRO")) return "CAROUSEL";
  if (f.includes("SITE") || f.includes("LANDING") || f.includes("LP")) return "LANDING_PAGE";
  if (f.includes("META") || f.includes("FACEBOOK")) return "META_ADS";
  if (f.includes("GOOGLE") || f.includes("PESQUISA") || f.includes("BUSCA")) return "GOOGLE_ADS";
  return "CAPTION";
}

export function writerFormatToCalendarFormat(fmt: WriterFormatKey): string {
  if (fmt === "REELS") return "Reels";
  if (fmt === "CAROUSEL") return "Carrossel";
  if (fmt === "LANDING_PAGE") return "Landing page";
  return "Post estático";
}

export function buildTechnicalFormatPromptLines(format: WriterFormatKey, specs: FormatSpecsConfig): string[] {
  const lines: string[] = [];
  if (format === "REELS") {
    const catMeta = REELS_CATEGORIES.find((c) => c.id === specs.reelsCategory);
    lines.push(`• Duração estimada do vídeo: ${specs.reelsDuration} (limite alvo: ${specs.reelsDurationTarget}s).`);
    lines.push(`• Categoria de Reels: ${catMeta ? `${catMeta.label} (${catMeta.natureLabel})` : specs.reelsStyle}.`);
    lines.push("• Estrutura narrativa em 4 blocos: Gancho (0–3s) -> Ponte (3–8s) -> Desenvolvimento -> Fechamento + CTA.");
    lines.push("• Fluxo em 2 etapas: Etapa 1 aprova o texto/guia corrido puro; Etapa 2 gera a decupagem técnica com tempos e cenas sobre o texto aprovado.");
    if (specs.reelsIncludeOnScreen) lines.push("• Etapa 2: incluir indicações de [Texto na tela] derivado do texto aprovado.");
    if (specs.reelsIncludeBroll) lines.push("• Etapa 2: incluir sugestões funcionais de Cena / B-roll compatíveis com o perfil de captação.");
    if (specs.reelsIncludeDeliveryNotes) lines.push("• Etapa 2: incluir guia de gravação/edição (tom, energia, enquadramento funcional).");
  } else if (format === "CAPTION") {
    lines.push(`• Extensão da legenda: ${specs.captionLength}.`);
    lines.push(`• Estrutura de copy: ${specs.captionStructure}.`);
    lines.push(`• Uso de emojis: ${specs.captionEmojiLevel} (máximo 2 por peça).`);
    lines.push("• Storytelling e Proximidade: Parágrafos que conversam entre si com situação cotidiana real, sem listas secas ou frases isoladas.");
    if (specs.captionIncludeAltHook) lines.push("• Forneça 1 opção alternativa de primeiro parágrafo/gancho de abertura (para teste A/B).");
    lines.push("• Use quebras de linha limpas para garantir leitura escaneável no smartphone.");
    if (specs.captionIncludeHashtags) lines.push("• Inclua 4 a 6 hashtags estratégicas e nichadas ao final.");
  } else if (format === "CAROUSEL") {
    lines.push(`• Quantidade de slides: exatamente ${specs.carouselSlides} slides por opção.`);
    lines.push(`• Tipo de estrutura: ${specs.carouselType}.`);
    lines.push(`• Limite de palavras: ${specs.carouselWordLimit}.`);
    lines.push("• Crie DUAS OPÇÕES COMPLETAS de carrossel (Estrutura A e Estrutura B) slide a slide, com raciocínio encadeado entre os slides.");
    lines.push("• Slide 1 (Capa): Título com gancho que soe como um pensamento real do cliente + subtítulo explicativo curto.");
    lines.push("• Slides intermediários: Apenas uma ideia central por slide para leitura rápida.");
    if (specs.carouselIncludeSaveShare) lines.push("• Slide final: Resumo dos pontos + CTA claro convidando a SALVAR e COMPARTILHAR.");
  } else if (format === "LANDING_PAGE") {
    lines.push(`• Objetivo da Landing Page: ${specs.lpGoal}.`);
    lines.push("• Estrutura completa de copy dividida em blocos de conversão com parágrafos que conversam entre si:");
    lines.push("  - Dobra Superior (Hero): Headline de impacto autêntica, subheadline explicativa, CTA e pontos de valor.");
    if (specs.lpIncludePains) lines.push("  - Dores e Sintomas do ICP: Conexão imediata com os problemas cotidianos que o cliente enfrenta.");
    lines.push("  - Como Funciona / Solução: Passo a passo claro da entrega.");
    lines.push("  - Diferenciais e Autoridade: Por que esta marca/serviço.");
    if (specs.lpIncludeFaq) lines.push("  - FAQ: 4 a 5 dúvidas mais frequentes respondidas estrategicamente.");
    if (specs.lpIncludeGuarantee) lines.push("  - Chamada Final de Ação: CTA forte com garantia e alívio de risco (sem inventar termos não confirmados).");
  } else if (format === "META_ADS") {
    lines.push(`• Posicionamento no Meta Ads: ${specs.metaAdsPlacement}.`);
    lines.push(`• Objetivo estratégico do anúncio: ${specs.metaAdsObjective}.`);
    lines.push("• Entregue: Gancho das 2 primeiras linhas (para parar a rolagem), Texto Principal persuasivo, Headline do link e Descrição do botão/CTA.");
    if (specs.metaAdsVariations) lines.push("• Crie DUAS variações completas (Variação A: Foco em Dor/Diagnóstico; Variação B: Foco em Transformação/Autoridade).");
  } else if (format === "GOOGLE_ADS") {
    lines.push(`• Tipo de campanha Google Ads: ${specs.googleAdsCampaignType}.`);
    lines.push(`• Foco da intenção de busca: ${specs.googleAdsFocus}.`);
    lines.push("• Entregue até 10 Títulos (MÁXIMO RIGOROSO DE 30 CARACTERES cada) e 4 Descrições (MÁXIMO RIGOROSO DE 90 CARACTERES cada).");
    if (specs.googleAdsIncludeExtensions) lines.push("• Inclua sugestões de Sitelinks (título + 2 descrições curtas) e Frases de Destaque.");
  }
  lines.push("• LISTA NEGRA DE CLICHÊS DE IA (PROIBIDO USAR): 'desbloqueie', 'eleve', 'potencialize', 'mergulhe', 'no cenário atual', 'transforme sua jornada', 'alavanque', 'mude o jogo', 'solução definitiva'.");
  return lines;
}
