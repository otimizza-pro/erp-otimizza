"use client";

import { isEditorialTemplate, isOnboardingTemplate } from "@/modules/projects/editorial-template";
import { useCompany } from "@/lib/context/company-context";
import React, { useState, useEffect, useMemo, Suspense } from "react";

import { useRouter, useSearchParams } from "next/navigation";
import { SocialMediaScheduleFields } from "@/components/projects/social-media-plan";
import type { SocialMediaSchedule } from "@/modules/projects/social-media-schedule";
import Link from "next/link";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Briefcase,
  ArrowLeft,
  Save,
  Layers,
  AlertCircle,
  Calendar,
  Clock,
  DollarSign,
  Building,
  Rocket,
  Repeat,
  CheckCircle2,
} from "lucide-react";
import { ProjectTemplateRecord, ProjectType, ProjectPriority } from "@/modules/projects/types";

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function formatShortBrDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

function buildAutoProjectName(params: {
  isSocialMedia: boolean;
  templateName?: string;
  clientName: string;
  dateMode: "CUSTOM" | "MONTH";
  selectedMonth: string;
  startDate: string;
  dueDate: string;
}): string {
  let periodLabel = "";
  if (params.dateMode === "MONTH" && params.selectedMonth) {
    const [yearStr, monthStr] = params.selectedMonth.split("-");
    const monthName = MONTH_NAMES_PT[Number(monthStr) - 1] || params.selectedMonth;
    periodLabel = yearStr ? `${monthName}#${yearStr.slice(2)}` : monthName;
  } else if (params.startDate && params.dueDate) {
    periodLabel = `${formatShortBrDate(params.startDate)} - ${formatShortBrDate(params.dueDate)}`;
  }

  const prefix = params.isSocialMedia
    ? "Social Media"
    : params.templateName || "Projeto Operacional";

  return [prefix, periodLabel, params.clientName.trim()].filter(Boolean).join(" - ");
}
import { INTERNAL_COMPANY_ID } from "@/modules/clients/internal-company";

function NewProjectFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedCompany } = useCompany();
  const initialClientId = searchParams.get("clientId") || (selectedCompany.isOtimizza ? INTERNAL_COMPANY_ID : selectedCompany.id);

  const [name, setName] = useState<string>("");
  const [nameManuallyEdited, setNameManuallyEdited] = useState<boolean>(false);
  const [description, setDescription] = useState<string>("");
  const [descriptionManuallyEdited, setDescriptionManuallyEdited] = useState<boolean>(false);
  const [projectType, setProjectType] = useState<ProjectType>("STANDALONE");
  const [isOnboardingMode, setIsOnboardingMode] = useState<boolean>(() => searchParams.get("onboarding") === "1");
  const [clientId, setClientId] = useState<string>(initialClientId);
  const [contractId, setContractId] = useState<string>(searchParams.get("contractId") || "");

  const [templateId, setTemplateId] = useState<string>(() => searchParams.get("templateId") || "");
  const [priority, setPriority] = useState<ProjectPriority>("MEDIUM");
  const [dateMode, setDateMode] = useState<"CUSTOM" | "MONTH">("CUSTOM");
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    (searchParams.get("startDate") || new Date().toISOString()).slice(0, 7)
  );
  const [startDate, setStartDate] = useState<string>(() => searchParams.get("startDate") || new Date().toISOString().substring(0, 10));
  const [dueDate, setDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().substring(0, 10);
  });
  const [estimatedHours, setEstimatedHours] = useState<number>(20);
  const [estimatedBudget, setEstimatedBudget] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");

  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [contracts, setContracts] = useState<Array<{ id: string; contractNumber: string; clientName: string }>>([]);
  const [templates, setTemplates] = useState<ProjectTemplateRecord[]>([]);
  const [templateDetail, setTemplateDetail] = useState<{
    stages: Array<{
      id: string;
      name: string;
      orderIndex: number;
      minDays: number;
      maxDays: number;
      tasks: Array<{
        id: string;
        title: string;
        description: string | null;
        relativeDueDays: number;
        estimatedHours: number;
      }>;
    }>;
  } | null>(null);

  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [planSocialMedia, setPlanSocialMedia] = useState(false);
  const [socialMediaSchedule, setSocialMediaSchedule] = useState<SocialMediaSchedule>({ postsPerMonth: 12, weekdays: [1, 3, 5] });

  // Resolução imediata do Cliente e Contratos passados por query param
  useEffect(() => {
    if (initialClientId) {
      setClientId(initialClientId);
      fetch(`/api/clients/${initialClientId}`)
        .then((r) => r.json())
        .then((client) => {
          if (client && client.id) {
            const formatted = {
              id: client.id,
              name: client.id === INTERNAL_COMPANY_ID
                ? "Otimizza Growth (Empresa Interna / Própria)"
                : `${client.name}${client.tradeName ? ` (${client.tradeName})` : ""}`,
            };
            setClients((prev) => {
              if (prev.some((c) => c.id === client.id)) return prev;
              return [formatted, ...prev];
            });
            setName((prev) => (prev ? prev : (client.id === INTERNAL_COMPANY_ID ? "" : `Projeto Operacional - ${client.tradeName || client.name}`)));
          }
        })
        .catch(() => {});

      // Carrega contratos deste cliente
      if (initialClientId !== INTERNAL_COMPANY_ID) {
        fetch(`/api/clients/${initialClientId}/contracts`)
          .then((r) => r.json())
          .then((data) => {
            const list = Array.isArray(data) ? data : data.contracts || [];
            if (list.length > 0) {
              setContracts(
                list.map((co: { id: string; contractNumber?: string; contract_number?: string; description?: string }) => ({
                  id: co.id,
                  contractNumber: co.contractNumber || co.contract_number || "Contrato",
                  clientName: co.description || "",
                }))
              );
            }
          })
          .catch(() => {});
      }
    }
  }, [initialClientId]);

  useEffect(() => {
    // Carregar clientes (inclui a Otimizza como empresa interna)
    fetch("/api/clients?limit=200&includeInternal=true")
      .then((res) => res.json())
      .then(async (json) => {
        const clientList = Array.isArray(json) ? json : json.clients || (json.success && json.data) || [];
        
        // Garante formatação especial para Otimizza Growth e posiciona no topo
        const otimizzaIndex = clientList.findIndex((c: { id: string }) => c.id === INTERNAL_COMPANY_ID);
        if (otimizzaIndex > -1) {
          const [otimizzaItem] = clientList.splice(otimizzaIndex, 1);
          clientList.unshift({
            ...otimizzaItem,
            name: "Otimizza Growth (Empresa Interna / Própria)",
          });
        } else {
          try {
            const single = await fetch(`/api/clients/${INTERNAL_COMPANY_ID}`).then((r) => r.json());
            if (single && single.id) {
              clientList.unshift({
                ...single,
                name: "Otimizza Growth (Empresa Interna / Própria)",
              });
            }
          } catch {}
        }

        if (initialClientId && !clientList.some((c: { id: string }) => c.id === initialClientId)) {
          try {
            const single = await fetch(`/api/clients/${initialClientId}`).then((r) => r.json());
            if (single && single.id) clientList.push(single);
          } catch {}
        }
        setClients(clientList);
        if (initialClientId) {
          setClientId(initialClientId);
        }
      })
      .catch((err) => console.error(err));

    // Carregar templates
    fetch("/api/projects/templates")
      .then((res) => res.json())
      .then((json) => {
        const tmpls = (json.success && json.data) || json.data || (Array.isArray(json) ? json : []);
        setTemplates(tmpls);
      })
      .catch((err) => console.error(err));
  }, [initialClientId]);

  // Carregar contratos filtrados exclusivamente pelo cliente selecionado
  useEffect(() => {
    if (!clientId) {
      setContracts([]);
      setContractId("");
      return;
    }

    fetch(`/api/contracts?clientId=${clientId}&status=ACTIVE`)
      .then((res) => res.json())
      .then((json) => {
        const list = Array.isArray(json) ? json : json.contracts || (json.success && json.data) || [];
        const formatted = list.map((co: { id: string; contractNumber?: string; contract_number?: string; clientTradeName?: string; clientName?: string; description?: string }) => ({
          id: co.id,
          contractNumber: co.contractNumber || co.contract_number || "Contrato",
          clientName: co.clientTradeName || co.clientName || co.description || "",
        }));
        setContracts(formatted);
        setContractId((prev) => (formatted.some((c: { id: string }) => c.id === prev) ? prev : ""));
      })
      .catch((err) => {
        console.error("Erro ao carregar contratos do cliente:", err);
        setContracts([]);
        setContractId("");
      });
  }, [clientId]);

  const loadTemplateDetail = async (tmplId: string) => {
    if (!tmplId) {
      setTemplateDetail(null);
      return;
    }
    try {
      const res = await fetch(`/api/projects/templates/${tmplId}`);
      const json = await res.json();
      if (json.success) {
        setTemplateDetail(json.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (templateId) {
      loadTemplateDetail(templateId);
    }
  }, [templateId]);

  const handleTemplateChange = (tmplId: string) => {
    setTemplateId(tmplId);
    if (!tmplId) {
      setTemplateDetail(null);
      return;
    }

    loadTemplateDetail(tmplId);

    const tmpl = templates.find((t) => t.id === tmplId);
    if (tmpl) {
      const isSocial = isEditorialTemplate(tmpl.code, tmpl.name);
      if (!descriptionManuallyEdited) setDescription(tmpl.description || "");
      if (tmpl.estimatedHours > 0) setEstimatedHours(tmpl.estimatedHours);

      if (dateMode !== "MONTH") {
        const d = new Date(startDate);
        d.setDate(d.getDate() + (tmpl.estimatedDays || 30));
        setDueDate(d.toISOString().substring(0, 10));
      }
      void isSocial;
    }
  };

  const isSocialMediaTemplate = useMemo(() => {
    if (!templateId) return false;
    const tmpl = templates.find((t) => t.id === templateId);
    if (!tmpl) return false;
    return isEditorialTemplate(tmpl.code, tmpl.name);
  }, [templateId, templates]);

  useEffect(() => {
    setPlanSocialMedia(isSocialMediaTemplate);
  }, [isSocialMediaTemplate]);

  useEffect(() => {
    if (nameManuallyEdited) return;
    const selectedClient = clients.find((c) => c.id === clientId);
    const rawName = selectedClient?.name || "";
    const shortClientName =
      clientId === INTERNAL_COMPANY_ID
        ? "Otimizza Growth"
        : rawName.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const selectedTemplate = templates.find((t) => t.id === templateId);
    setName(
      buildAutoProjectName({
        isSocialMedia: isSocialMediaTemplate,
        templateName: selectedTemplate?.name,
        clientName: shortClientName,
        dateMode,
        selectedMonth,
        startDate,
        dueDate,
      }),
    );
  }, [isSocialMediaTemplate, templateId, templates, nameManuallyEdited, clients, clientId, dateMode, selectedMonth, startDate, dueDate]);

  const calculateDate = (baseDateStr: string, daysToAdd: number) => {
    if (!baseDateStr) return "-";
    const d = new Date(baseDateStr + "T12:00:00");
    d.setDate(d.getDate() + (daysToAdd || 0));
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSocialMediaTemplate && planSocialMedia && !socialMediaSchedule.weekdays.length) {
      setError("Selecione pelo menos um dia de publicação.");
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const payload = {
        name,
        description: description || null,
        projectType,
        clientId: (projectType === "INTERNAL" ? (clientId || INTERNAL_COMPANY_ID) : clientId) || null,
        socialMediaSchedule: isSocialMediaTemplate && planSocialMedia ? socialMediaSchedule : undefined,
        contractId: contractId || null,
        useServiceOnboarding: searchParams.get("onboarding") === "1" && !templateId,
        templateId: templateId || null,
        priority,
        startDate,
        dueDate,
        estimatedHours: Number(estimatedHours) || 0,
        estimatedBudget: Number(estimatedBudget) || 0,
        notes: notes || null,
        status: "PLANNED",
      };

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao cadastrar projeto");
      }

      router.push(`/projects/${json.data.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro desconhecido ao salvar projeto.");
      setSaving(false);
    }
  };

  return (
    <>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/projects"
              className="p-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-6 h-6 text-zinc-800" />
                Novo Projeto
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Cadastre um projeto avulso, recorrente por contrato ou interno.
              </p>
            </div>
          </div>
        </div>

        {/* Mensagem de Erro */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 flex items-center gap-3 text-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
          {/* Tipo de Projeto e Modelo */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Tipo do Projeto *
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(
                  [
                    {
                      key: "STANDALONE",
                      label: "Projeto Avulso",
                      desc: "Entrega específica",
                      icon: Briefcase,
                      active: !isOnboardingMode && projectType === "STANDALONE",
                      onSelect: () => {
                        setIsOnboardingMode(false);
                        setProjectType("STANDALONE");
                        if (isOnboardingTemplate(templates.find(t => t.id === templateId)?.code)) handleTemplateChange("");
                      },
                    },
                    {
                      key: "RECURRING",
                      label: "Projeto Recorrente",
                      desc: "Operação mensal",
                      icon: Repeat,
                      active: !isOnboardingMode && projectType === "RECURRING",
                      onSelect: () => {
                        setIsOnboardingMode(false);
                        setProjectType("RECURRING");
                        if (isOnboardingTemplate(templates.find(t => t.id === templateId)?.code)) handleTemplateChange("");
                      },
                    },
                    {
                      key: "ONBOARDING",
                      label: "Onboarding",
                      desc: "Implantação inicial",
                      icon: Rocket,
                      active: isOnboardingMode,
                      onSelect: () => {
                        setIsOnboardingMode(true);
                        setProjectType("STANDALONE");
                        const currCode = templates.find(t => t.id === templateId)?.code;
                        if (currCode && !isOnboardingTemplate(currCode)) handleTemplateChange("");
                      },
                    },
                    {
                      key: "INTERNAL",
                      label: "Projeto Interno",
                      desc: "Uso interno Otimizza",
                      icon: Building,
                      active: !isOnboardingMode && projectType === "INTERNAL",
                      onSelect: () => {
                        setIsOnboardingMode(false);
                        setProjectType("INTERNAL");
                        setClientId(INTERNAL_COMPANY_ID);
                        setContractId("");
                        if (isOnboardingTemplate(templates.find(t => t.id === templateId)?.code)) handleTemplateChange("");
                      },
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const disabled = searchParams.get("onboarding") === "1" && item.key !== "ONBOARDING";
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={disabled}
                      onClick={item.onSelect}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        item.active
                          ? "border-zinc-900 bg-zinc-900 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50/60 text-slate-800 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <div
                        className={`rounded-lg p-1.5 shrink-0 ${
                          item.active ? "bg-white/15 text-white" : "bg-white border border-slate-200 text-slate-600"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs font-bold leading-tight">{item.label}</span>
                        <span
                          className={`block text-[11px] mt-0.5 leading-tight ${
                            item.active ? "text-zinc-300" : "text-slate-500"
                          }`}
                        >
                          {item.desc}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-zinc-800" />
                {isOnboardingMode ? "Modelo de Onboarding" : "Serviço / Modelo do Projeto (Opcional)"}
              </label>
              <select
                value={templateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                <option value="">
                  {isOnboardingMode
                    ? "Selecione o Onboarding (Web, Social Media ou Tráfego Pago)..."
                    : "Nenhum (Começar com etapas padrão)"}
                </option>
                {templates
                  .filter((t) =>
                    isOnboardingMode
                      ? ["ONB-WEBSITE", "ONB-SOCIAL", "ONB-TRAFEGO"].includes(t.code) || t.id === templateId
                      : !isOnboardingTemplate(t.code),
                  )
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.estimatedHours}h - {t.estimatedDays} dias)
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Prévia Dinâmica das Fases com Datas Sugeridas */}
          {templateDetail && templateDetail.stages && templateDetail.stages.length > 0 && (
            <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-zinc-500" strokeWidth={1.5} />
                  <span className="text-xs font-medium text-zinc-900">
                    Fases do modelo com datas sugeridas (Início em {calculateDate(startDate, 0)})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {isSocialMediaTemplate && (
                    <span className="text-[11px] font-medium text-zinc-700 bg-zinc-50 px-2 py-0.5 rounded border border-zinc-200 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-zinc-500" strokeWidth={1.5} />
                      Modelo de Social Media
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-zinc-500 bg-zinc-50 px-2 py-0.5 rounded border border-zinc-200">
                    {templateDetail.stages.length} {templateDetail.stages.length === 1 ? "fase estruturada" : "fases estruturadas"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {templateDetail.stages.map((stage, idx) => {
                  const stageStart = calculateDate(startDate, stage.minDays > 0 ? stage.minDays - 1 : 0);
                  const stageEnd = calculateDate(startDate, stage.maxDays || 5);

                  return (
                    <div
                      key={stage.id}
                      className="bg-zinc-50/70 p-3 rounded-lg border border-zinc-200/80 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="w-5 h-5 rounded-full bg-zinc-900 text-white font-mono text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-700 bg-white px-1.5 py-0.2 rounded border border-zinc-200">
                          {stageStart} ~ {stageEnd}
                        </span>
                      </div>
                      <h4 className="font-medium text-xs text-zinc-900">{stage.name}</h4>
                      <p className="text-[11px] text-zinc-500">
                        {stage.tasks?.length || 0} tarefas programadas
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Se for template de Social Media: Planejador de Grade Integrado dentro do Modelo */}
              {isSocialMediaTemplate && (
                <div className="pt-3 border-t border-zinc-100 space-y-3">
                  <div className="flex items-center justify-between bg-zinc-50 p-2.5 rounded-lg border border-zinc-200">
                    <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planSocialMedia}
                        onChange={(e) => setPlanSocialMedia(e.target.checked)}
                        className="w-4 h-4 rounded text-zinc-900 focus:ring-zinc-400 border-zinc-300"
                      />
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.5} />
                        Planejar conteúdo de Social Media vinculado a este projeto
                      </span>
                    </label>
                    <span className={`text-[10px] px-2 py-0.2 rounded font-medium border ${
                      planSocialMedia 
                        ? "bg-zinc-900 text-white border-zinc-900" 
                        : "bg-white text-zinc-500 border-zinc-200"
                    }`}>
                      {planSocialMedia ? "Ativo" : "Desativado"}
                    </span>
                  </div>

                  {planSocialMedia && (
                    <div className="space-y-3 bg-white p-3.5 rounded-lg border border-zinc-200">
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        Defina a quantidade de posts e marque as datas no calendário para vincular a grade de publicações a este projeto.
                      </p>
                      <SocialMediaScheduleFields
                        value={socialMediaSchedule}
                        onChange={setSocialMediaSchedule}
                        baseDate={startDate}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Nome e Descrição */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome do Projeto *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setNameManuallyEdited(true);
                setName(e.target.value);
              }}
              placeholder="Ex: Social Media - Dezembro#26 - Studio TRG"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Descrição e Escopo
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescriptionManuallyEdited(true);
                setDescription(e.target.value);
              }}
              placeholder="Descreva o escopo da entrega, objetivos e alinhamentos..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
            />
          </div>

          {/* Vínculo com Cliente e Contrato */}
          {projectType === "INTERNAL" ? (
            <div className="bg-emerald-50 border border-emerald-200/90 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
                  <Building className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-emerald-950 text-sm">Projeto Interno Otimizza</span>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    Este projeto pertence às demandas e operações da própria agência (Otimizza Growth), sem cobrança de cliente externo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProjectType("STANDALONE")}
                className="text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 underline shrink-0 text-left cursor-pointer"
              >
                Vincular a cliente externo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 items-start">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cliente Vinculado *
                </label>
                <SearchableSelect
                  options={clients.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                  value={clientId}
                  onChange={(val) => setClientId(val)}
                  placeholder="Selecione ou digite para buscar o cliente..."
                  searchPlaceholder="Buscar cliente por nome..."
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contrato / Assinatura (Opcional)
                </label>
                <select
                  value={contractId}
                  disabled={!clientId || clientId === INTERNAL_COMPANY_ID}
                  onChange={(e) => setContractId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-zinc-300 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {!clientId ? (
                    <option value="">Selecione um cliente primeiro...</option>
                  ) : clientId === INTERNAL_COMPANY_ID ? (
                    <option value="">Sem contrato (Operação Interna da Agência)</option>
                  ) : contracts.length === 0 ? (
                    <option value="">Nenhum contrato ativo encontrado para este cliente</option>
                  ) : (
                    <>
                      <option value="">Sem contrato vinculado</option>
                      {contracts.map((co) => (
                        <option key={co.id} value={co.id}>
                          {co.contractNumber} {co.clientName ? `- ${co.clientName}` : ""}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>
          )}

          {/* Datas, Prioridade e Estimativas */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Período do Projeto</span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setDateMode("CUSTOM")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                    dateMode === "CUSTOM"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Período customizado
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDateMode("MONTH");
                    const ym = selectedMonth || startDate.slice(0, 7);
                    const [yr, mo] = ym.split("-").map(Number);
                    if (yr && mo) {
                      const firstDay = `${yr}-${String(mo).padStart(2, "0")}-01`;
                      const lastDayNum = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
                      const lastDay = `${yr}-${String(mo).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`;
                      setSelectedMonth(ym);
                      setStartDate(firstDay);
                      setDueDate(lastDay);
                    }
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                    dateMode === "MONTH"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Mês específico
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {dateMode === "MONTH" ? (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mês de Referência *
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="month"
                      required
                      value={selectedMonth}
                      onChange={(e) => {
                        const ym = e.target.value;
                        setSelectedMonth(ym);
                        const [yr, mo] = ym.split("-").map(Number);
                        if (yr && mo) {
                          const firstDay = `${yr}-${String(mo).padStart(2, "0")}-01`;
                          const lastDayNum = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
                          const lastDay = `${yr}-${String(mo).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`;
                          setStartDate(firstDay);
                          setDueDate(lastDay);
                        }
                      }}
                      className="flex-1 min-w-[160px] px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
                    />
                    <span className="text-xs text-slate-500 tabular-nums">
                      {startDate.split("-").reverse().join("/")} a {dueDate.split("-").reverse().join("/")}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Data Inicial *
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Previsão de Término *
                    </label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
                    />
                  </div>
                </>
              )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ProjectPriority)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                <option value="LOW">Baixa</option>
                <option value="MEDIUM">Média</option>
                <option value="HIGH">Alta</option>
                <option value="URGENT">Urgente</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Horas Estimadas
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-300"
              />
            </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Link
              href="/projects"
              className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 bg-zinc-950 text-white rounded-lg text-sm font-semibold hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? "Criando Projeto..." : "Criar Projeto"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

export default function NewProjectPage() {
  return (
    <Suspense
      fallback={
        <>
          <div className="p-12 text-center text-xs text-zinc-400">Carregando formulário...</div>
        </>
      }
    >
      <NewProjectFormContent />
    </Suspense>
  );
}

