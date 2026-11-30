import type { BrainstormAngleId } from "@/modules/headlines/brainstorm-modes";
import { socialFormats, type publicationPlatforms } from "./content-delivery";
import type { BusinessSector } from "./types";

export const ALL_BUSINESS_SECTORS: BusinessSector[] = ["COMERCIO", "SERVICOS", "SAUDE"];

export type FunnelStage = "TOP" | "MIDDLE" | "BOTTOM" | "AFTER_SALE";
export type JourneyStage = "DISCOVERY" | "PROBLEM" | "CONSIDERATION" | "DECISION" | "RETENTION";
export type PillarFunctionRole =
  | "ATRACAO"
  | "AUTORIDADE"
  | "CONEXAO"
  | "PROVA_SOCIAL"
  | "CONVERSAO"
  | "CUSTOM";

export type SocialFormat = (typeof socialFormats)[number];
export type PublicationPlatform = (typeof publicationPlatforms)[number];
export type ProductionFriction = "RAPIDO" | "MEDIO" | "ELABORADO";
export type CaptureRequirement =
  | "ANY"
  | "AUDIO_OR_TEXT"
  | "SIMPLE_VISUAL"
  | "VIDEO_TALKING"
  | "CLIENT_TESTIMONIAL_VIDEO";

export const JOURNEY_TO_AWARENESS_LABEL: Record<JourneyStage, string> = {
  DISCOVERY: "Não reconhece o problema",
  PROBLEM: "Reconhece o problema",
  CONSIDERATION: "Conhece as soluções",
  DECISION: "Conhece a oferta e precisa decidir",
  RETENTION: "Uso, relacionamento e fidelização",
};

/**
 * Translates a canonical JourneyStage into the exact awareness label used by Headlines.
 */
export function journeyToAwarenessLabel(journey?: JourneyStage | null): string {
  if (!journey) return "Pedir recomendação";
  return JOURNEY_TO_AWARENESS_LABEL[journey] ?? "Pedir recomendação";
}

export const PHOTO_ASSET_OPTIONS = [
  { id: "PROFISSIONAL_UNICO", label: "Profissional único (retrato/posado)", group: "Pessoas" },
  { id: "MULTIPLOS_PROFISSIONAIS", label: "Múltiplos profissionais (nomes cadastrados)", group: "Pessoas" },
  { id: "EQUIPE_REUNIDA", label: "Equipe reunida / Time", group: "Pessoas" },
  { id: "LIFESTYLE_HUMANO", label: "Lifestyle / Cotidiano do porta-voz", group: "Pessoas" },
  { id: "EMPRESA_FACHADA", label: "Empresa (fachada / externa)", group: "Estrutura" },
  { id: "EMPRESA_INTERIOR", label: "Empresa (ambiente interno / recepção / salas)", group: "Estrutura" },
  { id: "ATENDIMENTO_ACAO", label: "Atendimento / Bastidores em ação", group: "Estrutura" },
  { id: "EQUIPAMENTOS_DETALHES", label: "Equipamentos / Tecnologia / Detalhes físicos", group: "Estrutura" },
  { id: "PRODUTOS_VITRINE", label: "Produtos / Embalagens / Vitrine", group: "Ofertas & Provas" },
  { id: "MOCKUPS_TELAS", label: "Mockups / Telas do sistema / Produto digital", group: "Ofertas & Provas" },
  { id: "ANTES_DEPOIS", label: "Antes & Depois / Resultados reais autorizados", group: "Ofertas & Provas" },
  { id: "PRINTS_AVALIACOES", label: "Prints / Avaliações reais autorizadas", group: "Ofertas & Provas" },
  { id: "EVENTOS_CERTIFICADOS", label: "Eventos / Palestras / Certificações", group: "Ofertas & Provas" },
  { id: "BANCO_IMAGENS", label: "Banco de imagens permitido", group: "Alternativas" },
  { id: "IMAGENS_IA", label: "Imagens geradas por IA permitidas", group: "Alternativas" },
  { id: "DESIGN_TIPOGRAFICO", label: "Design tipográfico puro (sem fotos)", group: "Alternativas" },
] as const;

export const VIDEO_SOURCE_OPTIONS = [
  { id: "PRESENCIAL_EQUIPE", label: "Gravação presencial pela equipe da agência" },
  { id: "CLIENTE_ENVIA", label: "Cliente grava e envia remotamente" },
  { id: "HIBRIDO", label: "Híbrido (presencial periódico + envios remotos)" },
  { id: "ACERVO_BRUTO", label: "Acervo bruto já existente (B-rolls no Drive)" },
  { id: "DEPOIMENTOS_CLIENTES", label: "Depoimentos / Vídeos enviados por clientes" },
  { id: "SEM_VIDEO", label: "Sem captação de vídeo (somente motion / design / banco)" },
] as const;

export const VIDEO_STYLE_OPTIONS = [
  { id: "PROFISSIONAL_FALANDO", label: "Profissional falando para a câmera" },
  { id: "BATE_PAPO", label: "Múltiplos profissionais / Bate-papo / Entrevista" },
  { id: "BROLL_MUDO", label: "Aparece em ação sem falar (B-roll mudo + texto na tela)" },
  { id: "APENAS_VOZ", label: "Apenas voz / Narração (WhatsApp / voice-over + B-roll)" },
  { id: "SEM_ROSTO_SEM_VOZ", label: "Sem rosto e sem voz (motion, tipografia, prints ou tela)" },
  { id: "MAOS_NA_MASSA", label: "Mãos na massa / POV / Demonstração do produto (sem rosto)" },
  { id: "AVATAR_IA", label: "Avatar / Voz sintética de IA (usar com cautela)" },
] as const;

export const PRODUCTION_NOTE_OPTIONS = [
  { id: "TELEPROMPTER", label: "Usa teleprompter" },
  { id: "TOPICOS", label: "Prefere tópicos (sem decoreba)" },
  { id: "MICROFONE_LUZ", label: "Possui microfone/iluminação básica" },
] as const;

export const RECORDING_CADENCE_OPTIONS = [
  "Semanal",
  "Quinzenal",
  "1 diária/mês",
  "Sob demanda",
  "Não grava",
] as const;

export interface FeaturedPerson {
  id: string;
  name: string;
  role: string;
  hasPhotos: boolean;
  recordsTalkingVideo: boolean;
  recordsVoiceOnly: boolean;
}

export interface CaptureProfile {
  featuredPeople: FeaturedPerson[];
  photoAssets: string[];
  videoSources: string[];
  videoStyles: string[];
  productionNotes: string[];
  recordingCadence: string;
  archiveLevel: "ALTO" | "MEDIO" | "BAIXO";
  archiveDriveUrl: string;
}

export interface EditorialPillarTemplate {
  functionRole: Exclude<PillarFunctionRole, "CUSTOM">;
  name: string;
  funnelStage: FunnelStage;
  weightPercent: number;
  defaultCta: string;
  description: string;
  orderIndex: number;
}

export const DEFAULT_EDITORIAL_PILLARS: EditorialPillarTemplate[] = [
  {
    functionRole: "ATRACAO",
    name: "Atração",
    funnelStage: "TOP",
    weightPercent: 30,
    defaultCta: "Compartilhe com quem precisa ver isso e siga o perfil.",
    description: "Descoberta, alcance e quebra de padrão para atrair novos seguidores qualificados.",
    orderIndex: 1,
  },
  {
    functionRole: "AUTORIDADE",
    name: "Educação e Autoridade",
    funnelStage: "MIDDLE",
    weightPercent: 30,
    defaultCta: "Salve este conteúdo para consultar depois ou mande sua dúvida.",
    description: "Tutoriais, análises e aprofundamento técnico que posicionam a marca como referência.",
    orderIndex: 2,
  },
  {
    functionRole: "CONEXAO",
    name: "Conexão e Marca",
    funnelStage: "MIDDLE",
    weightPercent: 20,
    defaultCta: "Me conta nos comentários: você também passa por isso?",
    description: "Valores, rotina, bastidores e posicionamento humano para gerar identificação.",
    orderIndex: 3,
  },
  {
    functionRole: "PROVA_SOCIAL",
    name: "Prova Social e Quebra de Objeção",
    funnelStage: "BOTTOM",
    weightPercent: 10,
    defaultCta: "Envie uma mensagem no Direct para entender como funciona no seu caso.",
    description: "Casos reais, respostas a objeções comerciais e segurança para quem está avaliando contratar.",
    orderIndex: 4,
  },
  {
    functionRole: "CONVERSAO",
    name: "Conversão e Oferta",
    funnelStage: "BOTTOM",
    weightPercent: 10,
    defaultCta: "Clique no link da bio ou chame no WhatsApp para agendar.",
    description: "Apresentação clara das ofertas, diagnósticos e convites diretos para ação comercial.",
    orderIndex: 5,
  },
];

export interface EditorialAngleDefinition {
  key: string;
  number: number;
  pillarRole: Exclude<PillarFunctionRole, "CUSTOM">;
  name: string;
  description: string;
  exampleHook: string;
  journeyStage: JourneyStage;
  targetMetric: string;
  productionFriction: ProductionFriction;
  recommendedFormats: SocialFormat[];
  captureRequirement: CaptureRequirement;
  brainstormAngleId: BrainstormAngleId;
  suggestedStructures: string[];
  suggestedHeadlineAngles: string[];
}

export const EDITORIAL_ANGLES_CATALOG: EditorialAngleDefinition[] = [
  // PILAR 1 — ATRAÇÃO (1-10)
  {
    key: "at_mito_verdade",
    number: 1,
    pillarRole: "ATRACAO",
    name: "Mito vs. Verdade",
    description: "Quebra crença popular errada do nicho com contraste direto.",
    exampleHook: "A maioria acha que X resolve, mas na prática isso piora Y.",
    journeyStage: "DISCOVERY",
    targetMetric: "Compartilhamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Mito e verdade", "Quebra de padrão"],
    suggestedHeadlineAngles: ["Erro invisível", "Comparação"],
  },
  {
    key: "at_erro_silencioso",
    number: 2,
    pillarRole: "ATRACAO",
    name: "O Erro Silencioso",
    description: "Mostra erro cotidiano que gera prejuízo sem o público notar.",
    exampleHook: "O erro invisível que está drenando seu resultado todo mês.",
    journeyStage: "PROBLEM",
    targetMetric: "Alcance / Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Erro comum", "Alerta"],
    suggestedHeadlineAngles: ["Erro invisível", "Prevenção"],
  },
  {
    key: "at_opiniao_impopular",
    number: 3,
    pillarRole: "ATRACAO",
    name: "Opinião Impopular / Tese Contrária",
    description: "Posicionamento firme contra um hábito ou promessa batida do mercado.",
    exampleHook: "Opinião impopular: parar de fazer X é o que destrava Y.",
    journeyStage: "DISCOVERY",
    targetMetric: "Comentários",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Post estático", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Provocação", "Inimigo comum"],
    suggestedHeadlineAngles: ["Diferenciação"],
  },
  {
    key: "at_surfar_na_onda",
    number: 4,
    pillarRole: "ATRACAO",
    name: "Surfar na Onda (Notícia / Trend)",
    description: "Traduz notícia quente ou trend atual para a realidade do nicho.",
    exampleHook: "O que essa mudança recente significa na prática para você.",
    journeyStage: "DISCOVERY",
    targetMetric: "Alcance",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Segredo/revelação", "Afirmação direta"],
    suggestedHeadlineAngles: ["Novo método / Tendência", "Oportunidade"],
  },
  {
    key: "at_expectativa_realidade",
    number: 5,
    pillarRole: "ATRACAO",
    name: "Expectativa vs. Realidade",
    description: "Contraste direto entre o que parece fácil/certo e o que acontece de verdade.",
    exampleHook: "Como você imagina X vs. como realmente funciona nos bastidores.",
    journeyStage: "DISCOVERY",
    targetMetric: "Compartilhamento",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Comparação", "Quebra de padrão"],
    suggestedHeadlineAngles: ["Identificação", "Comparação"],
  },
  {
    key: "at_sinais_alerta",
    number: 6,
    pillarRole: "ATRACAO",
    name: "Sinais de Alerta (Red Flags)",
    description: "Lista de sinais para autodiagnóstico rápido do seguidor.",
    exampleHook: "5 sinais claros de que você precisa rever X antes que vire prejuízo.",
    journeyStage: "PROBLEM",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Lista", "Alerta"],
    suggestedHeadlineAngles: ["Dor", "Prevenção"],
  },
  {
    key: "at_custo_nao_agir",
    number: 7,
    pillarRole: "ATRACAO",
    name: "O Custo de Não Agir",
    description: "Mostra quanto custa (tempo, dinheiro, risco) continuar adiando.",
    exampleHook: "Quanto custa adiar essa decisão por mais 6 meses?",
    journeyStage: "PROBLEM",
    targetMetric: "Compartilhamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Problema e solução", "Alerta"],
    suggestedHeadlineAngles: ["Custo de não agir", "Economia financeira"],
  },
  {
    key: "at_tradutor_mercado",
    number: 8,
    pillarRole: "ATRACAO",
    name: "Tradutor de Mercado (Sem Jargão)",
    description: "Explica termo técnico ou regra complexa em linguagem simples.",
    exampleHook: "Explicando X em 60 segundos sem termos complicados.",
    journeyStage: "DISCOVERY",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "FAQ",
    suggestedStructures: ["Como fazer", "Por que X acontece"],
    suggestedHeadlineAngles: ["Simplicidade"],
  },
  {
    key: "at_lado_b",
    number: 9,
    pillarRole: "ATRACAO",
    name: "O Lado B que Ninguém Conta",
    description: "Revela bastidor ou consequência oculta de um processo ou escolha.",
    exampleHook: "O que ninguém te conta antes de escolher X.",
    journeyStage: "PROBLEM",
    targetMetric: "Alcance / Comentários",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "AUDIO_OR_TEXT",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Segredo/revelação", "Bastidores"],
    suggestedHeadlineAngles: ["Bastidores / Transparência"],
  },
  {
    key: "at_jeito_comum_estrategico",
    number: 10,
    pillarRole: "ATRACAO",
    name: "Jeito Comum × Jeito Estratégico",
    description: "Comparativo visual lado a lado entre abordagem amadora e profissional.",
    exampleHook: "Jeito comum de tentar X vs. jeito estratégico que gera resultado.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Comparação", "BAB (Antes, Depois, Ponte)"],
    suggestedHeadlineAngles: ["Comparação", "Diferenciação"],
  },

  // PILAR 2 — EDUCAÇÃO E AUTORIDADE (11-20)
  {
    key: "au_passo_a_passo",
    number: 11,
    pillarRole: "AUTORIDADE",
    name: "Passo a Passo / Tutorial",
    description: "Guia prático acionável do ponto A ao B.",
    exampleHook: "Passo a passo de 4 etapas para resolver X hoje.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Como fazer", "Lista"],
    suggestedHeadlineAngles: ["Simplicidade", "Economia de tempo"],
  },
  {
    key: "au_checklist_bolso",
    number: 12,
    pillarRole: "AUTORIDADE",
    name: "Checklist / Guia de Bolso",
    description: "Lista verificável de pontos obrigatórios antes de agir ou contratar.",
    exampleHook: "Salve este checklist antes de fechar X.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Checklist prático", "Lista"],
    suggestedHeadlineAngles: ["Previsibilidade", "Prevenção"],
  },
  {
    key: "au_raiz_problema",
    number: 13,
    pillarRole: "AUTORIDADE",
    name: "A Raiz do Problema (Por quê?)",
    description: "Explica a causa real por trás de um sintoma que o cliente sente.",
    exampleHook: "Por que X continua acontecendo mesmo quando você tenta Y.",
    journeyStage: "PROBLEM",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Por que X acontece", "Problema e solução"],
    suggestedHeadlineAngles: ["Autoridade técnica", "Dor"],
  },
  {
    key: "au_raio_x_caso",
    number: 14,
    pillarRole: "AUTORIDADE",
    name: "Raio-X / Análise de Caso",
    description: "Disseca acertos e erros de uma situação, projeto ou campanha pública.",
    exampleHook: "Analisei X na prática: o que funcionou e o que eu mudaria.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Comentários",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Estudo de caso", "Comparação"],
    suggestedHeadlineAngles: ["Autoridade técnica"],
  },
  {
    key: "au_metodo_proprietario",
    number: 15,
    pillarRole: "AUTORIDADE",
    name: "Método / Framework Proprietário",
    description: "Apresenta as etapas nomeadas do método próprio da marca.",
    exampleHook: "Os 3 pilares do nosso método para sair de A e chegar em B.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Autoridade / Direct",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Mecanismo único", "PAS (Problema, Agitação, Solução)"],
    suggestedHeadlineAngles: ["Diferenciação", "Novo método / Tendência"],
  },
  {
    key: "au_comparativo_opcoes",
    number: 16,
    pillarRole: "AUTORIDADE",
    name: "Comparativo de Opções (A vs. B)",
    description: "Ajuda o público a decidir qual caminho serve para cada perfil.",
    exampleHook: "Opção A ou Opção B: qual faz sentido para o seu momento?",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "FAQ",
    suggestedStructures: ["Comparação", "Pergunta"],
    suggestedHeadlineAngles: ["Personalização", "Comparação"],
  },
  {
    key: "au_criterios_escolha",
    number: 17,
    pillarRole: "AUTORIDADE",
    name: "Critérios para Escolher Bem",
    description: "Perguntas e critérios que o comprador deve exigir antes de contratar.",
    exampleHook: "4 perguntas que você precisa fazer antes de contratar qualquer X.",
    journeyStage: "DECISION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["Checklist prático", "Pergunta"],
    suggestedHeadlineAngles: ["Prevenção", "Autoridade técnica"],
  },
  {
    key: "au_anatomia_entrega",
    number: 18,
    pillarRole: "AUTORIDADE",
    name: "Anatomia de uma Entrega",
    description: "Mostra o que existe tecnicamente por trás de um resultado bem feito.",
    exampleHook: "Tudo o que existe por trás de um X entregue com excelência.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Autoridade",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Bastidores", "Lista"],
    suggestedHeadlineAngles: ["Autoridade técnica", "Bastidores / Transparência"],
  },
  {
    key: "au_ajuste_rapido",
    number: 19,
    pillarRole: "AUTORIDADE",
    name: "Ajuste Rápido de Alto Impacto",
    description: "Dica pontual de aplicação imediata com ganho perceptível.",
    exampleHook: "Um ajuste de 5 minutos que melhora X na hora.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Benefício direto", "Como fazer"],
    suggestedHeadlineAngles: ["Alívio imediato", "Economia de tempo"],
  },
  {
    key: "au_curadoria_recursos",
    number: 20,
    pillarRole: "AUTORIDADE",
    name: "Curadoria / Ferramentas e Recursos",
    description: "Recomenda ferramentas, livros ou rotinas testadas na prática.",
    exampleHook: "3 ferramentas que usamos aqui para ganhar velocidade em X.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Lista", "4Us (Útil, Urgente, Único, Ultraespecífico)"],
    suggestedHeadlineAngles: ["Conveniência", "Economia de tempo"],
  },

  // PILAR 3 — CONEXÃO E MARCA (21-29)
  {
    key: "co_bastidor_real",
    number: 21,
    pillarRole: "CONEXAO",
    name: "Bastidor Real / Diário de Rotina",
    description: "Mostra trabalho acontecendo na prática sem superprodução.",
    exampleHook: "Um pedaço real da nossa rotina resolvendo X hoje.",
    journeyStage: "RETENTION",
    targetMetric: "Respostas / Retenção",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Stories"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Bastidores", "História / Storytelling"],
    suggestedHeadlineAngles: ["Bastidores / Transparência", "Identificação"],
  },
  {
    key: "co_historia_origem",
    number: 22,
    pillarRole: "CONEXAO",
    name: "História de Origem / Virada de Chave",
    description: "Momento decisivo, origem ou superação que moldou a empresa.",
    exampleHook: "O dia em que decidimos mudar a forma como fazemos X.",
    journeyStage: "DISCOVERY",
    targetMetric: "Conexão / Comentários",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "AUDIO_OR_TEXT",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["História / Storytelling", "BAB (Antes, Depois, Ponte)"],
    suggestedHeadlineAngles: ["Identificação", "Transformação"],
  },
  {
    key: "co_manifesto_principios",
    number: 23,
    pillarRole: "CONEXAO",
    name: "Manifesto / Princípios da Marca",
    description: "Valores inegociáveis e o padrão que a empresa recusa entregar.",
    exampleHook: "3 coisas que nunca negociamos ao atender um cliente.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Seguidores",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Afirmação direta", "Inimigo comum"],
    suggestedHeadlineAngles: ["Diferenciação"],
  },
  {
    key: "co_erro_nosso",
    number: 24,
    pillarRole: "CONEXAO",
    name: "Erro Nosso & Lição Aprendida",
    description: "Transparência sobre erro passado e melhoria aplicada no processo.",
    exampleHook: "Um erro que já cometemos no início e o que ele nos ensinou.",
    journeyStage: "RETENTION",
    targetMetric: "Confiança / Comentários",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "AUDIO_OR_TEXT",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["História / Storytelling", "Erro comum"],
    suggestedHeadlineAngles: ["Bastidores / Transparência"],
  },
  {
    key: "co_audio_broll",
    number: 25,
    pillarRole: "CONEXAO",
    name: "Áudio Espontâneo + B-Roll",
    description: "Narração estilo WhatsApp sobre cenas simples de rotina.",
    exampleHook: "Pensando em voz alta depois de atender um caso hoje...",
    journeyStage: "PROBLEM",
    targetMetric: "Retenção",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels"],
    captureRequirement: "AUDIO_OR_TEXT",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["História / Storytelling", "Bastidores"],
    suggestedHeadlineAngles: ["Identificação"],
  },
  {
    key: "co_quem_faz_acontecer",
    number: 26,
    pillarRole: "CONEXAO",
    name: "Quem Faz Acontecer (Equipe/Cultura)",
    description: "Apresenta pessoas, rotina interna e cuidado da equipe.",
    exampleHook: "Quem está por trás de cada detalhe da sua entrega.",
    journeyStage: "RETENTION",
    targetMetric: "Conexão",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel", "Stories"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Bastidores", "História / Storytelling"],
    suggestedHeadlineAngles: ["Bastidores / Transparência"],
  },
  {
    key: "co_carta_aberta",
    number: 27,
    pillarRole: "CONEXAO",
    name: "Carta Aberta ao Cliente Ideal",
    description: "Texto empático em 2ª pessoa para quem vive aquela fase.",
    exampleHook: "Se você está tentando resolver X sozinho, leia isso.",
    journeyStage: "PROBLEM",
    targetMetric: "Compartilhamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Problema e solução", "História / Storytelling"],
    suggestedHeadlineAngles: ["Identificação", "Alívio imediato"],
  },
  {
    key: "co_padrao_invisivel",
    number: 28,
    pillarRole: "CONEXAO",
    name: "O Padrão Invisível de Qualidade",
    description: "Detalhe de cuidado operacional que só quem entrega com zelo faz.",
    exampleHook: "Um detalhe que quase ninguém vê, mas muda tudo no resultado.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Confiança",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Bastidores", "Segredo/revelação"],
    suggestedHeadlineAngles: ["Diferenciação", "Previsibilidade"],
  },
  {
    key: "co_debate_comunidade",
    number: 29,
    pillarRole: "CONEXAO",
    name: "Pergunta de Comunidade / Debate",
    description: "Abre conversa genuína nos comentários ou caixinha de Stories.",
    exampleHook: "Qual é a sua maior trava hoje quando o assunto é X?",
    journeyStage: "DISCOVERY",
    targetMetric: "Comentários",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Pergunta", "Desafio"],
    suggestedHeadlineAngles: ["Identificação"],
  },

  // PILAR 4 — PROVA SOCIAL E QUEBRA DE OBJEÇÃO (30-39)
  {
    key: "ps_estudo_de_caso",
    number: 30,
    pillarRole: "PROVA_SOCIAL",
    name: "Estudo de Caso (Cenário → Ação → Resultado)",
    description: "Narrativa real com dados verdadeiros, sem promessa milagrosa.",
    exampleHook: "Como saímos de A para B em um caso real de X.",
    journeyStage: "DECISION",
    targetMetric: "Direct / Cliques",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Estudo de caso", "Depoimento/caso real"],
    suggestedHeadlineAngles: ["Resultado comprovado", "Transformação"],
  },
  {
    key: "ps_antes_depois",
    number: 31,
    pillarRole: "PROVA_SOCIAL",
    name: "Antes e Depois Explicado",
    description: "Mostra o ponto A e B explicando o que foi feito no meio.",
    exampleHook: "Antes, depois e exatamente o que foi ajustado no processo.",
    journeyStage: "DECISION",
    targetMetric: "Salvamento / Direct",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Antes e depois", "BAB (Antes, Depois, Ponte)"],
    suggestedHeadlineAngles: ["Transformação", "Resultado comprovado"],
  },
  {
    key: "ps_print_comentado",
    number: 32,
    pillarRole: "PROVA_SOCIAL",
    name: "Print Comentado (Feedback Real)",
    description: "Print autorizado de WhatsApp ou avaliação com leitura estratégica.",
    exampleHook: "O que esse feedback real revela sobre o que realmente importa em X.",
    journeyStage: "DECISION",
    targetMetric: "Confiança / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Stories", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Depoimento/caso real"],
    suggestedHeadlineAngles: ["Resultado comprovado"],
  },
  {
    key: "ps_quebra_objecao",
    number: 33,
    pillarRole: "PROVA_SOCIAL",
    name: "Quebra da Objeção Principal",
    description: "Enfrenta diretamente objeção de preço, tempo, medo ou complexidade.",
    exampleHook: "Acha que X não funciona para o seu caso por causa de Y? Veja isso.",
    journeyStage: "DECISION",
    targetMetric: "Comentários / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["Objeção", "Se... Então..."],
    suggestedHeadlineAngles: ["Objeção", "Previsibilidade"],
  },
  {
    key: "ps_faq_atendimento",
    number: 34,
    pillarRole: "PROVA_SOCIAL",
    name: "FAQ Real do Atendimento",
    description: "Dúvida recorrente do WhatsApp/comercial transformada em resposta pública.",
    exampleHook: "A pergunta que mais recebemos no WhatsApp esta semana.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Stories", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "FAQ",
    suggestedStructures: ["Pergunta", "Problema e solução"],
    suggestedHeadlineAngles: ["Simplicidade", "Objeção"],
  },
  {
    key: "ps_para_quem_nao_e",
    number: 35,
    pillarRole: "PROVA_SOCIAL",
    name: "Para Quem NÃO É (Filtro Honesto)",
    description: "Deixa claro quem não se beneficia da solução (eleva credibilidade).",
    exampleHook: "Não contrate X conosco se você estiver buscando Y.",
    journeyStage: "DECISION",
    targetMetric: "Qualificação de Leads",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["Alerta", "Quebra de padrão"],
    suggestedHeadlineAngles: ["Diferenciação", "Personalização"],
  },
  {
    key: "ps_depoimento_video",
    number: 36,
    pillarRole: "PROVA_SOCIAL",
    name: "Depoimento em Vídeo de Cliente",
    description: "Cliente contando dúvida anterior e experiência pós-contratação.",
    exampleHook: "Qual era o maior receio dele antes de começar — e como foi depois.",
    journeyStage: "DECISION",
    targetMetric: "Conversão",
    productionFriction: "ELABORADO",
    recommendedFormats: ["Reels"],
    captureRequirement: "CLIENT_TESTIMONIAL_VIDEO",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Depoimento/caso real", "História / Storytelling"],
    suggestedHeadlineAngles: ["Resultado comprovado"],
  },
  {
    key: "ps_onboarding_48h",
    number: 37,
    pillarRole: "PROVA_SOCIAL",
    name: "Bastidores das Primeiras 48h (Onboarding)",
    description: "Mostra exatamente o que acontece após fechar contrato ou compra.",
    exampleHook: "O que acontece nas primeiras 48 horas depois que você começa aqui.",
    journeyStage: "DECISION",
    targetMetric: "Redução de Atrito",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["Bastidores", "Como fazer"],
    suggestedHeadlineAngles: ["Previsibilidade", "Conveniência"],
  },
  {
    key: "ps_marcos_numeros",
    number: 38,
    pillarRole: "PROVA_SOCIAL",
    name: "Marcos, Números e Experiência",
    description: "Tempo de mercado, entregas realizadas e indicadores reais contextualizados.",
    exampleHook: "O que aprendemos depois de entregar X projetos reais.",
    journeyStage: "DECISION",
    targetMetric: "Autoridade",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Estatística", "Afirmação direta"],
    suggestedHeadlineAngles: ["Resultado comprovado", "Autoridade técnica"],
  },
  {
    key: "ps_linha_do_tempo",
    number: 39,
    pillarRole: "PROVA_SOCIAL",
    name: "Linha do Tempo (30 / 90 dias)",
    description: "Expectativa realista de evolução após iniciar com a marca.",
    exampleHook: "O que é realista esperar nos primeiros 30 e 90 dias.",
    journeyStage: "DECISION",
    targetMetric: "Salvamento / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Promessa + Prazo", "BAB (Antes, Depois, Ponte)"],
    suggestedHeadlineAngles: ["Previsibilidade", "Transformação"],
  },

  // PILAR 5 — CONVERSÃO E OFERTA (40-48)
  {
    key: "cv_vitrine_direta",
    number: 40,
    pillarRole: "CONVERSAO",
    name: "Vitrine Direta (Dor → Solução → CTA)",
    description: "Apresentação objetiva do serviço ou produto principal.",
    exampleHook: "Como nosso serviço de X resolve Y sem complicação.",
    journeyStage: "DECISION",
    targetMetric: "Cliques / WhatsApp",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Oferta", "AIDA (Atenção, Interesse, Desejo, Ação)"],
    suggestedHeadlineAngles: ["Benefício", "Desejo"],
  },
  {
    key: "cv_campanha_sazonal",
    number: 41,
    pillarRole: "CONVERSAO",
    name: "Campanha / Condição Sazonal",
    description: "Oferta conectada a uma data real do calendário ou condição ativa.",
    exampleHook: "Condição especial deste mês para quem quer resolver X.",
    journeyStage: "DECISION",
    targetMetric: "Cliques / Vendas",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Stories", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Oferta", "Benefício direto"],
    suggestedHeadlineAngles: ["Oportunidade", "Benefício"],
  },
  {
    key: "cv_tour_entrega",
    number: 42,
    pillarRole: "CONVERSAO",
    name: "Tour por Dentro da Entrega",
    description: "Demonstração prática do que está incluso no produto, consulta ou sistema.",
    exampleHook: "Por dentro de como funciona na prática o nosso X.",
    journeyStage: "DECISION",
    targetMetric: "Cliques / Direct",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Bastidores", "Oferta"],
    suggestedHeadlineAngles: ["Conveniência", "Diferenciação"],
  },
  {
    key: "cv_qual_plano_escolher",
    number: 43,
    pillarRole: "CONVERSAO",
    name: "Qual Plano/Serviço Escolher?",
    description: "Mapeia qual opção do catálogo atende cada perfil de cliente.",
    exampleHook: "Qual dessas 3 opções faz mais sentido para o seu momento?",
    journeyStage: "DECISION",
    targetMetric: "Direct / Cliques",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Comparação", "Oferta"],
    suggestedHeadlineAngles: ["Personalização", "Simplicidade"],
  },
  {
    key: "cv_convite_diagnostico",
    number: 44,
    pillarRole: "CONVERSAO",
    name: "Convite para Diagnóstico / Avaliação",
    description: "Primeiro passo comercial de baixo atrito.",
    exampleHook: "Agende uma avaliação inicial para mapearmos o seu cenário.",
    journeyStage: "DECISION",
    targetMetric: "Leads / Agendamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Reels", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Comando", "Oferta"],
    suggestedHeadlineAngles: ["Alívio imediato", "Conveniência"],
  },
  {
    key: "cv_aviso_agenda",
    number: 45,
    pillarRole: "CONVERSAO",
    name: "Aviso Real de Agenda / Vagas",
    description: "Abertura de agenda do mês ou capacidade real de atendimento.",
    exampleHook: "Agenda aberta para este mês: veja os horários disponíveis.",
    journeyStage: "DECISION",
    targetMetric: "Urgência / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Stories", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Comando", "Oferta"],
    suggestedHeadlineAngles: ["Oportunidade"],
  },
  {
    key: "cv_isca_digital",
    number: 46,
    pillarRole: "CONVERSAO",
    name: "Isca Digital (Palavra-chave no Direct)",
    description: "Entrega material gratuito útil para captar e aquecer leads.",
    exampleHook: "Comente GUIA que eu te envio o material completo no Direct.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Direct / Leads",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Comando", "Benefício direto"],
    suggestedHeadlineAngles: ["Economia de tempo", "Simplicidade"],
  },
  {
    key: "cv_oferta_entrada",
    number: 47,
    pillarRole: "CONVERSAO",
    name: "Oferta Porta de Entrada",
    description: "Serviço inicial mais acessível para o cliente testar a entrega.",
    exampleHook: "Quer começar sem compromisso alto? Conheça nosso serviço inicial.",
    journeyStage: "DECISION",
    targetMetric: "Leads / Vendas",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Oferta", "Benefício direto"],
    suggestedHeadlineAngles: ["Economia financeira", "Conveniência"],
  },
  {
    key: "cv_ultimo_empurrao",
    number: 48,
    pillarRole: "CONVERSAO",
    name: "Último Empurrão para Indecisos",
    description: "Resumo de benefícios, garantias reais e quebra da última barreira.",
    exampleHook: "Ainda em dúvida sobre X? Aqui está tudo o que você precisa saber.",
    journeyStage: "DECISION",
    targetMetric: "Cliques / WhatsApp",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["PAS (Problema, Agitação, Solução)", "Oferta"],
    suggestedHeadlineAngles: ["Objeção", "Previsibilidade"],
  },
  // NOVOS ÂNGULOS COMPLEMENTARES (49-61)
  {
    key: "at_dor_latente",
    number: 49,
    pillarRole: "ATRACAO",
    name: "Dor Latente (Sintoma Cotidiano)",
    description: "Parte de um incômodo real que o público já sente no dia a dia antes mesmo de saber a causa técnica.",
    exampleHook: "Por que você faz tudo certo e mesmo assim trava sempre no mesmo ponto?",
    journeyStage: "PROBLEM",
    targetMetric: "Compartilhamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["PAS (Problema, Agitação, Solução)", "Identificação"],
    suggestedHeadlineAngles: ["Dor cotidiana", "Sintoma"],
  },
  {
    key: "at_humor_situacional",
    number: 50,
    pillarRole: "ATRACAO",
    name: "Identificação / Humor Situacional",
    description: "Retrata uma cena real do cotidiano do público com leveza e bom humor para gerar identificação e compartilhamento.",
    exampleHook: "Quando o cliente fala: 'é só um detalhezinho simples, fica pronto hoje né?'",
    journeyStage: "DISCOVERY",
    targetMetric: "Compartilhamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Post estático", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Cena cotidiana", "Contraste rápido"],
    suggestedHeadlineAngles: ["Identificação", "Humor"],
  },
  {
    key: "at_curiosidade_fato",
    number: 51,
    pillarRole: "ATRACAO",
    name: "Curiosidade / Fato Surpreendente",
    description: "Abre com um dado, estatística, contraste visual ou pergunta instigante de consumo rápido que quebra o scroll.",
    exampleHook: "Você sabia que 80% das falhas acontecem exatamente por causa deste detalhe?",
    journeyStage: "DISCOVERY",
    targetMetric: "Alcance / Salvamento",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Dado + Contexto", "Curiosidade aberta"],
    suggestedHeadlineAngles: ["Curiosidade", "Dado surpreendente"],
  },
  {
    key: "au_opiniao_fundamentada",
    number: 52,
    pillarRole: "AUTORIDADE",
    name: "Opinião Fundamentada (Posicionamento Técnico)",
    description: "Toma partido sobre uma prática do mercado com base em critério técnico, experiência ou evidência.",
    exampleHook: "Por que não recomendamos essa moda do mercado e o critério técnico por trás.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Comentários",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels", "Post estático"],
    captureRequirement: "AUDIO_OR_TEXT",
    brainstormAngleId: "SOLUTION",
    suggestedStructures: ["Tese + Critérios", "Análise técnica"],
    suggestedHeadlineAngles: ["Autoridade", "Critério técnico"],
  },
  {
    key: "co_visao_de_mundo",
    number: 53,
    pillarRole: "CONEXAO",
    name: "Visão de Mundo / Filosofia no Cotidiano",
    description: "Traduz a personalidade e a filosofia de quem lidera o negócio por meio de observações reais do dia a dia.",
    exampleHook: "Uma lição simples que aprendemos atendendo clientes toda semana.",
    journeyStage: "DISCOVERY",
    targetMetric: "Engajamento / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Carrossel", "Stories"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Reflexão curta", "Storytelling"],
    suggestedHeadlineAngles: ["Posicionamento", "Identificação"],
  },
  {
    key: "ps_evidencia_metodo",
    number: 54,
    pillarRole: "PROVA_SOCIAL",
    name: "Evidência de Método (Prova Técnica em Ação)",
    description: "Prova visual do rigor técnico da entrega: ferramentas, protocolos, medições, relatórios ou atendimento acontecendo.",
    exampleHook: "É assim que conferimos cada etapa na prática antes de liberar a entrega.",
    journeyStage: "DECISION",
    targetMetric: "Confiança / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Carrossel", "Stories"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Prova visual + Explicação", "Bastidor técnico"],
    suggestedHeadlineAngles: ["Rigor técnico", "Previsibilidade"],
  },
  {
    key: "at_inimigo_comum",
    number: 55,
    pillarRole: "ATRACAO",
    name: "Inimigo Comum (Nós contra o Padrão Ruim)",
    description: "Une o público contra uma prática rasa, genérica ou abusiva comum no mercado, posicionando a marca como alternativa séria.",
    exampleHook: "Chega de solução improvisada que parece barata hoje e dá dor de cabeça em 6 meses.",
    journeyStage: "PROBLEM",
    targetMetric: "Compartilhamento / Comentários",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Carrossel", "Reels", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Contraste Nós vs Padrão Ruim", "Manifesto direto"],
    suggestedHeadlineAngles: ["Quebra de padrão", "Alerta"],
  },
  {
    key: "at_teste_pratico",
    number: 56,
    pillarRole: "ATRACAO",
    name: "Teste Prático / Experimento Real",
    description: "Coloca um material, produto, rotina ou método à prova na prática e mostra o resultado real sem filtro.",
    exampleHook: "Colocamos X e Y à prova na prática — veja o que aconteceu depois do teste.",
    journeyStage: "PROBLEM",
    targetMetric: "Alcance / Retenção",
    productionFriction: "MEDIO",
    recommendedFormats: ["Reels", "Carrossel"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Hipótese → Teste → Resultado"],
    suggestedHeadlineAngles: ["Prova prática", "Comparação"],
  },
  {
    key: "at_chamada_perfil",
    number: 57,
    pillarRole: "ATRACAO",
    name: "Chamada Direta por Perfil",
    description: "Segmenta o público ideal logo na primeira linha para atrair exatamente quem vive aquele momento de compra.",
    exampleHook: "Se você está nessa fase agora e quer evitar erro de principiante, leia isso.",
    journeyStage: "DISCOVERY",
    targetMetric: "Salvamento / Alcance qualificado",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Post estático", "Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "PAIN",
    suggestedStructures: ["Chamada de perfil + Lista prática"],
    suggestedHeadlineAngles: ["Segmentação direta", "Oportunidade"],
  },
  {
    key: "au_tendencias_setor",
    number: 58,
    pillarRole: "AUTORIDADE",
    name: "Previsão & Tendências do Setor",
    description: "Mostra o que está mudando no setor, nas normas ou nas escolhas dos clientes e como se preparar antes.",
    exampleHook: "O que está mudando nesse mercado e o que você precisa observar antes de decidir.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Compartilhamento",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Reels"],
    captureRequirement: "ANY",
    brainstormAngleId: "EXPLORE",
    suggestedStructures: ["Tendência → Impacto → Como aplicar"],
    suggestedHeadlineAngles: ["Antecipação", "Autoridade"],
  },
  {
    key: "co_identidade_aspiracao",
    number: 59,
    pillarRole: "CONEXAO",
    name: "Identidade & Aspiração (Estilo de Vida)",
    description: "Conecta a solução ao padrão de tranquilidade, bem-estar ou conquista que o cliente quer viver no dia a dia.",
    exampleHook: "Mais do que entregar X: é sobre chegar em casa ou trabalhar com tranquilidade todo dia.",
    journeyStage: "CONSIDERATION",
    targetMetric: "Salvamento / Direct",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Post estático", "Carrossel"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "DESIRE",
    suggestedStructures: ["Cenário aspiracional", "Transformação cotidiana"],
    suggestedHeadlineAngles: ["Desejo", "Identidade"],
  },
  {
    key: "ps_retorno_roi",
    number: 60,
    pillarRole: "PROVA_SOCIAL",
    name: "Economia Real / Retorno (Custo-Benefício)",
    description: "Mostra na ponta do lápis como escolher bem evita retrabalho, desperdício ou custo oculto ao longo do tempo.",
    exampleHook: "Por que a opção bem planejada sai mais barata do que corrigir depois.",
    journeyStage: "DECISION",
    targetMetric: "Direct / Orçamentos",
    productionFriction: "MEDIO",
    recommendedFormats: ["Carrossel", "Post estático"],
    captureRequirement: "ANY",
    brainstormAngleId: "OBJECTION",
    suggestedStructures: ["Conta real", "Custo oculto vs Retorno"],
    suggestedHeadlineAngles: ["Economia financeira", "Custo-benefício"],
  },
  {
    key: "cv_detalhe_sensorial",
    number: 61,
    pillarRole: "CONVERSAO",
    name: "Demonstração Sensorial / Detalhes em Close",
    description: "Mostra textura, acabamento, embalagem, encaixe ou detalhe físico bem de perto para gerar desejo sem precisar falar na câmera.",
    exampleHook: "Olhe de perto o acabamento e a precisão de cada detalhe antes da entrega.",
    journeyStage: "DECISION",
    targetMetric: "Cliques / Direct / WhatsApp",
    productionFriction: "RAPIDO",
    recommendedFormats: ["Reels", "Stories", "Post estático"],
    captureRequirement: "SIMPLE_VISUAL",
    brainstormAngleId: "PROOF",
    suggestedStructures: ["Close visual + Benefício + CTA"],
    suggestedHeadlineAngles: ["Desejo visual", "Qualidade percebida"],
  },
];

export const ANGLE_RECOMMENDED_SECTORS: Record<string, BusinessSector[]> = {
  at_mito_verdade: ["COMERCIO", "SERVICOS", "SAUDE"],
  at_erro_silencioso: ["COMERCIO", "SERVICOS", "SAUDE"],
  at_opiniao_impopular: ["SERVICOS", "SAUDE"],
  at_surfar_na_onda: ["COMERCIO", "SERVICOS", "SAUDE"],
  at_expectativa_realidade: ["COMERCIO", "SERVICOS"],
  at_sinais_alerta: ["SERVICOS", "SAUDE"],
  at_custo_nao_agir: ["SERVICOS", "SAUDE"],
  at_tradutor_mercado: ["SERVICOS", "SAUDE"],
  at_lado_b: ["COMERCIO", "SERVICOS"],
  at_jeito_comum_estrategico: ["SERVICOS", "SAUDE"],
  au_passo_a_passo: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_checklist_bolso: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_raiz_problema: ["SERVICOS", "SAUDE"],
  au_raio_x_caso: ["SERVICOS", "SAUDE"],
  au_metodo_proprietario: ["SERVICOS", "SAUDE"],
  au_comparativo_opcoes: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_criterios_escolha: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_anatomia_entrega: ["COMERCIO", "SERVICOS"],
  au_ajuste_rapido: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_curadoria_recursos: ["COMERCIO", "SERVICOS"],
  co_bastidor_real: ["COMERCIO", "SERVICOS", "SAUDE"],
  co_historia_origem: ["COMERCIO", "SERVICOS", "SAUDE"],
  co_manifesto_principios: ["SERVICOS", "SAUDE"],
  co_erro_nosso: ["SERVICOS"],
  co_audio_broll: ["COMERCIO", "SERVICOS", "SAUDE"],
  co_quem_faz_acontecer: ["COMERCIO", "SERVICOS", "SAUDE"],
  co_carta_aberta: ["SERVICOS", "SAUDE"],
  co_padrao_invisivel: ["COMERCIO", "SERVICOS", "SAUDE"],
  co_debate_comunidade: ["COMERCIO", "SERVICOS"],
  ps_estudo_de_caso: ["SERVICOS"],
  ps_antes_depois: ["COMERCIO", "SERVICOS"],
  ps_print_comentado: ["COMERCIO", "SERVICOS"],
  ps_quebra_objecao: ["COMERCIO", "SERVICOS", "SAUDE"],
  ps_faq_atendimento: ["COMERCIO", "SERVICOS", "SAUDE"],
  ps_para_quem_nao_e: ["SERVICOS", "SAUDE"],
  ps_depoimento_video: ["COMERCIO", "SERVICOS"],
  ps_onboarding_48h: ["SERVICOS", "SAUDE"],
  ps_marcos_numeros: ["COMERCIO", "SERVICOS", "SAUDE"],
  ps_linha_do_tempo: ["SERVICOS", "SAUDE"],
  cv_vitrine_direta: ["COMERCIO", "SERVICOS"],
  cv_campanha_sazonal: ["COMERCIO", "SERVICOS"],
  cv_tour_entrega: ["COMERCIO", "SERVICOS", "SAUDE"],
  cv_qual_plano_escolher: ["COMERCIO", "SERVICOS"],
  cv_convite_diagnostico: ["SERVICOS", "SAUDE"],
  cv_aviso_agenda: ["SERVICOS", "SAUDE"],
  cv_isca_digital: ["COMERCIO", "SERVICOS", "SAUDE"],
  cv_oferta_entrada: ["COMERCIO", "SERVICOS"],
  cv_ultimo_empurrao: ["COMERCIO", "SERVICOS"],
  at_dor_latente: ["COMERCIO", "SERVICOS", "SAUDE"],
  at_humor_situacional: ["COMERCIO", "SERVICOS"],
  at_curiosidade_fato: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_opiniao_fundamentada: ["SERVICOS", "SAUDE"],
  co_visao_de_mundo: ["SERVICOS", "SAUDE"],
  ps_evidencia_metodo: ["SERVICOS", "SAUDE"],
  at_inimigo_comum: ["COMERCIO", "SERVICOS"],
  at_teste_pratico: ["COMERCIO", "SERVICOS"],
  at_chamada_perfil: ["COMERCIO", "SERVICOS", "SAUDE"],
  au_tendencias_setor: ["SERVICOS", "SAUDE"],
  co_identidade_aspiracao: ["COMERCIO", "SERVICOS", "SAUDE"],
  ps_retorno_roi: ["COMERCIO", "SERVICOS"],
  cv_detalhe_sensorial: ["COMERCIO", "SERVICOS"],
};

export function getAngleRecommendedSectors(angleKey: string): BusinessSector[] {
  return ANGLE_RECOMMENDED_SECTORS[angleKey] ?? ALL_BUSINESS_SECTORS;
}

export function findEditorialAngleByKey(key?: string | null): EditorialAngleDefinition | undefined {
  if (!key) return undefined;
  return EDITORIAL_ANGLES_CATALOG.find((angle) => angle.key === key);
}

/**
 * Checks if an angle is feasible given the client's photo/video capture setup.
 * Unconfigured capture profiles return true so onboarding is never blocked.
 */
export function isAngleCompatibleWithCaptureProfile(
  angle: EditorialAngleDefinition,
  captureProfile?: Partial<CaptureProfile> | null,
): boolean {
  if (!captureProfile) return true;
  const videoSources = captureProfile.videoSources || [];
  const videoStyles = captureProfile.videoStyles || [];
  const photoAssets = captureProfile.photoAssets || [];
  const hasAnyConfig =
    videoSources.length > 0 || videoStyles.length > 0 || photoAssets.length > 0 || (captureProfile.featuredPeople?.length || 0) > 0;

  if (!hasAnyConfig) return true;

  const noVideo = videoSources.includes("SEM_VIDEO") && videoSources.length === 1;
  const hasTalking =
    videoStyles.includes("PROFISSIONAL_FALANDO") ||
    videoStyles.includes("BATE_PAPO") ||
    Boolean(captureProfile.featuredPeople?.some((p) => p.recordsTalkingVideo));
  const hasVoice =
    hasTalking ||
    videoStyles.includes("APENAS_VOZ") ||
    Boolean(captureProfile.featuredPeople?.some((p) => p.recordsVoiceOnly));
  const hasSimpleVisual =
    !noVideo ||
    photoAssets.some((id) => id !== "DESIGN_TIPOGRAFICO") ||
    videoStyles.includes("BROLL_MUDO") ||
    videoStyles.includes("MAOS_NA_MASSA");

  switch (angle.captureRequirement) {
    case "ANY":
      return true;
    case "AUDIO_OR_TEXT":
      return true; // Works as carousel/text even without audio
    case "SIMPLE_VISUAL":
      return hasSimpleVisual || angle.recommendedFormats.some((f) => f !== "Reels");
    case "VIDEO_TALKING":
      return hasTalking || hasVoice;
    case "CLIENT_TESTIMONIAL_VIDEO":
      return !noVideo && videoSources.includes("DEPOIMENTOS_CLIENTES");
    default:
      return true;
  }
}

/**
 * Returns compatible formats for a client based on capture profile and active channels.
 */
export function getCompatibleFormatsForClient(
  preferredFormats: string[],
  captureProfile?: Partial<CaptureProfile> | null,
): SocialFormat[] {
  const valid = preferredFormats.filter((f): f is SocialFormat =>
    (socialFormats as readonly string[]).includes(f),
  );
  const pool = valid.length > 0 ? valid : [...socialFormats];
  if (!captureProfile) return pool;

  const noVideo =
    captureProfile.videoSources?.includes("SEM_VIDEO") &&
    captureProfile.videoSources.length === 1;

  if (noVideo) {
    const nonReels = pool.filter((f) => f !== "Reels");
    return nonReels.length > 0 ? nonReels : ["Carrossel", "Post estático"];
  }

  return pool;
}

/**
 * Selects a balanced starter set (2-3 angles per pillar) compatible with the client's capture profile.
 */
export function getRecommendedStarterAngles(
  captureProfile?: Partial<CaptureProfile> | null,
  businessSector?: BusinessSector | null,
): EditorialAngleDefinition[] {
  const roles: Exclude<PillarFunctionRole, "CUSTOM">[] = [
    "ATRACAO",
    "AUTORIDADE",
    "CONEXAO",
    "PROVA_SOCIAL",
    "CONVERSAO",
  ];
  return roles.flatMap((role) => {
    const compatible = EDITORIAL_ANGLES_CATALOG.filter(
      (a) =>
        a.pillarRole === role &&
        isAngleCompatibleWithCaptureProfile(a, captureProfile) &&
        (!businessSector || getAngleRecommendedSectors(a.key).includes(businessSector)),
    );
    return compatible.slice(0, 3);
  });
}
