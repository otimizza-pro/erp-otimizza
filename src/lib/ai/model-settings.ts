import { z } from "zod";
import { query } from "@/lib/db/pool";

export const AI_MODELS_SETTINGS_KEY = "ai_models";

export const AI_TEAM_A_DEFAULT_MODELS = [
  "google/gemini-3.8-flash",
  "openai/gpt-5",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
] as const;

export const AI_TEAM_B_DEFAULT_MODELS = [
  "anthropic/claude-sonnet-5.5",
  "meta-llama/llama-4-maverick",
  "particle-ai/particle-1:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
] as const;

const modelString = z.string().trim().max(160).default("");

export const aiModelsSettingsSchema = z.object({
  strategyModel: modelString,
  contentModel: modelString,
  adsModel: modelString,
  webModel: modelString,
  autoRouterModel: modelString,
  teamA: z.tuple([modelString, modelString, modelString, modelString]).default(["", "", "", ""]),
  teamB: z.tuple([modelString, modelString, modelString, modelString]).default(["", "", "", ""]),
});

export type AiModelsSettings = z.infer<typeof aiModelsSettingsSchema>;

export const emptyAiModelsSettings: AiModelsSettings = {
  strategyModel: "",
  contentModel: "",
  adsModel: "",
  webModel: "",
  autoRouterModel: "",
  teamA: ["", "", "", ""],
  teamB: ["", "", "", ""],
};

const CACHE_TTL_MS = 30_000;
let cache: { loadedAt: number; data: AiModelsSettings | null } = {
  loadedAt: 0,
  data: null,
};

export function getCachedAiModelOverrides(): AiModelsSettings | null {
  return cache.data;
}

export function getTeamModel(team: "A" | "B", index: number, fallback?: string): string {
  const overrides = getCachedAiModelOverrides();
  const overrideVal = team === "A" ? overrides?.teamA[index] : overrides?.teamB[index];
  if (overrideVal?.trim()) return overrideVal.trim();
  const envVal = process.env[`OPENROUTER_HEADLINE_TEAM_${team}_${index + 1}_MODEL`]?.trim();
  if (envVal) return envVal;
  if (fallback) return fallback;
  const defaults = team === "A" ? AI_TEAM_A_DEFAULT_MODELS : AI_TEAM_B_DEFAULT_MODELS;
  return defaults[index] || defaults[0];
}

export function setAiModelOverridesCache(settings: AiModelsSettings | null) {
  cache = { loadedAt: Date.now(), data: settings };
}

export async function refreshAiModelOverrides(force = false): Promise<AiModelsSettings | null> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return cache.data;
  }
  if (!force && cache.loadedAt > 0 && Date.now() - cache.loadedAt < CACHE_TTL_MS) {
    return cache.data;
  }
  try {
    const res = await query<{ value: unknown }>(
      `SELECT value FROM public.erp_settings WHERE key = $1 LIMIT 1`,
      [AI_MODELS_SETTINGS_KEY],
    );
    const parsed = res.rows[0]?.value ? aiModelsSettingsSchema.safeParse(res.rows[0].value) : null;
    const data = parsed?.success ? parsed.data : null;
    cache = { loadedAt: Date.now(), data };
    return data;
  } catch {
    cache.loadedAt = Date.now();
    return cache.data;
  }
}

export function getEnvAiModelDefaults(): AiModelsSettings {
  const strategy = process.env.OPENROUTER_STRATEGY_MODEL?.trim() || "openai/gpt-6.2-sol";
  const content = process.env.OPENROUTER_CONTENT_MODEL?.trim() || "openai/gpt-6.2-sol";
  return {
    strategyModel: strategy,
    contentModel: content,
    adsModel: process.env.OPENROUTER_ADS_MODEL?.trim() || strategy,
    webModel: process.env.OPENROUTER_WEB_MODEL?.trim() || content,
    autoRouterModel: process.env.OPENROUTER_AUTO_ROUTER_MODEL?.trim() || "openrouter/auto",
    teamA: [
      process.env.OPENROUTER_HEADLINE_TEAM_A_1_MODEL?.trim() || AI_TEAM_A_DEFAULT_MODELS[0],
      process.env.OPENROUTER_HEADLINE_TEAM_A_2_MODEL?.trim() || AI_TEAM_A_DEFAULT_MODELS[1],
      process.env.OPENROUTER_HEADLINE_TEAM_A_3_MODEL?.trim() || AI_TEAM_A_DEFAULT_MODELS[2],
      process.env.OPENROUTER_HEADLINE_TEAM_A_4_MODEL?.trim() || AI_TEAM_A_DEFAULT_MODELS[3],
    ],
    teamB: [
      process.env.OPENROUTER_HEADLINE_TEAM_B_1_MODEL?.trim() || AI_TEAM_B_DEFAULT_MODELS[0],
      process.env.OPENROUTER_HEADLINE_TEAM_B_2_MODEL?.trim() || AI_TEAM_B_DEFAULT_MODELS[1],
      process.env.OPENROUTER_HEADLINE_TEAM_B_3_MODEL?.trim() || AI_TEAM_B_DEFAULT_MODELS[2],
      process.env.OPENROUTER_HEADLINE_TEAM_B_4_MODEL?.trim() || AI_TEAM_B_DEFAULT_MODELS[3],
    ],
  };
}
