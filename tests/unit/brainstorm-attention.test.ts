import { describe, expect, it } from "vitest";
import {
  BRAINSTORM_ORIGIN_TYPES,
  COMMUNICATION_ATTENTION_MECHANISMS,
  GENERATION_TECHNIQUES,
  VISUAL_ATTENTION_MECHANISMS,
  computePriorityQuadrant,
  getDefaultAttentionForPillar,
  pickVisualMechanismsForFormat,
} from "@/modules/headlines/attention-mechanisms";
import { triggers } from "@/modules/headlines/schema";

describe("attention-mechanisms (Phase 1)", () => {
  it("contains 18 communication mechanisms and 12 visual mechanisms", () => {
    expect(COMMUNICATION_ATTENTION_MECHANISMS).toHaveLength(18);
    expect(VISUAL_ATTENTION_MECHANISMS).toHaveLength(12);
    expect(BRAINSTORM_ORIGIN_TYPES.length).toBeGreaterThanOrEqual(8);
    expect(GENERATION_TECHNIQUES).toHaveLength(6);

    // Every mappedTrigger must exist in headlines/schema.ts#triggers
    for (const mech of COMMUNICATION_ATTENTION_MECHANISMS) {
      expect(triggers).toContain(mech.mappedTrigger);
    }
  });

  it("picks visual mechanisms by format and default attention by pillar", () => {
    const reelsCover = pickVisualMechanismsForFormat("REELS_COVER", 2);
    expect(reelsCover).toHaveLength(2);
    expect(getDefaultAttentionForPillar("ATRACAO").capture).toBe("Quebra de padrão");
    expect(getDefaultAttentionForPillar("CONVERSAO").capture).toBe("Benefício");
  });

  it("classifies ideas into Impact x Effort quadrants respecting capture profile", () => {
    expect(
      computePriorityQuadrant({
        soWhatScore: 4,
        specificityScore: 4,
        connectsToOffer: true,
        productionFriction: "RAPIDO",
        format: "Carrossel",
      }),
    ).toBe("QUICK_WIN");

    // Reels for a client with SEM_VIDEO becomes high effort -> BIG_BET
    expect(
      computePriorityQuadrant({
        soWhatScore: 5,
        specificityScore: 4,
        connectsToOffer: true,
        productionFriction: "RAPIDO",
        format: "Reels",
        captureProfile: { videoSources: ["SEM_VIDEO"] },
      }),
    ).toBe("BIG_BET");

    expect(
      computePriorityQuadrant({
        soWhatScore: 2,
        specificityScore: 2,
        connectsToOffer: false,
        productionFriction: "ELABORADO",
      }),
    ).toBe("DROP_OR_SIMPLIFY");
  });
});
