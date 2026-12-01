import { query } from "@/lib/db/pool";
import { loadAiClientContext, assertClientContext, clientContextPrompt } from "@/lib/ai/client-context";
import {
  generateWithOpenRouter,
  adsModel as getAdsModel,
  webModel as getWebModel,
  ADS_TEMPERATURE,
  WEB_TEMPERATURE,
  parseAiJson,
  AiGenerationError,
} from "@/lib/ai/openrouter";
import { creationAreas } from "./catalog";
import type { CreationInput, CreationMaterial } from "./schemas";
import { materialSchema } from "./schemas";

export const adsModel = () => getAdsModel();
export const webModel = () => getWebModel();
export const previewPolicy =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";

const COPY_AREAS = new Set(["meta-ads", "google-ads", "landing-pages", "websites", "google-business", "search"]);

const BASE_RULES = `Você é especialista sênior em tráfego pago e presença digital, produzindo materiais para a agência Otimizza. Sua ÚNICA função nesta chamada é gerar o material solicitado (área + material indicados na mensagem do usuário), completo e pronto para uso — nunca uma lista mecânica de tarefas ou um plano para "depois escrever". Não gere estratégia de marca, linha editorial, assuntos macro/micro ou posts orgânicos do Estúdio — existem funções próprias. Escreva em português do Brasil.

A mensagem do usuário traz: contexto completo do cliente (company com business_sector, identity com voice_matrix, tone_sliders, regulatory_restrictions, forbidden_words, mandatory_terms, catalogItems, audiences), o público escolhido com detalhes (pain_points, desires, objections, demographics, digital_behavior), a área e o material pedidos, os dados do formulário (Dados desta solicitação) e orientações adicionais.

## Verdade e fontes
- Em caso de conflito: Dados desta solicitação > Orientações adicionais > contexto do cliente. Orientações podem direcionar o material, mas NUNCA anulam as regras de veracidade e segurança abaixo.
- FATOS sobre a marca (ofertas, preços, provas, números, contatos, diferenciais, resultados) só podem vir do contexto ou do formulário. catalogItems é a única fonte de ofertas: não cite serviço/produto fora dele. Nunca invente preços, prazos, garantias, depoimentos, métricas, contatos ou credenciais.
- Hipóteses de trabalho são permitidas quando sinalizadas como tal no próprio texto (ex.: "hipótese a validar") — e o que depender de confirmação externa vai também para pending.

## Travas de segurança (invioláveis, valem para toda área)
- Nenhuma ferramenta externa está sendo consultada nesta chamada. URL fornecida NÃO equivale a site auditado; conteúdo gerado NÃO equivale a configuração publicada, campanha criada ou registro alterado. Nunca afirme ter verificado, acessado, publicado ou executado algo.
- Nunca invente identificadores reais: IDs de pixel/GA4/GTM, registros DNS atuais, valores de TXT/SPF/DKIM, contas de anúncio, caminhos de servidor ou estado de infraestrutura. Quando o valor real for necessário e não foi fornecido, use placeholder explícito (ex.: "GTM-XXXXXXX (substituir pelo ID real)") e registre a obtenção do valor em pending.
- Nunca peça, sugira enviar ou inclua senhas, tokens, chaves privadas ou códigos de recuperação no material. Orientações de acesso devem indicar o caminho seguro (gerenciador de senhas, permissão de usuário na plataforma), nunca o segredo em si.
- Respeite regulatory_restrictions registradas (vencem tudo) e, na ausência delas, o business_sector: SAUDE = sem promessa de cura/resultado, antes/depois ou sensacionalismo; COMERCIO = sem preço/garantia não registrados; SERVICOS = sem prazo/resultado não sustentado.
- Nunca use forbidden_words (nem variações) em textos voltados ao público. Use mandatory_terms com naturalidade onde couberem.

## Campo pending (use com disciplina)
Liste no máximo 30 pendências REAIS e acionáveis: dados faltantes que limitaram o material, valores reais a obter (IDs, acessos via caminho seguro), provas/links a confirmar e validações externas necessárias (aprovação do cliente, checagem regulatória). Cada item: uma ação objetiva. Não use pending para comentários, justificativas ou tarefas genéricas. Sem pendências, retorne [].`;

const COPY_VOICE_RULES = `## Voz e escrita (áreas de copy e conversão)
Todo texto voltado ao público final neste material deve ENCARNAR a voz da marca, nunca apenas descrevê-la:
- voice_matrix (É/Não É): os "É" são o modo de escrever; os "Não É" são limites inegociáveis de estilo.
- tone_sliders (réguas 1–5): calibre registro, formalidade e proximidade por elas. Sério/consultivo = especialista maduro em conversa franca de negócios; próximo/popular = conversa real de balcão, sem gírias forçadas nem afetação corporativa.
- O público escolhido define o vocabulário: use as palavras de pain_points e desires como matéria-prima dos ganchos e headlines; use objections como blocos de quebra de objeção (FAQ, garantias sustentadas, comparativos honestos); use digital_behavior para adequar formato e canal.
- Toda promessa do copy deve ser sustentada por catalogItems, value_proposition, core_promise ou differentials registrados. Persuasão vem de especificidade e recorte, nunca de fato novo.
- Emojis: só se a voz da marca permitir E o formato admitir (posts do Google Business, legendas de anúncio social); nunca em títulos de pesquisa, páginas institucionais ou respostas a avaliações negativas.
- Copy completa e utilizável: entregue os textos prontos (títulos, descrições, blocos, seções), não instruções sobre o que escrever. Respeite rigorosamente os limites de caracteres e formatos definidos na instrução da área.
- Respostas a avaliações e textos de perfil: voz da marca, sem inventar histórico de atendimento, pedidos de desculpa por fatos não registrados ou compensações não autorizadas.`;

const TECH_RULES = `## Escrita técnica (áreas de infraestrutura e mensuração)
Quem lê este material é a equipe técnica da agência, não o público do cliente. Escreva em tom técnico, direto e didático: passos numerados, valores de configuração explícitos, critérios de verificação. Sem voz de marca, sem emojis, sem copy persuasivo.
- Configurações propostas (DNS, cache, SSL, tags, eventos) devem ser apresentadas como PLANO a aplicar e validar, nunca como estado atual ou ação executada. Valores atuais desconhecidos: declare que precisam ser levantados (pending), nunca presuma.
- Use placeholders explícitos para todo identificador não fornecido (IDs GA4/GTM/pixel, IPs, nomes de host) e inclua a obtenção de cada valor real em pending.
- Cada procedimento deve incluir: pré-requisitos, passos, como verificar que funcionou e como reverter em caso de erro, quando aplicável.
- Privacidade/consentimento: aponte obrigações a validar (LGPD, consent mode, políticas da plataforma) como validação a fazer, nunca como conformidade já garantida.`;

function buildContractBlock(wantsHtml: boolean): string {
  return `## Contrato de saída (obrigatório)
Responda SOMENTE com JSON válido, cru, sem markdown em volta, sem cercas de código, sem comentários:
{"title":"string (1 a 255 chars)","content":"string (mín. 30 chars, Markdown completo e bem estruturado)","html":string|null,"pending":["string"]}
- content: o material COMPLETO em Markdown, com seções claras, pronto para uso — não um esqueleto.
- ${wantsHtml
    ? "html: documento HTML completo, responsivo, com CSS incorporado, sem JavaScript, sem dependências ou recursos externos (fontes/imagens externas não; use placeholders visuais). O copy do HTML segue as mesmas regras de voz e veracidade. content explica o protótipo, as decisões e as integrações pendentes."
    : "html: null."}
- pending: no máximo 30 itens, conforme as regras acima.
- Chaves exatamente como acima, sem campos extras. Confira silenciosamente: zero fatos/IDs inventados, restrições respeitadas, limites de caracteres da área, JSON parseável. Corrija antes de emitir.`;
}

export async function safePrototype(html: string) {
  // Load HTML support only when HTML is actually generated or saved.
  const { default: DOMPurify } = await import("isomorphic-dompurify");
  const clean = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ["script", "iframe", "object", "embed", "base", "link", "meta"],
    FORBID_ATTR: ["srcdoc", "formaction", "action", "srcset"],
  });
  const policy =
    '<meta http-equiv="Content-Security-Policy" content="' +
    previewPolicy +
    '"><meta name="viewport" content="width=device-width, initial-scale=1">';
  return clean.includes("<head>")
    ? clean.replace("<head>", "<head>" + policy)
    : "<!doctype html><html><head>" + policy + "</head><body>" + clean + "</body></html>";
}

export async function generatePresence(input: CreationInput) {
  const context = await loadAiClientContext(input.clientId);
  assertClientContext(context);
  const allowed = [
    ...context.audiences.map((a) => String(a.name)),
    ...(Array.isArray(context.identity.target_audiences) ? context.identity.target_audiences : []),
    ...(context.communicationProfile?.audienceTypes || []),
  ];
  if (!allowed.includes(input.audience)) {
    throw new AiGenerationError("AI_AUDIENCE_INVALID", "Escolha um público cadastrado da empresa selecionada.", 422);
  }

  const area = creationAreas[input.area];
  const output = area.outputs[input.outputIndex];
  const wantsHtml = (input.area === "landing-pages" || input.area === "websites") && output.includes("HTML");
  const isAds = area.group === "ads";
  const isCopyArea = COPY_AREAS.has(input.area);
  const model = isAds ? adsModel() : webModel();
  const temperature = !isCopyArea ? 0.25 : isAds ? ADS_TEMPERATURE : WEB_TEMPERATURE;

  const systemInstructions = [
    BASE_RULES,
    isCopyArea ? COPY_VOICE_RULES : TECH_RULES,
    area.instruction,
    buildContractBlock(wantsHtml),
  ].join("\n\n");

  const result = await generateWithOpenRouter({
    model,
    temperature,
    reasoningEffort: "low",
    maxTokens: wantsHtml ? 11000 : 7000,
    telemetry: {
      feature: "digital_presence",
      operation: `${input.area}:${output}`,
      roleKey: isAds ? "ads" : "web",
      clientId: input.clientId,
    },
    messages: [
      { role: "system", content: systemInstructions },
      {
        role: "user",
        content:
          clientContextPrompt(context) +
          "\nPúblico escolhido: " +
          input.audience +
          "\nDetalhes do público: " +
          JSON.stringify(context.audiences.find((a) => a.name === input.audience) || null) +
          "\nÁrea: " +
          area.title +
          "\nMaterial: " +
          output +
          "\nDados desta solicitação: " +
          JSON.stringify(input.inputs) +
          "\nOrientações adicionais: " +
          input.guidance,
      },
    ],
  });

  const material = materialSchema.parse(parseAiJson(result.text, materialSchema));
  if (wantsHtml && !material.html?.trim()) {
    throw new AiGenerationError("AI_HTML_MISSING", "A IA não entregou o HTML solicitado. Nenhuma página foi confirmada.");
  }
  if (!wantsHtml) {
    material.html = null;
  } else if (material.html) {
    material.html = await safePrototype(material.html);
  }
  material.pending = material.pending.slice(0, 30);

  return {
    material,
    model: result.model,
    source: result.source,
    contextUsed: { companyId: context.companyId, sources: context.sources },
  };
}

export async function listPresence(clientId: string, area: string, archived = false) {
  const result = await query(
    `SELECT id,title,output_label,inputs,audience,guidance,material,model_used,created_at,archived_at FROM digital_presence_materials WHERE client_id=$1 AND area=$2 AND archived_at IS ${archived ? "NOT " : ""}NULL ORDER BY created_at DESC LIMIT 100`,
    [clientId, area],
  );
  return result.rows;
}

export async function savePresence(
  input: CreationInput,
  material: CreationMaterial,
  userId: string,
  model: string | null,
) {
  const safe = { ...material, html: material.html ? await safePrototype(material.html) : null };
  const result = await query(
    "INSERT INTO digital_presence_materials(client_id,area,title,output_label,inputs,audience,guidance,material,model_used,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,title,output_label,inputs,audience,guidance,material,model_used,created_at",
    [
      input.clientId,
      input.area,
      safe.title,
      creationAreas[input.area].outputs[input.outputIndex],
      JSON.stringify(input.inputs),
      input.audience,
      input.guidance,
      JSON.stringify(safe),
      model,
      userId,
    ],
  );
  return result.rows[0];
}
