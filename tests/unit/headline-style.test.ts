import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
}));

vi.mock("@/lib/db/pool", () => ({
  query: queryMock,
  withTransaction: vi.fn(),
}));

import {
  extractExplicitUserRules,
  validateAndFinalizeStyleGuidance,
} from "@/modules/headlines/style-prompt";
import { summarizeStyleWithAudit } from "@/modules/headlines/service";

describe("summarizeStyle evidence hierarchy, conservative preservation & cycle", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("OPENROUTER_API_KEY", "unit-test-key");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("extracts explicit user rules from both plain guidance and structured section", () => {
    expect(extractExplicitUserRules("Nunca usar perguntas genéricas\nPreferir voz ativa")).toEqual([
      "Nunca usar perguntas genéricas",
      "Preferir voz ativa",
    ]);

    const structured = `Preferências confirmadas
- Tom direto

Regras do usuário
- Nunca usar perguntas
- Sem travessões longos

Hipóteses a validar
- hipótese a validar: abertura por cena cotidiana`;

    expect(extractExplicitUserRules(structured)).toEqual([
      "Nunca usar perguntas",
      "Sem travessões longos",
    ]);
  });

  it("conservatively falls back to previousGuidance if explicit user rule is dropped", () => {
    const previous = `Preferências confirmadas
- Frases diretas

Regras do usuário
- Nunca usar perguntas na capa`;

    const droppedResult = validateAndFinalizeStyleGuidance({
      previousGuidance: previous,
      rawGuidance: `Preferências confirmadas\n- Perguntas funcionam bem quando abrem curiosidade`,
    });

    expect(droppedResult.preservedPreviousFallback).toBe(true);
    expect(droppedResult.guidance).toBe(previous);
    expect(droppedResult.warnings[0]).toContain("Nunca usar perguntas na capa");
  });

  it("validates 3-cycle progression: rule survival -> conflict preserved -> manual rule removal evolution", async () => {
    // v1: manual rule "Nunca usar perguntas" + 3 affirmative positives
    queryMock
      .mockResolvedValueOnce({ rows: [{ guidance: "Nunca usar perguntas", version: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          { headline: "O erro invisível no treino de força", subheadline: "", rating: 1, reason: "Direta", source: "HUMAN" },
          { headline: "Alongar não corrige sobrecarga", subheadline: "", rating: 1, reason: "Clara", source: "AI" },
          { headline: "Dor recorrente exige critério", subheadline: "", rating: 1, reason: "Objetiva", source: "AI" },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        choices: [
          {
            message: {
              content: `Preferências confirmadas
- Afirmações diretas com cena ou critério prático

Regras do usuário
- Nunca usar perguntas`,
            },
            finish_reason: "stop",
          },
        ],
      }),
    );

    const v1 = await summarizeStyleWithAudit("11111111-1111-4111-8111-111111111111", "u1", "Estático");
    expect(v1.preservedPreviousFallback).toBe(false);
    expect(v1.guidance).toContain("Nunca usar perguntas");

    // v2: 2 new question positives arrive; model keeps rule and annotates conflict
    queryMock
      .mockResolvedValueOnce({ rows: [{ guidance: v1.guidance, version: 2 }] })
      .mockResolvedValueOnce({
        rows: [
          { headline: "Por que a dor no joelho volta?", subheadline: "", rating: 1, reason: "Curiosa", source: "AI" },
          { headline: "Qual é o erro no seu aquecimento?", subheadline: "", rating: 1, reason: "Boa", source: "AI" },
          { headline: "O erro invisível no treino de força", subheadline: "", rating: 1, reason: "Direta", source: "HUMAN" },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        choices: [
          {
            message: {
              content: `Preferências confirmadas
- Afirmações diretas com critério prático

Regras do usuário
- Nunca usar perguntas
- Conflito para decidir: houve aprovações recentes em formato de pergunta`,
            },
            finish_reason: "stop",
          },
        ],
      }),
    );

    const v2 = await summarizeStyleWithAudit("11111111-1111-4111-8111-111111111111", "u1", "Estático");
    expect(v2.preservedPreviousFallback).toBe(false);
    expect(v2.guidance).toContain("Nunca usar perguntas");
    expect(v2.guidance).toContain("Conflito");

    // v3: user removes manual rule; now question pattern can evolve into confirmed preference
    queryMock
      .mockResolvedValueOnce({ rows: [{ guidance: "Preferências confirmadas\n- Afirmações diretas", version: 3 }] })
      .mockResolvedValueOnce({
        rows: [
          { headline: "Por que a dor no joelho volta?", subheadline: "", rating: 1, reason: "Específica", source: "HUMAN" },
          { headline: "Qual o sinal de sobrecarga no ombro?", subheadline: "", rating: 1, reason: "Direta", source: "HUMAN" },
          { headline: "O que muda quando o treino respeita o ritmo?", subheadline: "", rating: 1, reason: "Boa", source: "AI" },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({
        choices: [
          {
            message: {
              content: `Preferências confirmadas
- Perguntas específicas ligadas a dor ou sinal concreto do público
- Afirmações diretas com critério prático`,
            },
            finish_reason: "stop",
          },
        ],
      }),
    );

    const v3 = await summarizeStyleWithAudit("11111111-1111-4111-8111-111111111111", "u1", "Estático");
    expect(v3.preservedPreviousFallback).toBe(false);
    expect(v3.guidance).toContain("Perguntas específicas");
  });
});
