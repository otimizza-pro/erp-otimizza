"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useCompany } from "@/lib/context/company-context";
import { contentCompanyId } from "@/modules/clients/internal-company";
import { normalizeFrequencyLevel, type FrequencyLevel } from "@/modules/clients/content-settings";
import { socialFormats } from "@/modules/clients/content-delivery";
import { FUNNEL_STAGES, JOURNEY_STAGES } from "@/modules/clients/content-brief";
import {
  ALL_BUSINESS_SECTORS,
  DEFAULT_EDITORIAL_PILLARS,
  EDITORIAL_ANGLES_CATALOG,
  getAngleRecommendedSectors,
  getCompatibleFormatsForClient,
  isAngleCompatibleWithCaptureProfile,
  type EditorialAngleDefinition,
  type FunnelStage,
  type JourneyStage,
  type PillarFunctionRole,
} from "@/modules/clients/editorial-angles-catalog";
import { BUSINESS_SECTOR_LABELS, type BusinessSector } from "@/modules/clients/types";
import { EditorialPlanner } from "@/components/content-studio/editorial-planner";
import { SocialWorkflowStepper } from "@/components/content-studio/social-workflow-stepper";
import { EditorialDirectionPanel } from "@/components/content-studio/editorial-direction-panel";
import { EditorialAnglesCatalogModal } from "@/components/content-studio/editorial-angles-catalog-modal";
import { EditorialTopicsTree } from "@/components/content-studio/editorial-topics-tree";
import { EditorialSpatialViews } from "@/components/content-studio/editorial-spatial-views";
import {
  EMPTY_DIRECTION,
  normalizeDirectionState,
  type AudienceSummaryOption,
  type CatalogOfferOption,
  type EditorialAngleLineItem,
  type EditorialDirectionState,
  type EditorialPillarItem,
  type MacroTopicItem,
  type MicroTopicItem,
  type MonthStatRow,
} from "@/components/content-studio/editorial-types";
import { toast } from "@/components/ui/toast-provider";
import {
  Sparkles,
  Layers,
  Plus,
  RefreshCw,
  Archive,
  Edit2,
  CheckCircle2,
  AlertCircle,
  FileText,
  BookOpen,
  Wand2,
  CalendarClock,
} from "lucide-react";

const WEEKDAY_OPTIONS = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
];

export default function EditorialPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-zinc-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-zinc-400" />
          Carregando Linha Editorial...
        </div>
      }
    >
      <EditorialContent />
    </Suspense>
  );
}

function EditorialContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedCompany, availableCompanies } = useCompany();

  const queryClientId = searchParams.get("clientId");
  const activeClientId = queryClientId || contentCompanyId(selectedCompany);
  const activeCompany =
    availableCompanies.find((c) => c.id === activeClientId) || selectedCompany;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [standardModalOpen, setStandardModalOpen] = useState(false);
  const [archiveLegacyPillars, setArchiveLegacyPillars] = useState(true);
  const [activateStarterAngles, setActivateStarterAngles] = useState(true);

  const [direction, setDirection] = useState<EditorialDirectionState>(EMPTY_DIRECTION);
  const [businessSector, setBusinessSector] = useState<BusinessSector | null>(null);
  const [pillars, setPillars] = useState<EditorialPillarItem[]>([]);
  const [lines, setLines] = useState<EditorialAngleLineItem[]>([]);
  const [macroTopics, setMacroTopics] = useState<MacroTopicItem[]>([]);
  const [microTopics, setMicroTopics] = useState<MicroTopicItem[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogOfferOption[]>([]);
  const [audiences, setAudiences] = useState<AudienceSummaryOption[]>([]);
  const [monthStats, setMonthStats] = useState<MonthStatRow[]>([]);
  const [generalNotes, setGeneralNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  // Modal Pilar
  const [pillarModalOpen, setPillarModalOpen] = useState(false);
  const [editingPillar, setEditingPillar] = useState<EditorialPillarItem | null>(null);
  const [pillarNameInput, setPillarNameInput] = useState("");
  const [pillarRoleInput, setPillarRoleInput] = useState<PillarFunctionRole>("CUSTOM");
  const [pillarFunnelInput, setPillarFunnelInput] = useState<FunnelStage>("TOP");
  const [pillarWeightInput, setPillarWeightInput] = useState<number>(20);
  const [pillarCtaInput, setPillarCtaInput] = useState("");

  // Modal Ângulo de Abordagem
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<EditorialAngleLineItem | null>(null);
  const [themePillarId, setThemePillarId] = useState("");
  const [themeNameInput, setThemeNameInput] = useState("");
  const [themeObjectiveInput, setThemeObjectiveInput] = useState("");
  const [themeNotesInput, setThemeNotesInput] = useState("");
  const [themeFormats, setThemeFormats] = useState<string[]>(["Reels", "Carrossel"]);
  const [themeFrequency, setThemeFrequency] = useState<FrequencyLevel>("Média");
  const [themeJourneyStage, setThemeJourneyStage] = useState<string>("");
  const [themeIsFixedSeries, setThemeIsFixedSeries] = useState(false);
  const [themeSeriesName, setThemeSeriesName] = useState("");
  const [themeRecurrenceWeekday, setThemeRecurrenceWeekday] = useState<string>("");

  const notifyOk = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const loadData = useCallback(async (clientId: string, silent = false) => {
    if (!clientId) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [confRes, identRes] = await Promise.all([
        fetch(`/api/content-studio/configuration?clientId=${encodeURIComponent(clientId)}`, { cache: "no-store" }),
        fetch(`/api/clients/${clientId}/identity`, { cache: "no-store" }),
      ]);

      if (confRes.ok) {
        const confData = await confRes.json();
        setBusinessSector((confData.businessSector as BusinessSector | null) || null);
        setDirection(normalizeDirectionState(confData.direction));
        setPillars(confData.pillars || []);
        setLines(confData.lines || []);
        setMacroTopics(confData.macroTopics || []);
        setMicroTopics(confData.microTopics || []);
        setCatalogItems(confData.catalogItems || []);
        setAudiences(confData.audiences || []);
        setMonthStats(confData.monthStats || []);
      }

      if (identRes.ok) {
        const idData = await identRes.json();
        setGeneralNotes(idData.notes || "");
      }
    } catch (err) {
      console.error(err);
      setError("Não foi possível carregar a Linha Editorial deste cliente.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(activeClientId);
  }, [activeClientId, loadData]);

  const postConfig = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch("/api/content-studio/configuration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, clientId: activeClientId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Erro ao salvar configuração.");
      await loadData(activeClientId, true);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar configuração.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDirection = async (next: EditorialDirectionState) => {
    const ok = await postConfig({ action: "DIRECTION_SAVE", direction: next });
    if (ok) notifyOk("Direção, captação e regras da marca salvas.");
  };

  const handleApplyStandardStructure = async () => {
    const ok = await postConfig({
      action: "APPLY_STANDARD_STRUCTURE",
      archiveLegacyPillars,
      activateStarterAngles,
    });
    if (ok) {
      setStandardModalOpen(false);
      notifyOk("Estrutura dos 5 Pilares Editoriais e ângulos iniciais aplicada.");
    }
  };

  const handleSavePillar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pillarNameInput.trim()) return;
    const ok = await postConfig({
      action: "PILLAR_SAVE",
      id: editingPillar?.id,
      name: pillarNameInput.trim(),
      functionRole: pillarRoleInput,
      funnelStage: pillarFunnelInput,
      weightPercent: Number(pillarWeightInput) || 0,
      defaultCta: pillarCtaInput.trim(),
    });
    if (ok) {
      setPillarModalOpen(false);
      notifyOk("Pilar salvo com sucesso.");
    }
  };

  const handleTogglePillarArchive = async (pillar: EditorialPillarItem) => {
    await postConfig({
      action: "PILLAR_VISIBILITY",
      id: pillar.id,
      archived: !pillar.archived_at,
    });
  };

  const openAngleModal = (pillarId: string, existing?: EditorialAngleLineItem) => {
    setEditingTheme(existing || null);
    setThemePillarId(existing?.pillar_id || pillarId);
    setThemeNameInput(existing?.theme || "");
    setThemeObjectiveInput(existing?.objective || "");
    setThemeNotesInput(existing?.notes || "");
    setThemeFormats(
      existing?.preferred_formats?.length
        ? existing.preferred_formats.map((f) => (f === "Story" ? "Stories" : f)).filter((f) => f !== "Depoimento")
        : ["Reels", "Carrossel"],
    );
    setThemeFrequency(normalizeFrequencyLevel(existing?.frequency_per_month));
    setThemeJourneyStage(existing?.journey_stage || "");
    setThemeIsFixedSeries(Boolean(existing?.is_fixed_series));
    setThemeSeriesName(existing?.series_name || "");
    setThemeRecurrenceWeekday(
      existing?.recurrence_weekday != null ? String(existing.recurrence_weekday) : "",
    );
    setThemeModalOpen(true);
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!themePillarId || !themeNameInput.trim()) return;
    const ok = await postConfig({
      action: "THEME_SAVE",
      id: editingTheme?.id,
      pillarId: themePillarId,
      theme: themeNameInput.trim(),
      objective: themeObjectiveInput.trim(),
      preferredFormats: themeFormats.length > 0 ? themeFormats : ["Post estático"],
      frequencyPerMonth: themeFrequency,
      notes: themeNotesInput.trim(),
      customFields: editingTheme?.custom_fields || [],
      catalogAngleKey: editingTheme?.catalog_angle_key ?? null,
      journeyStage: (themeJourneyStage || null) as JourneyStage | null,
      isFixedSeries: themeIsFixedSeries,
      seriesName: themeIsFixedSeries ? themeSeriesName.trim() || themeNameInput.trim() : null,
      recurrenceWeekday:
        themeIsFixedSeries && themeRecurrenceWeekday !== "" ? Number(themeRecurrenceWeekday) : null,
    });
    if (ok) {
      setThemeModalOpen(false);
      notifyOk("Ângulo de abordagem salvo com sucesso.");
    }
  };

  const handleToggleCatalogAngle = async (
    angle: EditorialAngleDefinition,
    targetPillarId: string,
    formats: string[],
    currentlyActive: boolean,
  ) => {
    const existing = lines.find(
      (l) =>
        l.catalog_angle_key === angle.key ||
        ((l.pillar_id === targetPillarId ||
          l.pillar_name.trim().toLowerCase() ===
            (pillars.find((p) => p.id === targetPillarId)?.name || "").trim().toLowerCase()) &&
          l.theme.trim().toLowerCase() === angle.name.trim().toLowerCase()),
    );

    if (currentlyActive) {
      if (!existing) return;
      const ok = await postConfig({
        action: "THEME_VISIBILITY",
        id: existing.id,
        archived: true,
      });
      if (ok) notifyOk(`Ângulo "${angle.name}" desmarcado. O Brainstorm não usará este ângulo.`);
      return;
    }

    if (existing) {
      const ok = await postConfig({
        action: "THEME_VISIBILITY",
        id: existing.id,
        archived: false,
      });
      if (ok) notifyOk(`Ângulo "${angle.name}" selecionado para o Brainstorm!`);
      return;
    }

    const ok = await postConfig({
      action: "THEME_SAVE",
      pillarId: targetPillarId,
      theme: angle.name,
      objective: angle.description,
      preferredFormats: formats,
      frequencyPerMonth: "Média",
      notes: `Gancho exemplo: ${angle.exampleHook}`,
      customFields: [],
      catalogAngleKey: angle.key,
      journeyStage: angle.journeyStage,
      isFixedSeries: false,
    });
    if (ok) notifyOk(`Ângulo "${angle.name}" selecionado para o Brainstorm!`);
  };

  const handleToggleThemeArchive = async (theme: EditorialAngleLineItem) => {
    const isArchived = !theme.is_active || Boolean(theme.archived_at);
    await postConfig({
      action: "THEME_VISIBILITY",
      id: theme.id,
      archived: !isArchived,
    });
  };

  const handleSaveGeneralNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/clients/${activeClientId}/identity`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: generalNotes }),
      });
      if (!res.ok) throw new Error("Erro ao salvar observações editoriais.");
      notifyOk("Observações editoriais salvas.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro.");
    } finally {
      setSavingNotes(false);
    }
  };

  const activePillars = pillars.filter((p) => showArchived || !p.archived_at);
  const legacyNonStandardCount = pillars.filter(
    (p) =>
      !p.archived_at &&
      !DEFAULT_EDITORIAL_PILLARS.some((t) => t.name.toLowerCase() === p.name.trim().toLowerCase()),
  ).length;

  // Formatos reais disponíveis conforme Canais Ativos
  const availableFormats: string[] = [
    ...socialFormats,
    ...(direction.activeChannels.includes("YouTube") ? ["Vídeo longo"] : []),
    ...(direction.activeChannels.includes("Blog/Site") || direction.activeChannels.includes("LinkedIn")
      ? ["Artigo / Blog"]
      : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-20">
      {/* Header Sticky */}
      <header className="sticky top-0 z-30 bg-white/95 border-b border-zinc-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center shadow-2xs">
              <Layers className="w-5 h-5 text-zinc-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold text-zinc-950">Linha Editorial</h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200">
                  {activeCompany.name}
                </span>
                {businessSector && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {BUSINESS_SECTOR_LABELS[businessSector]}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Cockpit estratégico: Direção, Captação, 5 Pilares Editoriais (%), {EDITORIAL_ANGLES_CATALOG.length} Ângulos e Árvore de Assuntos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStandardModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Aplicar 5 Pilares Editoriais
            </button>

            <button
              type="button"
              onClick={() => setCatalogModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              Catálogo ({EDITORIAL_ANGLES_CATALOG.length} Ângulos)
            </button>

            <button
              type="button"
              onClick={() => setAiPlannerOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
              Planejar com IA
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingPillar(null);
                setPillarNameInput("");
                setPillarRoleInput("CUSTOM");
                setPillarFunnelInput("TOP");
                setPillarWeightInput(20);
                setPillarCtaInput("");
                setPillarModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-950 text-white rounded-xl text-xs font-semibold hover:bg-zinc-800 transition shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Pilar
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        <SocialWorkflowStepper activeStep="editorial" />

        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Bloco 1, 2 e 6: Direção, Captação & Momento */}
        <EditorialDirectionPanel
          value={direction}
          busy={busy}
          onSave={handleSaveDirection}
        />

        {/* Assistente IA legado preservado */}
        {aiPlannerOpen && (
          <div className="p-6 rounded-2xl bg-white border border-emerald-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
              <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Assistente de Planejamento Editorial com IA
              </h3>
              <button
                type="button"
                onClick={() => setAiPlannerOpen(false)}
                className="text-xs text-zinc-400 hover:text-zinc-700"
              >
                Fechar
              </button>
            </div>
            <EditorialPlanner
              clientId={activeClientId}
              companyName={activeCompany.name}
              lines={lines.map((l) => ({
                id: l.id,
                pillar_name: l.pillar_name,
                theme: l.theme,
                objective: l.objective || "",
                preferred_formats: l.preferred_formats || [],
                frequency_per_month: l.frequency_per_month || "Média",
                notes: l.notes || "",
              }))}
              onSaved={() => void loadData(activeClientId)}
              onUse={(idea) => router.push(`/prompt-creator?prompt=${encodeURIComponent(idea)}`)}
              onManual={() => {
                if (activePillars.length > 0) {
                  openAngleModal(activePillars[0].id);
                } else {
                  toast.warning("Cadastre ou aplique os pilares antes de adicionar ângulos.");
                }
              }}
            />
          </div>
        )}

        {/* Bloco 5: Árvore Temática (Assuntos Macro -> Micro Assuntos) */}
        <EditorialTopicsTree
          macroTopics={macroTopics}
          microTopics={microTopics}
          catalogItems={catalogItems}
          audiences={audiences}
          showArchived={showArchived}
          busy={busy}
          onSaveMacro={async (payload) => {
            const ok = await postConfig({ action: "MACRO_TOPIC_SAVE", ...payload });
            if (ok) notifyOk("Assunto Macro salvo.");
          }}
          onToggleMacroArchive={async (item) => {
            await postConfig({
              action: "MACRO_TOPIC_VISIBILITY",
              id: item.id,
              archived: !item.archived_at,
            });
          }}
          onDeleteMacro={async (id) => {
            await postConfig({ action: "MACRO_TOPIC_DELETE", id });
          }}
          onSaveMicro={async (payload) => {
            const ok = await postConfig({ action: "MICRO_TOPIC_SAVE", ...payload });
            if (ok) notifyOk("Micro Assunto salvo.");
          }}
          onToggleMicroArchive={async (item) => {
            await postConfig({
              action: "MICRO_TOPIC_VISIBILITY",
              id: item.id,
              archived: !item.archived_at,
            });
          }}
          onDeleteMicro={async (id) => {
            await postConfig({ action: "MICRO_TOPIC_DELETE", id });
          }}
        />

        {/* Barra de Filtro */}
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Mostrar arquivados
          </label>
          <span className="text-xs text-zinc-500">
            {activePillars.length} pilar(es) · {lines.filter((l) => l.is_active && !l.archived_at).length} ângulo(s) ativo(s)
          </span>
        </div>

        {/* As 3 Visões Espaciais */}
        {loading ? (
          <div className="p-10 text-center text-xs text-zinc-500">Carregando estrutura editorial...</div>
        ) : (
          <EditorialSpatialViews
            pillars={pillars}
            lines={lines}
            macroTopics={macroTopics}
            monthStats={monthStats}
            showArchived={showArchived}
            renderLayerView={() => (
              <div className="space-y-4">
                {activePillars.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center space-y-3">
                    <p className="text-sm font-semibold text-zinc-700">
                      Nenhum pilar editorial configurado para {activeCompany.name}.
                    </p>
                    <p className="text-xs text-zinc-500">
                      Aplique os 5 Pilares Editoriais (Atração, Educação/Autoridade, Conexão, Prova Social, Conversão) em 1 clique para começar.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStandardModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Aplicar 5 Pilares Editoriais
                    </button>
                  </div>
                ) : (
                  activePillars.map((pillar) => {
                    const resolvedRole =
                      pillar.function_role && pillar.function_role !== "CUSTOM"
                        ? pillar.function_role
                        : DEFAULT_EDITORIAL_PILLARS.find(
                            (t) => t.name.toLowerCase() === pillar.name.trim().toLowerCase(),
                          )?.functionRole;
                    const catalogAnglesForPillar = resolvedRole
                      ? EDITORIAL_ANGLES_CATALOG.filter((a) => a.pillarRole === resolvedRole)
                      : [];
                    const catalogKeysInPillar = new Set(catalogAnglesForPillar.map((a) => a.key));
                    const catalogNamesInPillar = new Set(
                      catalogAnglesForPillar.map((a) => a.name.trim().toLowerCase()),
                    );
                    const allLinesForPillar = lines.filter(
                      (l) =>
                        l.pillar_id === pillar.id ||
                        (!l.pillar_id &&
                          l.pillar_name.trim().toLowerCase() === pillar.name.trim().toLowerCase()),
                    );
                    const customAngles = allLinesForPillar.filter((l) => {
                      const isCatalog =
                        (l.catalog_angle_key && catalogKeysInPillar.has(l.catalog_angle_key)) ||
                        catalogNamesInPillar.has(l.theme.trim().toLowerCase());
                      const isVisible = showArchived || (l.is_active && !l.archived_at);
                      return !isCatalog && isVisible;
                    });
                    const selectedCatalogCount = catalogAnglesForPillar.filter((angle) =>
                      allLinesForPillar.some(
                        (l) =>
                          l.is_active &&
                          !l.archived_at &&
                          (l.catalog_angle_key === angle.key ||
                            l.theme.trim().toLowerCase() === angle.name.trim().toLowerCase()),
                      ),
                    ).length;

                    return (
                      <section
                        key={pillar.id}
                        className={`rounded-2xl border bg-white p-5 shadow-2xs space-y-4 ${
                          pillar.archived_at ? "border-zinc-200 opacity-70" : "border-zinc-200"
                        }`}
                      >
                        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-base font-bold text-zinc-950">{pillar.name}</h2>
                              {pillar.funnel_stage && (
                                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                                  {FUNNEL_STAGES[pillar.funnel_stage]}
                                </span>
                              )}
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                {pillar.weight_percent ?? 0}% da grade
                              </span>
                              {catalogAnglesForPillar.length > 0 && (
                                <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                  {selectedCatalogCount}/{catalogAnglesForPillar.length} no Brainstorm
                                </span>
                              )}
                              {pillar.archived_at && (
                                <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                                  Arquivado
                                </span>
                              )}
                            </div>
                            {pillar.default_cta && (
                              <p className="text-xs text-zinc-500">
                                <strong>CTA sugerido:</strong> {pillar.default_cta}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {!pillar.archived_at && (
                              <button
                                type="button"
                                onClick={() => openAngleModal(pillar.id)}
                                className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Novo Ângulo Personalizado
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPillar(pillar);
                                setPillarNameInput(pillar.name);
                                setPillarRoleInput(pillar.function_role || "CUSTOM");
                                setPillarFunnelInput(pillar.funnel_stage || "TOP");
                                setPillarWeightInput(pillar.weight_percent ?? 0);
                                setPillarCtaInput(pillar.default_cta || "");
                                setPillarModalOpen(true);
                              }}
                              className="rounded-xl border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50"
                              title="Editar Pilar"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleTogglePillarArchive(pillar)}
                              className="rounded-xl border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50"
                              title={pillar.archived_at ? "Restaurar" : "Arquivar"}
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </header>

                        {catalogAnglesForPillar.length === 0 && customAngles.length === 0 ? (
                          <p className="text-xs text-zinc-400 italic">
                            Nenhum ângulo configurado neste pilar. Clique em &ldquo;Novo Ângulo Personalizado&rdquo; para adicionar.
                          </p>
                        ) : (
                          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                            {catalogAnglesForPillar.map((angle) => {
                              const existingLine = allLinesForPillar.find(
                                (l) =>
                                  l.catalog_angle_key === angle.key ||
                                  l.theme.trim().toLowerCase() === angle.name.trim().toLowerCase(),
                              );
                              const isSelected = Boolean(
                                existingLine && existingLine.is_active && !existingLine.archived_at,
                              );
                              const compatible = isAngleCompatibleWithCaptureProfile(
                                angle,
                                direction.captureProfile,
                              );
                              const formats = getCompatibleFormatsForClient(
                                angle.recommendedFormats,
                                direction.captureProfile,
                              );
                              const recommendedSectors = getAngleRecommendedSectors(angle.key);

                              return (
                                <div
                                  key={angle.key}
                                  className={`flex flex-col justify-between rounded-xl border p-3.5 space-y-2 transition ${
                                    isSelected
                                      ? "border-emerald-300 bg-emerald-50/40"
                                      : "border-zinc-200 bg-white opacity-80 hover:opacity-100"
                                  }`}
                                >
                                  <div className="space-y-1.5">
                                    <label className="flex items-start gap-2.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={isSelected}
                                        disabled={busy || Boolean(pillar.archived_at)}
                                        onChange={() =>
                                          void handleToggleCatalogAngle(
                                            angle,
                                            pillar.id,
                                            formats,
                                            isSelected,
                                          )
                                        }
                                        className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                          <h3 className="text-xs font-bold text-zinc-900">
                                            #{angle.number} · {angle.name}
                                          </h3>
                                          {existingLine?.is_fixed_series && (
                                            <span className="inline-flex items-center gap-1 shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                              <CalendarClock className="h-2.5 w-2.5" />
                                              Quadro Fixo
                                            </span>
                                          )}
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-zinc-600 line-clamp-2">
                                          {angle.description}
                                        </p>
                                      </div>
                                    </label>

                                    <div className="flex flex-wrap gap-1 pl-6">
                                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                                        {JOURNEY_STAGES[angle.journeyStage]}
                                      </span>
                                      {!compatible && (
                                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                          Requer captação específica
                                        </span>
                                      )}
                                      {isSelected &&
                                        (existingLine?.preferred_formats || formats).map((f) => (
                                          <span
                                            key={f}
                                            className="rounded bg-white border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600"
                                          >
                                            {f}
                                          </span>
                                        ))}
                                    </div>
                                  </div>

                                  {isSelected && existingLine && (
                                    <div className="flex items-center justify-between border-t border-emerald-100 pt-2 pl-6">
                                      <span className="text-[10px] font-semibold text-emerald-700">
                                        Ativo no Brainstorm
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => openAngleModal(pillar.id, existingLine)}
                                        className="rounded-lg px-2 py-0.5 text-[11px] font-semibold text-zinc-600 hover:bg-emerald-100/70"
                                      >
                                        Configurar
                                      </button>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-1 border-t border-zinc-100 pt-2 pl-6">
                                    {ALL_BUSINESS_SECTORS.map((sec) => {
                                      const isGoodForSector = recommendedSectors.includes(sec);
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
                              );
                            })}

                            {customAngles.map((angle) => {
                              const isArc = !angle.is_active || Boolean(angle.archived_at);
                              return (
                                <article
                                  key={angle.id}
                                  className={`flex flex-col justify-between rounded-xl border p-3.5 space-y-2 ${
                                    isArc
                                      ? "border-zinc-200 bg-zinc-50 opacity-65"
                                      : "border-emerald-300 bg-emerald-50/40"
                                  }`}
                                >
                                  <div className="space-y-1.5">
                                    <label className="flex items-start gap-2.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={!isArc}
                                        disabled={busy || Boolean(pillar.archived_at)}
                                        onChange={() => void handleToggleThemeArchive(angle)}
                                        className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-2">
                                          <h3 className="text-xs font-bold text-zinc-900">{angle.theme}</h3>
                                          {angle.is_fixed_series && (
                                            <span className="inline-flex items-center gap-1 shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                              <CalendarClock className="h-2.5 w-2.5" />
                                              Quadro Fixo
                                            </span>
                                          )}
                                        </div>
                                        {angle.objective && (
                                          <p className="mt-0.5 text-[11px] text-zinc-600 line-clamp-2">
                                            {angle.objective}
                                          </p>
                                        )}
                                      </div>
                                    </label>
                                    <div className="flex flex-wrap gap-1 pl-6">
                                      {angle.journey_stage && (
                                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                                          {JOURNEY_STAGES[angle.journey_stage]}
                                        </span>
                                      )}
                                      {(angle.preferred_formats || []).map((f) => (
                                        <span
                                          key={f}
                                          className="rounded bg-white border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600"
                                        >
                                          {f}
                                        </span>
                                      ))}
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-1.5 border-t border-zinc-100 pt-2">
                                    <button
                                      type="button"
                                      onClick={() => openAngleModal(pillar.id, angle)}
                                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-200/60"
                                    >
                                      Editar
                                    </button>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })
                )}
              </div>
            )}
          />
        )}

        {/* Observações Gerais */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-zinc-500" />
            <h2 className="text-sm font-bold text-zinc-900">Observações Gerais da Linha Editorial</h2>
          </div>
          <textarea
            rows={3}
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            placeholder="Notas estratégicas extras para o time de criação..."
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-900"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingNotes}
              onClick={() => void handleSaveGeneralNotes()}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {savingNotes ? "Salvando..." : "Salvar Observações"}
            </button>
          </div>
        </section>
      </main>

      {/* Modal: Catálogo Global 48 Ângulos */}
      <EditorialAnglesCatalogModal
        open={catalogModalOpen}
        onClose={() => setCatalogModalOpen(false)}
        pillars={pillars}
        activeLines={lines.filter((l) => l.is_active && !l.archived_at)}
        captureProfile={direction.captureProfile}
        busy={busy}
        onToggleAngle={handleToggleCatalogAngle}
      />

      {/* Modal: Aplicar 5 Pilares Editoriais + Migração Segura */}
      {standardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-zinc-950">
              Aplicar 5 Pilares Editoriais (30/30/20/10/10)
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Cria ou atualiza os 5 Pilares Editoriais (*Atração 30%, Educação e Autoridade 30%, Conexão e Marca 20%, Prova Social 10%, Conversão 10%*) com CTAs sugeridos.
            </p>

            {legacyNonStandardCount > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <p className="font-semibold">
                  Detectamos {legacyNonStandardCount} pilar(es) antigo(s) fora do padrão.
                </p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={archiveLegacyPillars}
                    onChange={(e) => setArchiveLegacyPillars(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Arquivar pilares antigos automaticamente (preserva 100% do histórico de posts e fecha a soma em 100%).
                  </span>
                </label>
              </div>
            )}

            <label className="flex items-start gap-2 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={activateStarterAngles}
                onChange={(e) => setActivateStarterAngles(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Pré-ativar automaticamente 15 Ângulos de Abordagem recomendados e compatíveis com o Perfil de Captação atual.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setStandardModalOpen(false)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleApplyStandardStructure()}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? "Aplicando..." : "Aplicar Agora"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Criar / Editar Pilar */}
      {pillarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <form
            onSubmit={handleSavePillar}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-zinc-950">
              {editingPillar ? "Editar Pilar Editorial" : "Novo Pilar Editorial"}
            </h3>
            <label className="block text-xs font-semibold text-zinc-700">
              Nome do Pilar *
              <input
                required
                value={pillarNameInput}
                onChange={(e) => setPillarNameInput(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-zinc-700">
                Função
                <select
                  value={pillarRoleInput}
                  onChange={(e) => setPillarRoleInput(e.target.value as PillarFunctionRole)}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                >
                  <option value="ATRACAO">Atração</option>
                  <option value="AUTORIDADE">Autoridade</option>
                  <option value="CONEXAO">Conexão</option>
                  <option value="PROVA_SOCIAL">Prova Social</option>
                  <option value="CONVERSAO">Conversão</option>
                  <option value="CUSTOM">Customizado</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-zinc-700">
                Etapa do Funil
                <select
                  value={pillarFunnelInput}
                  onChange={(e) => setPillarFunnelInput(e.target.value as FunnelStage)}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                >
                  {Object.entries(FUNNEL_STAGES).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-zinc-700">
                Peso (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={pillarWeightInput}
                  onChange={(e) => setPillarWeightInput(Number(e.target.value) || 0)}
                  className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-zinc-700">
              CTA Sugerido do Pilar
              <input
                value={pillarCtaInput}
                onChange={(e) => setPillarCtaInput(e.target.value)}
                placeholder="Ex.: Salve este post para consultar depois"
                className="mt-1 block w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setPillarModalOpen(false)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Salvar Pilar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Criar / Editar Ângulo de Abordagem */}
      {themeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-zinc-950">
              {editingTheme ? "Editar Ângulo de Abordagem" : "Novo Ângulo de Abordagem"}
            </h3>
            <form onSubmit={handleSaveTheme} className="space-y-3.5">
              <label className="block text-xs font-semibold text-zinc-700">
                Pilar *
                <select
                  required
                  value={themePillarId}
                  onChange={(e) => setThemePillarId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                >
                  <option value="">Selecione...</option>
                  {activePillars.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-zinc-700">
                Nome do Ângulo de Abordagem *
                <input
                  type="text"
                  required
                  placeholder="Ex.: Mito vs. Verdade, Passo a Passo, Print Comentado..."
                  value={themeNameInput}
                  onChange={(e) => setThemeNameInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                />
              </label>

              <label className="block text-xs font-semibold text-zinc-700">
                Objetivo / Como executar
                <textarea
                  rows={3}
                  value={themeObjectiveInput}
                  onChange={(e) => setThemeObjectiveInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Jornada / Consciência
                  <select
                    value={themeJourneyStage}
                    onChange={(e) => setThemeJourneyStage(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                  >
                    <option value="">Definir na pauta</option>
                    {Object.entries(JOURNEY_STAGES).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-zinc-700">
                  Frequência Mensal
                  <select
                    value={themeFrequency}
                    onChange={(e) => setThemeFrequency(e.target.value as FrequencyLevel)}
                    className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                  >
                    <option value="Alta">Alta</option>
                    <option value="Média">Média</option>
                    <option value="Baixa">Baixa</option>
                  </select>
                </label>
              </div>

              <div>
                <span className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Formatos Compatíveis (Canais Ativos)
                </span>
                <div className="flex flex-wrap gap-2">
                  {availableFormats.map((fmt) => {
                    const isSel = themeFormats.includes(fmt);
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          setThemeFormats((prev) =>
                            isSel ? prev.filter((f) => f !== fmt) : [...prev, fmt],
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                          isSel
                            ? "bg-zinc-900 text-white border-zinc-900"
                            : "bg-zinc-50 text-zinc-600 border-zinc-200"
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quadro Fixo */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={themeIsFixedSeries}
                    onChange={(e) => setThemeIsFixedSeries(e.target.checked)}
                  />
                  Marcar como Quadro Fixo recorrente na grade semanal
                </label>
                {themeIsFixedSeries && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      value={themeSeriesName}
                      onChange={(e) => setThemeSeriesName(e.target.value)}
                      placeholder="Nome do quadro (ex.: Quinta do Mito)"
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={themeRecurrenceWeekday}
                      onChange={(e) => setThemeRecurrenceWeekday(e.target.value)}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Dia da semana...</option>
                      {WEEKDAY_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <label className="block text-xs font-semibold text-zinc-700">
                Observações / Gancho exemplo
                <input
                  type="text"
                  value={themeNotesInput}
                  onChange={(e) => setThemeNotesInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl"
                />
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setThemeModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-zinc-900 text-white rounded-xl text-xs font-semibold hover:bg-zinc-800 disabled:opacity-50"
                >
                  Salvar Ângulo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
