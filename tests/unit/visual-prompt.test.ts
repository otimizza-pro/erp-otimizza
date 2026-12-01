import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { queryMock, authMock, loadAiClientContextMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  authMock: vi.fn(),
  loadAiClientContextMock: vi.fn(),
}));

vi.mock("@/lib/db/pool", () => ({ query: queryMock }));
vi.mock("@/lib/auth/require-auth", () => ({ requireAdminUser: authMock }));
vi.mock("@/lib/ai/client-context", () => ({ loadAiClientContext: loadAiClientContextMock }));

import { listEligibleVisualMechanisms } from "@/modules/headlines/attention-mechanisms";
import {
  buildVisualSystemPrompt,
  sanitizeVisualPromptOutput,
} from "@/modules/headlines/visual-prompt";
import { POST } from "@/app/api/headlines/visual-prompt/route";

describe("headlines/visual-prompt refactor", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("OPENROUTER_API_KEY", "unit-test-key");
    vi.stubGlobal("fetch", vi.fn());
    authMock.mockResolvedValue({ id: "admin" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("excludes Transformação when business_sector is SAUDE or restrictions forbid before/after", () => {
    const genericAd = listEligibleVisualMechanisms("AD_CREATIVE");
    expect(genericAd.some((m) => m.id === "transformacao")).toBe(true);

    const saudeAd = listEligibleVisualMechanisms("AD_CREATIVE", {
      businessSector: "SAUDE",
    });
    expect(saudeAd.some((m) => m.id === "transformacao")).toBe(false);
    expect(saudeAd.length).toBeGreaterThanOrEqual(4);

    const restrictedCarousel = listEligibleVisualMechanisms("CAROUSEL_CARDS", {
      businessSector: "SERVICOS",
      regulatoryRestrictions: "Proibido antes e depois",
    });
    expect(restrictedCarousel.some((m) => m.id === "transformacao")).toBe(false);
  });

  it("does not leak GLOBAL_HUMANIZATION_RULES into visual system prompt", () => {
    const prompt = buildVisualSystemPrompt("AD_CREATIVE");
    expect(prompt).not.toContain("CAMADA OBRIGATÓRIA DE HUMANIZAÇÃO");
    expect(prompt).not.toContain("Teste da Leitura em Voz Alta");
    expect(prompt).toContain("NUNCA peça ao gerador para renderizar palavras/texto dentro da imagem");
  });

  it("enforces deterministic recommendedAspect, canonicalizes mechanisms, and guards coverTextSuggestion", () => {
    const eligible = listEligibleVisualMechanisms("AD_CREATIVE", { businessSector: "SAUDE" });
    const sanitized = sanitizeVisualPromptOutput({
      visualType: "AD_CREATIVE",
      headline: "O erro invisível na sua rotina de sono",
      subheadline: "Entenda o impacto no descanso profundo",
      eligibleMechanisms: eligible,
      forbiddenWords: ["milagre"],
      parsed: {
        promptEnglish: "Minimalist evening bedroom scene with warm directional bedside light.",
        promptPortuguese: "Cena noturna minimalista com luz lateral quente.",
        coverTextSuggestion: "Transforme seu sono em 7 dias com milagre",
        artDirectionNotes: "Área superior esquerda limpa para texto em contraste alto.",
        recommendedAspect: "9:16", // model got aspect wrong; backend must force 4:5
        selectedVisualMechanisms: ["foco seletivo", "Transformação"], // Transformação is ineligible
      },
    });

    expect(sanitized.recommendedAspect).toBe("4:5");
    expect(sanitized.visualMechanisms).toHaveLength(2);
    expect(sanitized.visualMechanisms[0]).toBe("Foco seletivo");
    expect(sanitized.visualMechanisms).not.toContain("Transformação");
    // Ungrounded digit "7" and forbidden word "milagre" trigger safe condensation from headline
    expect(sanitized.coverTextSuggestion).toBe("O erro invisível na sua rotina");
  });

  it("handles SAUDE + allowAiImages=false + empty featuredPeople in POST end-to-end without silent fallback", async () => {
    loadAiClientContextMock.mockResolvedValue({
      companyId: "11111111-1111-4111-8111-111111111111",
      company: { name: "Clínica Sono Bom", business_sector: "SAUDE" },
      identity: {
        market_niche: "Medicina do Sono",
        value_proposition: "Diagnóstico clínico individualizado",
        archetype: "Sábio",
        brand_defends: "Higiene do sono baseada em evidência",
        forbidden_words: ["cura garantida"],
        regulatory_restrictions: "CFM: proibido antes/depois",
        capture_profile: { featuredPeople: [], archiveLevel: "BAIXO" },
        visual_guidelines: {
          allowedStyles: ["Editorial Minimalista"],
          allowAiImages: false,
        },
      },
    });

    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                promptEnglish:
                  "Editorial photography briefing: overhead shot of an unmade linen pillow, soft bedside lamp shadow, clean negative space at top left for bold typography.",
                promptPortuguese:
                  "Briefing fotográfico editorial: vista superior de travesseiro de linho, sombra suave de luminária lateral, espaço negativo limpo no topo esquerdo.",
                coverTextSuggestion: "Erro invisível na rotina do sono",
                artDirectionNotes:
                  "Aplicar Foco seletivo no travesseiro e Isolamento no topo esquerdo para a headline.",
                recommendedAspect: "4:5",
                selectedVisualMechanisms: ["Foco seletivo", "Isolamento (espaço negativo)"],
              }),
            },
            finish_reason: "stop",
          },
        ],
      }),
    );

    const req = new NextRequest("http://localhost/api/headlines/visual-prompt", {
      method: "POST",
      body: JSON.stringify({
        clientId: "11111111-1111-4111-8111-111111111111",
        headline: "O erro invisível na sua rotina de sono",
        format: "Anúncio",
        visualType: "AD_CREATIVE",
        draftOnly: true,
      }),
    });

    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.allowAiImages).toBe(false);
    expect(json.recommendedAspect).toBe("4:5");
    expect(json.visualMechanisms).toEqual(["Foco seletivo", "Isolamento (espaço negativo)"]);
    expect(json.coverTextSuggestion).toBe("Erro invisível na rotina do sono");
  });
});
