import { z } from "zod";
import {
  AI_TEAM_A_DEFAULT_MODELS,
  AI_TEAM_B_DEFAULT_MODELS,
  getCachedAiModelOverrides,
  getTeamModel,
} from "./model-settings";
import { recordAiExecution, type AiTelemetryContext } from "./telemetry";

export class AiGenerationError extends Error {
  usage: {prompt_tokens?:number;completion_tokens?:number;cost?:number}|null=null;
  actualModel?:string;
  constructor(public code:string, message:string, public status=502){
    super(message);
    this.name="AiGenerationError";
  }
}

export const contentModel = () =>
  getCachedAiModelOverrides()?.contentModel?.trim() ||
  process.env.OPENROUTER_CONTENT_MODEL?.trim() ||
  "openai/gpt-6.2-sol";
export const strategyModel = () =>
  getCachedAiModelOverrides()?.strategyModel?.trim() ||
  process.env.OPENROUTER_STRATEGY_MODEL?.trim() ||
  "openai/gpt-6.2-sol";
export const adsModel = () =>
  getCachedAiModelOverrides()?.adsModel?.trim() ||
  process.env.OPENROUTER_ADS_MODEL?.trim() ||
  strategyModel();
export const webModel = () =>
  getCachedAiModelOverrides()?.webModel?.trim() ||
  process.env.OPENROUTER_WEB_MODEL?.trim() ||
  contentModel();

export const STRATEGY_TEMPERATURE = 0.3;
export const CONTENT_TEMPERATURE = 0.7;
export const WEB_TEMPERATURE = 0.5;
export const ADS_TEMPERATURE = 0.65;

export const GLOBAL_HUMANIZATION_RULES = `CAMADA OBRIGATÓRIA DE HUMANIZAÇÃO ADAPTATIVA:

1. LEITURA E ENCARNAÇÃO DINÂMICA DO TOM DE VOZ (NUNCA DESCREVA, ENCARNE):
- O Tom de Voz, o Nicho, as Dores e o Público-alvo fornecidos no contexto não são apenas dados informativos: eles definem a PERSONALIDADE VIVA DE QUEM FALA.
- Se o tom do cliente for consultivo, técnico ou sério: fale como um especialista experiente conversando numa reunião franca de negócios.
- Se o tom for próximo, direto ou popular: fale como uma conversa real no balcão da loja ou entre parceiros de confiança.
- Respeite rigorosamente o vocabulário natural do público-alvo daquele cliente específico, sem afetação corporativa nem gírias artificiais.

2. REGRAS PARA HEADLINES (CAPAS, TÍTULOS DE SITE E ANÚNCIOS):
- TERMINANTEMENTE PROIBIDO gerar headlines "de manual de marketing" ou clickbait vazio (ex: "O segredo que ninguém te conta", "Você está cometendo esse erro", "Descubra o segredo").
- As headlines devem soar como UM PENSAMENTO REAL que o público-alvo tem na cabeça ou uma frase verdadeira dita numa conversa franca.
- Devem gerar identificação imediata e curiosidade genuína, conectadas à realidade emocional e prática do cliente.

3. ROTEIROS DE VÍDEO (REELS / CRIATIVOS) — REGRA DO FLUXO CONTÍNUO E TESTE DA FALA REAL:
- NUNCA escreva o roteiro já fatiado em caixas mecânicas de segundos desde a primeira linha (isso quebra o raciocínio e deixa a fala robótica).
- Construa PRIMEIRO UMA NARRATIVA ÚNICA E FLUIDA (começo, meio e fim com sentido lógico e emocional, onde uma frase puxa naturalmente a próxima).
- Só após a fala estar fluida e completa, insira as marcações de tempo e cena [entre colchetes], sem quebrar o fôlego da narrativa.
- OBRIGATÓRIO PASSAR NO "TESTE DA LEITURA EM VOZ ALTA":
  • Ritmo natural de respiração de quem conversa ao vivo.
  • Conectivos do português falado natural (ex: "e aí", "só que", "na prática", "o ponto é que", "a verdade é que").
  • Empatia real com a dor concreta antes de apresentar qualquer solução.

4. LEGENDAS E TEXTOS DE PÁGINA (STORYTELLING E PROXIMIDADE):
- Substitua listas secas e parágrafos desconexos por PARÁGRAFOS QUE CONVERSAM ENTRE SI, criando uma linha de raciocínio envolvente: história ou situação cotidiana do cliente -> reflexão / virada de consciência -> solução prática -> convite leve e natural.

5. LISTA NEGRA GLOBAL DE CLICHÊS DE IA (TERMINANTEMENTE PROIBIDO USAR):
- "desbloqueie"
- "eleve"
- "potencialize"
- "mergulhe"
- "no cenário atual"
- "transforme sua jornada"
- "alavanque"
- "mude o jogo"
- "solução definitiva"
- "segredo revelado"

6. REGRAS DE ABERTURA E EMOJIS:
- Evite aberturas genéricas com perguntas clichês (ex: "Você já se perguntou...?").
- Limite emojis a no máximo 2 por texto (ou ZERO se o tom do cliente for mais sóbrio e formal).`;

export const STRATEGY_CAMPAIGN_DNA_INSTRUCTION = `Ao final da entrega estratégica, encerre OBRIGATORIAMENTE com um bloco padronizado chamado [DNA_DA_CAMPANHA] (contendo apenas: Público-alvo, Dor Principal, Desejo Principal, Mecanismo Único, 3 Objeções e Tom de Voz), para que os outros agentes consumam esse resumo enxuto em vez do briefing inteiro:
[DNA_DA_CAMPANHA]
- Público-alvo: <segmento prioritário objetivo>
- Dor Principal: <principal problema e frustração a resolver>
- Desejo Principal: <resultado concreto almejado>
- Mecanismo Único: <o método, diferencial exclusivo ou lógica da solução>
- 3 Objeções: 1. <objeção 1>; 2. <objeção 2>; 3. <objeção 3>
- Tom de Voz: <postura e tom da comunicação>`;

export function aiFailure(error:unknown){
  const e = error instanceof AiGenerationError ? error : new AiGenerationError("AI_GENERATION_FAILED","Não foi possível concluir a geração. Nenhum resultado foi confirmado.",503);
  return {body:{success:false,error:e.message,code:e.code},status:e.status};
}

const responseSchema = z.object({
  id: z.string().optional(),
  usage: z.object({prompt_tokens:z.number().optional(),completion_tokens:z.number().optional(),cost:z.number().optional()}).optional(),
  model: z.string().optional(),
  choices: z.array(z.object({
    message: z.object({content: z.string().trim().min(1)}),
    finish_reason: z.string().nullish()
  })).min(1)
});

export const AI_TEAM_A_DEFAULTS = AI_TEAM_A_DEFAULT_MODELS;
export const AI_TEAM_B_DEFAULTS = AI_TEAM_B_DEFAULT_MODELS;

export const autoRouterModel = () =>
  getCachedAiModelOverrides()?.autoRouterModel?.trim() ||
  process.env.OPENROUTER_AUTO_ROUTER_MODEL?.trim() ||
  "openrouter/auto";

export { getTeamModel };

export function getAiFallbackModels(): string[] {
  const envModels: string[] = [];
  for (const team of ["A", "B"] as const) {
    for (let i = 0; i < 4; i++) {
      envModels.push(getTeamModel(team, i));
    }
  }
  envModels.push(autoRouterModel());
  return Array.from(new Set(envModels.filter(Boolean)));
}

const NON_RETRYABLE_AI_CODES = new Set([
  "AI_KEY_MISSING",
  "AI_KEY_REJECTED",
  "AI_INSUFFICIENT_CREDITS",
]);

export interface GenerateWithOpenRouterInput {
  model: string;
  messages: { role: "system" | "user"; content: string }[];
  maxTokens?: number;
  temperature?: number;
  customApiKey?: string;
  timeoutMs?: number;
  reasoningEffort?: "low" | "medium" | "high";
  disableThinking?: boolean;
  disableFallback?: boolean;
  telemetry?: AiTelemetryContext;
}

async function generateSingleModel(
  model: string,
  input: GenerateWithOpenRouterInput,
  key: string,
  timeoutMs: number
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const isClaudeOrSol = ["anthropic/claude-sonnet-5.5", "openai/gpt-6.2-sol"].includes(model);
  const shouldDisableThinking =
    input.disableThinking ||
    model.startsWith("nvidia/nemotron-3.5-lightning") ||
    (model.startsWith("deepseek/") && input.reasoningEffort !== "medium" && input.reasoningEffort !== "high");
  let tempConfig: Record<string, unknown> = {};

  if (input.temperature !== undefined) {
    tempConfig = { temperature: input.temperature };
  } else if (isClaudeOrSol) {
    tempConfig = { reasoning: { effort: "medium", exclude: true } };
  } else {
    tempConfig = { temperature: 0.7 };
  }

  let responseUsage: AiGenerationError["usage"] = null;
  let responseModel: string | undefined;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "Otimizza ERP",
      },
      body: JSON.stringify({
        model,
        messages: input.messages,
        provider: { max_price: { prompt: 2, completion: 10 } },
        ...tempConfig,
        ...(input.reasoningEffort ? { reasoning: { effort: input.reasoningEffort, exclude: true } } : {}),
        ...(shouldDisableThinking
          ? { reasoning: { enabled: false, exclude: true }, chat_template_kwargs: { enable_thinking: false } }
          : {}),
        max_tokens: input.maxTokens ?? 6000,
      }),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403)
        throw new AiGenerationError("AI_KEY_REJECTED", "O OpenRouter recusou a chave ou o acesso ao modelo. Confira a configuração.");
      if (response.status === 402)
        throw new AiGenerationError("AI_INSUFFICIENT_CREDITS", "O OpenRouter informou saldo insuficiente. Recarregue a conta antes de tentar novamente.", 503);
      if (response.status === 429)
        throw new AiGenerationError("AI_RATE_LIMIT", "O limite de chamadas da IA foi atingido. Aguarde antes de tentar novamente.", 429);
      if (response.status === 404)
        throw new AiGenerationError("AI_MODEL_UNAVAILABLE", "Não há modelo ou provedor disponível dentro do limite de preço configurado. Nenhuma geração foi confirmada.");
      throw new AiGenerationError("AI_PROVIDER_ERROR", "O OpenRouter não concluiu a solicitação. Tente novamente mais tarde.", 502);
    }

    const raw = await response.json();
    const metadata = z
      .object({
        model: z.string().optional(),
        usage: z
          .object({
            prompt_tokens: z.number().optional(),
            completion_tokens: z.number().optional(),
            cost: z.number().optional(),
          })
          .optional(),
      })
      .safeParse(raw);
    if (metadata.success) {
      responseUsage = metadata.data.usage || null;
      responseModel = metadata.data.model;
    }
    const parsed = responseSchema.safeParse(raw);
    if (!parsed.success)
      throw new AiGenerationError("AI_INVALID_RESPONSE", "A IA retornou uma resposta vazia ou inválida. Nenhum conteúdo foi aceito.");
    const choice = parsed.data.choices[0];
    if (choice.finish_reason === "length")
      throw new AiGenerationError("AI_TRUNCATED_RESPONSE", "A resposta da IA foi cortada pelo limite de tamanho. Reduza o pedido e tente novamente.");
    if (choice.finish_reason !== "stop")
      throw new AiGenerationError("AI_INCOMPLETE_RESPONSE", "O provedor não confirmou a conclusão da geração. Nenhum conteúdo foi aceito.");
    return {
      text: choice.message.content,
      model: parsed.data.model || model,
      source: "OPENROUTER" as const,
      usage: parsed.data.usage || null,
      providerRequestId: parsed.data.id || null,
    };
  } catch (error) {
    if (error instanceof AiGenerationError) {
      error.usage = responseUsage;
      error.actualModel = responseModel;
      throw error;
    }
    if (controller.signal.aborted)
      throw new AiGenerationError("AI_TIMEOUT", "A IA excedeu o tempo limite. Nenhum resultado foi confirmado; tente novamente.", 504);
    throw new AiGenerationError("AI_CONNECTION_FAILED", "Não foi possível receber uma resposta válida do OpenRouter. Confira a conexão e tente novamente.", 503);
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateWithOpenRouter(input: GenerateWithOpenRouterInput) {
  const startedAt = Date.now();
  const key = input.customApiKey?.trim() || process.env.OPENROUTER_API_KEY?.trim();
  if (!key) {
    const missingErr = new AiGenerationError(
      "AI_KEY_MISSING",
      "Chave do OpenRouter não configurada. Preencha OPENROUTER_API_KEY no servidor e reinicie a aplicação.",
      503
    );
    await recordAiExecution({
      telemetry: input.telemetry,
      requestedModel: input.model,
      actualModel: null,
      usedFallback: false,
      attemptCount: 1,
      status: "ERROR",
      errorCode: missingErr.code,
      errorMessage: missingErr.message,
      durationMs: Date.now() - startedAt,
    });
    throw missingErr;
  }

  const modelsToTry = input.disableFallback
    ? [input.model]
    : [input.model, ...getAiFallbackModels().filter((m) => m !== input.model)];

  const perAttemptTimeout = input.timeoutMs ?? (modelsToTry.length > 1 ? 35000 : 45000);
  let lastError: AiGenerationError | null = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    try {
      const response = await generateSingleModel(currentModel, input, key, perAttemptTimeout);
      await recordAiExecution({
        telemetry: input.telemetry,
        requestedModel: input.model,
        actualModel: response.model || currentModel,
        usedFallback: i > 0 || (Boolean(response.model) && response.model !== input.model),
        attemptCount: i + 1,
        status: "SUCCESS",
        durationMs: Date.now() - startedAt,
        usage: response.usage,
        providerRequestId: response.providerRequestId,
      });
      return response;
    } catch (error) {
      const aiErr =
        error instanceof AiGenerationError
          ? error
          : new AiGenerationError("AI_GENERATION_FAILED", "Não foi possível concluir a geração.", 502);
      lastError = aiErr;

      if (NON_RETRYABLE_AI_CODES.has(aiErr.code) || i === modelsToTry.length - 1) {
        await recordAiExecution({
          telemetry: input.telemetry,
          requestedModel: input.model,
          actualModel: aiErr.actualModel || currentModel,
          usedFallback: i > 0,
          attemptCount: i + 1,
          status: "ERROR",
          errorCode: aiErr.code,
          errorMessage: aiErr.message,
          durationMs: Date.now() - startedAt,
          usage: aiErr.usage,
        });
        throw aiErr;
      }

      console.warn(
        `[OpenRouter Fallback] Modelo "${currentModel}" falhou (${aiErr.code}). Tentando próxima IA (${i + 2}/${modelsToTry.length}): "${modelsToTry[i + 1]}"`
      );
    }
  }

  throw lastError ?? new AiGenerationError("AI_GENERATION_FAILED", "Todas as IAs configuradas (Time A e Time B) falharam.", 502);
}

function extractJsonCandidate(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const objStart = trimmed.indexOf("{");
  const arrStart = trimmed.indexOf("[");
  const start =
    objStart !== -1 && arrStart !== -1
      ? Math.min(objStart, arrStart)
      : Math.max(objStart, arrStart);
  if (start === -1) return trimmed;
  const openChar = trimmed[start];
  const closeChar = openChar === "{" ? "}" : "]";
  const end = trimmed.lastIndexOf(closeChar);
  return end > start ? trimmed.slice(start, end + 1) : trimmed;
}

export function parseAiJson<T>(text:string, schema:z.ZodType<T>):T{
  try {
    const direct = text.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim();
    try {
      return schema.parse(JSON.parse(direct));
    } catch {
      return schema.parse(JSON.parse(extractJsonCandidate(text)));
    }
  } catch {
    throw new AiGenerationError("AI_INVALID_STRUCTURE","A IA não retornou a estrutura solicitada. Nenhum resultado foi salvo.");
  }
}
