import { z } from "zod";

export const ARCHETYPE_CODES = [
  "INOCENTE",
  "EXPLORADOR",
  "SABIO",
  "HEROI",
  "FORA_DA_LEI",
  "MAGO",
  "AMIGO",
  "AMANTE",
  "BOBO_DA_CORTE",
  "CUIDADOR",
  "CRIADOR",
  "GOVERNANTE",
] as const;

export const identityFieldPrompts = {
  marketNiche: {
    list: false,
    instruction:
      "Defina nicho + especialidade + recorte de posicionamento, ancorado nas ofertas reais de catalogItems e no público registrado. Forneça 3 variações concisas separadas por quebra de linha simples, rotuladas: 'Opção 1 - Direta: ' (nicho e entrega principal), 'Opção 2 - Especialista: ' (recorte estreito de especialidade sustentado pelo catálogo), 'Opção 3 - Transformação: ' (mudança que gera para o público, sem promessa não sustentada). Cada variação deve conter um recorte concreto (público, serviço ou situação), nunca 'atuação ampla no segmento'.",
  },
  valueProposition: {
    list: false,
    instruction:
      "Escreva a proposta de valor conectando: para quem (audiences), o que entrega (catalogItems) e por que esta marca (differentials, brand_defends). Forneça 3 variações completas separadas por quebra de linha dupla: 'Variação 1 - Clara e Direta: ' (público + entrega + como), 'Variação 2 - Transformação: ' (estado atual → estado desejado plausível, sem garantia, prazo ou número novo), 'Variação 3 - Método e Autoridade: ' (cite método ou diferencial SOMENTE se registrado no contexto; se não houver, use a abordagem sustentada pelo catálogo e sinalize a lacuna em missing). Máximo de 3 frases por variação.",
  },
  corePromise: {
    list: false,
    instruction:
      "Escreva a promessa central detalhada em 1 a 2 frases: a transformação principal que a marca entrega, ancorada em value_proposition, catalogItems e dores do público. Diferente da proposta de valor (que descreve entregas), a promessa central foca no resultado central prometido — sem garantia, prazo, número ou resultado que o contexto não sustente. Em setor regulado, formule como compromisso de processo/cuidado, não como resultado garantido.",
  },
  brandContext: {
    list: false,
    instruction:
      "Organize em até 3 parágrafos fluidos: o que a marca é e faz, por que existe (propósito) e o que a distingue. Use APENAS fatos de briefingData, brand_history e contexto — nunca invente datas de fundação, fundadores, marcos ou trajetória. Se a história registrada for escassa, escreva um contexto de posicionamento sólido com os fatos disponíveis e registre em missing o que falta para uma narrativa histórica completa.",
  },
  brandHistory: {
    list: false,
    instruction:
      "Narre a trajetória da marca usando EXCLUSIVAMENTE fatos de briefingData e brand_history (origem, motivação, evolução, marcos). Nunca invente datas, fundadores ou episódios. Se os fatos forem escassos, escreva apenas o que existe com boa redação e registre as lacunas em missing.",
  },
  archetype: {
    list: false,
    instruction:
      "Escolha o arquétipo mais coerente com a comunicação registrada: voice_matrix, tone_of_voice, tone_sliders, brand_defends e brand_criticizes. Retorne APENAS 1 código exato: INOCENTE, EXPLORADOR, SABIO, HEROI, FORA_DA_LEI, MAGO, AMIGO, AMANTE, BOBO_DA_CORTE, CUIDADOR, CRIADOR, GOVERNANTE. Não inclua justificativa no value; se a base for ambígua entre dois arquétipos, escolha o dominante e aponte a ambiguidade em missing.",
  },
  secondaryArchetype: {
    list: false,
    instruction:
      "Escolha o arquétipo secundário que adiciona nuance ao principal já registrado, coerente com voice_matrix e tone_sliders. Retorne APENAS 1 código exato dentre os 12 (INOCENTE, EXPLORADOR, SABIO, HEROI, FORA_DA_LEI, MAGO, AMIGO, AMANTE, BOBO_DA_CORTE, CUIDADOR, CRIADOR, GOVERNANTE), DIFERENTE do arquétipo principal do contexto/draft.",
  },
  toneOfVoice: {
    list: true,
    instruction:
      "Gere entre 6 e 10 diretrizes concretas e observáveis de tom e estilo (cadência, vocabulário, atitude, o que fazer e o que evitar em frases reais). Derive de voice_matrix e tone_sliders, EXPANDINDO em regras de escrita — não repita literalmente os pares É/Não É já registrados. Cada diretriz deve ser verificável em um texto (ex.: 'Frases curtas e diretas; nunca mais de uma ideia por frase'), não um adjetivo vago ('tom profissional e acolhedor').",
  },
  voiceMatrix: {
    list: true,
    instruction:
      "Gere de 3 a 5 contrastes diretos para a Matriz 'É / Não É' (This, But Not That), calibrando o limite exato do tom da marca com base no nicho, arquétipo, réguas de tom e público. Cada item deve ser uma string única no formato exato 'É: <postura desejada curta> | Não é: <excesso ou clichê a evitar>' (ex.: 'É: acessível e didático | Não é: informal com gírias ou superficial'). Máximo de 14 palavras por item.",
  },
  targetAudiences: {
    list: true,
    instruction:
      "Gere entre 6 e 10 perfis situacionais de público, não descrições demográficas genéricas. Cada perfil deve ser uma ÚNICA frase curta de NO MÁXIMO 18 palavras (até ~130 caracteres) reunindo quem é + momento/situação que gera a demanda + o que busca ao procurar a marca. Ancore no nicho real e nas ofertas de catalogItems; perfis devem ser distintos entre si em situação ou tensão, não em faixa etária apenas.",
  },
  painPoints: {
    list: true,
    instruction:
      "Gere entre 6 e 12 dores, frustrações, medos ou tensões pré-compra do público, formuladas como o próprio público falaria (primeira pessoa ou tensão concreta). Cada item deve ser uma ÚNICA frase curta e direta de NO MÁXIMO 18 palavras (até ~130 caracteres), sem múltiplas frases ou parágrafos. Específicas do nicho e das ofertas: proibido dor genérica sem recorte ('falta de tempo', 'medo de errar' sem contexto). São hipóteses plausíveis, nunca estatísticas ou fatos pesquisados. Cubra dores diferentes (práticas, emocionais, financeiras, de confiança), sem sobreposição semântica.",
  },
  differentials: {
    list: true,
    instruction:
      "Gere entre 6 e 10 diferenciais competitivos, cada um sustentado por algo registrado no contexto (briefing, método, catálogo, brand_defends). Cada item deve ser uma ÚNICA frase curta e direta de NO MÁXIMO 18 palavras (até ~130 caracteres), reunindo o diferencial concreto + seu impacto prático, sem múltiplas frases ou parágrafos. Proibido diferencial que qualquer concorrente poderia alegar ('qualidade', 'bom atendimento') sem recorte comprovável. Se o contexto sustentar menos de 6, gere apenas os sustentáveis e liste em missing as evidências que faltam — nunca invente prova.",
  },
  forbiddenWords: {
    list: true,
    instruction:
      "Proponha entre 8 e 15 termos que a marca deve proibir, cobrindo: clichês vazios do nicho, promessas exageradas ou vedadas por regulatory_restrictions/business_sector, e jargões incompatíveis com os 'Não É' da voice_matrix. NUNCA proíba termos de mandatory_terms, palavras usadas nos nomes de catalogItems ou o vocabulário técnico central da oferta. Prefira termos e expressões específicas a palavras comuns de uso neutro.",
  },
  mandatoryTerms: {
    list: true,
    instruction:
      "Selecione entre 6 e 12 termos de autoridade que a marca já usa ou pode usar com legitimidade: nomes de serviços/abordagens de catalogItems, vocabulário técnico do nicho, expressões do briefing e da value_proposition. Expressões proprietárias (nome de método, assinatura) SOMENTE se registradas — nunca invente nome de método. Nenhum termo pode conflitar com forbidden_words ou regulatory_restrictions.",
  },
  defaultCtas: {
    list: true,
    instruction:
      "Sugira entre 6 e 10 CTAs compatíveis com ações reais do contexto (catálogo, canais e dinâmica registrados). Varie intensidade e etapa: convites leves de engajamento, ações intermediárias (salvar, comentar, enviar dúvida) e ações diretas de contato/compra. Em SAUDE ou com restrições explícitas, sem urgência agressiva, escassez fabricada ou promessa de resultado. Cada CTA deve ser uma ÚNICA frase curta pronta para uso (NO MÁXIMO 12 palavras), no tom da marca.",
  },
  salesObjections: {
    list: false,
    instruction:
      "Escreva as 4 principais objeções de compra plausíveis para este nicho e público. Para cada uma, em bloco separado por linha dupla: (1) objeção nomeada; (2) o que o cliente pensa, como frase interna em primeira pessoa; (3) o melhor ângulo de conteúdo para contorná-la — indicando o que demonstrar ou explicar, usando apenas o que o contexto sustenta (nunca sugerir prova, caso ou garantia inexistentes). As 4 objeções devem ser de naturezas diferentes (ex.: preço, confiança, prioridade, adequação).",
  },
  notes: {
    list: false,
    instruction:
      "Gere APENAS 4 tópicos curtos de observações ESTRATÉGICAS da marca — não combinados operacionais de linha editorial (isso pertence à Linha Editorial). Cubra: um alerta de posicionamento/percepção, uma oportunidade de diferenciação ainda pouco explorada, um risco regulatório ou de comunicação do setor, e uma recomendação estratégica derivada de brand_defends/brand_criticizes ou do briefing. Cada tópico: 1 frase acionável.",
  },
  communicationDetails: {
    list: false,
    instruction:
      "Escreva orientações práticas sobre quem comunica (marca institucional vs. porta-voz pessoal), quem aparece e assina, e a dinâmica de voz entre eles, com base no briefing e no contexto registrado. Se não houver informação sobre porta-voz, oriente a dinâmica de voz com os dados disponíveis e registre a lacuna em missing — não invente nomes, cargos ou pessoas.",
  },
} as const;

export type IdentityAiField = keyof typeof identityFieldPrompts;
export const identityAiFieldSchema = z.enum(
  Object.keys(identityFieldPrompts) as [IdentityAiField, ...IdentityAiField[]]
);

export const identityDraftSchema = z.object({
  marketNiche: z.string().max(10000).optional(),
  valueProposition: z.string().max(10000).optional(),
  corePromise: z.string().max(10000).optional(),
  brandContext: z.string().max(15000).optional(),
  brandHistory: z.string().max(15000).optional(),
  archetype: z.string().max(200).optional(),
  secondaryArchetype: z.string().max(200).optional(),
  toneOfVoice: z.array(z.string().max(1000)).max(30).optional(),
  targetAudiences: z.array(z.string().max(1500)).max(100).optional(),
  painPoints: z.array(z.string().max(1500)).max(30).optional(),
  differentials: z.array(z.string().max(1500)).max(30).optional(),
  forbiddenWords: z.array(z.string().max(1000)).max(50).optional(),
  mandatoryTerms: z.array(z.string().max(1000)).max(50).optional(),
  defaultCtas: z.array(z.string().max(1000)).max(30).optional(),
  salesObjections: z.string().max(10000).optional(),
  notes: z.string().max(10000).optional(),
  formatGuidelines: z
    .object({
      reelsStandard: z.string().max(10000).optional(),
      carouselStandard: z.string().max(10000).optional(),
      headlinesStandard: z.string().max(10000).optional(),
      voiceMatrix: z
        .array(z.object({ is: z.string().max(500), isNot: z.string().max(500) }))
        .max(20)
        .optional(),
    })
    .optional(),
  communicationProfile: z
    .object({
      speakerTypes: z.array(z.string()).max(20),
      audienceTypes: z.array(z.string()).max(20),
      contentVoices: z.array(z.string()).max(20),
      details: z.string().max(5000),
    })
    .optional(),
});
