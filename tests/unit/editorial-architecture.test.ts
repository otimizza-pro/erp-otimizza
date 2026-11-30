import { describe, expect, it } from "vitest";
import {
  DEFAULT_EDITORIAL_PILLARS,
  EDITORIAL_ANGLES_CATALOG,
  findEditorialAngleByKey,
  getCompatibleFormatsForClient,
  getRecommendedStarterAngles,
  isAngleCompatibleWithCaptureProfile,
  journeyToAwarenessLabel,
} from "@/modules/clients/editorial-angles-catalog";
import {
  buildRegulatoryAlert,
  calculateHamiltonQuotas,
  findForbiddenWordsInText,
  validateMacroTopicsHealth,
  validatePillarWeights,
} from "@/modules/clients/editorial-guardrails";
import { contentSettingsSchema } from "@/modules/clients/content-settings";
import { contentBriefSchema } from "@/modules/clients/content-brief";
import { buildAutoOrganizedPostAssignments } from "@/modules/projects/social-media-planning";

describe("editorial-angles-catalog", () => {
  it("has 5 default pillars summing to 100%", () => {
    expect(DEFAULT_EDITORIAL_PILLARS).toHaveLength(5);
    const total = DEFAULT_EDITORIAL_PILLARS.reduce((acc, p) => acc + p.weightPercent, 0);
    expect(total).toBe(100);
  });

  it("has 48 unique angles with valid journey mappings", () => {
    expect(EDITORIAL_ANGLES_CATALOG).toHaveLength(48);
    const keys = new Set(EDITORIAL_ANGLES_CATALOG.map((a) => a.key));
    const numbers = new Set(EDITORIAL_ANGLES_CATALOG.map((a) => a.number));
    expect(keys.size).toBe(48);
    expect(numbers.size).toBe(48);

    for (const angle of EDITORIAL_ANGLES_CATALOG) {
      expect(journeyToAwarenessLabel(angle.journeyStage)).not.toBe("Pedir recomendação");
    }
  });

  it("filters incompatible testimonial angles and Reels when client has no video", () => {
    const noVideoProfile = {
      photoAssets: ["DESIGN_TIPOGRAFICO"],
      videoSources: ["SEM_VIDEO"],
      videoStyles: ["SEM_ROSTO_SEM_VOZ"],
    };
    const testimonial = findEditorialAngleByKey("ps_depoimento_video");
    expect(testimonial).toBeDefined();
    expect(isAngleCompatibleWithCaptureProfile(testimonial!, noVideoProfile)).toBe(false);
    expect(getCompatibleFormatsForClient(["Reels", "Carrossel", "Post estático"], noVideoProfile)).toEqual([
      "Carrossel",
      "Post estático",
    ]);

    const starter = getRecommendedStarterAngles(noVideoProfile);
    expect(starter.length).toBeGreaterThanOrEqual(10);
  });
});

describe("editorial-guardrails", () => {
  it("distributes exact monthly quotas with Hamilton method and rotates scarce slots", () => {
    const pillars = [
      { id: "atr", weightPercent: 30 },
      { id: "aut", weightPercent: 30 },
      { id: "con", weightPercent: 20 },
      { id: "ps", weightPercent: 10 },
      { id: "cv", weightPercent: 10 },
    ];
    const quotas12 = calculateHamiltonQuotas(pillars, 12);
    expect(Object.values(quotas12).reduce((a, b) => a + b, 0)).toBe(12);
    expect(quotas12.atr).toBe(4);
    expect(quotas12.aut).toBe(4);
    expect(quotas12.con).toBe(2);
    expect(quotas12.ps).toBe(1);
    expect(quotas12.cv).toBe(1);

    // On a 4-post month, 10% items would get 0; rotation favors the one with 0 posts last month
    const quotas4 = calculateHamiltonQuotas(pillars, 4, {
      atr: 2,
      aut: 1,
      con: 1,
      ps: 0,
      cv: 1,
    });
    expect(Object.values(quotas4).reduce((a, b) => a + b, 0)).toBe(4);
    expect(quotas4.ps).toBe(1);
  });

  it("validates pillar weights, macro topics health, forbidden words, and regulatory alerts", () => {
    expect(
      validatePillarWeights([
        { id: "1", name: "A", weightPercent: 60 },
        { id: "2", name: "B", weightPercent: 40 },
      ]),
    ).toBeNull();
    expect(
      validatePillarWeights([
        { id: "1", name: "A", weightPercent: 50 },
        { id: "2", name: "B", weightPercent: 30 },
      ])?.code,
    ).toBe("PILLAR_WEIGHT_SUM");

    const macroWarnings = validateMacroTopicsHealth(
      [
        { id: "m1", name: "M1", catalogItemId: "o1" },
        { id: "m2", name: "M2" },
        { id: "m3", name: "M3" },
        { id: "m4", name: "M4" },
        { id: "m5", name: "M5" },
        { id: "m6", name: "M6" },
      ],
      [
        { id: "o1", name: "Oferta 1" },
        { id: "o2", name: "Oferta 2" },
      ],
    );
    expect(macroWarnings.map((w) => w.code)).toContain("TOO_MANY_MACRO_TOPICS");
    expect(macroWarnings.map((w) => w.code)).toContain("UNCOVERED_OFFERS");

    const matches = findForbiddenWordsInText("Garantimos lucro imediato e resultado garantido!", [
      "garantido",
      "milagre",
    ]);
    expect(matches).toEqual(["garantido"]);

    expect(buildRegulatoryAlert("  CRM exige RQE  ")?.message).toBe("CRM exige RQE");
    expect(buildRegulatoryAlert("   ")).toBeNull();
  });
});

describe("editorial schemas backward compatibility", () => {
  const uuid = "11111111-1111-4111-8111-111111111111";

  it("accepts legacy and extended contentSettingsSchema payloads", () => {
    const legacy = contentSettingsSchema.safeParse({
      clientId: uuid,
      action: "PILLAR_SAVE",
      name: "Autoridade",
    });
    expect(legacy.success).toBe(true);

    const direction = contentSettingsSchema.safeParse({
      clientId: uuid,
      action: "DIRECTION_SAVE",
      direction: {
        cycleObjective: "Geração de Leads",
        brandDefends: "Transparência técnica",
        brandCriticizes: "Fórmulas mágicas",
        activeChannels: ["Instagram", "LinkedIn"],
        captureProfile: {
          featuredPeople: [
            {
              id: "p1",
              name: "Dra. Ana",
              role: "Ortodontista",
              hasPhotos: true,
              recordsTalkingVideo: true,
              recordsVoiceOnly: false,
            },
          ],
          photoAssets: ["PROFISSIONAL_UNICO", "EMPRESA_INTERIOR"],
          videoSources: ["CLIENTE_ENVIA"],
          videoStyles: ["PROFISSIONAL_FALANDO"],
        },
      },
    });
    expect(direction.success).toBe(true);
  });

  it("accepts contentBriefSchema with optional macro/micro/hook fields", () => {
    const parsed = contentBriefSchema.safeParse({
      themeId: uuid,
      speaker: "Empresa",
      voice: "Institucional",
      audience: "Empresários",
      funnel: "TOP",
      journey: "DISCOVERY",
      goal: "Gerar alcance",
      pain: "NOT_APPLICABLE",
      tone: "Direto",
      cta: "Compartilhe",
      macroTopicId: uuid,
      microTopicId: null,
      hookType: "NEWS",
      hookLabel: "Nova norma do setor",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("buildAutoOrganizedPostAssignments (Phase 3)", () => {
  it("protects non-PLANNED posts, allocates fixed series on matching weekday, and filters Reels when SEM_VIDEO", () => {
    const assignments = buildAutoOrganizedPostAssignments({
      posts: [
        { id: "p1", scheduledDate: "2026-12-01", status: "IN_CREATION", centralIdea: "Já iniciada", editorialLineId: "l_atr" },
        { id: "p2", scheduledDate: "2026-12-03", status: "PLANNED", centralIdea: "" }, // 2026-12-03 is Thursday (4)
        { id: "p3", scheduledDate: "2026-12-05", status: "PLANNED", centralIdea: "" },
        { id: "p4", scheduledDate: "2026-12-07", status: "PLANNED", centralIdea: "" },
      ],
      pillars: [
        { id: "pil_atr", name: "Atração", weightPercent: 50 },
        { id: "pil_aut", name: "Autoridade", weightPercent: 50 },
      ],
      editorialLines: [
        { id: "l_atr", pillarId: "pil_atr", pillarName: "Atração", theme: "Mito vs. Verdade", preferredFormats: ["Reels", "Carrossel"], isFixedSeries: true, recurrenceWeekday: 4 },
        { id: "l_aut", pillarId: "pil_aut", pillarName: "Autoridade", theme: "Passo a Passo", preferredFormats: ["Reels", "Carrossel"] },
      ],
      offers: [{ id: "o1", name: "Consultoria" }],
      macroTopics: [{ id: "m1", name: "Fluxo de Caixa", catalogItemId: "o1", weightPercent: 100 }],
      microTopics: [{ id: "mi1", macroTopicId: "m1", name: "Capital de giro" }],
      captureProfile: { videoSources: ["SEM_VIDEO"] },
    });

    // p1 was protected, so only 3 editable posts should be returned
    expect(assignments).toHaveLength(3);
    expect(assignments.find((a) => a.postId === "p1")).toBeUndefined();

    // p2 (Thursday) should receive the fixed series l_atr
    const p2 = assignments.find((a) => a.postId === "p2");
    expect(p2?.editorialLineId).toBe("l_atr");
    expect(p2?.macroTopicId).toBe("m1");
    expect(p2?.microTopicId).toBe("mi1");
    expect(p2?.offerName).toBe("Consultoria");
    // No Reels when SEM_VIDEO
    for (const item of assignments) {
      expect(item.format).not.toBe("Reels");
    }
  });
});
