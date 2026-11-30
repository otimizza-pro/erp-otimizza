"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BarChart3, Grid3X3, Layers, AlertTriangle, ArrowUpRight, CalendarClock } from "lucide-react";
import { socialFormats } from "@/modules/clients/content-delivery";
import { FUNNEL_STAGES, JOURNEY_STAGES } from "@/modules/clients/content-brief";
import { calculateHamiltonQuotas, validatePillarWeights } from "@/modules/clients/editorial-guardrails";
import type {
  EditorialAngleLineItem,
  EditorialPillarItem,
  MacroTopicItem,
  MonthStatRow,
} from "./editorial-types";

const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function EditorialSpatialViews({
  pillars,
  lines,
  macroTopics,
  monthStats,
  showArchived,
  renderLayerView,
}: {
  pillars: EditorialPillarItem[];
  lines: EditorialAngleLineItem[];
  macroTopics: MacroTopicItem[];
  monthStats: MonthStatRow[];
  showArchived: boolean;
  renderLayerView: () => React.ReactNode;
}) {
  const [view, setView] = useState<"layers" | "matrix" | "funnel">("layers");
  const [matrixMode, setMatrixMode] = useState<"pillars_formats" | "macro_pillars">("pillars_formats");
  const [simulatedPosts, setSimulatedPosts] = useState<number>(12);

  const activePillars = pillars.filter((p) => showArchived || !p.archived_at);
  const activeLines = lines.filter((l) => showArchived || (l.is_active && !l.archived_at));
  const activeMacros = macroTopics.filter((m) => !m.archived_at);

  const weightWarning = validatePillarWeights(
    pillars.map((p) => ({
      id: p.id,
      name: p.name,
      weightPercent: p.weight_percent ?? 0,
      isArchived: Boolean(p.archived_at),
    })),
  );

  const pillarQuotas = calculateHamiltonQuotas(
    pillars
      .filter((p) => !p.archived_at)
      .map((p) => ({ id: p.id, weightPercent: p.weight_percent ?? 0 })),
    simulatedPosts,
  );

  const lineToPillarId = new Map<string, string>();
  for (const l of lines) {
    if (l.pillar_id) lineToPillarId.set(l.id, l.pillar_id);
  }

  const countByPillarFormat = (pillarId: string, format: string) =>
    monthStats
      .filter((s) => s.editorial_line_id && lineToPillarId.get(s.editorial_line_id) === pillarId && s.format === format)
      .reduce((acc, s) => acc + s.total, 0);

  const countByPillar = (pillarId: string) =>
    monthStats
      .filter((s) => s.editorial_line_id && lineToPillarId.get(s.editorial_line_id) === pillarId)
      .reduce((acc, s) => acc + s.total, 0);

  const countByMacroPillar = (macroId: string, pillarId: string) =>
    monthStats
      .filter(
        (s) =>
          s.macro_topic_id === macroId &&
          s.editorial_line_id &&
          lineToPillarId.get(s.editorial_line_id) === pillarId,
      )
      .reduce((acc, s) => acc + s.total, 0);

  return (
    <div className="space-y-4">
      {/* Seletor das 3 Visões Espaciais */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-2.5 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "layers", label: "Visão 1: Mapa em Camadas", icon: Layers },
            { id: "matrix", label: "Visão 2: Matriz de Conteúdo", icon: Grid3X3 },
            { id: "funnel", label: "Visão 3: Termômetro & Cotas (%)", icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id as typeof view)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {weightWarning && (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {weightWarning.message}
          </div>
        )}
      </div>

      {/* VISÃO 1: MAPA EM CAMADAS */}
      {view === "layers" && renderLayerView()}

      {/* VISÃO 2: MATRIZ DE CONTEÚDO (GRADE CRUZADA) */}
      {view === "matrix" && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-950">Matriz Cruzada de Pautas (Mês Atual)</h3>
              <p className="text-xs text-zinc-500">
                Identifique lacunas na grade do mês e crie pautas diretamente nos quadrantes vazios.
              </p>
            </div>
            <div className="flex gap-1.5 rounded-xl bg-zinc-100 p-1">
              <button
                type="button"
                onClick={() => setMatrixMode("pillars_formats")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  matrixMode === "pillars_formats" ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-600"
                }`}
              >
                Pilares × Formatos
              </button>
              <button
                type="button"
                onClick={() => setMatrixMode("macro_pillars")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  matrixMode === "macro_pillars" ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-600"
                }`}
              >
                Assuntos Macro × Pilares
              </button>
            </div>
          </div>

          {matrixMode === "pillars_formats" ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <th className="py-2.5 pr-4">Pilar (Ângulos ativos)</th>
                    {socialFormats.map((fmt) => (
                      <th key={fmt} className="px-3 py-2.5 text-center">{fmt}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {activePillars.map((pillar) => {
                    const pillarLinesCount = activeLines.filter((l) => l.pillar_id === pillar.id).length;
                    return (
                      <tr key={pillar.id}>
                        <td className="py-3 pr-4">
                          <div className="font-bold text-zinc-900">{pillar.name}</div>
                          <div className="text-[11px] text-zinc-500">
                            {pillarLinesCount} ângulo(s) · {pillar.weight_percent ?? 0}%
                          </div>
                        </td>
                        {socialFormats.map((fmt) => {
                          const count = countByPillarFormat(pillar.id, fmt);
                          return (
                            <td key={fmt} className="px-3 py-3 text-center">
                              {count > 0 ? (
                                <span className="inline-flex items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">
                                  {count} pauta(s)
                                </span>
                              ) : (
                                <Link
                                  href="/prompt-creator"
                                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-zinc-300 px-2.5 py-1 text-[11px] font-medium text-zinc-500 hover:border-emerald-500 hover:text-emerald-700"
                                >
                                  Criar aqui
                                  <ArrowUpRight className="h-3 w-3" />
                                </Link>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : activeMacros.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
              Cadastre ao menos um <strong>Assunto Macro</strong> acima para cruzar Assuntos × Pilares.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <th className="py-2.5 pr-4">Assunto Macro</th>
                    {activePillars.map((p) => (
                      <th key={p.id} className="px-3 py-2.5 text-center">{p.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {activeMacros.map((macro) => (
                    <tr key={macro.id}>
                      <td className="py-3 pr-4 font-bold text-zinc-900">
                        {macro.name}
                        {macro.weight_percent ? (
                          <span className="ml-1.5 text-[11px] font-normal text-zinc-500">
                            ({macro.weight_percent}%)
                          </span>
                        ) : null}
                      </td>
                      {activePillars.map((p) => {
                        const count = countByMacroPillar(macro.id, p.id);
                        return (
                          <td key={p.id} className="px-3 py-3 text-center">
                            {count > 0 ? (
                              <span className="inline-flex rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">
                                {count}
                              </span>
                            ) : (
                              <Link
                                href="/prompt-creator"
                                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-zinc-300 px-2 py-1 text-[11px] text-zinc-500 hover:border-emerald-500 hover:text-emerald-700"
                              >
                                + Pauta
                              </Link>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* VISÃO 3: TERMÔMETRO DE FUNIL & COTAS (%) */}
      {view === "funnel" && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-950">Termômetro de Funil & Saldo de Cotas (%)</h3>
              <p className="text-xs text-zinc-500">
                Simulação pelo método Hamilton cruzando o peso (%) de cada Pilar com os posts planejados no mês.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-zinc-600">Plano mensal:</span>
              {[4, 8, 12, 16, 20].map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setSimulatedPosts(qty)}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    simulatedPosts === qty
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {qty}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {activePillars
              .filter((p) => !p.archived_at)
              .map((pillar) => {
                const quota = pillarQuotas[pillar.id] ?? 0;
                const planned = countByPillar(pillar.id);
                const pct = quota > 0 ? Math.min(100, Math.round((planned / quota) * 100)) : 0;
                const funnelLabel = pillar.funnel_stage
                  ? FUNNEL_STAGES[pillar.funnel_stage]
                  : "Funil não definido";
                const fixedLines = activeLines.filter((l) => l.pillar_id === pillar.id && l.is_fixed_series);

                return (
                  <div key={pillar.id} className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">{pillar.name}</span>
                        <span className="rounded-full bg-white border border-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                          {funnelLabel}
                        </span>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Peso: {pillar.weight_percent ?? 0}%
                        </span>
                      </div>
                      <span className="text-xs font-bold text-zinc-800">
                        Mês atual: {planned} / {quota} meta(s)
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                      <span>CTA padrão: {pillar.default_cta || "Definir CTA"}</span>
                      {fixedLines.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CalendarClock className="h-3 w-3" />
                          Quadros Fixos: {fixedLines.map((l) => `${l.series_name || l.theme}${l.recurrence_weekday != null ? ` (${WEEKDAY_LABELS[l.recurrence_weekday]})` : ""}`).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>

          {activeLines.some((l) => l.journey_stage) && (
            <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 text-[11px] text-zinc-600">
              <span className="font-bold text-zinc-800">Cobertura de Consciência / Jornada nos Ângulos ativos: </span>
              {Object.entries(JOURNEY_STAGES)
                .map(([key, label]) => {
                  const total = activeLines.filter((l) => l.journey_stage === key).length;
                  return total > 0 ? `${label.split(" ")[0]} (${total})` : null;
                })
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
