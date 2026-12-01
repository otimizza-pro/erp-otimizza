import { query } from "@/lib/db/pool";
import {
  getCachedAiModelOverrides,
  getEnvAiModelDefaults,
  getTeamModel,
  refreshAiModelOverrides,
} from "./model-settings";

export type AiRoleKey =
  | "strategy"
  | "content"
  | "ads"
  | "web"
  | "team_a"
  | "team_b"
  | "auto"
  | "custom";

export interface AiTelemetryContext {
  feature: string;
  operation?: string;
  roleKey?: AiRoleKey;
  clientId?: string | null;
  userId?: string | null;
}

export interface AiExecutionLogInput {
  telemetry?: AiTelemetryContext;
  requestedModel: string;
  actualModel?: string | null;
  usedFallback?: boolean;
  attemptCount?: number;
  status: "SUCCESS" | "ERROR";
  errorCode?: string | null;
  errorMessage?: string | null;
  durationMs: number;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cost?: number;
  } | null;
  providerRequestId?: string | null;
}

export interface GlobalAiAnalytics {
  summary: {
    totalCalls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    totalTokens: number;
    promptTokens: number;
    completionTokens: number;
    totalCostUsd: number;
    unknownCostCalls: number;
    avgDurationMs: number;
    timedCalls: number;
  };
  byModel: Array<{
    model: string;
    roleKey: string;
    calls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    avgDurationMs: number;
    timedCalls: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    totalCostUsd: number;
    unknownCostCalls: number;
    lastUsedAt: string | null;
  }>;
  byFeature: Array<{
    feature: string;
    label: string;
    primaryRoleKey: string;
    calls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    avgDurationMs: number;
    timedCalls: number;
    totalTokens: number;
    totalCostUsd: number;
  }>;
  dailyTrend: Array<{
    date: string;
    calls: number;
    errors: number;
    fallbacks: number;
    costUsd: number;
    tokens: number;
  }>;
  recentFailures: Array<{
    id: number;
    feature: string;
    featureLabel: string;
    operation: string | null;
    roleKey: string;
    requestedModel: string;
    actualModel: string | null;
    errorCode: string | null;
    errorMessage: string | null;
    durationMs: number;
    createdAt: string;
  }>;
  brainstormModels: Array<{
    model: string;
    ideasGenerated: number;
    promotedToCreation: number;
    rejected: number;
    savedForLater: number;
  }>;
  legacyHeadlineRuns: number;
  activeConfig: {
    strategyModel: string;
    contentModel: string;
    adsModel: string;
    webModel: string;
    autoRouterModel: string;
    teamA: string[];
    teamB: string[];
    hasOverrides: boolean;
  };
}

export const AI_FEATURE_LABELS: Record<string, string> = {
  headlines: "Laboratório de Headlines",
  brainstorm: "Brainstorm & Mineração",
  content_studio: "Estúdio Criativo (Peças)",
  calendar_plan: "Calendário Editorial Mensal",
  digital_presence: "Presença Digital (Ads & Web)",
  brand_identity: "Identidade de Marca",
  visual_prompt: "Direção de Arte / Prompt Visual",
  audiences: "Sugestão de Públicos",
  topics: "Árvore Temática (Macro/Micro)",
  briefing: "Briefing Inteligente",
  cnpj: "Enriquecimento CNPJ",
  proposals: "Propostas Comerciais",
  other: "Outras Chamadas",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getEffectiveAiConfig() {
  const overrides = getCachedAiModelOverrides();
  const envDefaults = getEnvAiModelDefaults();
  const strategy = overrides?.strategyModel?.trim() || envDefaults.strategyModel;
  const content = overrides?.contentModel?.trim() || envDefaults.contentModel;
  const ads = overrides?.adsModel?.trim() || overrides?.strategyModel?.trim() || envDefaults.adsModel;
  const web = overrides?.webModel?.trim() || overrides?.contentModel?.trim() || envDefaults.webModel;
  const auto = overrides?.autoRouterModel?.trim() || envDefaults.autoRouterModel;
  const teamA = [0, 1, 2, 3].map((idx) => getTeamModel("A", idx, envDefaults.teamA[idx]));
  const teamB = [0, 1, 2, 3].map((idx) => getTeamModel("B", idx, envDefaults.teamB[idx]));
  const hasOverrides = Boolean(
    overrides &&
      (overrides.strategyModel ||
        overrides.contentModel ||
        overrides.adsModel ||
        overrides.webModel ||
        overrides.autoRouterModel ||
        overrides.teamA.some(Boolean) ||
        overrides.teamB.some(Boolean)),
  );

  return {
    strategyModel: strategy,
    contentModel: content,
    adsModel: ads,
    webModel: web,
    autoRouterModel: auto,
    teamA,
    teamB,
    hasOverrides,
  };
}

export function inferAiRoleKey(requestedModel: string): AiRoleKey {
  const clean = requestedModel.trim();
  const cfg = getEffectiveAiConfig();
  if (clean === cfg.adsModel && cfg.adsModel !== cfg.strategyModel) return "ads";
  if (clean === cfg.webModel && cfg.webModel !== cfg.contentModel) return "web";
  if (clean === cfg.strategyModel) return "strategy";
  if (clean === cfg.contentModel) return "content";
  if (clean === cfg.autoRouterModel || clean === "openrouter/auto") return "auto";
  if (cfg.teamA.includes(clean)) return "team_a";
  if (cfg.teamB.includes(clean)) return "team_b";
  return "custom";
}

function toSafeInt(value: number | undefined | null): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

function toSafeCost(value: number | undefined | null): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Number(value.toFixed(6));
}

/** Persists a non-blocking execution audit row for every OpenRouter request outside test suites. */
export async function recordAiExecution(entry: AiExecutionLogInput): Promise<void> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return;
  }

  const telemetry = entry.telemetry;
  const clientId = telemetry?.clientId && UUID_RE.test(telemetry.clientId) ? telemetry.clientId : null;
  const userId = telemetry?.userId?.trim() || null;
  const feature = telemetry?.feature?.trim() || "other";
  const operation = telemetry?.operation?.trim() || null;
  const roleKey = telemetry?.roleKey || inferAiRoleKey(entry.requestedModel);
  const promptTokens = toSafeInt(entry.usage?.prompt_tokens);
  const completionTokens = toSafeInt(entry.usage?.completion_tokens);
  const totalTokens =
    promptTokens !== null || completionTokens !== null
      ? (promptTokens ?? 0) + (completionTokens ?? 0)
      : null;
  const costUsd = toSafeCost(entry.usage?.cost);
  const durationMs = Math.max(0, Math.round(entry.durationMs || 0));

  try {
    await query(
      `INSERT INTO public.ai_execution_logs (
        client_id, user_id, feature, operation, role_key,
        requested_model, actual_model, used_fallback, attempt_count,
        status, error_code, error_message, duration_ms,
        prompt_tokens, completion_tokens, total_tokens, cost_usd, provider_request_id
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, $16, $17, $18
      )`,
      [
        clientId,
        userId,
        feature,
        operation,
        roleKey,
        entry.requestedModel,
        entry.actualModel || null,
        Boolean(entry.usedFallback),
        Math.max(1, Math.round(entry.attemptCount || 1)),
        entry.status,
        entry.errorCode || null,
        entry.errorMessage ? entry.errorMessage.slice(0, 500) : null,
        durationMs,
        promptTokens,
        completionTokens,
        totalTokens,
        costUsd,
        entry.providerRequestId || null,
      ],
    );
  } catch (error) {
    console.warn(
      "[AI Telemetry] Falha ao registrar log de execução:",
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function loadGlobalAiAnalytics(params: {
  clientId?: string;
  from?: string;
  to?: string;
}): Promise<GlobalAiAnalytics> {
  await refreshAiModelOverrides();
  const activeConfig = getEffectiveAiConfig();

  const clientId = params.clientId && UUID_RE.test(params.clientId) ? params.clientId : null;
  const from = params.from || null;
  const to = params.to || null;
  const scope = [clientId, from, to];
  const logWhere =
    "($1::uuid IS NULL OR l.client_id = $1) AND ($2::date IS NULL OR l.created_at >= $2::date) AND ($3::date IS NULL OR l.created_at < $3::date + INTERVAL '1 day')";
  const brainstormWhere =
    "($1::uuid IS NULL OR i.client_id = $1) AND ($2::date IS NULL OR i.created_at >= $2::date) AND ($3::date IS NULL OR i.created_at < $3::date + INTERVAL '1 day')";

  const [summaryRes, byModelRes, byFeatureRes, dailyRes, failuresRes, brainstormRes] =
    await Promise.all([
      query<{
        total_calls: number;
        success_calls: number;
        error_calls: number;
        fallback_calls: number;
        total_tokens: string;
        prompt_tokens: string;
        completion_tokens: string;
        total_cost_usd: string;
        unknown_cost_calls: number;
        total_duration_ms: string;
        timed_calls: number;
      }>(
        `SELECT
          COUNT(*)::int AS total_calls,
          COUNT(*) FILTER (WHERE l.status = 'SUCCESS')::int AS success_calls,
          COUNT(*) FILTER (WHERE l.status = 'ERROR')::int AS error_calls,
          COUNT(*) FILTER (WHERE l.used_fallback)::int AS fallback_calls,
          COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens,
          COALESCE(SUM(l.prompt_tokens), 0)::bigint AS prompt_tokens,
          COALESCE(SUM(l.completion_tokens), 0)::bigint AS completion_tokens,
          COALESCE(SUM(l.cost_usd), 0)::numeric(14, 6) AS total_cost_usd,
          COUNT(*) FILTER (WHERE l.status = 'SUCCESS' AND l.cost_usd IS NULL)::int AS unknown_cost_calls,
          COALESCE(SUM(l.duration_ms), 0)::bigint AS total_duration_ms,
          COUNT(*) FILTER (WHERE l.duration_ms > 0)::int AS timed_calls
        FROM public.ai_execution_logs l
        WHERE ${logWhere}`,
        scope,
      ),
      query<{
        model: string;
        role_key: string;
        calls: number;
        success_calls: number;
        error_calls: number;
        fallback_calls: number;
        total_duration_ms: string;
        timed_calls: number;
        prompt_tokens: string;
        completion_tokens: string;
        total_tokens: string;
        total_cost_usd: string;
        unknown_cost_calls: number;
        last_used_at: Date | null;
      }>(
        `SELECT
          COALESCE(NULLIF(BTRIM(l.actual_model), ''), l.requested_model) AS model,
          l.role_key,
          COUNT(*)::int AS calls,
          COUNT(*) FILTER (WHERE l.status = 'SUCCESS')::int AS success_calls,
          COUNT(*) FILTER (WHERE l.status = 'ERROR')::int AS error_calls,
          COUNT(*) FILTER (WHERE l.used_fallback)::int AS fallback_calls,
          COALESCE(SUM(l.duration_ms), 0)::bigint AS total_duration_ms,
          COUNT(*) FILTER (WHERE l.duration_ms > 0)::int AS timed_calls,
          COALESCE(SUM(l.prompt_tokens), 0)::bigint AS prompt_tokens,
          COALESCE(SUM(l.completion_tokens), 0)::bigint AS completion_tokens,
          COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens,
          COALESCE(SUM(l.cost_usd), 0)::numeric(14, 6) AS total_cost_usd,
          COUNT(*) FILTER (WHERE l.status = 'SUCCESS' AND l.cost_usd IS NULL)::int AS unknown_cost_calls,
          MAX(l.created_at) AS last_used_at
        FROM public.ai_execution_logs l
        WHERE ${logWhere}
        GROUP BY COALESCE(NULLIF(BTRIM(l.actual_model), ''), l.requested_model), l.role_key
        ORDER BY calls DESC, total_cost_usd DESC
        LIMIT 50`,
        scope,
      ),
      query<{
        feature: string;
        primary_role_key: string;
        calls: number;
        success_calls: number;
        error_calls: number;
        fallback_calls: number;
        total_duration_ms: string;
        timed_calls: number;
        total_tokens: string;
        total_cost_usd: string;
      }>(
        `SELECT
          l.feature,
          MODE() WITHIN GROUP (ORDER BY l.role_key) AS primary_role_key,
          COUNT(*)::int AS calls,
          COUNT(*) FILTER (WHERE l.status = 'SUCCESS')::int AS success_calls,
          COUNT(*) FILTER (WHERE l.status = 'ERROR')::int AS error_calls,
          COUNT(*) FILTER (WHERE l.used_fallback)::int AS fallback_calls,
          COALESCE(SUM(l.duration_ms), 0)::bigint AS total_duration_ms,
          COUNT(*) FILTER (WHERE l.duration_ms > 0)::int AS timed_calls,
          COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens,
          COALESCE(SUM(l.cost_usd), 0)::numeric(14, 6) AS total_cost_usd
        FROM public.ai_execution_logs l
        WHERE ${logWhere}
        GROUP BY l.feature
        ORDER BY calls DESC, total_cost_usd DESC`,
        scope,
      ),
      query<{
        day: string;
        calls: number;
        errors: number;
        fallbacks: number;
        cost_usd: string;
        tokens: string;
      }>(
        `SELECT
          TO_CHAR(DATE_TRUNC('day', l.created_at AT TIME ZONE 'America/Sao_Paulo'), 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS calls,
          COUNT(*) FILTER (WHERE l.status = 'ERROR')::int AS errors,
          COUNT(*) FILTER (WHERE l.used_fallback)::int AS fallbacks,
          COALESCE(SUM(l.cost_usd), 0)::numeric(14, 6) AS cost_usd,
          COALESCE(SUM(l.total_tokens), 0)::bigint AS tokens
        FROM public.ai_execution_logs l
        WHERE ${logWhere}
        GROUP BY 1
        ORDER BY 1 DESC
        LIMIT 14`,
        scope,
      ),
      query<{
        id: string;
        feature: string;
        operation: string | null;
        role_key: string;
        requested_model: string;
        actual_model: string | null;
        error_code: string | null;
        error_message: string | null;
        duration_ms: number;
        created_at: Date;
      }>(
        `SELECT
          l.id, l.feature, l.operation, l.role_key, l.requested_model, l.actual_model,
          l.error_code, l.error_message, l.duration_ms, l.created_at
        FROM public.ai_execution_logs l
        WHERE ${logWhere} AND l.status = 'ERROR'
        ORDER BY l.created_at DESC
        LIMIT 10`,
        scope,
      ),
      query<{
        model: string;
        ideas_generated: number;
        promoted_to_creation: number;
        rejected: number;
        saved_for_later: number;
      }>(
        `SELECT
          COALESCE(NULLIF(BTRIM(i.model_name), ''), 'Não registrado') AS model,
          COUNT(*)::int AS ideas_generated,
          COUNT(*) FILTER (WHERE i.status IN ('HEADLINES_IN_PROGRESS', 'HEADLINE_CHOSEN', 'IN_CREATION', 'DONE'))::int AS promoted_to_creation,
          COUNT(*) FILTER (WHERE i.status = 'REJECTED')::int AS rejected,
          COUNT(*) FILTER (WHERE i.status = 'SAVED_FOR_LATER')::int AS saved_for_later
        FROM public.content_brainstorm_ideas i
        WHERE ${brainstormWhere}
        GROUP BY COALESCE(NULLIF(BTRIM(i.model_name), ''), 'Não registrado')
        ORDER BY ideas_generated DESC
        LIMIT 25`,
        scope,
      ),
    ]);

  const s = summaryRes.rows[0];
  const totalDurationMs = Number(s?.total_duration_ms || 0);
  const timedCalls = Number(s?.timed_calls || 0);

  return {
    summary: {
      totalCalls: Number(s?.total_calls || 0),
      successCalls: Number(s?.success_calls || 0),
      errorCalls: Number(s?.error_calls || 0),
      fallbackCalls: Number(s?.fallback_calls || 0),
      totalTokens: Number(s?.total_tokens || 0),
      promptTokens: Number(s?.prompt_tokens || 0),
      completionTokens: Number(s?.completion_tokens || 0),
      totalCostUsd: Number(s?.total_cost_usd || 0),
      unknownCostCalls: Number(s?.unknown_cost_calls || 0),
      avgDurationMs: timedCalls ? Math.round(totalDurationMs / timedCalls) : 0,
      timedCalls,
    },
    byModel: byModelRes.rows.map((r) => {
      const mTimed = Number(r.timed_calls || 0);
      const mDur = Number(r.total_duration_ms || 0);
      return {
        model: r.model,
        roleKey: r.role_key,
        calls: Number(r.calls),
        successCalls: Number(r.success_calls),
        errorCalls: Number(r.error_calls),
        fallbackCalls: Number(r.fallback_calls),
        avgDurationMs: mTimed ? Math.round(mDur / mTimed) : 0,
        timedCalls: mTimed,
        promptTokens: Number(r.prompt_tokens),
        completionTokens: Number(r.completion_tokens),
        totalTokens: Number(r.total_tokens),
        totalCostUsd: Number(r.total_cost_usd),
        unknownCostCalls: Number(r.unknown_cost_calls),
        lastUsedAt: r.last_used_at ? new Date(r.last_used_at).toISOString() : null,
      };
    }),
    byFeature: byFeatureRes.rows.map((r) => {
      const fTimed = Number(r.timed_calls || 0);
      const fDur = Number(r.total_duration_ms || 0);
      return {
        feature: r.feature,
        label: AI_FEATURE_LABELS[r.feature] || r.feature,
        primaryRoleKey: r.primary_role_key || "custom",
        calls: Number(r.calls),
        successCalls: Number(r.success_calls),
        errorCalls: Number(r.error_calls),
        fallbackCalls: Number(r.fallback_calls),
        avgDurationMs: fTimed ? Math.round(fDur / fTimed) : 0,
        timedCalls: fTimed,
        totalTokens: Number(r.total_tokens),
        totalCostUsd: Number(r.total_cost_usd),
      };
    }),
    dailyTrend: dailyRes.rows
      .slice()
      .reverse()
      .map((r) => ({
        date: r.day,
        calls: Number(r.calls),
        errors: Number(r.errors),
        fallbacks: Number(r.fallbacks),
        costUsd: Number(r.cost_usd),
        tokens: Number(r.tokens),
      })),
    recentFailures: failuresRes.rows.map((r) => ({
      id: Number(r.id),
      feature: r.feature,
      featureLabel: AI_FEATURE_LABELS[r.feature] || r.feature,
      operation: r.operation,
      roleKey: r.role_key,
      requestedModel: r.requested_model,
      actualModel: r.actual_model,
      errorCode: r.error_code,
      errorMessage: r.error_message,
      durationMs: Number(r.duration_ms || 0),
      createdAt: new Date(r.created_at).toISOString(),
    })),
    brainstormModels: brainstormRes.rows.map((r) => ({
      model: r.model,
      ideasGenerated: Number(r.ideas_generated),
      promotedToCreation: Number(r.promoted_to_creation),
      rejected: Number(r.rejected),
      savedForLater: Number(r.saved_for_later),
    })),
    legacyHeadlineRuns: 0,
    activeConfig,
  };
}
