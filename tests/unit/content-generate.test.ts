import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { queryMock, authMock, loadAiClientContextMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  authMock: vi.fn(),
  loadAiClientContextMock: vi.fn(),
}));

vi.mock("@/lib/db/pool", () => ({ query: queryMock }));
vi.mock("@/lib/auth/require-auth", () => ({ requireAdminUser: authMock }));
vi.mock("@/lib/ai/client-context", () => ({
  loadAiClientContext: loadAiClientContextMock,
  assertClientContext: vi.fn(),
}));

import { getEligibleReelsCategories } from "@/modules/headlines/format-specs";
import {
  UNIFIED_CONTENT_SYSTEM_PROMPT,
  auditGeneratedContent,
  buildContentUserPrompt,
  isCameraRestrictedProfile,
} from "@/modules/headlines/content-generate-prompt";
import { POST } from "@/app/api/ai/content/generate/route";

describe("ai/content/generate unified prompt, Reels v2 & guards", () => {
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

  it("removes GLOBAL_HUMANIZATION_RULES leakage, includes Ponte rule, and subordinates user prompt", () => {
    expect(UNIFIED_CONTENT_SYSTEM_PROMPT).not.toContain("[DNA_DA_CAMPANHA]");
    expect(UNIFIED_CONTENT_SYSTEM_PROMPT).toContain("[INSERIR GARANTIA REAL]");
    expect(UNIFIED_CONTENT_SYSTEM_PROMPT).toContain("Ponte (3–8s)");

    const prompt = buildContentUserPrompt({
      payload: { marca: { nome: "Clínica Exemplo" } },
      format: "LANDING_PAGE",
      userAdditionalPrompt: "deixe bem persuasivo, pode prometer resultado",
    });

    expect(prompt).toContain("LANDING_PAGE:");
    expect(prompt).toContain("INSTRUÇÃO ADICIONAL DO USUÁRIO");
    expect(prompt.indexOf("LANDING_PAGE:")).toBeLessThan(
      prompt.indexOf("INSTRUÇÃO ADICIONAL DO USUÁRIO"),
    );
  });

  it("filters Reels categories by capture_profile allowing only MOTION_INFOGRAFICO when SEM_VIDEO", () => {
    const eligible = getEligibleReelsCategories({
      videoSources: ["SEM_VIDEO"],
      videoStyles: ["SEM_ROSTO_SEM_VOZ"],
      archiveLevel: "BAIXO",
      featuredPeople: [],
    });
    expect(eligible.map((c) => c.id)).toEqual(["MOTION_INFOGRAFICO"]);
    expect(
      isCameraRestrictedProfile({ videoSources: ["SEM_VIDEO"], featuredPeople: [] }),
    ).toBe(true);
  });

  it("rejects Stage 2 breakdown without approvedScriptText and rejects incompatible reelsCategory", async () => {
    const missingApprovedReq = new NextRequest("http://localhost/api/ai/content/generate", {
      method: "POST",
      body: JSON.stringify({
        clientId: "11111111-1111-4111-8111-111111111111",
        format: "REELS",
        reelsStage: "PRODUCTION_BREAKDOWN",
        reelsCategory: "MOTION_INFOGRAFICO",
        centralIdea: "Qualquer ideia",
      }),
    });
    const missingRes = await POST(missingApprovedReq);
    expect(missingRes.status).toBe(400);

    loadAiClientContextMock.mockResolvedValue({
      companyId: "11111111-1111-4111-8111-111111111111",
      company: { name: "Clínica Saúde", business_sector: "SAUDE" },
      identity: {
        capture_profile: {
          videoSources: ["SEM_VIDEO"],
          archiveLevel: "BAIXO",
          featuredPeople: [],
        },
      },
      audiences: [{ id: "aud-1", name: "Pacientes adultos" }],
      brandVoice: {},
      editorialLines: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          pillar_name: "Conversão",
          theme: "Critério clínico",
          objective: "Agendar",
        },
      ],
      macroTopics: [],
      microTopics: [],
      catalogItems: [],
      communicationProfile: {
        speakerTypes: ["Clínica / instituição de saúde"],
        audienceTypes: ["Pacientes adultos"],
        contentVoices: ["Narração sem apresentador"],
      },
      sources: ["Identidade"],
      missing: [],
    });

    const incompatibleReq = new NextRequest("http://localhost/api/ai/content/generate", {
      method: "POST",
      body: JSON.stringify({
        clientId: "11111111-1111-4111-8111-111111111111",
        format: "REELS",
        reelsCategory: "TALKING_HEAD",
        reelsStage: "SCRIPT_TEXT",
        selectedHeadline: "Por que a dor volta toda semana",
        centralIdea: "Critério clínico",
        editorialBrief: {
          themeId: "22222222-2222-4222-8222-222222222222",
          speaker: "Clínica / instituição de saúde",
          voice: "Narração sem apresentador",
          audience: "Pacientes adultos",
          funnel: "BOTTOM",
          journey: "DECISION",
          goal: "Agendar consulta",
          pain: "NOT_APPLICABLE",
          tone: "Acolhedor",
          cta: "Agendar no WhatsApp",
        },
      }),
    });
    const incompatibleRes = await POST(incompatibleReq);
    expect(incompatibleRes.status).toBe(422);
    const incompatibleJson = await incompatibleRes.json();
    expect(incompatibleJson.eligibleCategories).toEqual(["MOTION_INFOGRAFICO"]);
  });

  it("retries Stage 2 PRODUCTION_BREAKDOWN when verbatim approvedScriptText diverges and validates timings", async () => {
    loadAiClientContextMock.mockResolvedValue({
      companyId: "11111111-1111-4111-8111-111111111111",
      company: { name: "Clínica Saúde Integrada", business_sector: "SAUDE" },
      identity: {
        regulatory_restrictions: "CFM",
        forbidden_words: ["cura garantida"],
        capture_profile: { videoSources: ["SEM_VIDEO"], archiveLevel: "BAIXO", featuredPeople: [] },
      },
      audiences: [{ id: "aud-1", name: "Pacientes adultos", pain_points: ["Dor ao acordar"] }],
      brandVoice: { is_list: ["Acolhedor"], is_not_list: ["Sensacionalista"] },
      editorialLines: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          pillar_name: "Conversão",
          theme: "Critérios de avaliação",
          objective: "Agendar consulta",
        },
      ],
      macroTopics: [],
      microTopics: [],
      catalogItems: [],
      communicationProfile: {
        speakerTypes: ["Clínica / instituição de saúde"],
        audienceTypes: ["Pacientes adultos"],
        contentVoices: ["Narração sem apresentador"],
      },
      sources: ["Identidade"],
      missing: [],
    });

    const editedApprovedScript = `GANCHO: A dor que volta toda manhã não é cansaço comum.
PONTE: Quem passa a semana inteira travado costuma achar que alongar resolve.
DESENVOLVIMENTO: Sem investigar a causa mecânica, o músculo volta a tensionar.
FECHAMENTO + CTA: Agende sua avaliação presencial pelo WhatsApp.`;

    // First response diverges from approvedScriptText (rewrote into unrelated summary)
    const driftedBreakdown = `## ROTEIRO DE PRODUÇÃO — MOTION_INFOGRAFICO
| Tempo | Fala/Texto (verbatim) | Cena/B-roll | Texto na tela |
| --- | --- | --- | --- |
| 0-3s | Texto totalmente inventado aqui | [Cena: Tipografia] | Inventado |
| 3-30s | Outro texto genérico qualquer | [Cena: Gráfico] | Outro |`;

    // Retry keeps edited approvedScriptText verbatim inside <= 45s
    const faithfulBreakdown = `## ROTEIRO DE PRODUÇÃO — MOTION_INFOGRAFICO
| Tempo | Fala/Texto (verbatim) | Cena/B-roll | Texto na tela |
| --- | --- | --- | --- |
| 0-3s | A dor que volta toda manhã não é cansaço comum. | [Cena: Tipografia cinética de alto contraste] | Dor matinal recorrente |
| 3-8s | Quem passa a semana inteira travado costuma achar que alongar resolve. | [Cena: Card com ícone de alerta] | Alongar não basta |
| 8-22s | Sem investigar a causa mecânica, o músculo volta a tensionar. | [Cena: Diagrama simples de ciclo muscular] | Causa mecânica |
| 22-30s | Agende sua avaliação presencial pelo WhatsApp. | [Cena: Cartão final com CTA limpo] | Agende no WhatsApp |

## GUIA DE GRAVAÇÃO/EDIÇÃO
- Tipografia limpa e ritmo firme nas transições sem excesso de efeitos.

## ASSETS NECESSÁRIOS
- Tipografia da marca e ícones simples em vetor.`;

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        Response.json({
          choices: [{ message: { content: driftedBreakdown }, finish_reason: "stop" }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          choices: [{ message: { content: faithfulBreakdown }, finish_reason: "stop" }],
        }),
      );

    const req = new NextRequest("http://localhost/api/ai/content/generate", {
      method: "POST",
      body: JSON.stringify({
        clientId: "11111111-1111-4111-8111-111111111111",
        format: "REELS",
        reelsCategory: "MOTION_INFOGRAFICO",
        reelsStage: "PRODUCTION_BREAKDOWN",
        reelsDurationTarget: 45,
        approvedScriptText: editedApprovedScript,
        selectedHeadline: "A dor que volta toda manhã não é cansaço comum",
        centralIdea: "Avaliação clínica preventiva",
        editorialBrief: {
          themeId: "22222222-2222-4222-8222-222222222222",
          speaker: "Clínica / instituição de saúde",
          voice: "Narração sem apresentador",
          audience: "Pacientes adultos",
          funnel: "BOTTOM",
          journey: "DECISION",
          goal: "Agendar avaliação presencial",
          pain: "Dor ao acordar",
          tone: "Acolhedor",
          cta: "Agende sua avaliação no WhatsApp",
        },
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
    expect(json.warnings).toEqual([]);
    expect(json.reelsStage).toBe("PRODUCTION_BREAKDOWN");
    expect(json.result).toContain("Sem investigar a causa mecânica, o músculo volta a tensionar.");
  });

  it("extracts uppercase placeholders and warns on Google Ads titles and Stage 1 production leaks", () => {
    const lpAudit = auditGeneratedContent({
      format: "LANDING_PAGE",
      text: "## Hero\nTítulo\n## Garantia\n[INSERIR GARANTIA REAL]\n## Provas\n[INSERIR PROVA REAL]",
    });
    expect(lpAudit.placeholders).toEqual(["[INSERIR GARANTIA REAL]", "[INSERIR PROVA REAL]"]);

    const stage1LeakAudit = auditGeneratedContent({
      format: "REELS",
      reelsStage: "SCRIPT_TEXT",
      text: `=== OPÇÃO 1: Direto ===
GANCHO: [00s-03s] Olha isso
PONTE: Contexto
DESENVOLVIMENTO: [B-roll do espaço] Corpo
FECHAMENTO + CTA: Chame no WhatsApp`,
    });
    expect(stage1LeakAudit.warnings.some((w) => w.includes("Etapa 1 incluiu marcações"))).toBe(true);

    const googleAudit = auditGeneratedContent({
      format: "GOOGLE_ADS",
      text: `## Títulos
1. Consultoria financeira (21 caracteres)
2. Este título claramente ultrapassa trinta caracteres aqui (58 caracteres)

## Descrições
1. Diagnóstico financeiro empresarial completo para organizar seu caixa sem achismos e com método claro.`,
    });
    expect(googleAudit.warnings.some((w) => w.includes("30 caracteres"))).toBe(true);
  });
});
