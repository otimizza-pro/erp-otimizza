"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

import { ServiceCategory } from "@/modules/catalog/types";
import {
  Settings,
  FolderTree,
  Tag,
  DollarSign,
  Building2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Save,
  Sparkles,
  Layers,
  ArrowRight,
  Database,
  Server,
  Globe,
  Activity,
  ShieldCheck,
  Check,
} from "lucide-react";

export type SettingsTab = "company" | "integrations" | "preferences" | "categories" | "tags" | "financial";

function parseSettingsTab(tabParam: string | null): SettingsTab {
  if (!tabParam || tabParam === "company" || tabParam === "agency") return "company";
  if (tabParam === "integrations") return "integrations";
  if (tabParam === "preferences") return "preferences";
  if (tabParam === "categories") return "categories";
  if (tabParam === "tags") return "tags";
  if (tabParam === "financial") return "financial";
  return "company";
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("tab");
      return parseSettingsTab(p);
    }
    return "company";
  });

  // Sincronizar aba com a URL (inclusive para voltar/avançar no histórico)
  useEffect(() => {
    const syncFromUrl = () => {
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const tabParam = urlParams.get("tab");
        setActiveTab(parseSettingsTab(tabParam));
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const switchTab = (newTab: SettingsTab) => {
    setActiveTab(newTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (newTab === "company") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", newTab);
      }
      window.history.pushState(null, "", url.toString());
      window.dispatchEvent(new Event("popstate"));
    }
  };

  // Service categories
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [savingCat, setSavingCat] = useState(false);
  const [catFeedback, setCatFeedback] = useState<string | null>(null);

  // Marketing Tags
  const defaultMarketingTags = [
    { id: "1", name: "Contrato Recorrente (Retainer)", color: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    { id: "2", name: "Gestão de Tráfego", color: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    { id: "3", name: "Social Media & Criação", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    { id: "4", name: "E-commerce / Vendas", color: "bg-amber-50 text-amber-700 border-amber-200" },
    { id: "5", name: "Infoproduto / Lançamentos", color: "bg-rose-50 text-rose-700 border-rose-200" },
    { id: "6", name: "Negócio Local", color: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    { id: "7", name: "Hospedagem & Domínio Ativo", color: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    { id: "8", name: "Cliente VIP / Alta Prioridade", color: "bg-amber-100 text-amber-900 border-amber-300" },
  ];

  const [tags, setTags] = useState<{ id: string; name: string; color: string }[]>(defaultMarketingTags);
  const [newTagName, setNewTagName] = useState("");

  // Agency info
  const [agencyName, setAgencyName] = useState("Otimizza Soluções");
  const [agencySlogan, setAgencySlogan] = useState("Data & Growth • Agência de Marketing Digital e Performance");
  const [agencyEmail, setAgencyEmail] = useState("otimizzapro@gmail.com");
  const [agencyCurrency, setAgencyCurrency] = useState("BRL");
  const [savedAgencyMsg, setSavedAgencyMsg] = useState(false);
  const [savingAgency, setSavingAgency] = useState(false);

  // AI Models (OpenRouter overrides persisted in erp_settings)
  type AiModelsForm = {
    strategyModel: string;
    contentModel: string;
    adsModel: string;
    webModel: string;
    autoRouterModel: string;
    teamA: [string, string, string, string];
    teamB: [string, string, string, string];
  };
  const emptyAiForm: AiModelsForm = {
    strategyModel: "",
    contentModel: "",
    adsModel: "",
    webModel: "",
    autoRouterModel: "",
    teamA: ["", "", "", ""],
    teamB: ["", "", "", ""],
  };
  const [aiModels, setAiModels] = useState<AiModelsForm>(emptyAiForm);
  const [aiModelDefaults, setAiModelDefaults] = useState<AiModelsForm>(emptyAiForm);
  const [savingAiModels, setSavingAiModels] = useState(false);
  const [savedAiModelsMsg, setSavedAiModelsMsg] = useState(false);
  const [aiModelsError, setAiModelsError] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<{
    status: string;
    databaseStatus: string;
    latencyMs: number | null;
  } | null>(null);

  const loadCategories = async () => {
    setLoadingCats(true);
    try {
      const res = await fetch("/api/services?type=categories");
      const data = await res.json();
      setCategories(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingCats(false);
    }
  };

  useEffect(() => {
    loadCategories();
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.agency) {
          setAgencyName(data.agency.name || "Otimizza Soluções");
          setAgencySlogan(data.agency.slogan || "");
          setAgencyEmail(data.agency.email || "");
          setAgencyCurrency(data.agency.currency || "BRL");
        }
        if (Array.isArray(data.tags) && data.tags.length > 0) {
          setTags(data.tags);
        }
        if (data.aiModels) {
          setAiModels({
            strategyModel: data.aiModels.strategyModel || "",
            contentModel: data.aiModels.contentModel || "",
            adsModel: data.aiModels.adsModel || "",
            webModel: data.aiModels.webModel || "",
            autoRouterModel: data.aiModels.autoRouterModel || "",
            teamA: Array.isArray(data.aiModels.teamA) && data.aiModels.teamA.length === 4 ? data.aiModels.teamA : ["", "", "", ""],
            teamB: Array.isArray(data.aiModels.teamB) && data.aiModels.teamB.length === 4 ? data.aiModels.teamB : ["", "", "", ""],
          });
        }
        if (data.aiModelDefaults) {
          setAiModelDefaults(data.aiModelDefaults);
        }
      })
      .catch(() => {});
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setHealthStatus({
          status: data.status || "healthy",
          databaseStatus: data.services?.database?.status || "connected",
          latencyMs: data.services?.database?.latencyMs ?? null,
        });
      })
      .catch(() => {});
  }, []);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCat(true);
    setCatFeedback(null);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CATEGORY",
          name: newCatName.trim(),
          description: newCatDesc.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar categoria.");

      setNewCatName("");
      setNewCatDesc("");
      setCatFeedback("Categoria cadastrada com sucesso.");
      loadCategories();
      setTimeout(() => setCatFeedback(null), 4000);
    } catch (err: unknown) {
      setCatFeedback(err instanceof Error ? err.message : "Erro ao cadastrar categoria.");
    } finally {
      setSavingCat(false);
    }
  };

  const persistTags = async (updated: { id: string; name: string; color: string }[]) => {
    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: updated }),
      });
    } catch {}
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const colors = [
      "bg-zinc-100 text-zinc-700 border-zinc-200",
      "bg-emerald-50 text-emerald-700 border-emerald-200",
      "bg-amber-50 text-amber-700 border-amber-200",
      "bg-rose-50 text-rose-700 border-rose-200",
    ];
    const randomColor = colors[tags.length % colors.length];
    const newTag = {
      id: String(Date.now()),
      name: newTagName.trim(),
      color: randomColor,
    };
    const updated = [...tags, newTag];
    setTags(updated);
    setNewTagName("");
    void persistTags(updated);
  };

  const handleRemoveTag = (id: string) => {
    const updated = tags.filter((t) => t.id !== id);
    setTags(updated);
    void persistTags(updated);
  };

  const handleSaveAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAgency(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agency: {
            name: agencyName.trim() || "Otimizza",
            slogan: agencySlogan.trim(),
            email: agencyEmail.trim(),
            currency: agencyCurrency.trim() || "BRL",
          },
        }),
      });
      if (!res.ok) throw new Error("Falha ao salvar dados da agência");
      setSavedAgencyMsg(true);
      setTimeout(() => setSavedAgencyMsg(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSavingAgency(false);
    }
  };

  const handleSaveAiModels = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAiModels(true);
    setAiModelsError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiModels }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Falha ao salvar modelos de IA.");
      setSavedAiModelsMsg(true);
      setTimeout(() => setSavedAiModelsMsg(false), 3500);
    } catch (err) {
      setAiModelsError(err instanceof Error ? err.message : "Erro ao salvar modelos de IA.");
    } finally {
      setSavingAiModels(false);
    }
  };

  return (
    <>
      <div className="space-y-6 max-w-5xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Administração & Parâmetros
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 flex items-center gap-2">
              <Settings className="w-6 h-6 text-zinc-900" />
              Configurações do Sistema
            </h1>
            <p className="text-xs text-zinc-500">
              Personalize categorias, tags, parâmetros de marketing e dados da Otimizza
            </p>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center gap-2 p-1 bg-zinc-100 rounded-2xl w-full">
          <Link href="/crm/pipelines" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Configurar Funis & Etapas</Link>
          <Link href="/projects/templates" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Onboarding e Templates</Link>
          <Link href="/services" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Serviços</Link>
          <Link href="/financial/accounts" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Contas financeiras</Link>
          <Link href="/suppliers" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Fornecedores</Link>
          <Link href="/informacoes-otimizza" className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-white hover:text-zinc-950 transition">Manuais da Otimizza</Link>
          <button
            type="button"
            onClick={() => switchTab("company")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "company"
                ? "bg-white text-zinc-950 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Dados da Empresa
          </button>

          <button
            type="button"
            onClick={() => switchTab("integrations")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "integrations"
                ? "bg-white text-zinc-950 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Integrações
          </button>

          <button
            type="button"
            onClick={() => switchTab("preferences")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "preferences"
                ? "bg-white text-zinc-950 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Preferências
          </button>

          <button
            type="button"
            onClick={() => switchTab("categories")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "categories"
                ? "bg-white text-zinc-950 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            Categorias de Serviços ({categories.length})
          </button>

          <button
            type="button"
            onClick={() => switchTab("financial")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "financial"
                ? "bg-white text-zinc-950 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            Plano Financeiro
          </button>
        </div>

        {/* TAB 1: CATEGORIAS DE SERVIÇOS */}
        {activeTab === "categories" && (
          <div className="space-y-6">
            {/* Quick Add Form */}
            <form
              onSubmit={handleCreateCategory}
              className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Cadastrar Nova Categoria de Serviços
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Agrupe entregáveis como Tráfego, Social Media, Domínios, Hospedagem e Produção
                  </p>
                </div>
                <Link
                  href="/services/categories"
                  className="text-xs font-semibold text-zinc-900 hover:underline flex items-center gap-1"
                >
                  Gerenciamento Completo <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {catFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{catFeedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">Nome da Categoria *</label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Ex: Gestão de Tráfego Pago"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label className="block font-medium text-zinc-700 mb-1">Descrição</label>
                  <input
                    type="text"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Ex: Meta Ads, Google Ads e mídia de performance"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingCat || !newCatName.trim()}
                    className="w-full py-2 px-4 rounded-xl bg-zinc-950 text-white font-semibold hover:bg-zinc-800 transition shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {savingCat ? "Salvando..." : "Adicionar Categoria"}
                  </button>
                </div>
              </div>
            </form>

            {/* List of Categories */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Categorias Ativas da Agência ({categories.length})
                </h3>
                <Link
                  href="/services/categories"
                  className="px-3 py-1.5 rounded-full border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition"
                >
                  Editar / Excluir Categorias
                </Link>
              </div>

              {loadingCats ? (
                <div className="py-8 text-center text-xs text-zinc-400">Carregando categorias...</div>
              ) : categories.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-400">Nenhuma categoria cadastrada.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {categories.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl border border-zinc-100 bg-zinc-50/50 hover:bg-zinc-50 transition flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-zinc-900 text-xs">{c.name}</div>
                        {c.description && (
                          <div className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                            {c.description}
                          </div>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        {c.status === "ACTIVE" ? "ATIVA" : "ARQUIVADA"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TAGS E MARCADORES */}
        {activeTab === "tags" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddTag}
              className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Nova Tag da Agência</h2>
                <p className="text-xs text-zinc-500">
                  Crie etiquetas para categorizar rapidamente clientes, contratos, nichos e projetos
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs max-w-lg">
                <input
                  type="text"
                  required
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="Ex: Nicho Imobiliário, Tráfego Pago, Lead Quente..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-zinc-950 text-white font-semibold hover:bg-zinc-800 transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar Tag
                </button>
              </div>
            </form>

            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4">
              <h3 className="text-sm font-semibold text-zinc-900">
                Tags Disponíveis no Sistema ({tags.length})
              </h3>
              <p className="text-xs text-zinc-500">
                Marcadores padrão prontos para utilização nos cadastros de clientes e fornecedores
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {tags.map((t) => (
                  <span
                    key={t.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${t.color}`}
                  >
                    <span>{t.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t.id)}
                      className="opacity-60 hover:opacity-100 cursor-pointer ml-1"
                      title="Excluir tag"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PLANO FINANCEIRO */}
        {activeTab === "financial" && (
          <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Plano de Contas Financeiro</h2>
              <p className="text-xs text-zinc-500">
                Estrutura de apropriação gerencial de receitas e despesas por competência
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <span className="font-semibold text-emerald-800 uppercase tracking-wider text-[10px]">
                  Categorias de Receita
                </span>
                <ul className="space-y-1.5 text-zinc-700">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Mensalidade de Retainer / Recorrência
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Setup & Implementação de Funis
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Taxa de Sucesso / Performance de Vendas
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Projetos Avulsos (Sites, Criativos, Vídeos)
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-2">
                <span className="font-semibold text-rose-800 uppercase tracking-wider text-[10px]">
                  Categorias de Custo e Despesa
                </span>
                <ul className="space-y-1.5 text-zinc-700">
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    Serviços de Terceiros / Freelancers Vinculados
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    Ferramentas de Marketing & SaaS (CRMs, Automações)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    Infraestrutura, Hospedagem e Domínios
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    Despesas Operacionais e Administrativas
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/financial/accounts"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition"
              >
                Gerenciar Contas Bancárias & Tesouraria
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* TAB 4: DADOS DA EMPRESA */}
        {activeTab === "company" && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveAgency}
              className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Dados da Empresa & Agência</h2>
                <p className="text-xs text-zinc-500">
                  Informações da Otimizza exibidas em propostas, contratos e relatórios
                </p>
              </div>

              {savedAgencyMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Configurações salvas com sucesso!</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">Nome Fantasia / Razão Social</label>
                  <input
                    type="text"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label className="block font-medium text-zinc-700 mb-1">E-mail Principal de Contato</label>
                  <input
                    type="email"
                    value={agencyEmail}
                    onChange={(e) => setAgencyEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-medium text-zinc-700 mb-1">Slogan / Posicionamento</label>
                  <input
                    type="text"
                    value={agencySlogan}
                    onChange={(e) => setAgencySlogan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  />
                </div>

                <div>
                  <label className="block font-medium text-zinc-700 mb-1">Moeda Padrão</label>
                  <select
                    value={agencyCurrency}
                    onChange={(e) => setAgencyCurrency(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                  >
                    <option value="BRL (R$)">Real Brasileiro - R$ (BRL)</option>
                    <option value="USD ($)">Dólar Americano - $ (USD)</option>
                    <option value="EUR (€)">Euro - € (EUR)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 text-white font-semibold hover:bg-zinc-800 transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Salvar Dados da Empresa
                  </button>
                </div>
              </div>
            </form>

            {/* Diagnóstico de Infraestrutura & Banco */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600" />
                    Diagnóstico de Infraestrutura & Banco de Dados
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Status operacional do banco de dados relacional e serviços conectados
                  </p>
                </div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
                  healthStatus?.status === "degraded"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                  <span className={`w-2 h-2 rounded-full ${healthStatus?.status === "degraded" ? "bg-rose-500" : "bg-emerald-500"}`} />
                  {healthStatus
                    ? `${healthStatus.databaseStatus === "connected" ? "Conexão Operacional" : "Degradado"}${healthStatus.latencyMs !== null ? ` (${healthStatus.latencyMs}ms)` : ""}`
                    : "Verificando conexão"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 space-y-1">
                  <span className="text-[11px] font-medium text-zinc-500 block">Motor de Banco</span>
                  <p className="font-semibold text-zinc-900">PostgreSQL 16</p>
                  <span className="text-[11px] text-zinc-500">Supabase Managed Database</span>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 space-y-1">
                  <span className="text-[11px] font-medium text-zinc-500 block">Conexão & Pool</span>
                  <p className="font-semibold text-emerald-700 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} /> Pooler Ativo & RLS
                  </p>
                  <span className="text-[11px] text-zinc-500">pgBouncer com transação isolada</span>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 space-y-1">
                  <span className="text-[11px] font-medium text-zinc-500 block">Deploy de Produção</span>
                  <p className="font-semibold text-zinc-900">Vercel Edge & Serverless</p>
                  <span className="text-[11px] text-zinc-500">Região gru1 (São Paulo, Brasil)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: INTEGRAÇÕES */}
        {activeTab === "integrations" && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-zinc-700" strokeWidth={1.5} />
                  Integrações do Sistema
                </h2>
                <p className="text-xs text-zinc-500">
                  Serviços externos, gateways financeiros e pipelines conectados ao ERP
                </p>
              </div>

              <div className="divide-y divide-zinc-100 text-xs">
                {/* Supabase */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900">Supabase PostgreSQL</h3>
                      <p className="text-zinc-500 text-[11px]">Banco relacional, autenticação e Row-Level Security</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check className="w-3.5 h-3.5" /> Conectado
                  </span>
                </div>

                {/* Vercel */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-zinc-100 text-zinc-800 border border-zinc-200">
                      <Server className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900">Vercel Edge Network</h3>
                      <p className="text-zinc-500 text-[11px]">Deploy contínuo branch main • erp-otimizza-pearl.vercel.app</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check className="w-3.5 h-3.5" /> Ativo
                  </span>
                </div>

                {/* Gateway Asaas */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                      <DollarSign className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900">Gateway de Cobrança (PIX / Boleto)</h3>
                      <p className="text-zinc-500 text-[11px]">Emissão automatizada de cobranças e conciliação de recebíveis</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Pronto para sincronização
                  </span>
                </div>

                {/* GitHub */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-zinc-100 text-zinc-700 border border-zinc-200">
                      <Activity className="w-4 h-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900">Repositório GitHub (otimizza-pro/erp-otimizza)</h3>
                      <p className="text-zinc-500 text-[11px]">Controle de versão, CI/CD e auditoria de código</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} /> Sincronizado
                  </span>
                </div>
              </div>
            </div>

            {/* Modelos de IA (OpenRouter) */}
            <form onSubmit={handleSaveAiModels} className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600" strokeWidth={1.5} />
                    Modelos de IA (OpenRouter)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Defina qual slug do OpenRouter usar em cada função e nos Times A/B. Campos em branco herdam automaticamente o valor do <code className="text-[11px] bg-zinc-100 px-1 py-0.5 rounded">.env</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAiModels(emptyAiForm)}
                  className="text-xs font-medium text-zinc-600 hover:text-zinc-900 border border-zinc-200 hover:border-zinc-300 px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0"
                >
                  Limpar (usar .env)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {[
                  { key: "strategyModel", label: "Estratégia (Brainstorm, Foco, Lapidação, Calendário, DNA)", placeholder: aiModelDefaults.strategyModel },
                  { key: "contentModel", label: "Conteúdo Final (Estúdio, Roteiros, Legendas)", placeholder: aiModelDefaults.contentModel },
                  { key: "adsModel", label: "Tráfego Pago (Meta Ads / Google Ads)", placeholder: aiModelDefaults.adsModel },
                  { key: "webModel", label: "Presença Digital / Web (Sites, SEO, GA4/GTM)", placeholder: aiModelDefaults.webModel },
                  { key: "autoRouterModel", label: "Auto Router (Fallback final)", placeholder: aiModelDefaults.autoRouterModel },
                ].map((field) => {
                  const value = aiModels[field.key as keyof Omit<AiModelsForm, "teamA" | "teamB">];
                  return (
                    <div key={field.key} className="space-y-1">
                      <label className="font-semibold text-zinc-700 block">{field.label}</label>
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => setAiModels((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder={field.placeholder ? `Padrão (.env): ${field.placeholder}` : "Ex.: openai/gpt-6.2-sol"}
                        className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:border-zinc-900 focus:outline-none font-mono text-[11px]"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-zinc-100 text-xs">
                {(["A", "B"] as const).map((team) => {
                  const list = team === "A" ? aiModels.teamA : aiModels.teamB;
                  const defs = team === "A" ? aiModelDefaults.teamA : aiModelDefaults.teamB;
                  return (
                    <div key={team} className="space-y-2.5">
                      <h3 className="font-semibold text-zinc-900">
                        Time {team} — Headlines & Brainstorm (4 slots)
                      </h3>
                      {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className="space-y-1">
                          <label className="text-[11px] font-medium text-zinc-600 block">
                            Slot {idx + 1} (Time {team})
                          </label>
                          <input
                            type="text"
                            value={list[idx]}
                            onChange={(e) =>
                              setAiModels((prev) => {
                                const next = [...(team === "A" ? prev.teamA : prev.teamB)] as [string, string, string, string];
                                next[idx] = e.target.value;
                                return team === "A" ? { ...prev, teamA: next } : { ...prev, teamB: next };
                              })
                            }
                            placeholder={defs[idx] ? `Padrão: ${defs[idx]}` : `Slot ${idx + 1}`}
                            className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50/50 focus:bg-white focus:border-zinc-900 focus:outline-none font-mono text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div>
                  {savedAiModelsMsg && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> Modelos salvos e aplicados imediatamente!
                    </span>
                  )}
                  {aiModelsError && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600">
                      <AlertCircle className="w-4 h-4" /> {aiModelsError}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={savingAiModels}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingAiModels ? "Salvando..." : "Salvar Modelos de IA"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 6: PREFERÊNCIAS */}
        {activeTab === "preferences" && (
          <div className="space-y-6">
            {/* Tags e Marcadores */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-amber-600" />
                  Tags & Marcadores de Clientes e Projetos
                </h2>
                <p className="text-xs text-zinc-500">
                  Classifique clientes e contratos para segmentação e relatórios
                </p>
              </div>

              {/* Add tag form */}
              <form onSubmit={handleAddTag} className="flex gap-2 text-xs">
                <input
                  type="text"
                  placeholder="Nome do novo marcador..."
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-900"
                />
                <button
                  type="submit"
                  disabled={!newTagName.trim()}
                  className="px-4 py-2 rounded-xl bg-zinc-950 text-white font-semibold hover:bg-zinc-800 disabled:opacity-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar Tag
                </button>
              </form>

              {/* Tags grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-2">
                {tags.map((t) => (
                  <div
                    key={t.id}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between ${t.color}`}
                  >
                    <span>{t.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t.id)}
                      className="text-zinc-400 hover:text-rose-600 ml-2"
                      title="Excluir marcador"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Parâmetros de Notificação e Exibição */}
            <div className="p-6 rounded-2xl bg-white border border-zinc-200/80 shadow-hourline space-y-4 text-xs">
              <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-zinc-700" />
                Preferências de Alerta & Visualização
              </h2>
              <div className="space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" />
                  <span className="text-zinc-700 font-medium">Exibir pendências operacionais críticas no topo do Início</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" />
                  <span className="text-zinc-700 font-medium">Alerta preventivo de renovação contratual com 30 dias de antecedência</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" />
                  <span className="text-zinc-700 font-medium">Destacar títulos a pagar próximos do vencimento em até 7 dias</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
