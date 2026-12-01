import type { CaptureProfile, PillarFunctionRole, ProductionFriction } from "@/modules/clients/editorial-angles-catalog";

export type AttentionStage = "CAPTURE" | "DIRECT" | "SUSTAIN";
export type VisualAttentionCategory = "COMPOSITION" | "DYNAMIC";
export type PriorityQuadrant = "QUICK_WIN" | "BIG_BET" | "FILLER" | "DROP_OR_SIMPLIFY";

export const BRAINSTORM_ORIGIN_TYPES = [
  { id: "VOC_DUVIDA", label: "Voz do Cliente (Dúvida)" },
  { id: "OBJECAO", label: "Objeção de Venda" },
  { id: "AVALIACAO", label: "Avaliação / Comentário" },
  { id: "INIMIGO_COMUM", label: "Inimigo Comum / Tensão" },
  { id: "SWIPE_FILE", label: "Swipe File (Referência)" },
  { id: "BASTIDOR", label: "Bastidor Real" },
  { id: "AI_BATCH", label: "Geração por IA" },
  { id: "NEWS_TREND", label: "Notícia / Trend" },
  { id: "RECYCLE", label: "Reciclagem de Vencedor" },
] as const;

export type BrainstormOriginType = (typeof BRAINSTORM_ORIGIN_TYPES)[number]["id"];

export const GENERATION_TECHNIQUES = [
  { id: "STANDARD", label: "Padrão (Linha Editorial)" },
  { id: "REVERSE", label: "Brainstorm Reverso (Inversão)" },
  { id: "ANALOGY", label: "Transferência de Nicho (Analogias)" },
  { id: "WHAT_IF_LADDER", label: 'Escada do "Mas e se..."' },
  { id: "SLICE_4", label: "Fatiamento (1 Tese → 4 Ângulos)" },
  { id: "RECYCLE", label: "Reciclagem Baseada em Performance" },
] as const;

export type GenerationTechnique = (typeof GENERATION_TECHNIQUES)[number]["id"];

export interface CommunicationAttentionMechanism {
  id: string;
  name: string;
  stage: AttentionStage;
  description: string;
  mappedTrigger: string;
}

export const COMMUNICATION_ATTENTION_MECHANISMS: CommunicationAttentionMechanism[] = [
  // CAPTURAR (0-3s / Capa / Headline)
  {
    id: "quebra_de_padrao",
    name: "Quebra de padrão",
    stage: "CAPTURE",
    description: "Interrompe uma sequência previsível de estímulos.",
    mappedTrigger: "Incongruência / Quebra de expectativa",
  },
  {
    id: "curiosidade",
    name: "Curiosidade",
    stage: "CAPTURE",
    description: "Cria uma lacuna de informação que a pessoa deseja preencher.",
    mappedTrigger: "Curiosidade",
  },
  {
    id: "novidade",
    name: "Novidade",
    stage: "CAPTURE",
    description: "Apresenta algo novo, diferente ou inesperado.",
    mappedTrigger: "Novidade",
  },
  {
    id: "contraste",
    name: "Contraste",
    stage: "CAPTURE",
    description: "Destaca uma informação em relação às demais.",
    mappedTrigger: "Contraste",
  },
  {
    id: "surpresa",
    name: "Surpresa",
    stage: "CAPTURE",
    description: "Contraria uma expectativa imediata.",
    mappedTrigger: "Incongruência / Quebra de expectativa",
  },
  {
    id: "incongruencia",
    name: "Incongruência",
    stage: "CAPTURE",
    description: "Combina elementos aparentemente incompatíveis.",
    mappedTrigger: "Incongruência / Quebra de expectativa",
  },
  {
    id: "ameaca",
    name: "Ameaça",
    stage: "CAPTURE",
    description: "Evidencia um risco ou uma possível perda.",
    mappedTrigger: "Aversão à perda",
  },
  {
    id: "beneficio",
    name: "Benefício",
    stage: "CAPTURE",
    description: "Apresenta uma recompensa ou transformação desejada.",
    mappedTrigger: "Visão de futuro",
  },

  // DIRECIONAR (Corpo / Desenvolvimento)
  {
    id: "relevancia",
    name: "Relevância",
    stage: "DIRECT",
    description: "Apresenta algo diretamente relacionado aos interesses do público.",
    mappedTrigger: "Razão / Porquê",
  },
  {
    id: "identificacao",
    name: "Identificação",
    stage: "DIRECT",
    description: "Faz a pessoa reconhecer sua própria realidade no conteúdo.",
    mappedTrigger: "Identificação",
  },
  {
    id: "especificidade",
    name: "Especificidade",
    stage: "DIRECT",
    description: "Utiliza números, fatos e situações concretas.",
    mappedTrigger: "Especificidade",
  },
  {
    id: "conflito",
    name: "Conflito",
    stage: "DIRECT",
    description: "Apresenta uma contradição ou tensão real do mercado.",
    mappedTrigger: "Inimigo comum",
  },
  {
    id: "reconhecimento",
    name: "Reconhecimento",
    stage: "DIRECT",
    description: "Utiliza elementos familiares ao público.",
    mappedTrigger: "Pertencimento",
  },
  {
    id: "estimulo_sensorial",
    name: "Estímulo sensorial",
    stage: "DIRECT",
    description: "Explora sons, cores, texturas e cenas vívidas.",
    mappedTrigger: "Empatia",
  },

  // SUSTENTAR (Retenção até o CTA)
  {
    id: "inconclusao",
    name: "Inconclusão (Open Loop)",
    stage: "SUSTAIN",
    description: "Mantém uma informação em aberto, incentivando a continuidade até o final.",
    mappedTrigger: "Antecipação",
  },
  {
    id: "antecipacao",
    name: "Antecipação",
    stage: "SUSTAIN",
    description: "Gera expectativa sobre o que acontecerá ou será revelado em seguida.",
    mappedTrigger: "Antecipação",
  },
  {
    id: "emocao",
    name: "Emoção",
    stage: "SUSTAIN",
    description: "Desperta sentimentos que aumentam o envolvimento e retenção.",
    mappedTrigger: "Empatia",
  },
  {
    id: "movimento_narrativo",
    name: "Movimento",
    stage: "SUSTAIN",
    description: "Progressão ágil de ideias, cenas ou argumentos sem estagnação.",
    mappedTrigger: "Simplicidade",
  },
];

export interface VisualAttentionMechanism {
  id: string;
  name: string;
  category: VisualAttentionCategory;
  description: string;
  applicableFormats: Array<"REELS_COVER" | "CAROUSEL_CARDS" | "FEED_IMAGE" | "AD_CREATIVE">;
}

export const VISUAL_ATTENTION_MECHANISMS: VisualAttentionMechanism[] = [
  {
    id: "hierarquia_visual",
    name: "Hierarquia visual",
    category: "COMPOSITION",
    description: "Diferentes tamanhos e pesos tipográficos guiando a leitura imediata.",
    applicableFormats: ["REELS_COVER", "CAROUSEL_CARDS", "FEED_IMAGE", "AD_CREATIVE"],
  },
  {
    id: "contraste_cromatico",
    name: "Contraste cromático",
    category: "COMPOSITION",
    description: "Destaque do elemento ou palavra-chave por meio das cores.",
    applicableFormats: ["REELS_COVER", "CAROUSEL_CARDS", "FEED_IMAGE", "AD_CREATIVE"],
  },
  {
    id: "foco_seletivo",
    name: "Foco seletivo",
    category: "COMPOSITION",
    description: "Desfoque de elementos secundários para destacar o sujeito principal.",
    applicableFormats: ["REELS_COVER", "FEED_IMAGE", "AD_CREATIVE"],
  },
  {
    id: "isolamento",
    name: "Isolamento (espaço negativo)",
    category: "COMPOSITION",
    description: "Espaço negativo limpo ao redor de um elemento ou texto importante.",
    applicableFormats: ["CAROUSEL_CARDS", "FEED_IMAGE", "REELS_COVER", "AD_CREATIVE"],
  },
  {
    id: "direcionamento",
    name: "Direcionamento",
    category: "COMPOSITION",
    description: "Linhas, olhares e elementos que conduzem a visão para o título ou CTA.",
    applicableFormats: ["FEED_IMAGE", "AD_CREATIVE", "CAROUSEL_CARDS"],
  },
  {
    id: "profundidade",
    name: "Profundidade",
    category: "COMPOSITION",
    description: "Sobreposição, perspectiva e camadas visuais.",
    applicableFormats: ["FEED_IMAGE", "REELS_COVER", "AD_CREATIVE"],
  },
  {
    id: "movimento_visual",
    name: "Movimento",
    category: "DYNAMIC",
    description: "Deslocamentos e animações de textos, objetos e ícones.",
    applicableFormats: ["REELS_COVER", "AD_CREATIVE"],
  },
  {
    id: "ritmo",
    name: "Ritmo",
    category: "DYNAMIC",
    description: "Alternância entre cortes ou transições rápidas e pausas estratégicas.",
    applicableFormats: ["REELS_COVER", "CAROUSEL_CARDS"],
  },
  {
    id: "mudanca_escala",
    name: "Mudança de escala",
    category: "DYNAMIC",
    description: "Ampliação e redução de elementos para enfatizar pontos-chave.",
    applicableFormats: ["CAROUSEL_CARDS", "REELS_COVER", "FEED_IMAGE", "AD_CREATIVE"],
  },
  {
    id: "transformacao",
    name: "Transformação",
    category: "DYNAMIC",
    description: "Alteração progressiva de formas, cenários ou estados (antes/depois).",
    applicableFormats: ["CAROUSEL_CARDS", "AD_CREATIVE", "REELS_COVER"],
  },
  {
    id: "sincronia_audiovisual",
    name: "Sincronia audiovisual",
    category: "DYNAMIC",
    description: "Movimentos e textos sincronizados com batidas, sons ou narração.",
    applicableFormats: ["REELS_COVER"],
  },
  {
    id: "mudanca_composicao",
    name: "Mudança de composição",
    category: "DYNAMIC",
    description: "Reorganização dinâmica dos elementos entre slides ou cenas.",
    applicableFormats: ["CAROUSEL_CARDS", "REELS_COVER"],
  },
];

export function pickVisualMechanismsForFormat(
  visualType: "REELS_COVER" | "CAROUSEL_CARDS" | "FEED_IMAGE" | "AD_CREATIVE",
  limit = 2,
): VisualAttentionMechanism[] {
  return VISUAL_ATTENTION_MECHANISMS.filter((m) => m.applicableFormats.includes(visualType)).slice(
    0,
    limit,
  );
}

/**
 * Lists all visual attention mechanisms compatible with visualType, filtering out
 * "Transformação" (before/after) when business_sector or regulatory_restrictions disallow it.
 */
export function listEligibleVisualMechanisms(
  visualType: "REELS_COVER" | "CAROUSEL_CARDS" | "FEED_IMAGE" | "AD_CREATIVE",
  options?: {
    businessSector?: string | null;
    regulatoryRestrictions?: string | null;
  },
): VisualAttentionMechanism[] {
  const disallowTransformation =
    options?.businessSector === "SAUDE" ||
    /antes\s*(?:e|vs|\/|-)\s*depois|before\s*(?:and|vs|\/|-)\s*after/i.test(
      String(options?.regulatoryRestrictions || ""),
    );

  return VISUAL_ATTENTION_MECHANISMS.filter(
    (m) =>
      m.applicableFormats.includes(visualType) &&
      (!disallowTransformation || m.id !== "transformacao"),
  );
}

export function getDefaultAttentionForPillar(role?: PillarFunctionRole | null): {
  capture: string;
  sustain: string;
} {
  switch (role) {
    case "ATRACAO":
      return { capture: "Quebra de padrão", sustain: "Inconclusão (Open Loop)" };
    case "AUTORIDADE":
      return { capture: "Curiosidade", sustain: "Especificidade" };
    case "CONEXAO":
      return { capture: "Identificação", sustain: "Emoção" };
    case "PROVA_SOCIAL":
      return { capture: "Contraste", sustain: "Antecipação" };
    case "CONVERSAO":
      return { capture: "Benefício", sustain: "Antecipação" };
    default:
      return { capture: "Curiosidade", sustain: "Inconclusão (Open Loop)" };
  }
}

/**
 * Classifies an idea into the Impact x Effort matrix using Qualification scores,
 * angle friction, and the client's real capture profile.
 */
export function computePriorityQuadrant(params: {
  soWhatScore?: number;
  specificityScore?: number;
  connectsToOffer?: boolean;
  productionFriction?: ProductionFriction;
  format?: string;
  captureProfile?: Partial<CaptureProfile> | null;
}): PriorityQuadrant {
  const soWhat = params.soWhatScore ?? 3;
  const spec = params.specificityScore ?? 3;
  const impactScore = (soWhat + spec) / 2 + (params.connectsToOffer ? 0.5 : 0);
  const highImpact = impactScore >= 3.5;

  const noVideo =
    params.captureProfile?.videoSources?.includes("SEM_VIDEO") &&
    params.captureProfile.videoSources.length === 1;
  const isReelsWithoutVideo = noVideo && params.format === "Reels";
  const highEffort =
    params.productionFriction === "ELABORADO" ||
    isReelsWithoutVideo ||
    (params.productionFriction === "MEDIO" && params.captureProfile?.archiveLevel === "BAIXO");

  if (highImpact && !highEffort) return "QUICK_WIN";
  if (highImpact && highEffort) return "BIG_BET";
  if (!highImpact && !highEffort) return "FILLER";
  return "DROP_OR_SIMPLIFY";
}
