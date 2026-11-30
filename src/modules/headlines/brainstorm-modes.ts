export const brainstormModes = {
  PILLARS: "Pilares e assuntos",
  NEWS: "Surfar na Onda",
  TRENDS: "Tendências",
  SEASONAL: "Datas Sazonais",
  FREE: "Pedido Livre",
} as const;

export type BrainstormMode = keyof typeof brainstormModes;

export const BRAINSTORM_ANGLES = [
  { id: "PAIN", label: "Dor ou dificuldade do público", questionPrompt: "Qual dor ou dificuldade você quer focar?" },
  { id: "DESIRE", label: "Desejo ou resultado esperado", questionPrompt: "Qual desejo ou resultado esperado destacar?" },
  { id: "FAQ", label: "Dúvida frequente", questionPrompt: "Qual dúvida frequente você quer esclarecer?" },
  { id: "OBJECTION", label: "Objeção de compra", questionPrompt: "Qual objeção você quer trabalhar?" },
  { id: "SOLUTION", label: "Solução ou modo de fazer", questionPrompt: "Qual solução ou modo de fazer você quer apresentar?" },
  { id: "PROOF", label: "Prova, demonstração ou bastidores", questionPrompt: "O que temos para mostrar?" },
  { id: "EXPLORE", label: "Explorar ângulos diferentes", questionPrompt: "Qual foco ou tema você gostaria de explorar?" },
] as const;

export type BrainstormAngleId = typeof BRAINSTORM_ANGLES[number]["id"];

export const TREND_STYLE_OPTIONS = [
  { id: "AUTO", label: "Automático (IA escolhe)" },
  { id: "REELS_AUDIO", label: "Trend / Áudio de Reels" },
  { id: "CONTROVERSY", label: "Opinião forte / Polêmica do nicho" },
  { id: "MYTH_VS_REALITY", label: "Mito vs Realidade" },
  { id: "EXPECTATION_VS_REALITY", label: "Expectativa vs Realidade" },
] as const;

export const SEASONAL_FOCUS_OPTIONS = [
  { id: "AUTO", label: "Automático (melhor encaixe)" },
  { id: "COMMERCIAL", label: "Campanha de Venda / Oferta" },
  { id: "EDUCATIONAL", label: "Educativo ligado ao momento" },
  { id: "HUMAN", label: "Homenagem / Conexão humana" },
] as const;

export const FREE_GOAL_OPTIONS = [
  { id: "AUTO", label: "Automático" },
  { id: "ATTRACT", label: "Atrair atenção" },
  { id: "EDUCATE", label: "Educar / Gerar autoridade" },
  { id: "OBJECTION", label: "Quebrar objeção de compra" },
  { id: "SELL", label: "Gerar orçamento / Venda" },
  { id: "BEHIND_THE_SCENES", label: "Bastidores / Dia a dia" },
] as const;

export const FREE_TECHNIQUE_OPTIONS = [
  { id: "STANDARD", label: "Direto ao ponto" },
  { id: "REVERSE", label: "Inversão (Erros a evitar)" },
  { id: "ANALOGY", label: "Analogia / Comparação" },
  { id: "WHAT_IF_LADDER", label: "Objeções ('E se...')" },
  { id: "RECYCLE", label: "Reciclar posts que deram certo" },
] as const;

export interface FocusSuggestion {
  id: string;
  title: string;
  description: string;
  angleId: BrainstormAngleId;
  angleFocus: string;
  rationale: string;
}
