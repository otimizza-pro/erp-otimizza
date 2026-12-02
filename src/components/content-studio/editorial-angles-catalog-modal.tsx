"use client";

import React, { useMemo, useState } from "react";
import { Check, Plus, Search, Sparkles, X } from "lucide-react";
import {
  ALL_BUSINESS_SECTORS,
  DEFAULT_EDITORIAL_PILLARS,
  EDITORIAL_ANGLES_CATALOG,
  getAngleRecommendedSectors,
  getCompatibleFormatsForClient,
  isAngleCompatibleWithCaptureProfile,
  type CaptureProfile,
  type EditorialAngleDefinition,
  type PillarFunctionRole,
} from "@/modules/clients/editorial-angles-catalog";
import { BUSINESS_SECTOR_LABELS } from "@/modules/clients/types";
import { JOURNEY_STAGES } from "@/modules/clients/content-brief";
import type { EditorialAngleLineItem, EditorialPillarItem } from "./editorial-types";

export function EditorialAnglesCatalogModal({
  open,
  onClose,
  pillars,
  activeLines,
  captureProfile,
  busy,
  onToggleAngle,
}: {
  open: boolean;
  onClose: () => void;
  pillars: EditorialPillarItem[];
  activeLines: EditorialAngleLineItem[];
  captureProfile?: Partial<CaptureProfile> | null;
  busy: boolean;
  onToggleAngle: (angle: EditorialAngleDefinition, targetPillarId: string, formats: string[], currentlyActive: boolean) => Promise<void>;
}) {
  const [roleFilter, setRoleFilter] = useState<"ALL" | Exclude<PillarFunctionRole, "CUSTOM">>("ALL");
  const [search, setSearch] = useState("");
  const [onlyCompatible, setOnlyCompatible] = useState(true);
  const [batchBusy, setBatchBusy] = useState<string | null>(null);

  const activeKeys = useMemo(
    () => new Set(activeLines.map((l) => l.catalog_angle_key).filter(Boolean)),
    [activeLines],
  );
  const activeNames = useMemo(
    () => new Set(activeLines.map((l) => l.theme.trim().toLowerCase())),
    [activeLines],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EDITORIAL_ANGLES_CATALOG.filter((angle) => {
      if (roleFilter !== "ALL" && angle.pillarRole !== roleFilter) return false;
      if (onlyCompatible && !isAngleCompatibleWithCaptureProfile(angle, captureProfile)) return false;
      if (
        q &&
        !angle.name.toLowerCase().includes(q) &&
        !angle.description.toLowerCase().includes(q) &&
        !angle.exampleHook.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roleFilter, onlyCompatible, search, captureProfile]);

  if (!open) return null;

  const findTargetPillar = (role: Exclude<PillarFunctionRole, "CUSTOM">): EditorialPillarItem | undefined => {
    const byRole = pillars.find((p) => !p.archived_at && p.function_role === role);
    if (byRole) return byRole;
    const tpl = DEFAULT_EDITORIAL_PILLARS.find((t) => t.functionRole === role);
    if (tpl) {
      const byName = pillars.find(
        (p) => !p.archived_at && p.name.trim().toLowerCase() === tpl.name.toLowerCase(),
      );
      if (byName) return byName;
    }
    return pillars.find((p) => !p.archived_at);
  };

  const handleSelectAllBySector = async (sector: (typeof ALL_BUSINESS_SECTORS)[number]) => {
    setBatchBusy(sector);
    try {
      for (const angle of filtered) {
        const isActive = activeKeys.has(angle.key) || activeNames.has(angle.name.trim().toLowerCase());
        if (isActive) continue;
        if (!getAngleRecommendedSectors(angle.key).includes(sector)) continue;
        const targetPillar = findTargetPillar(angle.pillarRole);
        if (!targetPillar) continue;
        const formats = getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile);
        await onToggleAngle(angle, targetPillar.id, formats, false);
      }
    } finally {
      setBatchBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Catálogo Global de Ângulos de Abordagem"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              <h2 className="text-base font-bold text-zinc-950">
                Catálogo Global de Ângulos de Abordagem ({EDITORIAL_ANGLES_CATALOG.length} opções)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              Ative com 1 clique os ângulos que fazem sentido para este cliente. Filtrado pelo Perfil de Captação.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50/70 px-6 py-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setRoleFilter("ALL")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                roleFilter === "ALL" ? "bg-zinc-900 text-white" : "bg-white border border-zinc-200 text-zinc-600"
              }`}
            >
              Todos ({EDITORIAL_ANGLES_CATALOG.length})
            </button>
            {DEFAULT_EDITORIAL_PILLARS.map((p) => (
              <button
                key={p.functionRole}
                type="button"
                onClick={() => setRoleFilter(p.functionRole)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  roleFilter === p.functionRole
                    ? "bg-emerald-600 text-white"
                    : "bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyCompatible}
                onChange={(e) => setOnlyCompatible(e.target.checked)}
              />
              Compatíveis com captação
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar ângulo..."
                className="rounded-xl border border-zinc-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-200/60">
            <span className="text-[11px] font-semibold text-zinc-500 mr-1">Selecionar todos de:</span>
            {ALL_BUSINESS_SECTORS.map((sector) => (
              <button
                key={sector}
                type="button"
                disabled={busy || batchBusy !== null}
                onClick={() => void handleSelectAllBySector(sector)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <Plus className="h-3 w-3" />
                {batchBusy === sector ? `Selecionando ${BUSINESS_SECTOR_LABELS[sector]}...` : BUSINESS_SECTOR_LABELS[sector]}
              </button>
            ))}
          </div>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-6">
          {pillars.filter((p) => !p.archived_at).length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              Crie ou aplique os <strong>5 Pilares Editoriais</strong> antes de ativar ângulos do catálogo.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filtered.map((angle) => {
                const isActive =
                  activeKeys.has(angle.key) || activeNames.has(angle.name.trim().toLowerCase());
                const compatible = isAngleCompatibleWithCaptureProfile(angle, captureProfile);
                const targetPillar = findTargetPillar(angle.pillarRole);
                const formats = getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile);

                return (
                  <article
                    key={angle.key}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                      isActive
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            {DEFAULT_EDITORIAL_PILLARS.find((p) => p.functionRole === angle.pillarRole)?.name}
                          </span>
                          <h3 className="text-sm font-bold text-zinc-900">{angle.name}</h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                          {angle.productionFriction === "RAPIDO"
                            ? "Atrito: Rápido"
                            : angle.productionFriction === "MEDIO"
                              ? "Atrito: Médio"
                              : "Atrito: Elaborado"}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-600">{angle.description}</p>
                      <p className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[11px] italic text-zinc-600 border border-zinc-100">
                        “{angle.exampleHook}”
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                          {JOURNEY_STAGES[angle.journeyStage]}
                        </span>
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                          Meta: {angle.targetMetric}
                        </span>
                        {!compatible && (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Requer captação específica
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {ALL_BUSINESS_SECTORS.map((sec) => {
                          const isGoodForSector = getAngleRecommendedSectors(angle.key).includes(sec);
                          return (
                            <span
                              key={sec}
                              className={`rounded-full border px-2 py-0.5 text-[10px] ${
                                isGoodForSector
                                  ? "border-emerald-300 bg-emerald-100 font-semibold text-emerald-800"
                                  : "border-zinc-200 bg-zinc-100 font-normal text-zinc-400"
                              }`}
                            >
                              {BUSINESS_SECTOR_LABELS[sec]}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                      <span className="text-[11px] text-zinc-500">
                        {formats.join(" · ")}
                      </span>
                      {isActive ? (
                        <button
                          type="button"
                          disabled={busy || !targetPillar}
                          onClick={() => targetPillar && void onToggleAngle(angle, targetPillar.id, formats, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-rose-100 hover:text-rose-800 transition disabled:opacity-50"
                          title="Clique para desmarcar (Brainstorm não usará este ângulo)"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Selecionado (desmarcar)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !targetPillar}
                          onClick={() => targetPillar && void onToggleAngle(angle, targetPillar.id, formats, false)}
                          className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Selecionar em {targetPillar?.name || "Pilar"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
