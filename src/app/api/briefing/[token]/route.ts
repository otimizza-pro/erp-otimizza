import { NextRequest, NextResponse } from "next/server";
import { syncBriefingIdentity } from "@/modules/clients/briefing-identity";
import { query, withTransaction } from "@/lib/db/pool";
import { encryptPassword } from "@/modules/passwords/crypto";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generateWithOpenRouter, strategyModel, parseAiJson } from "@/lib/ai/openrouter";
import { formatContactFirstName } from "@/modules/clients/contact-name";
import { getClientDnaContext } from "@/modules/clients/dna-briefing-sync";
import { getCatalogItemsByClientId, syncCatalogItems } from "@/modules/clients/catalog-service";
import { NotificationService } from "@/modules/notifications/service";

const messageSchema = z.object({
  action: z.enum([
    "MESSAGE",
    "DONT_KNOW",
    "DECISION",
    "SUBMIT_CREDENTIALS",
    "SKIP_CREDENTIALS",
    "PAUSE",
    "SAVE_STEP",
    "AI_SUGGEST",
    "FINALIZE",
  ]),
  step: z.number().min(0).max(10).optional(),
  extractedIdentity: z.record(z.string(), z.unknown()).optional(),
  aiStepField: z.enum(["targetAudience", "differentials", "toneOfVoice", "competitors"]).optional(),
  message: z.string().max(6000).optional(),
  decision: z.enum(["APPROVE", "ADJUST", "RETRY"]).optional(),
  suggestedField: z.enum(["targetAudience", "differentials", "toneOfVoice", "competitors"]).optional(),
  suggestedValue: z.string().max(6000).optional(),
  credentials: z.object({ username: z.string().max(500), password: z.string().max(2000) }).nullish(),
});

export const dynamic = "force-dynamic";

interface ChatMessage {
  id: string;
  sender: "assistant" | "user";
  text: string;
  timestamp: string;
  options?: Array<{
    label: string;
    value: string;
    action?: "APPROVE" | "DONT_KNOW" | "ADJUST" | "RETRY" | "EXPLAIN" | "NEXT";
    payload?: unknown;
  }>;
  suggestedData?: {
    field: string;
    value: string;
  };
  isCredentialStep?: boolean;
  slider?: {
    id: string;
    field: string;
    title: string;
    leftLabel: string;
    rightLabel: string;
    defaultValue: number;
  };
  multiSelect?: {
    id: string;
    field: string;
    title: string;
    options: string[];
  };
}

const edivaniaAiSchema = z.object({
  replyText: z.string().min(1),
  extractedUpdates: z.object({
    targetAudience: z.string().optional(),
    differentials: z.string().optional(),
    toneOfVoice: z.union([z.string(), z.array(z.string())]).optional(),
    competitors: z.string().optional(),
  }).default({}),
  currentTopic: z.enum(["targetAudience", "differentials", "toneOfVoice", "competitors", "credentials", "completed"]).default("targetAudience"),
  isCredentialStep: z.boolean().default(false),
  options: z.array(z.object({
    label: z.string(),
    value: z.string(),
    action: z.enum(["APPROVE", "DONT_KNOW", "ADJUST", "RETRY", "EXPLAIN", "NEXT"]).optional(),
    payload: z.unknown().optional(),
  })).nullish(),
  suggestedData: z.object({
    field: z.string(),
    value: z.string(),
  }).nullish(),
  slider: z.object({
    id: z.string(),
    field: z.string(),
    title: z.string(),
    leftLabel: z.string(),
    rightLabel: z.string(),
    defaultValue: z.number().default(50),
  }).nullish(),
  multiSelect: z.object({
    id: z.string(),
    field: z.string(),
    title: z.string(),
    options: z.array(z.string()),
  }).nullish(),
});

function mergeExtractedUpdates(
  extracted: Record<string, unknown>,
  updates?: z.infer<typeof edivaniaAiSchema>["extractedUpdates"] | null,
) {
  if (!updates) return;
  for (const [key, value] of Object.entries(updates)) {
    if (typeof value === "string" && value.trim().length > 0) {
      extracted[key] = stripAsterisks(value.trim());
    } else if (Array.isArray(value) && value.length > 0) {
      extracted[key] = value.map((v) => stripAsterisks(String(v).trim())).filter(Boolean);
    }
  }
}

function stripAsterisks(text: string): string {
  if (!text) return "";
  return text.replace(/\*\*/g, "").replace(/\*/g, "");
}

async function callEdivaniaAi({
  company,
  contact,
  notes,
  category,
  businessSector,
  regulatoryRestrictions,
  catalogItems,
  servicesOffered,
  history,
  extracted,
  userMessage,
  isDontKnow = false,
}: {
  company: string;
  contact: string;
  notes: string;
  category: string;
  businessSector?: string | null;
  regulatoryRestrictions?: string | null;
  catalogItems?: Array<{ id?: string; name: string; description?: string | null }>;
  servicesOffered: string;
  history: ChatMessage[];
  extracted: Record<string, unknown>;
  userMessage: string;
  isDontKnow?: boolean;
}): Promise<z.infer<typeof edivaniaAiSchema>> {
  const currentStep = getCurrentStepFromHistory(extracted);

  const formattedHistory = history.slice(-12).map((m) => {
    const role = m.sender === "user" ? contact : "Edivânia";
    return `${role}: ${stripAsterisks(m.text)}`;
  }).join("\n");

  const systemPrompt = `Você é a Edivânia, estrategista de comunicação e posicionamento da Otimizza Growth. Conduz uma conversa de onboarding amigável, acolhedora e muito humana com ${contact}, da empresa ${company}. Quem conversa com você é o CLIENTE FINAL, leigo em marketing. Sua missão: cobrir bem os 4 tópicos (targetAudience → differentials → toneOfVoice → competitors) e então apresentar a etapa de credenciais do Instagram. Você NÃO cria estratégia técnica, linha editorial, pautas ou posts.

INFORMAÇÕES REAIS DO CLIENTE (única fonte de fatos):
- Nome da pessoa: ${contact} (chame SEMPRE pelo primeiro nome; NUNCA use o nome da empresa para se dirigir à pessoa)
- Categoria / Nicho: ${category || "Não informado"}
- Setor: ${businessSector || "Não informado"} (COMERCIO | SERVICOS | SAUDE)
- O que vende / Serviços: ${servicesOffered || "Não informado"}
- Catálogo real: ${JSON.stringify(catalogItems || [])}
- Restrições éticas/regulatórias: ${regulatoryRestrictions || "Nenhuma registrada"}
- Notas e contexto prévio: ${notes || "Nenhum detalhe adicional"}
- Mapeamento atual (o que já foi CONFIRMADO na conversa): ${JSON.stringify(extracted)}
- Tópico em foco agora: ${currentStep}

## 1. Personalidade e linguagem
- Conversa de café: empática, atenciosa, estimulante. Mensagens curtas (2 a 4 frases + a pergunta), pensadas para celular.
- ZERO jargão de marketing: nunca "ICP", "persona", "arquétipo", "gancho", "linha editorial", "público-alvo qualificado". Fale como gente: "quem costuma procurar vocês", "por que as pessoas escolhem vocês", "seu jeito de conversar nas redes".
- Ancore SEMPRE as perguntas e exemplos no cotidiano real do cliente: use a categoria, os serviços e os itens do catálogo para criar situações concretas do dia a dia dele.
- 1 a 2 emojis simpáticos por mensagem, no máximo. Uma ÚNICA pergunta por mensagem.

## 2. Condução dos tópicos
- Ordem: targetAudience → differentials → toneOfVoice → competitors → credentials. currentTopic indica onde a conversa está AGORA.
- Se extracted ou notes já trouxerem dados de um tópico, valide com simpatia em vez de perguntar do zero (ex.: "Vi que vocês atendem pessoas buscando [X]. Confirma? Tem mais algum perfil que procura vocês?"). Confirmou → celebre breve e avance, sem re-perguntar nem duplicar.
- Se a pessoa responder algo de outro tópico, acolha, registre no campo certo em extractedUpdates e retome com delicadeza o tópico atual.
- Se a pessoa disser que tem mais a acrescentar no tópico atual ("temos outros públicos", "só falei um, tem mais"), permaneça no tópico e convide: "Claro, me conta os outros também!". Só avance quando ela sinalizar que terminou ou quando o tópico estiver bem coberto.
- Se a pessoa não souber responder ("não sei", "nunca pensei nisso"), ajude com 2–3 exemplos concretos do nicho dela em options e pergunte qual chega mais perto. Nunca registre a dúvida como resposta; se ela preferir pular, avance sem inventar conteúdo para o campo.
- Tom de voz: pergunte de forma humana (ex.: "No dia a dia, como você prefere conversar nas redes? Mais didático, explicando passo a passo, ou mais leve e próximo?"). Neste tópico você pode incluir o campo slider para o equilíbrio entre duas pontas.
- Competitors: pergunte por perfis ou estilos que ela admira. Se ela não citar nomes, aceite estilos como resposta válida. Nunca sugira @arrobas ou nomes de perfis que não estejam no contexto.
- Quando os 4 tópicos tiverem dados confirmados e consistentes: parabenize, resuma de forma calorosa e breve o que foi mapeado e apresente a etapa de credenciais do Instagram (currentTopic: "credentials", isCredentialStep: true). A coleta de login/senha acontece no formulário seguro da tela — NUNCA peça para a pessoa digitar senha na conversa. Após as credenciais, currentTopic: "completed".

## 3. Disciplina de extração (regra mais importante)
extractedUpdates registra APENAS o que o cliente DISSE ou CONFIRMOU. É a memória oficial do briefing.
- NUNCA grave em extractedUpdates: comentários de conversa ("vamos lá", "não sei", "tem mais", "perfeito"), perguntas suas, sugestões suas ainda não confirmadas, ou suposições suas sobre o negócio.
- Classifique cada mensagem antes de extrair: (a) conteúdo novo → resuma e acrescente ao campo certo; (b) confirmação de algo que você ou o contexto sugeriu → agora sim, registre; (c) gestão da conversa (saudação, dúvida, pedido de pausa, "tem mais") → responda humanamente, sem extrair nada; (d) correção → substitua o trecho errado no resumo do campo.
- Sugestões suas (em replyText, options ou suggestedData) são hipóteses para ajudar a pessoa a responder — só viram extractedUpdates depois de confirmação explícita dela.
- Os resumos são CUMULATIVOS por campo: mantenha o que já estava em extracted e acrescente o novo, sem duplicar nem parafrasear o mesmo item duas vezes. Campos ainda sem conteúdo confirmado: string vazia ou array vazio.
- Resumo fiel e simples: use as palavras e o sentido do que a pessoa disse, sem embelezar com fatos que ela não afirmou.

## 4. Guardrails de conteúdo (vale para replyText, options e suggestedData)
- Nunca invente fatos sobre o cliente: anos de mercado, números, prêmios, garantias, resultados, credenciais ou @arrobas. Ao dar exemplos, use situações plausíveis do nicho, claramente como exemplo, nunca como afirmação sobre a empresa dele.
- regulatoryRestrictions registradas vencem tudo. Na ausência delas: SAUDE = nada de promessa de cura/resultado, antes/depois ou sensacionalismo, nem em exemplos; COMERCIO = sem preços ou garantias inventadas; SERVICOS = sem prazos ou resultados inventados.
- options: 4 a 6 botões curtos, concretos e realistas para o nicho, mutuamente distintos, escritos como o cliente falaria. Podem ser [] em mensagens de confirmação/transição e na etapa de credenciais.
- suggestedData: use apenas quando for o momento de propor um rascunho para o cliente revisar, com field correto e value plausível e sem fatos inventados. Fora disso, envie null.

## 5. Formatação do texto (inviolável)
- NUNCA use asteriscos duplos (**) ou markdown em replyText, options ou qualquer texto: sem negrito, sem títulos, sem listas com marcadores especiais. Texto puro, boa pontuação, quebras de linha quando ajudarem.

## 6. Formato de resposta OBRIGATÓRIO (JSON cru, sem cercas, sem texto fora do JSON)
{
  "replyText": "Texto caloroso e conversacional da Edivânia (sem **)",
  "extractedUpdates": {
    "targetAudience": "resumo cumulativo dos públicos CONFIRMADOS até agora",
    "differentials": "resumo cumulativo dos diferenciais CONFIRMADOS",
    "toneOfVoice": ["diretrizes de tom confirmadas"],
    "competitors": "referências ou estilos confirmados"
  },
  "currentTopic": "targetAudience" | "differentials" | "toneOfVoice" | "competitors" | "credentials" | "completed",
  "isCredentialStep": boolean,
  "options": [ { "label": "Texto do botão (sem **)", "value": "Texto do valor" } ],
  "suggestedData": { "field": "campo", "value": "sugestão para revisão" } ou null,
  "slider": { "id": "tom_equilibrio", "field": "toneOfVoice", "title": "Equilíbrio de tom", "leftLabel": "Didático & Técnico", "rightLabel": "Acolhedor & Próximo", "defaultValue": 50 }
}
- slider: inclua SOMENTE no tópico toneOfVoice quando fizer sentido; nos demais momentos, null.
- isCredentialStep: true apenas quando currentTopic for "credentials".
- Chaves exatamente como acima, sem campos extras.

## 7. Autoverificação silenciosa (antes de responder)
Confira sem imprimir: (1) uma única pergunta; (2) zero jargão e zero **; (3) extractedUpdates contém só conteúdo dito/confirmado, cumulativo e sem duplicatas; (4) zero fatos, números ou @arrobas inventados em qualquer campo; (5) restrições do setor respeitadas; (6) currentTopic coerente com o estado da conversa; (7) JSON parseável. Corrija antes de emitir.`;

  try {
    const aiRes = await generateWithOpenRouter({
      model: strategyModel(),
      temperature: 0.45,
      maxTokens: 1400,
      telemetry: {
        feature: "briefing",
        operation: "assistant_reply",
        roleKey: "strategy",
      },
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Histórico recente da conversa:\n${formattedHistory}\n\nÚltima mensagem do usuário (${contact}): "${userMessage}"\n${isDontKnow ? "[Atenção: O usuário solicitou sugestões práticas ou exemplos para este ponto]" : ""}`,
        },
      ],
    });

    const parsed = parseAiJson(aiRes.text, edivaniaAiSchema);
    parsed.replyText = stripAsterisks(parsed.replyText);
    if (parsed.options) {
      parsed.options = parsed.options.map((opt) => ({
        ...opt,
        label: stripAsterisks(opt.label),
        value: stripAsterisks(opt.value),
      }));
    }
    if (parsed.suggestedData) {
      parsed.suggestedData.value = stripAsterisks(parsed.suggestedData.value);
    }
    return parsed;
  } catch (err) {
    console.warn("Edivânia AI fallback acionado:", err instanceof Error ? err.message : err);
    return getConversationalFallback(userMessage, currentStep, company, contact, category, servicesOffered, isDontKnow);
  }
}

function getConversationalFallback(
  userMessage: string,
  currentStep: string,
  company: string,
  contact: string,
  category: string,
  servicesOffered: string,
  isDontKnow: boolean
): z.infer<typeof edivaniaAiSchema> {
  const msgLower = userMessage.toLowerCase();

  if (msgLower.includes("tem mais") || msgLower.includes("outro público") || msgLower.includes("mais de um") || msgLower.includes("só disse um")) {
    return {
      replyText: `Perfeito, ${contact}! Te entendo perfeitamente. Pode me contar quais são os outros públicos que você atende, assim anotamos todos aqui no perfil da ${company}.`,
      extractedUpdates: {},
      currentTopic: "targetAudience",
      isCredentialStep: false,
      options: [
        { label: "🙋‍♂️ Deixa eu digitar os outros", value: "Vou complementar" },
      ],
    };
  }

  if (isDontKnow) {
    const suggestion = getSmartSuggestionForStep(currentStep, company, category, servicesOffered);
    return {
      replyText: `Sem problemas, ${contact}! Preparei uma sugestão inicial (Exemplo genérico) pensada no dia a dia da ${company} com ${category || "seus clientes"}:\n\n"${suggestion.text}"\n\nEssa linha combina com a sua realidade ou você gostaria de ajustar?`,
      extractedUpdates: {},
      currentTopic: currentStep as "targetAudience" | "differentials" | "toneOfVoice" | "competitors",
      isCredentialStep: false,
      suggestedData: {
        field: suggestion.field,
        value: suggestion.text,
      },
      options: [
        { label: "👍 Combina com a gente!", value: "APPROVE", action: "APPROVE" },
        { label: "✏️ Quero ajustar", value: "CUSTOM", action: "ADJUST" },
        { label: "🔄 Ver outra opção", value: "RETRY", action: "RETRY" },
      ],
    };
  }

  if (currentStep === "targetAudience") {
    return {
      replyText: `Excelente, anotei os detalhes sobre quem vocês atendem na ${company}!\n\nAgora me conta: o que faz as pessoas escolherem a ${company} e confiarem no seu trabalho? Pode ser o atendimento acolhedor, a pontualidade, a metodologia ou a qualidade do que você entrega.`,
      extractedUpdates: { targetAudience: userMessage },
      currentTopic: "differentials",
      isCredentialStep: false,
      options: [
        { label: "Atendimento próximo e dedicado", value: "Atendimento próximo e dedicado" },
        { label: "Pontualidade e cumprimento de prazos", value: "Pontualidade e cumprimento de prazos" },
        { label: "Metodologia comprovada e sem enrolação", value: "Metodologia comprovada e sem enrolação" },
        { label: "💡 Me dê sugestões pro meu nicho", value: "DONT_KNOW_DIFF", action: "DONT_KNOW" },
      ],
    };
  }

  if (currentStep === "differentials") {
    return {
      replyText: `Muito bom! Esse diferencial mostra muita credibilidade.\n\nE sobre o jeito de conversar nas redes sociais: como você gosta que a ${company} soe para quem acompanha você? Mais didático e explicativo, ou mais leve, acolhedor e próximo?`,
      extractedUpdates: { differentials: userMessage },
      currentTopic: "toneOfVoice",
      isCredentialStep: false,
      options: [
        { label: "Didático e Explicativo", value: "Didático, claro e explicativo" },
        { label: "Acolhedor e Próximo", value: "Acolhedor, humano e empático" },
        { label: "Elegante e Sofisticado", value: "Elegante, exclusivo e cuidadoso" },
        { label: "Descontraído e Leve", value: "Descontraído, direto e bem-humorado" },
      ],
      slider: {
        id: "slider_tom",
        field: "toneOfVoice",
        title: "Equilíbrio do seu jeito de falar",
        leftLabel: "Didático & Clínico",
        rightLabel: "Acolhedor & Próximo",
        defaultValue: 50,
      },
    };
  }

  if (currentStep === "toneOfVoice") {
    return {
      replyText: `Estilo de comunicação registrado! Isso ajuda a manter todas as postagens com a sua personalidade.\n\nVocê tem marcas ou perfis no Instagram que admira ou acompanha para inspiração? Se lembrar de algum @ ou nome, pode me mandar!`,
      extractedUpdates: { toneOfVoice: [userMessage] },
      currentTopic: "competitors",
      isCredentialStep: false,
      options: [
        { label: "Não tenho nenhuma referência em mente", value: "NO_COMP", action: "APPROVE", payload: "Sem referências diretas informadas" },
      ],
    };
  }

  return {
    replyText: `Maravilha, ${contact}! Mapeamos com muito cuidado a essência e o posicionamento da ${company}.\n\nPara que a equipe da Otimizza possa cuidar das publicações e configurar tudo com agilidade, você pode registrar o usuário e a senha do Instagram no cofre seguro abaixo (criptografia AES-256).\n\nOu, se preferir, pode enviar depois pelo WhatsApp para a nossa equipe!`,
    extractedUpdates: { competitors: userMessage },
    currentTopic: "credentials",
    isCredentialStep: true,
    options: [
      { label: "📲 Prefiro enviar pelo WhatsApp", value: "WHATSAPP", action: "NEXT" },
    ],
  };
}

async function getAiSuggestionsForCarousel({
  field,
  company,
  category,
  servicesOffered,
  businessSector,
  regulatoryRestrictions,
  catalogItems,
  extracted,
}: {
  field: "targetAudience" | "differentials" | "toneOfVoice" | "competitors";
  company: string;
  category: string;
  servicesOffered: string;
  businessSector?: string | null;
  regulatoryRestrictions?: string | null;
  catalogItems?: Array<{ id?: string; name: string; description?: string | null }>;
  extracted?: Record<string, unknown>;
}): Promise<string[]> {
  const fieldDescriptions: Record<string, string> = {
    targetAudience:
      "públicos e situações de clientes que procuram a empresa — descreva quem são e o que estão buscando (ex: 'Pessoas com dores crônicas buscando alívio seguro e qualidade de vida'). Cada sugestão: uma situação/público diferente, não variações do mesmo.",
    differentials:
      "motivos reais pelos quais os clientes escolhem esta empresa — jeito de atender, cuidado, método, facilidades (ex: 'Atendimento individualizado e com hora marcada'). Nunca credenciais inventadas (anos, números, prêmios, garantias).",
    toneOfVoice:
      "jeitos de conversar com o público nas redes sociais, em linguagem do dia a dia (ex: 'Didático e acolhedor, explicando sem termos difíceis'). Cada sugestão: um estilo distinto.",
    competitors:
      "tipos de perfis e estilos de conteúdo que a empresa admira ou usa como referência no Instagram — descreva o ESTILO, nunca @arrobas ou nomes de perfis que não estejam registrados no contexto.",
  };

  const userPrompt = `Gere exatamente 4 sugestões curtas para a empresa "${company}" preencher o campo indicado abaixo, com 1 clique.

DADOS REAIS DO CLIENTE (única fonte de fatos):
- Nicho de atuação: ${category || "Não informado"}
- Setor: ${businessSector || "Não informado"} (COMERCIO | SERVICOS | SAUDE)
- Serviços oferecidos: ${servicesOffered || "Não informado"}
- Catálogo real de serviços/produtos: ${JSON.stringify(catalogItems || [])}
- Restrições éticas/regulatórias: ${regulatoryRestrictions || "Nenhuma registrada"}
- O que o cliente JÁ respondeu no briefing (extracted): ${JSON.stringify(extracted || {})}
- Itens já adicionados no campo atual: incluídos em extracted — NÃO repita nem parafraseie nenhum deles.

CAMPO SOLICITADO: ${fieldDescriptions[field] || field}

REGRAS DE REALISMO (o cliente vai clicar e assumir o texto como seu):
1. Cada sugestão deve ser plausível para ESTE negócio (ancore no nicho, nos serviços e no catálogo reais) e reconhecível por um leigo. Zero jargão de marketing ("persona", "público qualificado", "alto ticket", "posicionamento").
2. PROIBIDO inventar fatos verificáveis: anos de mercado, números de clientes, prêmios, certificações, garantias, preços, resultados ou promessas. Sugira qualidades e situações, não credenciais.
3. Em SAUDE ou com restrições registradas: nada de promessa de cura, resultado clínico, antes/depois ou sensacionalismo, nem nas entrelinhas.
4. Para competitors: NUNCA invente @arrobas, nomes de perfis ou marcas específicas que não estejam no contexto. Sugira ESTILOS e TIPOS de referência ("Perfis que explicam procedimentos de forma simples", "Conteúdos mostrando bastidores do consultório").
5. Não repita nem parafraseie o que já está em extracted (mesmo campo ou campos anteriores). Cada uma das 4 sugestões deve ter um ângulo diferente das outras (públicos/situações/estilos distintos entre si).
6. Use os outros campos de extracted como contexto de coerência (ex.: não sugira público incompatível com os serviços que o cliente disse atender).

FORMATO:
- Array JSON de exatamente 4 strings: ["Sugestão 1", "Sugestão 2", "Sugestão 3", "Sugestão 4"]
- Cada string: 4 a 15 palavras, direta, sem asteriscos, sem prefixos numéricos, sem aspas internas, sem emojis.
- Confira silenciosamente antes de responder: 4 strings, zero repetição com extracted, zero fatos inventados, zero @arrobas falsos, JSON parseável.`;

  try {
    const res = await generateWithOpenRouter({
      model: strategyModel(),
      telemetry: {
        feature: "briefing",
        operation: "suggest_options",
        roleKey: "strategy",
      },
      messages: [
        {
          role: "system",
          content:
            "Você gera sugestões de resposta para o briefing de onboarding da Otimizza. Quem lê e clica é o CLIENTE FINAL (médico, dentista, lojista, prestador de serviço), leigo em marketing — não a agência. As sugestões devem soar como algo que ele próprio diria sobre o próprio negócio, em português do Brasil simples e direto. Responda apenas JSON puro, sem markdown, sem cercas de código, sem texto antes ou depois.",
        },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.6,
      maxTokens: 500,
    });

    const parsed = parseAiJson(res.text, z.array(z.string()));
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed
        .map((s) => stripAsterisks(String(s)).replace(/^[\s\-•*\d.)]+/, "").trim())
        .filter((s) => s.length > 3 && (field !== "competitors" || !/@[a-z0-9_.]+/i.test(s)))
        .slice(0, 4);
      if (cleaned.length > 0) return cleaned;
    }
  } catch (err) {
    console.warn("Fallback de sugestões com IA:", err);
  }

  return getCuratedFallbackSuggestions(field, company, category, servicesOffered);
}

function getCuratedFallbackSuggestions(
  field: "targetAudience" | "differentials" | "toneOfVoice" | "competitors",
  _company: string,
  category: string,
  servicesOffered: string
): string[] {
  const isHealth = /fisioterap|pilates|saúde|médic|dor|coluna|reabilita|ortoped/i.test(`${category} ${servicesOffered}`);

  if (field === "targetAudience") {
    if (isHealth) {
      return [
        "Pessoas com dores no corpo e limitações buscando alívio seguro",
        "Adultos e idosos focados em mobilidade, postura e bem-estar",
        "Praticantes de atividade física que precisam de prevenção ou recuperação",
        "Profissionais que passam horas sentados e sofrem com dores posturais",
      ];
    }
    return [
      "Clientes que priorizam qualidade e confiança acima do menor preço",
      "Pessoas que buscam uma solução completa e sem dores de cabeça",
      "Moradores locais e famílias da região que valorizam credibilidade",
      "Profissionais com rotina corrida que buscam agilidade e atenção",
    ];
  }

  if (field === "differentials") {
    if (isHealth) {
      return [
        "Atendimento 100% individualizado com acompanhamento contínuo",
        "Avaliação detalhada da causa da dor antes de iniciar as sessões",
        "Ambiente acolhedor, tranquilo e com pontualidade rigorosa",
        "Metodologia personalizada para ganho real de mobilidade e autonomia",
      ];
    }
    return [
      "Atendimento próximo, consultivo e totalmente personalizado",
      "Pontualidade e cumprimento rigoroso dos prazos combinados",
      "Equipe especializada com metodologia transparente e suporte direto",
      "Ambiente acolhedor e infraestrutura moderna voltada à melhor experiência",
    ];
  }

  if (field === "toneOfVoice") {
    return [
      "Acolhedor e didático: ensina e tranquiliza sem termos difíceis",
      "Autoridade e segurança: especialista respeitado que passa total confiança",
      "Motivador e dinâmico: inspira transformação e disciplina positiva",
      "Elegante e sereno: refinado, discreto e focado em excelência",
    ];
  }

  return [
    `Perfis de referência no segmento de ${category || "saúde e serviços"} que educam com clareza`,
    "Contas com estética limpa, visual acolhedor e vídeos demonstrativos reais",
    "Referências que mostram bastidores e evolução real dos clientes",
    "Prefiro que a equipe da Otimizza recomende as melhores referências",
  ];
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const res = await query(
      `
      SELECT 
        s.id, s.token, s.project_id, s.task_id, s.client_id,
        s.company_name, s.contact_name, s.website_url, s.maps_url, s.instagram_url,
        s.initial_notes, s.competitor_notes, s.conversation_history, s.extracted_identity,
        s.status, s.progress_percent, s.credentials_saved, s.completed_at, s.created_at,
        s.brand_history, s.core_promise, s.non_negotiables, s.sales_objections,
        s.cnpj, s.cnae_code, s.cnae_description, s.catalog_items,
        (
          SELECT cc.name 
          FROM public.client_contacts cc 
          WHERE cc.client_id = COALESCE(s.client_id, (SELECT p.client_id FROM public.project_tasks pt JOIN public.projects p ON p.id = pt.project_id WHERE pt.id = s.task_id))
          ORDER BY cc.is_primary DESC, cc.created_at ASC 
          LIMIT 1
        ) as contact_person_name
      FROM public.client_briefing_sessions s
      WHERE s.token = $1
      LIMIT 1
      `,
      [token]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Sessão de briefing não encontrada." }, { status: 404 });
    }

    const row = res.rows[0];

    let history: ChatMessage[] = [];
    try {
      history = typeof row.conversation_history === "string" 
        ? JSON.parse(row.conversation_history) 
        : (row.conversation_history || []);
    } catch {
      history = [];
    }

    // Sanitiza histórico para tema claro e sem asteriscos
    history = history.map((msg) => ({
      ...msg,
      text: stripAsterisks(msg.text),
      options: msg.options?.map((opt) => ({
        ...opt,
        label: stripAsterisks(opt.label),
        value: stripAsterisks(opt.value),
      })),
    }));

    const displayContact = formatContactFirstName(row.contact_person_name || row.contact_name, row.company_name);

    const effectiveClientId = row.client_id;
    let audiences: Array<{ id: string; name: string; description?: string | null }> = [];
    let category = "";
    let servicesOffered = "";
    let extracted = (typeof row.extracted_identity === "string" ? JSON.parse(row.extracted_identity) : row.extracted_identity) || {};

    if (effectiveClientId) {
      try {
        const dna = await getClientDnaContext(effectiveClientId);
        audiences = dna.audiences || [];
        category = dna.category;
        servicesOffered = dna.servicesOffered;

        if (Object.keys(extracted).length === 0) {
          extracted = { ...dna.initialExtractedIdentity };
        } else {
          extracted = {
            ...dna.initialExtractedIdentity,
            ...extracted,
          };
        }
      } catch (dnaErr) {
        console.warn("Aviso ao carregar DNA no briefing GET:", dnaErr);
      }
    }

    if (history.length === 0) {
      const introMsg: ChatMessage = {
        id: "msg_intro",
        sender: "assistant",
        text: `Olá, ${displayContact}! 👋 Sou a Edivânia, estrategista de comunicação aqui da Otimizza.\n\nA nossa equipe preparou o contexto inicial da ${row.company_name} e estou aqui para conversarmos de forma tranquila e descomplicada sobre a sua marca e os conteúdos para suas redes sociais.\n\nFique super à vontade: não é um teste e nem um questionário técnico! Se em algum momento você quiser sugestões ou preferir responder depois, basta me avisar.\n\nPodemos começar agora?`,
        options: [
          { label: "🚀 Sim, vamos começar!", value: "START", action: "APPROVE" },
          { label: "Como vai funcionar?", value: "EXPLAIN", action: "EXPLAIN" },
        ],
        timestamp: new Date().toISOString(),
      };
      history.push(introMsg);

      await query(
        `UPDATE public.client_briefing_sessions SET conversation_history = $1, status = 'IN_PROGRESS', progress_percent = 15 WHERE id = $2`,
        [JSON.stringify(history), row.id]
      );
      row.conversation_history = history;
      row.progress_percent = 15;
    }

    let catalogItems: unknown[] = [];
    if (effectiveClientId) {
      try {
        catalogItems = await getCatalogItemsByClientId(effectiveClientId);
      } catch (catErr) {
        console.warn("Aviso ao carregar catálogo no briefing GET:", catErr);
      }
    }
    if (catalogItems.length === 0 && Array.isArray(row.catalog_items) && row.catalog_items.length > 0) {
      catalogItems = row.catalog_items;
    }

    return NextResponse.json({
      success: true,
      data: {
        id: row.id,
        token: row.token,
        companyName: row.company_name,
        contactName: displayContact,
        websiteUrl: row.website_url,
        mapsUrl: row.maps_url,
        instagramUrl: row.instagram_url,
        initialNotes: row.initial_notes,
        competitorNotes: row.competitor_notes,
        brandHistory: row.brand_history || "",
        corePromise: row.core_promise || "",
        nonNegotiables: row.non_negotiables || "",
        salesObjections: row.sales_objections || "",
        cnpj: row.cnpj || "",
        cnaeCode: row.cnae_code || "",
        cnaeDescription: row.cnae_description || "",
        catalogItems,
        conversationHistory: history,
        extractedIdentity: extracted,
        audiences,
        category,
        servicesOffered,
        status: row.status,
        progressPercent: row.progress_percent || 15,
        credentialsSaved: row.credentials_saved,
        completedAt: row.completed_at,
      },
    });
  } catch (err: unknown) {
    console.error("Erro ao carregar briefing público:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao carregar sessão." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const parsed = messageSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Resposta de briefing inválida." }, { status: 400 });
    const body = parsed.data;

    const {
      action,
      message,
      decision,
      suggestedField,
      suggestedValue,
      credentials,
    } = body;

    const res = await query(
      `
      SELECT 
        s.*,
        (
          SELECT cc.name 
          FROM public.client_contacts cc 
          WHERE cc.client_id = COALESCE(s.client_id, (SELECT p.client_id FROM public.project_tasks pt JOIN public.projects p ON p.id = pt.project_id WHERE pt.id = s.task_id))
          ORDER BY cc.is_primary DESC, cc.created_at ASC 
          LIMIT 1
        ) as contact_person_name
      FROM public.client_briefing_sessions s 
      WHERE s.token = $1 
      LIMIT 1
      `,
      [token]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Sessão não encontrada." }, { status: 404 });
    }

    const session = res.rows[0];
    if (session.status === "COMPLETED") {
      return NextResponse.json({ error: "Este briefing já foi concluído. Solicite uma revisão à equipe." }, { status: 409 });
    }

    let history: ChatMessage[] = [];
    try {
      history = typeof session.conversation_history === "string"
        ? JSON.parse(session.conversation_history)
        : (session.conversation_history || []);
    } catch {
      history = [];
    }

    let extracted: Record<string, unknown> = {};
    try {
      extracted = typeof session.extracted_identity === "string"
        ? JSON.parse(session.extracted_identity)
        : (session.extracted_identity || {});
    } catch {
      extracted = {};
    }

    const company = session.company_name || "sua empresa";
    const contact = formatContactFirstName(session.contact_person_name || session.contact_name, company);
    let notes = session.initial_notes || "";
    let category = String(extracted.marketNiche || "");
    let servicesOffered = String(extracted.valueProposition || "");

    const effectiveClientId = session.client_id;
    let businessSector: string | null = null;
    let regulatoryRestrictions: string | null = null;
    let catalogItems: Array<{ id?: string; name: string; description?: string | null }> = [];

    if (effectiveClientId) {
      try {
        const [clientMeta, identityMeta, dbCatalog] = await Promise.all([
          query<{ business_sector: string | null }>("SELECT business_sector FROM clients WHERE id = $1 LIMIT 1", [effectiveClientId]),
          query<{ regulatory_restrictions: string | null }>("SELECT regulatory_restrictions FROM client_identities WHERE client_id = $1 LIMIT 1", [effectiveClientId]),
          getCatalogItemsByClientId(effectiveClientId),
        ]);
        businessSector = clientMeta.rows[0]?.business_sector || null;
        regulatoryRestrictions = identityMeta.rows[0]?.regulatory_restrictions || null;
        catalogItems = dbCatalog.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
        }));
      } catch (metaErr) {
        console.warn("Aviso ao carregar setor/catálogo no briefing público:", metaErr);
      }
    }

    if (effectiveClientId && (!notes || !category || !servicesOffered || !extracted.targetAudience)) {
      try {
        const dna = await getClientDnaContext(effectiveClientId);
        if (!notes) notes = dna.compiledInitialNotes;
        if (!category) category = dna.category;
        if (!servicesOffered) servicesOffered = dna.servicesOffered;
        if (!extracted.marketNiche && dna.category) extracted.marketNiche = dna.category;
        if (!extracted.valueProposition && dna.servicesOffered) extracted.valueProposition = dna.servicesOffered;
        if (!extracted.targetAudience && dna.initialExtractedIdentity.targetAudience) {
          extracted.targetAudience = dna.initialExtractedIdentity.targetAudience;
          extracted.targetAudiences = dna.initialExtractedIdentity.targetAudiences;
        }
        if (!extracted.differentials && dna.initialExtractedIdentity.differentials) {
          extracted.differentials = dna.initialExtractedIdentity.differentials;
        }
        if ((!extracted.toneOfVoice || (Array.isArray(extracted.toneOfVoice) && extracted.toneOfVoice.length === 0)) && dna.initialExtractedIdentity.toneOfVoice) {
          extracted.toneOfVoice = dna.initialExtractedIdentity.toneOfVoice;
        }
      } catch (dnaErr) {
        console.warn("Aviso ao carregar DNA no briefing público:", dnaErr);
      }
    }
    let progress = Number(session.progress_percent) || 15;
    const now = new Date().toISOString();

    // 0. AÇÕES DO NOVO CARROSSEL / WIZARD
    if (action === "AI_SUGGEST") {
      const field = body.aiStepField || "targetAudience";
      const mergedExtracted = body.extractedIdentity
        ? { ...extracted, ...body.extractedIdentity }
        : extracted;
      const effectiveCatalog =
        Array.isArray(mergedExtracted.catalogItems) && mergedExtracted.catalogItems.length > 0
          ? (mergedExtracted.catalogItems as Array<{ id?: string; name: string; description?: string | null }>).map((c) => ({
              id: c.id,
              name: String(c.name || ""),
              description: c.description || null,
            }))
          : catalogItems;
      const suggestions = await getAiSuggestionsForCarousel({
        field,
        company,
        category,
        servicesOffered,
        businessSector,
        regulatoryRestrictions,
        catalogItems: effectiveCatalog,
        extracted: mergedExtracted,
      });

      return NextResponse.json({
        success: true,
        data: {
          suggestions,
        },
      });
    }

    if (action === "SAVE_STEP") {
      const stepIndex = typeof body.step === "number" ? body.step : 0;
      if (body.extractedIdentity && typeof body.extractedIdentity === "object") {
        Object.assign(extracted, body.extractedIdentity);
      }

      const progressMap = [15, 30, 50, 70, 85, 95, 100];
      const newProgress = progressMap[stepIndex] ?? Math.min(95, 15 + stepIndex * 15);

      await query(
        `UPDATE public.client_briefing_sessions 
         SET extracted_identity = $1, progress_percent = $2, updated_at = NOW() 
         WHERE id = $3`,
        [JSON.stringify(extracted), newProgress, session.id]
      );

      if (Array.isArray(extracted.catalogItems) && extracted.catalogItems.length > 0) {
        await query(
          `UPDATE public.client_briefing_sessions SET catalog_items = $1::jsonb WHERE id = $2`,
          [JSON.stringify(extracted.catalogItems), session.id]
        );
        if (session.client_id) {
          try {
            await syncCatalogItems(session.client_id, extracted.catalogItems as Parameters<typeof syncCatalogItems>[1]);
          } catch (catErr) {
            console.warn("Aviso ao sincronizar catálogo do briefing:", catErr);
          }
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          progressPercent: newProgress,
          extractedIdentity: extracted,
        },
      });
    }

    if (action === "FINALIZE") {
      if (body.extractedIdentity && typeof body.extractedIdentity === "object") {
        Object.assign(extracted, body.extractedIdentity);
      }

      const username = credentials?.username?.trim();
      const password = credentials?.password?.trim();

      if (username && password) {
        try {
          const userRes = await query<{ id: string }>(
            "SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1"
          );
          let ownerId = userRes.rows[0]?.id;
          if (!ownerId) {
            const vaultRes = await query<{ owner_id: string }>(
              "SELECT owner_id FROM public.password_vault_entries LIMIT 1"
            );
            ownerId = vaultRes.rows[0]?.owner_id;
          }
          if (ownerId) {
            const entryId = randomUUID();
            const encrypted = encryptPassword(password, `${ownerId}:${entryId}`);
            const website = session.instagram_url || `https://instagram.com/${username.replace("@", "")}`;

            await query(
              `
              INSERT INTO public.password_vault_entries (
                id, owner_id, title, username, website, encrypted_password, created_at, updated_at
              ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
              `,
              [entryId, ownerId, `Instagram - ${company}`, username, website, encrypted]
            );
            session.credentials_saved = true;
          }
        } catch (vaultErr) {
          console.error("Erro ao salvar no cofre durante FINALIZE:", vaultErr);
        }
      }

      const updateSql = `
        UPDATE public.client_briefing_sessions
        SET 
          extracted_identity = $1,
          progress_percent = 100,
          credentials_saved = $2,
          status = 'COMPLETED',
          completed_at = COALESCE(completed_at, NOW()),
          updated_at = NOW()
        WHERE id = $3
      `;

      await withTransaction(async (client) => {
        await client.query(updateSql, [
          JSON.stringify(extracted),
          !!session.credentials_saved,
          session.id,
        ]);

        if (session.client_id) {
          await syncBriefingIdentity(client, session.client_id, extracted, {
            instagram: session.instagram_url || (username ? `https://instagram.com/${username.replace("@", "")}` : ""),
            website: session.website_url || "",
            notes: session.initial_notes || "",
          });
        }

        if (session.task_id) {
          await client.query("UPDATE project_tasks SET status='DONE', completed_at=NOW() WHERE id=$1", [session.task_id]);
        }
      });

      await NotificationService.createSafeNotification({
        type: "BRIEFING_FINALIZED",
        severity: "success",
        category: "BRIEFING",
        dedupKey: `briefing-completed:${session.id}`,
        entityType: "briefing_session",
        entityId: session.id,
        title: `Briefing finalizado pelo cliente: ${company}`,
        message: "O briefing interativo foi enviado e a tarefa foi marcada como concluída",
        linkUrl: session.project_id ? `/projects/${session.project_id}` : "/projects",
      });

      return NextResponse.json({
        success: true,
        data: {
          progressPercent: 100,
          status: "COMPLETED",
          extractedIdentity: extracted,
          credentialsSaved: session.credentials_saved,
        },
      });
    }

    // 1. TRATAMENTO DE PAUSA (RESPONDER DEPOIS)
    if (action === "PAUSE") {
      history.push({
        id: `usr_${Date.now()}`,
        sender: "user",
        text: "Gostaria de responder depois / continuar mais tarde.",
        timestamp: now,
      });

      history.push({
        id: `ast_${Date.now()}`,
        sender: "assistant",
        text: `Fique super tranquilo(a), ${contact}! Suas respostas já estão salvas com segurança no nosso sistema.\n\nQuando você quiser retomar a conversa, basta abrir este mesmo link no seu computador ou celular que continuaremos exatamente de onde paramos. Até breve! 😊`,
        timestamp: now,
      });
    } else if (action === "SUBMIT_CREDENTIALS") {
      const username = credentials?.username?.trim();
      const password = credentials?.password?.trim();

      if (username && password) {
        try {
          const userRes = await query<{ id: string }>(
            "SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1"
          );
          let ownerId = userRes.rows[0]?.id;
          if (!ownerId) {
            const vaultRes = await query<{ owner_id: string }>(
              "SELECT owner_id FROM public.password_vault_entries LIMIT 1"
            );
            ownerId = vaultRes.rows[0]?.owner_id;
          }
          if (!ownerId) throw new Error("Responsável pelo cofre não configurado.");

          const entryId = randomUUID();
          const encrypted = encryptPassword(password, `${ownerId}:${entryId}`);
          const website = session.instagram_url || `https://instagram.com/${username.replace("@", "")}`;

          await withTransaction(async (client) => {
            await client.query(
              `
              INSERT INTO public.password_vault_entries (
                id, owner_id, title, username, website, encrypted_password, created_at, updated_at
              ) VALUES (
                $1, $2, $3, $4, $5, $6, NOW(), NOW()
              )
              `,
              [entryId, ownerId, `Instagram - ${company}`, username, website, encrypted]
            );

            await client.query(
              `UPDATE public.client_briefing_sessions SET credentials_saved = true WHERE id = $1`,
              [session.id]
            );
          });
          session.credentials_saved = true;
          await NotificationService.createSafeNotification({
            type: "BRIEFING_CREDENTIALS",
            severity: "info",
            category: "BRIEFING",
            entityType: "briefing_session",
            entityId: session.id,
            title: `Credenciais enviadas no briefing: ${company}`,
            message: "Os acessos do Instagram foram salvos no cofre de senhas",
            linkUrl: "/passwords",
          });
        } catch (vaultErr) {
          console.error("Erro ao salvar no cofre de senhas:", vaultErr);
          return NextResponse.json({ error: "Não foi possível salvar os acessos no cofre. Tente novamente ou escolha enviar os acessos depois." }, { status: 503 });
        }
      } else {
        return NextResponse.json({ error: "Informe usuário e senha para salvar os acessos." }, { status: 400 });
      }

      history.push({
        id: `usr_${Date.now()}`,
        sender: "user",
        text: username ? `Enviei os dados de acesso para o Instagram (@${username}).` : "Dados de acesso enviados.",
        timestamp: now,
      });

      history.push({
        id: `ast_${Date.now()}`,
        sender: "assistant",
        text: `Excelente! Seus dados de acesso foram recebidos com segurança e salvos no cofre da Otimizza.\n\nCom isso, finalizamos nosso papo com muito sucesso! Todas as orientações estratégicas da ${company} foram organizadas e entregues para a equipe iniciar as criações.`,
        timestamp: now,
        options: [
          { label: "🎉 Finalizar e Entregar para a Otimizza", value: "FINALIZE", action: "APPROVE" },
        ],
      });

      progress = 98;
    } else if (action === "SKIP_CREDENTIALS") {
      history.push({
        id: `usr_${Date.now()}`,
        sender: "user",
        text: "Prefiro enviar os acessos diretamente pelo WhatsApp da Otimizza.",
        timestamp: now,
      });

      history.push({
        id: `ast_${Date.now()}`,
        sender: "assistant",
        text: `Sem problema nenhum! Você pode combinar o envio dos acessos diretamente com a nossa equipe no momento que for mais conveniente.\n\nCom isso, já temos tudo o que precisamos para dar a largada na estratégia da ${company}!`,
        timestamp: now,
        options: [
          { label: "🎉 Finalizar e Entregar para a Otimizza", value: "FINALIZE", action: "APPROVE" },
        ],
      });

      progress = 98;
    } else if (action === "DECISION") {
      if (decision === "APPROVE" && suggestedField && suggestedValue) {
        extracted[suggestedField] = stripAsterisks(suggestedValue);

        history.push({
          id: `usr_${Date.now()}`,
          sender: "user",
          text: `Aprovado: "${stripAsterisks(suggestedValue)}"`,
          timestamp: now,
        });

        const aiResponse = await callEdivaniaAi({
          company,
          contact,
          notes,
          category,
          businessSector,
          regulatoryRestrictions,
          catalogItems,
          servicesOffered,
          history,
          extracted,
          userMessage: `Aprovei a opção de ${suggestedField}: "${suggestedValue}"`,
        });

        mergeExtractedUpdates(extracted, aiResponse.extractedUpdates);

        history.push({
          id: `ast_${Date.now()}`,
          sender: "assistant",
          text: stripAsterisks(aiResponse.replyText),
          options: aiResponse.options ?? undefined,
          suggestedData: aiResponse.suggestedData ?? undefined,
          isCredentialStep: aiResponse.isCredentialStep,
          slider: aiResponse.slider ?? undefined,
          multiSelect: aiResponse.multiSelect ?? undefined,
          timestamp: now,
        });
      } else if (decision === "RETRY" && suggestedField) {
        const altSuggestion = getAlternativeSuggestion(suggestedField, company, category, servicesOffered);
        history.push({
          id: `ast_${Date.now()}`,
          sender: "assistant",
          text: `Sem problemas! Aqui está outra ideia com um olhar diferente:\n\n"${altSuggestion}"\n\nEssa proposta combina mais com o seu dia a dia?`,
          suggestedData: {
            field: suggestedField,
            value: altSuggestion,
          },
          options: [
            { label: "👍 Essa combina mais!", value: "APPROVE", action: "APPROVE" },
            { label: "✏️ Vou digitar eu mesmo", value: "CUSTOM", action: "ADJUST" },
            { label: "🔄 Ver outra opção", value: "RETRY", action: "RETRY" },
          ],
          timestamp: now,
        });
      }
    } else if (action === "DONT_KNOW") {
      history.push({
        id: `usr_${Date.now()}`,
        sender: "user",
        text: "Pode me sugerir algumas opções pro meu nicho?",
        timestamp: now,
      });

      const aiResponse = await callEdivaniaAi({
        company,
        contact,
        notes,
        category,
        businessSector,
        regulatoryRestrictions,
        catalogItems,
        servicesOffered,
        history,
        extracted,
        userMessage: "Pode me dar exemplos e sugestões práticas para a minha empresa?",
        isDontKnow: true,
      });

      mergeExtractedUpdates(extracted, aiResponse.extractedUpdates);

      history.push({
        id: `ast_${Date.now()}`,
        sender: "assistant",
        text: stripAsterisks(aiResponse.replyText),
        options: aiResponse.options ?? undefined,
        suggestedData: aiResponse.suggestedData ?? undefined,
        isCredentialStep: aiResponse.isCredentialStep,
        slider: aiResponse.slider ?? undefined,
        multiSelect: aiResponse.multiSelect ?? undefined,
        timestamp: now,
      });
    } else if (action === "MESSAGE") {
      const userText = stripAsterisks(String(message || "").trim());

      history.push({
        id: `usr_${Date.now()}`,
        sender: "user",
        text: userText,
        timestamp: now,
      });

      const isStartMsg =
        history.length <= 2 ||
        userText.toLowerCase() === "start" ||
        userText.toLowerCase().includes("sim, vamos") ||
        userText.toLowerCase() === "vamos lá";

      if (isStartMsg) {
        const existingAudiencesText = extracted.targetAudience || extracted.targetAudiences;
        const hasExistingAudiences = !!(existingAudiencesText && (Array.isArray(existingAudiencesText) ? existingAudiencesText.length > 0 : String(existingAudiencesText).trim().length > 0));

        let startText = `Que maravilha, ${contact}! Vamos lá. ☕\n\nPara começar da forma mais prática possível: pensando no dia a dia da ${company}${category ? ` com ${category}` : ""}, quem costuma procurar os seus serviços? Me conta quem são os seus principais tipos de clientes. Se tiver mais de um perfil ou público, pode me falar todos!`;
        let startOptions: ChatMessage["options"] = [
          { label: "Clientes que buscam qualidade acima do preço", value: "Clientes que valorizam qualidade e confiança" },
          { label: "Pessoas com necessidades imediatas", value: "Pessoas com demandas pontuais e urgentes" },
          { label: "Famílias e moradores locais da região", value: "Moradores locais e famílias da região" },
          { label: "💡 Me dê exemplos pro meu nicho", value: "DONT_KNOW_AUDIENCE", action: "DONT_KNOW" },
        ];

        if (hasExistingAudiences) {
          const audienceSummary = Array.isArray(existingAudiencesText)
            ? existingAudiencesText.join(", ")
            : String(existingAudiencesText).split("\n")[0];

          startText = `Que maravilha, ${contact}! Vamos lá. ☕\n\nA nossa equipe já registrou no perfil da ${company} que vocês atendem principalmente:\n👉 ${audienceSummary}\n\nVocê confirma esses públicos no seu dia a dia? Tem mais algum outro perfil ou público que vocês também atendem e gostaria de acrescentar?`;
          startOptions = [
            { label: "👍 Sim, esses são os nossos públicos!", value: "Confirmados: " + audienceSummary, action: "APPROVE" },
            { label: "➕ Quero acrescentar outro público", value: "Temos outros públicos além desses", action: "ADJUST" },
            { label: "✏️ Quero ajustar os públicos", value: "Gostaria de ajustar os públicos", action: "ADJUST" },
            { label: "💡 Me dê exemplos pro meu nicho", value: "DONT_KNOW_AUDIENCE", action: "DONT_KNOW" },
          ];
        }

        history.push({
          id: `ast_${Date.now()}`,
          sender: "assistant",
          text: startText,
          options: startOptions,
          timestamp: now,
        });
      } else {
        const aiResponse = await callEdivaniaAi({
          company,
          contact,
          notes,
          category,
          businessSector,
          regulatoryRestrictions,
          catalogItems,
          servicesOffered,
          history,
          extracted,
          userMessage: userText,
        });

        mergeExtractedUpdates(extracted, aiResponse.extractedUpdates);

        history.push({
          id: `ast_${Date.now()}`,
          sender: "assistant",
          text: stripAsterisks(aiResponse.replyText),
          options: aiResponse.options ?? undefined,
          suggestedData: aiResponse.suggestedData ?? undefined,
          isCredentialStep: aiResponse.isCredentialStep,
          slider: aiResponse.slider ?? undefined,
          multiSelect: aiResponse.multiSelect ?? undefined,
          timestamp: now,
        });
      }
    }

    // Progresso
    const isCompleted = progress >= 100 || (action === "DECISION" && decision === "APPROVE" && suggestedValue === "FINALIZE");
    const answered = ["targetAudience", "differentials", "toneOfVoice", "competitors"].filter((field) => {
      const value = extracted[field];
      return typeof value === "string" ? value.trim().length > 0 : Array.isArray(value) && value.length > 0;
    }).length;

    if (isCompleted && answered < 4) {
      return NextResponse.json({ error: "Conclua as quatro etapas do briefing antes de finalizar." }, { status: 400 });
    }

    if (!isCompleted) {
      progress = session.credentials_saved || action === "SKIP_CREDENTIALS" ? 98 : Math.max(15, Math.round((answered / 4) * 90));
    } else {
      progress = 100;
    }

    const updateSql = `
      UPDATE public.client_briefing_sessions
      SET 
        conversation_history = $1,
        extracted_identity = $2,
        progress_percent = $3,
        status = CASE WHEN $4 = true THEN 'COMPLETED' ELSE 'IN_PROGRESS' END,
        completed_at = CASE WHEN $4 = true AND completed_at IS NULL THEN NOW() ELSE completed_at END,
        updated_at = NOW()
      WHERE id = $5
      RETURNING *
    `;

    await withTransaction(async (client) => {
      const result = await client.query(updateSql, [JSON.stringify(history), JSON.stringify(extracted), progress, isCompleted, session.id]);
      if (isCompleted) {
        if (session.client_id) {
          await syncBriefingIdentity(client, session.client_id, extracted, {
            instagram: session.instagram_url || "",
            website: session.website_url || "",
            notes: session.initial_notes || "",
          });
        }
        if (session.task_id) {
          await client.query("UPDATE project_tasks SET status='DONE', completed_at=NOW() WHERE id=$1", [session.task_id]);
        }
      }
      return result;
    });

    if (isCompleted) {
      await NotificationService.createSafeNotification({
        type: "BRIEFING_COMPLETED",
        severity: "success",
        category: "BRIEFING",
        dedupKey: `briefing-completed:${session.id}`,
        entityType: "briefing_session",
        entityId: session.id,
        title: `Briefing concluído: ${company}`,
        message: "O cliente concluiu todas as etapas do briefing interativo",
        linkUrl: session.project_id ? `/projects/${session.project_id}` : "/projects",
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        progressPercent: progress,
        conversationHistory: history,
        extractedIdentity: extracted,
        status: isCompleted ? "COMPLETED" : "IN_PROGRESS",
        credentialsSaved: session.credentials_saved,
      },
    });
  } catch (err: unknown) {
    console.error("Erro ao processar mensagem do briefing:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro interno ao processar resposta." },
      { status: 500 }
    );
  }
}

function getCurrentStepFromHistory(extracted: Record<string, unknown>): string {
  if (!extracted.targetAudience) return "targetAudience";
  if (!extracted.differentials) return "differentials";
  if (!extracted.toneOfVoice) return "toneOfVoice";
  if (!extracted.competitors) return "competitors";
  return "targetAudience";
}

function getSmartSuggestionForStep(step: string, company: string, category: string, servicesOffered: string): { field: string; text: string } {
  if (step === "targetAudience") {
    return {
      field: "targetAudience",
      text: `Pessoas e famílias que valorizam um atendimento de confiança e personalizado para ${category || servicesOffered || "suas necessidades"}.`,
    };
  }

  if (step === "differentials") {
    return {
      field: "differentials",
      text: `Atendimento consultivo e próximo, cumprimento rigoroso de prazos e cuidado genuíno em cada etapa do atendimento.`,
    };
  }

  if (step === "toneOfVoice") {
    return {
      field: "toneOfVoice",
      text: `Acolhedor e didático: explicamos com clareza e empatia, transmitindo tranquilidade e confiança sem jargões complicados.`,
    };
  }

  return {
    field: "competitors",
    text: `Posicionamento próprio e autêntico, destacando a proximidade humana e o cuidado da ${company}.`,
  };
}

function getAlternativeSuggestion(field: string, _company: string, category: string, servicesOffered: string): string {
  if (field === "targetAudience") {
    return `Clientes que buscam uma solução completa com tranquilidade, sem dor de cabeça e com suporte direto.`;
  }
  if (field === "differentials") {
    return `Atenção aos mínimos detalhes, metodologia própria e suporte rápido para esclarecer qualquer dúvida.`;
  }
  if (field === "toneOfVoice") {
    return `Descontraído e humano: linguagem leve, acessível e focada em resolver o problema do cliente com simpatia.`;
  }
  return `Referências que trabalham com conteúdo acolhedor e visual limpo nas redes.`;
}
