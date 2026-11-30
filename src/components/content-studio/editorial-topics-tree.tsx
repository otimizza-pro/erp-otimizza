"use client";

import React, { useState } from "react";
import { FieldHint } from "@/components/ui/field-hint";
import { AlertTriangle, FolderTree, Plus, Archive, Trash2, Edit2, Sparkles, Loader2 } from "lucide-react";
import { JOURNEY_STAGES } from "@/modules/clients/content-brief";
import { validateMacroTopicsHealth } from "@/modules/clients/editorial-guardrails";
import type { JourneyStage } from "@/modules/clients/editorial-angles-catalog";
import type {
  AudienceSummaryOption,
  CatalogOfferOption,
  MacroTopicItem,
  MicroTopicItem,
} from "./editorial-types";

export function EditorialTopicsTree({
  macroTopics,
  microTopics,
  catalogItems,
  audiences,
  showArchived,
  busy,
  onSaveMacro,
  onToggleMacroArchive,
  onDeleteMacro,
  onSaveMicro,
  onToggleMicroArchive,
  onDeleteMicro,
  onGenerateMacroAI,
  onGenerateMicroAI,
  onAddInstitutional,
  generatingMacroAI = false,
  generatingMicroForId = null,
}: {
  macroTopics: MacroTopicItem[];
  microTopics: MicroTopicItem[];
  catalogItems: CatalogOfferOption[];
  audiences: AudienceSummaryOption[];
  showArchived: boolean;
  busy: boolean;
  onSaveMacro: (payload: {
    id?: string;
    name: string;
    description: string;
    catalogItemId: string | null;
    weightPercent: number | null;
  }) => Promise<void>;
  onToggleMacroArchive: (item: MacroTopicItem) => Promise<void>;
  onDeleteMacro: (id: string) => Promise<void>;
  onSaveMicro: (payload: {
    id?: string;
    macroTopicId: string;
    targetAudienceId: string | null;
    name: string;
    description: string;
    journeyStage: JourneyStage | null;
  }) => Promise<void>;
  onToggleMicroArchive: (item: MicroTopicItem) => Promise<void>;
  onDeleteMicro: (id: string) => Promise<void>;
  onGenerateMacroAI: () => Promise<void>;
  onGenerateMicroAI: (macroTopicId: string) => Promise<void>;
  onAddInstitutional: () => Promise<void>;
  generatingMacroAI?: boolean;
  generatingMicroForId?: string | null;
}) {
  const [macroModal, setMacroModal] = useState<{
    id?: string;
    name: string;
    description: string;
    catalogItemId: string;
    weightPercent: string;
  } | null>(null);

  const [microModal, setMicroModal] = useState<{
    id?: string;
    macroTopicId: string;
    targetAudienceId: string;
    name: string;
    description: string;
    journeyStage: string;
  } | null>(null);

  const healthWarnings = validateMacroTopicsHealth(
    macroTopics.map((m) => ({
      id: m.id,
      name: m.name,
      catalogItemId: m.catalog_item_id,
      weightPercent: m.weight_percent,
      isArchived: Boolean(m.archived_at),
    })),
    catalogItems.map((c) => ({ id: c.id, name: c.name })),
  );

  const visibleMacros = macroTopics.filter((m) => showArchived || !m.archived_at);
  const hasInstitutional = macroTopics.some(
    (m) => !m.archived_at && m.name.trim().toLowerCase() === "institucional",
  );
  const anyGenerating = generatingMacroAI || Boolean(generatingMicroForId);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-zinc-950">
              <FieldHint position="bottom" hint="Grandes territórios de assunto do negócio (Macro) desdobrados em dúvidas e objeções reais (Micro). Alimenta o Brainstorm e o Calendário com IA.">
                Árvore Temática do Negócio (Assuntos Macro → Micro Assuntos)
              </FieldHint>
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            Defina de 3 a 5 Assuntos Macro ligados às ofertas do cliente e desdobre em Micro Assuntos específicos para não travar nas pautas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasInstitutional && (
            <button
              type="button"
              disabled={busy || anyGenerating}
              onClick={() => void onAddInstitutional()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 cursor-pointer"
              title="Adicionar território padrão Institucional com 3 micro assuntos"
            >
              <Plus className="h-3.5 w-3.5 text-zinc-500" />
              Institucional
            </button>
          )}
          <button
            type="button"
            disabled={busy || anyGenerating}
            onClick={() => void onGenerateMacroAI()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
          >
            {generatingMacroAI ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {generatingMacroAI ? "Gerando..." : "Gerar Macros com IA"}
          </button>
          <button
            type="button"
            disabled={busy || anyGenerating}
            onClick={() =>
              setMacroModal({
                name: "",
                description: "",
                catalogItemId: "",
                weightPercent: "",
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo Assunto Macro
          </button>
        </div>
      </header>

      {healthWarnings.length > 0 && (
        <div className="space-y-2">
          {healthWarnings.map((w) => (
            <div
              key={w.code}
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                w.severity === "warning"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-blue-200 bg-blue-50 text-blue-900"
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{w.message}</p>
                {w.details && w.details.length > 0 && (
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Ofertas sem assunto: {w.details.join(", ")}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {visibleMacros.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 text-center text-xs text-zinc-500">
          Nenhum Assunto Macro cadastrado ainda. Crie de 3 a 5 grandes territórios temáticos do negócio.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleMacros.map((macro) => {
            const linkedOffer = catalogItems.find((c) => c.id === macro.catalog_item_id);
            const children = microTopics.filter(
              (mi) => mi.macro_topic_id === macro.id && (showArchived || !mi.archived_at),
            );

            return (
              <article
                key={macro.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  macro.archived_at ? "border-zinc-200 bg-zinc-50 opacity-70" : "border-zinc-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-zinc-900">{macro.name}</h3>
                      {typeof macro.weight_percent === "number" && macro.weight_percent > 0 && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {macro.weight_percent}%
                        </span>
                      )}
                      {macro.archived_at && (
                        <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                          Arquivado
                        </span>
                      )}
                    </div>
                    {linkedOffer && (
                      <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                        Oferta vinculada: {linkedOffer.name}
                      </p>
                    )}
                    {macro.description && (
                      <p className="mt-1 text-xs text-zinc-500">{macro.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setMacroModal({
                          id: macro.id,
                          name: macro.name,
                          description: macro.description || "",
                          catalogItemId: macro.catalog_item_id || "",
                          weightPercent: macro.weight_percent != null ? String(macro.weight_percent) : "",
                        })
                      }
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                      title="Editar Assunto Macro"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleMacroArchive(macro)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                      title={macro.archived_at ? "Restaurar" : "Arquivar"}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteMacro(macro.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Micro Assuntos */}
                <div className="space-y-2 border-t border-zinc-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Micro Assuntos ({children.length})
                    </span>
                    {!macro.archived_at && (
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={busy || anyGenerating}
                          onClick={() => void onGenerateMicroAI(macro.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-emerald-700 disabled:opacity-50 cursor-pointer"
                          title="Gerar novos Micro Assuntos com IA para este território"
                        >
                          {generatingMicroForId === macro.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3 text-emerald-600" />
                          )}
                          {generatingMicroForId === macro.id ? "Gerando..." : "Gerar com IA"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMicroModal({
                              macroTopicId: macro.id,
                              targetAudienceId: "",
                              name: "",
                              description: "",
                              journeyStage: "",
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          Adicionar Micro Assunto
                        </button>
                      </div>
                    )}
                  </div>

                  {children.length === 0 ? (
                    <p className="text-[11px] text-zinc-400 italic">
                      Desdobre em dúvidas, objeções ou recortes específicos.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {children.map((micro) => {
                        const aud = audiences.find((a) => a.id === micro.target_audience_id);
                        return (
                          <li
                            key={micro.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-zinc-800">{micro.name}</span>
                              <div className="flex flex-wrap gap-1.5 mt-0.5">
                                {micro.journey_stage && (
                                  <span className="text-[10px] text-blue-700 font-medium">
                                    {JOURNEY_STAGES[micro.journey_stage]}
                                  </span>
                                )}
                                {aud && (
                                  <span className="text-[10px] text-zinc-500">· {aud.name}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setMicroModal({
                                    id: micro.id,
                                    macroTopicId: micro.macro_topic_id,
                                    targetAudienceId: micro.target_audience_id || "",
                                    name: micro.name,
                                    description: micro.description || "",
                                    journeyStage: micro.journey_stage || "",
                                  })
                                }
                                className="p-1 text-zinc-400 hover:text-zinc-700"
                                title="Editar"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onToggleMicroArchive(micro)}
                                className="p-1 text-zinc-400 hover:text-zinc-700"
                                title={micro.archived_at ? "Restaurar" : "Arquivar"}
                              >
                                <Archive className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onDeleteMicro(micro.id)}
                                className="p-1 text-zinc-400 hover:text-rose-600"
                                title="Excluir"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Assunto Macro */}
      {macroModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveMacro({
                id: macroModal.id,
                name: macroModal.name.trim(),
                description: macroModal.description.trim(),
                catalogItemId: macroModal.catalogItemId || null,
                weightPercent: macroModal.weightPercent ? Number(macroModal.weightPercent) : null,
              });
              setMacroModal(null);
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-zinc-950">
              {macroModal.id ? "Editar Assunto Macro" : "Novo Assunto Macro"}
            </h3>
            <label className="block text-xs font-semibold text-zinc-700">
              Nome do Assunto Macro (território temático)
              <input
                required
                maxLength={200}
                value={macroModal.name}
                onChange={(e) => setMacroModal({ ...macroModal, name: e.target.value })}
                placeholder="Ex.: Estética Dental, Fluxo de Caixa..."
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-zinc-700">
                Oferta / Serviço vinculado (opcional)
                <select
                  value={macroModal.catalogItemId}
                  onChange={(e) => setMacroModal({ ...macroModal, catalogItemId: e.target.value })}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                >
                  <option value="">Nenhum / Institucional</option>
                  {catalogItems.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-zinc-700">
                Peso na grade (%) — opcional
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={macroModal.weightPercent}
                  onChange={(e) => setMacroModal({ ...macroModal, weightPercent: e.target.value })}
                  placeholder="Ex.: 40"
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-zinc-700">
              Descrição / Diretriz (opcional)
              <textarea
                rows={2}
                value={macroModal.description}
                onChange={(e) => setMacroModal({ ...macroModal, description: e.target.value })}
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMacroModal(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Salvar Assunto Macro
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Micro Assunto */}
      {microModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveMicro({
                id: microModal.id,
                macroTopicId: microModal.macroTopicId,
                targetAudienceId: microModal.targetAudienceId || null,
                name: microModal.name.trim(),
                description: microModal.description.trim(),
                journeyStage: (microModal.journeyStage || null) as JourneyStage | null,
              });
              setMicroModal(null);
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-zinc-950">
              {microModal.id ? "Editar Micro Assunto" : "Novo Micro Assunto"}
            </h3>
            <label className="block text-xs font-semibold text-zinc-700">
              Recorte / Dúvida / Subtema específico
              <input
                required
                maxLength={255}
                value={microModal.name}
                onChange={(e) => setMicroModal({ ...microModal, name: e.target.value })}
                placeholder="Ex.: Clareamento deixa o dente sensível?"
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-zinc-700">
                Público prioritário (opcional)
                <select
                  value={microModal.targetAudienceId}
                  onChange={(e) => setMicroModal({ ...microModal, targetAudienceId: e.target.value })}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                >
                  <option value="">Todos os públicos</option>
                  {audiences.filter((a) => !a.archived_at).map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-zinc-700">
                Jornada / Consciência (opcional)
                <select
                  value={microModal.journeyStage}
                  onChange={(e) => setMicroModal({ ...microModal, journeyStage: e.target.value })}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                >
                  <option value="">Automático pelo ângulo</option>
                  {Object.entries(JOURNEY_STAGES).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs font-semibold text-zinc-700">
              Observações / Contexto (opcional)
              <textarea
                rows={2}
                value={microModal.description}
                onChange={(e) => setMicroModal({ ...microModal, description: e.target.value })}
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMicroModal(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Salvar Micro Assunto
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
