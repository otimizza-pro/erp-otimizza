"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { FieldHint } from "@/components/ui/field-hint";
import {
  Camera,
  Video,
  ShieldAlert,
  Sliders,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Save,
  Palette,
  Zap,
  Users,
  X,
} from "lucide-react";
import {
  PHOTO_ASSET_OPTIONS,
  PRODUCTION_NOTE_OPTIONS,
  RECORDING_CADENCE_OPTIONS,
  VIDEO_SOURCE_OPTIONS,
  VIDEO_STYLE_OPTIONS,
  type FeaturedPerson,
} from "@/modules/clients/editorial-angles-catalog";
import { publicationPlatforms } from "@/modules/clients/content-delivery";
import type { EditorialDirectionState } from "./editorial-types";

const CYCLE_OBJECTIVES = [
  "Alcance e Descoberta",
  "Construção de Autoridade",
  "Geração de Leads",
  "Venda Direta",
  "Retenção e Comunidade",
];

const REGULATORY_PRESETS = [
  "CRM / CFM (Saúde: sem antes/depois sensacionalista ou promessa de cura)",
  "CFO (Odontologia: atenção a antes/depois e termos permitidos)",
  "OAB (Advocacia: conteúdo estritamente informativo, sem mercantilização)",
  "CRP (Psicologia: sem garantias de resultado terapêutico)",
  "CRECI (Imobiliário: informar registro e condições reais)",
  "Meta Ads Saúde / Finanças (evitar atributos pessoais diretos)",
];

const AESTHETIC_OPTIONS = [
  "Clean / Minimalista",
  "Editorial / Tipográfico Forte",
  "Fotográfico Humano & Orgânico",
  "Dinâmico / Nativo de Rede Social",
  "Corporativo / Institucional",
  "Bastidores / Cru sem filtro",
  "Diagramas / Prints Comentados",
];

function toggleItem(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function TagChipsInput({
  label,
  placeholder,
  values,
  tone = "neutral",
  onChange,
}: {
  label: string;
  placeholder: string;
  values: string[];
  tone?: "neutral" | "danger";
  onChange: (next: string[]) => void;
}) {
  const [input, setInput] = useState("");

  const addTerms = (raw: string) => {
    const incoming = raw
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const existingLower = new Set(values.map((v) => v.toLowerCase()));
    const next = [...values];
    for (const term of incoming) {
      if (!existingLower.has(term.toLowerCase())) {
        existingLower.add(term.toLowerCase());
        next.push(term);
      }
    }
    onChange(next);
    setInput("");
  };

  const chipClass =
    tone === "danger"
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-700">{label}</span>
        <Link
          href="/strategy"
          className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-500 hover:border-zinc-300 hover:text-zinc-800"
          title="Os mesmos termos são compartilhados com a tela de Estratégia"
        >
          Sincronizado com Estratégia (/strategy)
        </Link>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((term) => (
            <span
              key={term}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${chipClass}`}
            >
              {term}
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== term))}
                className="opacity-70 hover:opacity-100"
                aria-label={`Remover ${term}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-1.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addTerms(input);
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500"
        />
        <button
          type="button"
          onClick={() => addTerms(input)}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
        >
          <Plus className="h-3 w-3" />
          Adicionar
        </button>
      </div>
    </div>
  );
}

export function EditorialDirectionPanel({
  value,
  busy,
  onSave,
}: {
  value: EditorialDirectionState;
  busy: boolean;
  onSave: (next: EditorialDirectionState) => Promise<void>;
}) {
  const [draft, setDraft] = useState<EditorialDirectionState>(value);
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<"direction" | "capture" | "visual_moment">("direction");
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonRole, setNewPersonRole] = useState("");
  const [customChannelInput, setCustomChannelInput] = useState("");

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const addPerson = () => {
    const name = newPersonName.trim();
    if (!name) return;
    const person: FeaturedPerson = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      role: newPersonRole.trim(),
      hasPhotos: true,
      recordsTalkingVideo: true,
      recordsVoiceOnly: false,
    };
    setDraft((prev) => ({
      ...prev,
      captureProfile: {
        ...prev.captureProfile,
        featuredPeople: [...prev.captureProfile.featuredPeople, person],
      },
    }));
    setNewPersonName("");
    setNewPersonRole("");
  };

  const updatePerson = (id: string, patch: Partial<FeaturedPerson>) => {
    setDraft((prev) => ({
      ...prev,
      captureProfile: {
        ...prev.captureProfile,
        featuredPeople: prev.captureProfile.featuredPeople.map((p) =>
          p.id === id ? { ...p, ...patch } : p,
        ),
      },
    }));
  };

  const removePerson = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      captureProfile: {
        ...prev.captureProfile,
        featuredPeople: prev.captureProfile.featuredPeople.filter((p) => p.id !== id),
      },
    }));
  };

  const photoGroups = Array.from(new Set(PHOTO_ASSET_OPTIONS.map((o) => o.group)));

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-2xs overflow-hidden">
      {/* Resumo compacto sempre visível */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-zinc-50/60 border-b border-zinc-100">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
            <Sliders className="h-4 w-4 text-emerald-600" />
            <span>Direção, Captação & Regras da Marca</span>
          </div>
          {draft.cycleObjective && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {draft.cycleObjective}
            </span>
          )}
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
            Canais: {draft.activeChannels.join(", ")}
          </span>
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
            Acervo {draft.captureProfile.archiveLevel} · {draft.captureProfile.featuredPeople.length} porta-voz(es)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          {expanded ? "Recolher painel" : "Configurar Direção & Captação"}
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Banner fixo de restrição regulatória */}
      {draft.regulatoryRestrictions.trim() && (
        <div className="flex items-start gap-2.5 bg-amber-50 border-b border-amber-200 px-5 py-2.5 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Restrição Regulatória Ativa: </span>
            <span>{draft.regulatoryRestrictions}</span>
          </div>
        </div>
      )}

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Sub-abas */}
          <div className="flex flex-wrap gap-2 border-b border-zinc-100 pb-3">
            {[
              { id: "direction", label: "1. Direção, Tom & Regras", icon: ShieldAlert },
              { id: "capture", label: "2. Captação, Fotos & Vídeos", icon: Camera },
              { id: "visual_moment", label: "3. Visual, Canais & Trends", icon: Palette },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* ABA 1: DIREÇÃO, TOM E REGRAS */}
          {activeTab === "direction" && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="text-xs font-semibold text-zinc-700">
                  <FieldHint hint="Foco estratégico do mês/trimestre. Orienta a distribuição de pautas no Planejador e no Brainstorm com IA.">
                    Objetivo do Ciclo
                  </FieldHint>
                  <select
                    value={draft.cycleObjective}
                    onChange={(e) => setDraft({ ...draft, cycleObjective: e.target.value })}
                    className="mt-1.5 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  >
                    <option value="">Selecione...</option>
                    {CYCLE_OBJECTIVES.map((obj) => (
                      <option key={obj} value={obj}>{obj}</option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold text-zinc-700">
                  <FieldHint hint="Bandeira e valores que a marca sustenta. Dá autenticidade e ponto de vista aos roteiros e legendas da IA.">
                    O que a marca defende (Bandeira)
                  </FieldHint>
                  <input
                    value={draft.brandDefends}
                    onChange={(e) => setDraft({ ...draft, brandDefends: e.target.value })}
                    placeholder="Ex.: Atendimento humano e diagnóstico sem pressa"
                    className="mt-1.5 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </label>

                <label className="text-xs font-semibold text-zinc-700">
                  <FieldHint hint="Práticas ruins do mercado que a marca combate. Alimenta ângulos de contraste e posicionamento (ex.: Inimigo Comum).">
                    O que a marca critica no mercado
                  </FieldHint>
                  <input
                    value={draft.brandCriticizes}
                    onChange={(e) => setDraft({ ...draft, brandCriticizes: e.target.value })}
                    placeholder="Ex.: Promessas milagrosas e soluções padronizadas"
                    className="mt-1.5 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </label>
              </div>

              {/* Réguas de Tom de Voz */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3">
                <h4 className="text-xs font-bold text-zinc-800">
                  <FieldHint hint="Adaptação dos 4 Eixos de Tom de Voz (Nielsen Norman Group): calibra como a marca fala nas redes sociais neste ciclo.">
                    Réguas de Tom de Voz (1 a 5)
                  </FieldHint>
                </h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["technicalVsAccessible", "Técnico", "Acessível"],
                      ["directVsNarrative", "Direto", "Narrativo / Acolhedor"],
                      ["seriousVsHumorous", "Sério / Institucional", "Leve / Bem-humorado"],
                      ["provocativeVsDiplomatic", "Provocativo", "Diplomático"],
                    ] as const
                  ).map(([key, left, right]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-medium text-zinc-600">
                        <span>{left}</span>
                        <span className="font-bold text-zinc-900">{draft.toneSliders[key]}/5</span>
                        <span>{right}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={draft.toneSliders[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            toneSliders: { ...draft.toneSliders, [key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <TagChipsInput
                  label="Termos Obrigatórios"
                  placeholder="Digite e pressione Enter (ex.: RQE, avaliação)"
                  values={draft.mandatoryTerms}
                  tone="neutral"
                  onChange={(next) => setDraft({ ...draft, mandatoryTerms: next })}
                />
                <TagChipsInput
                  label="Palavras Proibidas (validadas antes da aprovação)"
                  placeholder="Digite e pressione Enter (ex.: garantido, milagre)"
                  values={draft.forbiddenWords}
                  tone="danger"
                  onChange={(next) => setDraft({ ...draft, forbiddenWords: next })}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Restrições Regulatórias / Conselho de Classe (exibe alerta fixo na pauta)
                  <textarea
                    rows={2}
                    value={draft.regulatoryRestrictions}
                    onChange={(e) => setDraft({ ...draft, regulatoryRestrictions: e.target.value })}
                    placeholder="Ex.: Regras do CRM/CFO, políticas de anúncio..."
                    className="mt-1.5 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {REGULATORY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          regulatoryRestrictions: draft.regulatoryRestrictions
                            ? `${draft.regulatoryRestrictions}; ${preset}`
                            : preset,
                        })
                      }
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[10px] font-medium text-zinc-600 hover:bg-zinc-100"
                    >
                      + {preset.split("(")[0].trim()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: CAPTAÇÃO, FOTOS & VÍDEOS */}
          {activeTab === "capture" && (
            <div className="space-y-5">
              {/* Lista nominal de porta-vozes */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-zinc-900">
                      Profissionais / Porta-vozes com nome (1 ou mais pessoas)
                    </h4>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    placeholder="Nome (ex.: Dra. Ana Silva)"
                    className="flex-1 min-w-[180px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                  />
                  <input
                    value={newPersonRole}
                    onChange={(e) => setNewPersonRole(e.target.value)}
                    placeholder="Cargo / Especialidade (ex.: Sócia / Ortodontista)"
                    className="flex-1 min-w-[180px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addPerson}
                    className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar
                  </button>
                </div>

                {draft.captureProfile.featuredPeople.length > 0 && (
                  <div className="space-y-2">
                    {draft.captureProfile.featuredPeople.map((person) => (
                      <div
                        key={person.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-zinc-900">{person.name}</span>
                          {person.role && <span className="ml-2 text-zinc-500">· {person.role}</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-700">
                            <input
                              type="checkbox"
                              checked={person.hasPhotos}
                              onChange={(e) => updatePerson(person.id, { hasPhotos: e.target.checked })}
                            />
                            Tem fotos
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-700">
                            <input
                              type="checkbox"
                              checked={person.recordsTalkingVideo}
                              onChange={(e) =>
                                updatePerson(person.id, { recordsTalkingVideo: e.target.checked })
                              }
                            />
                            Grava vídeo falando
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-700">
                            <input
                              type="checkbox"
                              checked={person.recordsVoiceOnly}
                              onChange={(e) =>
                                updatePerson(person.id, { recordsVoiceOnly: e.target.checked })
                              }
                            />
                            Grava só áudio/voz
                          </label>
                          <button
                            type="button"
                            onClick={() => removePerson(person.id)}
                            className="text-rose-500 hover:text-rose-700"
                            title="Remover pessoa"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Acervo de Fotos */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-zinc-900">
                      Acervo de Fotos & Visuais Disponíveis (Multi-seleção)
                    </h4>
                  </div>
                  <select
                    value={draft.captureProfile.archiveLevel}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        captureProfile: {
                          ...draft.captureProfile,
                          archiveLevel: e.target.value as "ALTO" | "MEDIO" | "BAIXO",
                        },
                      })
                    }
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="ALTO">Nível de Acervo: Alto</option>
                    <option value="MEDIO">Nível de Acervo: Médio</option>
                    <option value="BAIXO">Nível de Acervo: Baixo</option>
                  </select>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {photoGroups.map((group) => (
                    <div key={group} className="rounded-lg bg-zinc-50 p-3 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        {group}
                      </p>
                      <div className="space-y-1.5">
                        {PHOTO_ASSET_OPTIONS.filter((o) => o.group === group).map((opt) => (
                          <label key={opt.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.captureProfile.photoAssets.includes(opt.id)}
                              onChange={() =>
                                setDraft({
                                  ...draft,
                                  captureProfile: {
                                    ...draft.captureProfile,
                                    photoAssets: toggleItem(draft.captureProfile.photoAssets, opt.id),
                                  },
                                })
                              }
                            />
                            {opt.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <label className="block text-xs font-semibold text-zinc-700">
                  Link da pasta do Drive / Acervo (opcional)
                  <input
                    value={draft.captureProfile.archiveDriveUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        captureProfile: { ...draft.captureProfile, archiveDriveUrl: e.target.value },
                      })
                    }
                    placeholder="https://drive.google.com/..."
                    className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                  />
                </label>
              </div>

              {/* Captação e Estilos de Vídeo */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-zinc-900">
                    Captação e Modalidades de Vídeo (Multi-seleção)
                  </h4>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg bg-zinc-50 p-3 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Como o vídeo chega (Origem)
                    </p>
                    {VIDEO_SOURCE_OPTIONS.map((opt) => (
                      <label key={opt.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.captureProfile.videoSources.includes(opt.id)}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              captureProfile: {
                                ...draft.captureProfile,
                                videoSources: toggleItem(draft.captureProfile.videoSources, opt.id),
                              },
                            })
                          }
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>

                  <div className="rounded-lg bg-zinc-50 p-3 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Como é gravado / apresentado (Estilo)
                    </p>
                    {VIDEO_STYLE_OPTIONS.map((opt) => (
                      <label key={opt.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.captureProfile.videoStyles.includes(opt.id)}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              captureProfile: {
                                ...draft.captureProfile,
                                videoStyles: toggleItem(draft.captureProfile.videoStyles, opt.id),
                              },
                            })
                          }
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-zinc-100">
                  <div className="flex flex-wrap gap-3">
                    {PRODUCTION_NOTE_OPTIONS.map((opt) => (
                      <label key={opt.id} className="flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.captureProfile.productionNotes.includes(opt.id)}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              captureProfile: {
                                ...draft.captureProfile,
                                productionNotes: toggleItem(draft.captureProfile.productionNotes, opt.id),
                              },
                            })
                          }
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                    Cadência de gravação:
                    <select
                      value={draft.captureProfile.recordingCadence}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          captureProfile: { ...draft.captureProfile, recordingCadence: e.target.value },
                        })
                      }
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium"
                    >
                      {RECORDING_CADENCE_OPTIONS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: VISUAL, CANAIS & TRENDS */}
          {activeTab === "visual_moment" && (
            <div className="space-y-4">
              {/* Canais Ativos */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <h4 className="text-xs font-bold text-zinc-900">Canais Ativos do Cliente</h4>
                {(() => {
                  const presetChannels = [
                    ...publicationPlatforms.filter((p) => p !== "Outra"),
                    "Blog/Site",
                  ];
                  const customChannels = draft.activeChannels.filter(
                    (ch) => !presetChannels.includes(ch) && ch !== "Outra",
                  );
                  const addCustomChannel = () => {
                    const name = customChannelInput.trim();
                    if (!name) return;
                    if (!draft.activeChannels.some((c) => c.toLowerCase() === name.toLowerCase())) {
                      setDraft({ ...draft, activeChannels: [...draft.activeChannels, name] });
                    }
                    setCustomChannelInput("");
                  };
                  return (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {presetChannels.map((ch) => {
                          const selected = draft.activeChannels.includes(ch);
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                const next = toggleItem(draft.activeChannels, ch);
                                if (next.length > 0) setDraft({ ...draft, activeChannels: next });
                              }}
                              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                                selected
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                  : "border-zinc-200 bg-white text-zinc-600"
                              }`}
                            >
                              {ch}
                            </button>
                          );
                        })}
                        {customChannels.map((ch) => (
                          <span
                            key={ch}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                          >
                            {ch}
                            <button
                              type="button"
                              onClick={() => {
                                const next = draft.activeChannels.filter((c) => c !== ch);
                                if (next.length > 0) setDraft({ ...draft, activeChannels: next });
                              }}
                              className="opacity-70 hover:opacity-100"
                              aria-label={`Remover canal ${ch}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={customChannelInput}
                          onChange={(e) => setCustomChannelInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomChannel();
                            }
                          }}
                          placeholder="Outro canal (ex.: Pinterest, Threads, WhatsApp Canal)..."
                          className="flex-1 min-w-[220px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={addCustomChannel}
                          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Adicionar outro canal
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Diretrizes Visuais */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-zinc-900">Diretrizes Visuais do Feed</h4>
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-zinc-700">
                    Estilos Visuais Permitidos (marque 2 ou 3 para alternar sem deixar o feed repetitivo)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {AESTHETIC_OPTIONS.map((style) => {
                      const selected = draft.visualGuidelines.allowedStyles.includes(style);
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => {
                            const next = toggleItem(draft.visualGuidelines.allowedStyles, style);
                            setDraft({
                              ...draft,
                              visualGuidelines: {
                                ...draft.visualGuidelines,
                                allowedStyles: next,
                                aesthetic: next[0] || "",
                              },
                            });
                          }}
                          className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                            selected
                              ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                              : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                          }`}
                        >
                          {style}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-xs font-semibold text-zinc-700">
                    Padrão / Repertório de Capa de Reels
                    <input
                      value={draft.visualGuidelines.reelsCoverStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          visualGuidelines: { ...draft.visualGuidelines, reelsCoverStyle: e.target.value },
                        })
                      }
                      placeholder="Ex.: Alternar foto real com título curto e capa tipográfica"
                      className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="text-xs font-semibold text-zinc-700">
                    Repertório de Carrossel
                    <input
                      value={draft.visualGuidelines.carouselStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          visualGuidelines: { ...draft.visualGuidelines, carouselStyle: e.target.value },
                        })
                      }
                      placeholder="Ex.: Alternar fundo claro editorial com fundo escuro de destaque"
                      className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                    <input
                      type="checkbox"
                      checked={draft.visualGuidelines.allowAiImages}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          visualGuidelines: { ...draft.visualGuidelines, allowAiImages: e.target.checked },
                        })
                      }
                    />
                    Permitir imagens geradas por IA quando faltar acervo
                  </label>
                </div>
              </div>

              {/* Abertura para Momento & Trends */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-zinc-900">
                    Abertura para Momento (Sazonalidade, Notícias & Trends)
                  </h4>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-xs font-semibold text-zinc-700">
                    Perfil de Reatividade
                    <select
                      value={draft.momentOpenness.level}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          momentOpenness: {
                            ...draft.momentOpenness,
                            level: e.target.value as "CONSERVATIVE" | "BALANCED" | "AGILE",
                          },
                        })
                      }
                      className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                    >
                      <option value="CONSERVATIVE">Conservador / Evergreen (sem memes/trends)</option>
                      <option value="BALANCED">Equilibrado (notícias sérias + sazonalidade)</option>
                      <option value="AGILE">Ágil / Surf Rápido (topa trends e áudios virais)</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-zinc-700">
                    Slots reativos reservados por mês
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={draft.momentOpenness.reactiveSlotsPerMonth}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          momentOpenness: {
                            ...draft.momentOpenness,
                            reactiveSlotsPerMonth: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  {(
                    [
                      ["allowSeasonal", "Datas Sazonais"],
                      ["allowNews", "Notícias / Surfar na Onda"],
                      ["allowTrends", "Trends / Áudios Virais"],
                      ["allowMemes", "Memes / Humor do nicho"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-1.5 text-xs text-zinc-700">
                      <input
                        type="checkbox"
                        checked={draft.momentOpenness[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            momentOpenness: { ...draft.momentOpenness, [key]: e.target.checked },
                          })
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Botão Salvar */}
          <div className="flex justify-end pt-2 border-t border-zinc-100">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onSave(draft)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {busy ? "Salvando..." : "Salvar Direção & Captação"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
