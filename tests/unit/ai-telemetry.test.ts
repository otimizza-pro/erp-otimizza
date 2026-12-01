import { describe, expect, it, vi, beforeEach } from "vitest";
import { setAiModelOverridesCache } from "@/lib/ai/model-settings";
import { inferAiRoleKey, getEffectiveAiConfig, recordAiExecution } from "@/lib/ai/telemetry";
import * as pool from "@/lib/db/pool";

describe("AI Telemetry helpers", () => {
  beforeEach(() => {
    setAiModelOverridesCache({
      strategyModel: "qwen/qwen3.6-plus",
      contentModel: "deepseek/deepseek-chat-v3",
      adsModel: "anthropic/claude-sonnet-4",
      webModel: "openai/gpt-4.1",
      autoRouterModel: "openrouter/auto",
      teamA: ["model-a1", "model-a2", "model-a3", "model-a4"],
      teamB: ["model-b1", "model-b2", "model-b3", "model-b4"],
    });
  });

  it("infers roleKey accurately from active overrides and team slots", () => {
    expect(inferAiRoleKey("qwen/qwen3.6-plus")).toBe("strategy");
    expect(inferAiRoleKey("deepseek/deepseek-chat-v3")).toBe("content");
    expect(inferAiRoleKey("anthropic/claude-sonnet-4")).toBe("ads");
    expect(inferAiRoleKey("openai/gpt-4.1")).toBe("web");
    expect(inferAiRoleKey("openrouter/auto")).toBe("auto");
    expect(inferAiRoleKey("model-a2")).toBe("team_a");
    expect(inferAiRoleKey("model-b4")).toBe("team_b");
    expect(inferAiRoleKey("some/unknown-model")).toBe("custom");
  });

  it("exposes activeConfig with hasOverrides=true when overrides exist", () => {
    const cfg = getEffectiveAiConfig();
    expect(cfg.strategyModel).toBe("qwen/qwen3.6-plus");
    expect(cfg.adsModel).toBe("anthropic/claude-sonnet-4");
    expect(cfg.teamA).toEqual(["model-a1", "model-a2", "model-a3", "model-a4"]);
    expect(cfg.hasOverrides).toBe(true);
  });

  it("skips DB writes when running under Vitest", async () => {
    const spy = vi.spyOn(pool, "query");
    await recordAiExecution({
      requestedModel: "qwen/qwen3.6-plus",
      status: "SUCCESS",
      durationMs: 1230,
      telemetry: { feature: "brainstorm", roleKey: "strategy" },
    });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
