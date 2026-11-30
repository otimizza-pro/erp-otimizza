"use client";

import React, { useState } from "react";
import {
  Inbox,
  Sparkles,
  Plus,
  Trash2,
  Link2,
  Layers,
  Wand2,
  RefreshCw,
} from "lucide-react";
import {
  BRAINSTORM_ORIGIN_TYPES,
  GENERATION_TECHNIQUES,
  type BrainstormOriginType,
  type GenerationTechnique,
} from "@/modules/headlines/attention-mechanisms";

export interface InboxIdeaItem {
  id: string;
  title: string;
  origin_type?: string | null;
  idea_scope?: "POST" | "BIG_IDEA";
  raw_note?: string | null;
  source_url?: string | null;
  audience_question?: string | null;
  created_at?: string;
}

export function BrainstormInboxPanel({
  clientId,
  inboxIdeas,
  onRefresh,
  onLapidated,
}: {
  clientId: string;
  inboxIdeas: InboxIdeaItem[];
  onRefresh: () => Promise<void>;
  onLapidated?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [originType, setOriginType] = useState<BrainstormOriginType>("VOC_DUVIDA");
  const [ideaScope, setIdeaScope] = useState<"POST" | "BIG_IDEA">("POST");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawNote, setRawNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [techniqueBusy, setTechniqueBusy] = useState<GenerationTechnique | null>(null);
  const [seedText, setSeedText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/headlines/brainstorm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CAPTURE_INBOX",
          clientId,
          title: title.trim(),
          originType,
          ideaScope,
          sourceUrl: sourceUrl.trim() || undefined,
          rawNote: rawNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao capturar ideia.");
      setTitle("");
      setSourceUrl("");
      setRawNote("");
      setFeedback("Ideia salva na Caixa de Entrada.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao capturar.");
    } finally {
      setSaving(false);
    }
  };

  const handleLapidate = async (ideaId: string) => {
    setBusyId(ideaId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/headlines/brainstorm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "LAPIDATE", clientId, ideaId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao lapidar.");
      setFeedback("Ideia lapidada em Tese + Gancho e movida para o Banco de Ideias!");
      await onRefresh();
      onLapidated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao lapidar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleTechnique = async (technique: GenerationTechnique, parentIdeaId?: string) => {
    setTechniqueBusy(technique);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/headlines/brainstorm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TECHNIQUE_GENERATE",
          clientId,
          technique,
          seedText: seedText.trim() || undefined,
          parentIdeaId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro na geração por técnica.");
      setFeedback(`${data.ideas?.length || 4} ideias geradas e salvas no Banco de Ideias!`);
      await onRefresh();
      onLapidated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na técnica.");
    } finally {
      setTechniqueBusy(null);
    }
  };

  const handleDelete = async (ideaId: string) => {
    setBusyId(ideaId);
    try {
      const res = await fetch("/api/headlines/brainstorm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE", ideaId }),
      });
      if (!res.ok) throw new Error("Erro ao excluir.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Captura Rápida 15s (Divergência) */}
      <form
        onSubmit={handleCapture}
        className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Inbox className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-zinc-950">
              Captura Rápida (Caixa de Entrada · Divergência)
            </h2>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-zinc-100 p-1 text-xs">
            {(
              [
                ["POST", "Ideia de Post"],
                ["BIG_IDEA", "Big Idea (Campanha)"],
              ] as const
            ).map(([scope, label]) => (
              <button
                key={scope}
                type="button"
                onClick={() => setIdeaScope(scope)}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  ideaScope === scope ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Jogue a dúvida do WhatsApp, objeção, gancho ou tese bruta..."
            className="md:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 focus:bg-white"
          />
          <select
            value={originType}
            onChange={(e) => setOriginType(e.target.value as BrainstormOriginType)}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800"
          >
            {BRAINSTORM_ORIGIN_TYPES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Link de referência / Swipe File (opcional)"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
          />
          <input
            type="text"
            value={rawNote}
            onChange={(e) => setRawNote(e.target.value)}
            placeholder="Nota rápida / print transcrito (opcional)"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? "Salvando..." : "Salvar na Caixa de Entrada"}
          </button>
        </div>
      </form>

      {/* Técnicas de Copywriting */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-zinc-950">
            Técnicas de Geração (Quando a mineração seca)
          </h3>
        </div>
        <input
          type="text"
          value={seedText}
          onChange={(e) => setSeedText(e.target.value)}
          placeholder="Tema ou objeção semente (opcional — ex.: 'Está caro', 'Implante dentário')..."
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-900"
        />
        <div className="flex flex-wrap gap-2">
          {GENERATION_TECHNIQUES.filter((t) => t.id !== "STANDARD" && t.id !== "SLICE_4").map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={techniqueBusy !== null}
              onClick={() => void handleTechnique(t.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 disabled:opacity-50"
            >
              {techniqueBusy === t.id ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* Lista da Caixa de Entrada */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-zinc-950">
          Ideias Brutas na Caixa de Entrada ({inboxIdeas.length})
        </h3>
        {inboxIdeas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
            Nenhuma ideia bruta aguardando lapidação. Use o formulário acima para capturar em segundos.
          </p>
        ) : (
          <div className="space-y-2.5">
            {inboxIdeas.map((idea) => {
              const originLabel =
                BRAINSTORM_ORIGIN_TYPES.find((o) => o.id === idea.origin_type)?.label || "Captura";
              const isBusy = busyId === idea.id;
              return (
                <article
                  key={idea.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-zinc-200/80 px-2 py-0.5 text-[10px] font-bold text-zinc-700">
                        {originLabel}
                      </span>
                      {idea.idea_scope === "BIG_IDEA" && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <Layers className="h-3 w-3" />
                          Big Idea
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-zinc-900">{idea.title}</p>
                    {idea.raw_note && <p className="text-[11px] text-zinc-500">{idea.raw_note}</p>}
                    {idea.source_url && (
                      <a
                        href={idea.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-700 underline"
                      >
                        <Link2 className="h-3 w-3" />
                        Referência / Swipe File
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleLapidate(idea.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {isBusy ? "Lapidando..." : "Lapidar com IA"}
                    </button>
                    {idea.idea_scope === "BIG_IDEA" && (
                      <button
                        type="button"
                        disabled={techniqueBusy !== null}
                        onClick={() => void handleTechnique("SLICE_4", idea.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        Fatiar em 4
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(idea.id)}
                      className="rounded-xl border border-zinc-200 bg-white p-1.5 text-zinc-400 hover:text-rose-600"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
