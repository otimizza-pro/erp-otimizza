"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCompany } from "@/lib/context/company-context";
import { contentCompanyId } from "@/modules/clients/internal-company";
import {
  BarChart3,
  ArrowLeft,
  Filter,
  Sparkles,
  TrendingUp,
  DollarSign,
  Clock,
  Layers,
  ThumbsUp,
  ThumbsDown,
  Info,
  Cpu,
  AlertTriangle,
  Settings2,
  GitBranch,
  Activity,
} from "lucide-react";

interface Group {
  model: string;
  team: string;
  mode: string;
  runs: number;
  errors: number;
  fallbacks?: number;
  generated: number;
  presented: number;
  liked: number;
  disliked: number;
  neutral: number;
  winners: number;
  cost: number;
  unknownCost: number;
  totalMs: number;
  timedRuns: number;
}

interface LibraryItem {
  id: string;
  headline: string;
  subheadline: string;
  rating: number;
  reason: string;
  source: string;
  format: string;
}

interface Measurement {
  id: string;
  headline: string;
  source: string;
  author_source: string;
  actual_model: string | null;
  requested_model: string | null;
  team: string | null;
  mode: string | null;
  impressions: number;
  clicks: number;
  leads: number;
  sales: number;
  spend: string;
  date_from: string;
  date_to: string;
}

interface Experiment {
  id: string;
  headline_a: string;
  headline_b: string;
  hypothesis: string;
  variable: string;
  controls: string;
  metric: string;
  status: string;
  conclusion: string;
}

interface GlobalAiReport {
  summary: {
    totalCalls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    totalTokens: number;
    promptTokens: number;
    completionTokens: number;
    totalCostUsd: number;
    unknownCostCalls: number;
    avgDurationMs: number;
    timedCalls: number;
  };
  byModel: Array<{
    model: string;
    roleKey: string;
    calls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    avgDurationMs: number;
    timedCalls: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    totalCostUsd: number;
    unknownCostCalls: number;
    lastUsedAt: string | null;
  }>;
  byFeature: Array<{
    feature: string;
    label: string;
    primaryRoleKey: string;
    calls: number;
    successCalls: number;
    errorCalls: number;
    fallbackCalls: number;
    avgDurationMs: number;
    timedCalls: number;
    totalTokens: number;
    totalCostUsd: number;
  }>;
  dailyTrend: Array<{
    date: string;
    calls: number;
    errors: number;
    fallbacks: number;
    costUsd: number;
    tokens: number;
  }>;
  recentFailures: Array<{
    id: number;
    feature: string;
    featureLabel: string;
    operation: string | null;
    roleKey: string;
    requestedModel: string;
    actualModel: string | null;
    errorCode: string | null;
    errorMessage: string | null;
    durationMs: number;
    createdAt: string;
  }>;
  brainstormModels: Array<{
    model: string;
    ideasGenerated: number;
    promotedToCreation: number;
    rejected: number;
    savedForLater: number;
  }>;
  legacyHeadlineRuns: number;
  activeConfig: {
    strategyModel: string;
    contentModel: string;
    adsModel: string;
    webModel: string;
    autoRouterModel: string;
    teamA: string[];
    teamB: string[];
    hasOverrides: boolean;
  };
}

interface Report {
  groups: Group[];
  humanWinners: number;
  events: number;
  performance: Measurement[];
  library: LibraryItem[];
  selectedOptions: { id: string; headline: string }[];
  experiments: Experiment[];
  globalAi?: GlobalAiReport;
}

const ctl = "rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition";
const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 hover:text-zinc-950 transition cursor-pointer";
const buttonPrimary = "inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer";

const ratio = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "Sem dados");

const ROLE_LABELS: Record<string, string> = {
  strategy: "Estratégia",
  content: "Conteúdo",
  ads: "Anúncios",
  web: "Web",
  team_a: "Time A",
  team_b: "Time B",
  auto: "Auto Router",
  custom: "Customizado",
};

const ROLE_BADGE_CLASS: Record<string, string> = {
  strategy: "bg-indigo-50 text-indigo-700 border-indigo-200",
  content: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ads: "bg-amber-50 text-amber-800 border-amber-200",
  web: "bg-sky-50 text-sky-700 border-sky-200",
  team_a: "bg-zinc-100 text-zinc-800 border-zinc-200",
  team_b: "bg-zinc-100 text-zinc-800 border-zinc-200",
  auto: "bg-purple-50 text-purple-700 border-purple-200",
  custom: "bg-zinc-50 text-zinc-600 border-zinc-200",
};

function formatDuration(ms: number) {
  if (!ms) return "Sem dados";
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatUsd(cost: number) {
  return `$${Number(cost || 0).toFixed(4)}`;
}

function ExperimentCard({ item, onSaved }: { item: Experiment; onSaved: () => void }) {
  const [status, setStatus] = useState(item.status);
  const [conclusion, setConclusion] = useState(item.conclusion);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  return (
    <article className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-zinc-950 text-sm">{item.hypothesis}</h4>
        <span
          className={
            "rounded-full px-2.5 py-0.5 text-[11px] font-bold " +
            (status === "COMPLETED"
              ? "bg-emerald-100 text-emerald-800"
              : status === "RUNNING"
              ? "bg-amber-100 text-amber-800"
              : "bg-zinc-100 text-zinc-700")
          }
        >
          {status === "COMPLETED" ? "Concluído" : status === "RUNNING" ? "Em andamento" : "Planejado"}
        </span>
      </div>

      <div className="grid gap-2 text-xs text-zinc-600 bg-zinc-50 rounded-xl p-3 border border-zinc-100">
        <p><strong className="text-zinc-800">Opção A:</strong> {item.headline_a}</p>
        <p><strong className="text-zinc-800">Opção B:</strong> {item.headline_b}</p>
        <p><strong className="text-zinc-800">Variável:</strong> {item.variable} · <strong className="text-zinc-800">Métrica:</strong> {item.metric}</p>
        <p><strong className="text-zinc-800">Controles:</strong> {item.controls}</p>
      </div>

      <div className="flex flex-wrap gap-2 items-center pt-1">
        <select className={ctl} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="PLANNED">Planejado</option>
          <option value="RUNNING">Em andamento</option>
          <option value="COMPLETED">Concluído</option>
        </select>

        <textarea
          rows={2}
          className={ctl + " block w-full mt-2"}
          value={conclusion}
          onChange={(e) => setConclusion(e.target.value)}
          placeholder="Conclusão fundamentada nos dados reais; limitações e próximos passos"
        />
      </div>

      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}

      <div className="pt-1 flex justify-end">
        <button
          className={button}
          disabled={saving}
          onClick={() => {
            setSaving(true);
            setError("");
            fetch("/api/headlines", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "EXPERIMENT_STATUS", id: item.id, status, conclusion }),
            })
              .then(async (r) => {
                const v = await r.json();
                if (!r.ok) throw new Error(v.error);
                onSaved();
              })
              .catch((e) => setError(e.message))
              .finally(() => setSaving(false));
          }}
        >
          {saving ? "Salvando..." : "Salvar acompanhamento"}
        </button>
      </div>
    </article>
  );
}

export default function Page() {
  const { selectedCompany } = useCompany();
  const clientId = contentCompanyId(selectedCompany);

  const [all, setAll] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [team, setTeam] = useState("ALL");
  const [mode, setMode] = useState("ALL");
  const [format, setFormat] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);

  const [form, setForm] = useState({ id: "", from: "", to: "", impressions: 0, clicks: 0, leads: 0, sales: 0, spend: 0, source: "" });
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    const p = new URLSearchParams({ action: "analytics" });
    if (!all) p.set("clientId", clientId);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (format) p.set("format", format);

    fetch("/api/headlines?" + p, { signal: abort.signal })
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (!abort.signal.aborted) setData(v);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [clientId, all, from, to, format, reload]);

  const groups = data?.groups.filter((g) => (team === "ALL" || g.team === team) && (mode === "ALL" || g.mode === mode)) || [];
  const globalAi = data?.globalAi;
  const filteredModels =
    globalAi?.byModel.filter((m) => roleFilter === "ALL" || m.roleKey === roleFilter) || [];
  const maxFeatureCalls = Math.max(1, ...(globalAi?.byFeature.map((f) => f.calls) || [1]));
  const maxDailyCalls = Math.max(1, ...(globalAi?.dailyTrend.map((d) => d.calls) || [1]));

  async function saveMeasurement() {
    setError("");
    try {
      const { id, ...values } = form;
      const r = await fetch("/api/headlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MEASURE", id, data: values }),
      });
      const v = await r.json();
      if (!r.ok) throw new Error(v.error);
      setNotice("Métricas reais registradas com fonte e período.");
      setReload((x) => x + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar.");
    }
  }

  return (
    <main className="mx-auto max-w-[1800px] space-y-6 p-4 md:p-8 text-zinc-900">
      {/* HEADER */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
            <BarChart3 size={13} className="text-zinc-500" />
            Observabilidade & BI de IA · {all ? "Todos os Clientes" : selectedCompany.name}
          </span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
            BI de Modelos de IA & Headlines
          </h1>
          <p className="mt-1 text-sm text-zinc-500 max-w-3xl">
            Telemetria unificada das chamadas de IA em todos os módulos do ERP (latência, custo USD, tokens, taxa de fallback e erros), configuração ativa e performance do Laboratório de Headlines.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link className={button} href="/settings?tab=integrations">
            <Settings2 size={16} />
            Configurar Modelos de IA
          </Link>
          <Link className={button} href="/prompt-creator?tab=headlines">
            <ArrowLeft size={16} />
            Voltar ao Estúdio Criativo
          </Link>
        </div>
      </header>

      {/* FILTROS DE ANÁLISE */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
          <Filter size={14} className="text-zinc-500" />
          Filtros de Período e Parâmetros
        </div>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="text-xs font-semibold text-zinc-700">
            Escopo
            <select className={ctl + " block mt-1"} value={all ? "ALL" : "CLIENT"} onChange={(e) => setAll(e.target.value === "ALL")}>
              <option value="CLIENT">{selectedCompany.name}</option>
              <option value="ALL">Todos os meus clientes</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Data De
            <input type="date" className={ctl + " block mt-1"} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Data Até
            <input type="date" className={ctl + " block mt-1"} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Formato (Headlines)
            <select className={ctl + " block mt-1"} value={format} onChange={(e) => setFormat(e.target.value)}>
              {["", "Estático", "Reels", "Carrossel", "Stories", "Pesquisa", "Landing page"].map((v) => (
                <option key={v} value={v}>{v || "Todos os formatos"}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Time (Headlines)
            <select className={ctl + " block mt-1"} value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="ALL">Ambos (Time A e B)</option>
              <option value="A">Time A</option>
              <option value="B">Time B</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Modalidade (Headlines)
            <select className={ctl + " block mt-1"} value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="ALL">Ambas</option>
              <option value="PROMPT">Pelo prompt</option>
              <option value="STYLE">Com meu estilo</option>
            </select>
          </label>

          <button className={buttonPrimary} onClick={() => setReload((x) => x + 1)}>
            Aplicar Filtros
          </button>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {loading && <p role="status" className="text-sm text-zinc-500">Carregando análise e métricas...</p>}

      {/* KPI CARDS GLOBAIS DE TELEMETRIA */}
      {globalAi && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>Execuções Globais de IA</span>
              <Activity size={16} className="text-emerald-600" />
            </div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950">
              {globalAi.summary.totalCalls.toLocaleString("pt-BR")}
            </p>
            <p className="text-xs text-zinc-500">
              <span className="font-semibold text-emerald-700">{globalAi.summary.successCalls}</span> OK ·{" "}
              <span className={globalAi.summary.errorCalls ? "font-semibold text-rose-700" : ""}>
                {globalAi.summary.errorCalls}
              </span>{" "}
              falhas ({ratio(globalAi.summary.successCalls, globalAi.summary.totalCalls)} sucesso)
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>Resiliência & Fallbacks</span>
              <GitBranch size={16} className="text-amber-600" />
            </div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950">
              {globalAi.summary.fallbackCalls.toLocaleString("pt-BR")}
            </p>
            <p className="text-xs text-zinc-500">
              Taxa de acionamento de reserva:{" "}
              <strong className="text-zinc-800">
                {ratio(globalAi.summary.fallbackCalls, globalAi.summary.totalCalls)}
              </strong>
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>Latência Média Global</span>
              <Clock size={16} className="text-sky-600" />
            </div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950">
              {formatDuration(globalAi.summary.avgDurationMs)}
            </p>
            <p className="text-xs text-zinc-500">
              Base: <strong className="text-zinc-800">{globalAi.summary.timedCalls}</strong> chamadas cronometradas
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>Custo & Volume de Tokens</span>
              <DollarSign size={16} className="text-emerald-600" />
            </div>
            <p className="text-2xl font-bold tracking-tight text-zinc-950 font-mono">
              {formatUsd(globalAi.summary.totalCostUsd)}
            </p>
            <p className="text-xs text-zinc-500">
              <strong className="text-zinc-800">{globalAi.summary.totalTokens.toLocaleString("pt-BR")}</strong> tokens
              {globalAi.summary.unknownCostCalls > 0 ? ` · ${globalAi.summary.unknownCostCalls} sem custo informado` : ""}
            </p>
          </article>
        </section>
      )}

      {/* MAPA DE MODELOS ATIVOS NO SISTEMA */}
      {globalAi?.activeConfig && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cpu size={18} className="text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-zinc-950">Modelos Ativos por Função & Times de Debate</h2>
                <p className="text-xs text-zinc-500">
                  Configuração em produção neste momento ({globalAi.activeConfig.hasOverrides ? "personalizada em Configurações" : "padrão .env"}).
                </p>
              </div>
            </div>
            <Link className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2" href="/settings?tab=integrations">
              Ajustar modelos em Configurações →
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            {[
              { label: "Estratégia & Planejamento", value: globalAi.activeConfig.strategyModel, badge: "strategy" },
              { label: "Criação de Conteúdo", value: globalAi.activeConfig.contentModel, badge: "content" },
              { label: "Tráfego Pago / Ads", value: globalAi.activeConfig.adsModel, badge: "ads" },
              { label: "Web & Landing Pages", value: globalAi.activeConfig.webModel, badge: "web" },
              { label: "Roteador Automático", value: globalAi.activeConfig.autoRouterModel, badge: "auto" },
            ].map((slot) => (
              <div key={slot.label} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-600">{slot.label}</span>
                  <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${ROLE_BADGE_CLASS[slot.badge]}`}>
                    {ROLE_LABELS[slot.badge]}
                  </span>
                </div>
                <p className="font-mono text-[11px] font-semibold text-zinc-900 break-all">{slot.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {[
              { title: "Time A (Headlines & Brainstorm)", models: globalAi.activeConfig.teamA },
              { title: "Time B (Debate, Auditoria Anti-IA & Reserva)", models: globalAi.activeConfig.teamB },
            ].map((group) => (
              <div key={group.title} className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 space-y-2">
                <p className="text-xs font-bold text-zinc-800">{group.title}</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {group.models.map((m, idx) => (
                    <div key={`${group.title}-${idx}`} className="flex items-center gap-2 rounded-lg bg-white border border-zinc-200/80 px-2.5 py-1.5">
                      <span className="text-[10px] font-bold text-zinc-400">#{idx + 1}</span>
                      <span className="font-mono text-[11px] text-zinc-800 truncate" title={m}>{m}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CONSUMO POR MÓDULO + DESEMPENHO GLOBAL POR MODELO */}
      {globalAi && (
        <section className="grid gap-6 lg:grid-cols-12">
          {/* CONSUMO POR MÓDULO */}
          <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2">
              <Layers size={17} className="text-zinc-500" />
              <div>
                <h2 className="text-base font-bold text-zinc-950">Consumo por Módulo do ERP</h2>
                <p className="text-xs text-zinc-500">Onde as chamadas de IA, latência e custo estão concentrados.</p>
              </div>
            </div>

            <div className="space-y-3">
              {globalAi.byFeature.map((f) => {
                const widthPct = Math.max(6, Math.round((f.calls / maxFeatureCalls) * 100));
                return (
                  <div key={f.feature} className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-zinc-900 truncate">{f.label}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${ROLE_BADGE_CLASS[f.primaryRoleKey] || ROLE_BADGE_CLASS.custom}`}>
                          {ROLE_LABELS[f.primaryRoleKey] || f.primaryRoleKey}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-zinc-900 shrink-0">
                        {formatUsd(f.totalCostUsd)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${widthPct}%` }} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between text-[11px] text-zinc-500 gap-2">
                      <span>
                        <strong>{f.calls}</strong> exec. ({f.successCalls} OK /{" "}
                        <span className={f.errorCalls ? "text-rose-700 font-semibold" : ""}>{f.errorCalls}</span> falhas)
                      </span>
                      <span>
                        {formatDuration(f.avgDurationMs)} médio · {f.totalTokens.toLocaleString("pt-BR")} tokens
                      </span>
                    </div>
                  </div>
                );
              })}

              {!globalAi.byFeature.length && (
                <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
                  Ainda não há chamadas registradas na telemetria unificada para estes filtros. Assim que o time usar IA (Brainstorm, Estúdio, Calendário, Identidade, Headlines ou Presença Digital), os dados aparecerão aqui em tempo real.
                </div>
              )}
            </div>
          </div>

          {/* DESEMPENHO GLOBAL POR MODELO */}
          <div className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles size={17} className="text-emerald-600" />
                <div>
                  <h2 className="text-base font-bold text-zinc-950">Desempenho Global por Modelo OpenRouter</h2>
                  <p className="text-xs text-zinc-500">Comparativo real de estabilidade, velocidade e custo entre todas as IAs usadas.</p>
                </div>
              </div>

              <select
                className={ctl + " text-xs"}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filtrar por função da IA"
              >
                <option value="ALL">Todas as funções</option>
                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200">
                  <tr>
                    {["Modelo Real", "Função", "Chamadas", "Sucesso", "Fallbacks", "Latência Média", "Tokens", "Custo (USD)"].map((h) => (
                      <th key={h} className="p-3 font-medium text-zinc-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredModels.map((m) => (
                    <tr key={`${m.model}|${m.roleKey}`} className="hover:bg-zinc-50/70 transition">
                      <td className="p-3 font-mono text-[11px] font-semibold text-zinc-900 break-all max-w-52">{m.model}</td>
                      <td className="p-3">
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE_CLASS[m.roleKey] || ROLE_BADGE_CLASS.custom}`}>
                          {ROLE_LABELS[m.roleKey] || m.roleKey}
                        </span>
                      </td>
                      <td className="p-3 font-mono">
                        {m.calls}
                        {m.errorCalls > 0 && <span className="text-rose-700 font-semibold"> ({m.errorCalls} err)</span>}
                      </td>
                      <td className="p-3 font-bold text-emerald-700">{ratio(m.successCalls, m.calls)}</td>
                      <td className="p-3 font-mono text-zinc-600">{m.fallbackCalls}</td>
                      <td className="p-3 font-mono text-zinc-700">{formatDuration(m.avgDurationMs)}</td>
                      <td className="p-3 font-mono text-zinc-600">{m.totalTokens.toLocaleString("pt-BR")}</td>
                      <td className="p-3 font-mono font-semibold text-zinc-900">
                        {formatUsd(m.totalCostUsd)}
                        {m.unknownCostCalls > 0 && <span className="block text-[10px] font-normal text-zinc-400">+{m.unknownCostCalls} sem custo</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!filteredModels.length && (
              <p className="text-xs text-zinc-500 text-center py-4">
                Nenhuma execução encontrada na telemetria global para o filtro selecionado.
              </p>
            )}
          </div>
        </section>
      )}

      {/* TENDÊNCIA DIÁRIA & FALHAS RECENTES + BRAINSTORM */}
      {globalAi && (globalAi.dailyTrend.length > 0 || globalAi.recentFailures.length > 0 || globalAi.brainstormModels.length > 0) && (
        <section className="grid gap-6 lg:grid-cols-12">
          {/* EVOLUÇÃO DIÁRIA */}
          <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={17} className="text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-zinc-950">Volume Diário de IA (Últimos 14 dias)</h2>
                <p className="text-xs text-zinc-500">Execuções por dia e incidentes para identificar picos de uso ou falhas.</p>
              </div>
            </div>

            {globalAi.dailyTrend.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-end gap-2 h-36 pt-4 px-2 rounded-xl bg-zinc-50 border border-zinc-100">
                  {globalAi.dailyTrend.map((d) => {
                    const heightPct = Math.max(8, Math.round((d.calls / maxDailyCalls) * 100));
                    return (
                      <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end min-w-0" title={`${d.date}: ${d.calls} execuções, ${d.errors} erros, ${formatUsd(d.costUsd)}`}>
                        <span className="text-[10px] font-mono text-zinc-600">{d.calls}</span>
                        <div className="w-full max-w-7 rounded-t-md bg-emerald-500/85 relative overflow-hidden" style={{ height: `${heightPct}%` }}>
                          {d.errors > 0 && (
                            <div
                              className="absolute inset-x-0 top-0 bg-rose-500"
                              style={{ height: `${Math.min(100, Math.round((d.errors / d.calls) * 100))}%` }}
                            />
                          )}
                        </div>
                        <span className="text-[9px] text-zinc-400 truncate w-full text-center">{d.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-zinc-500">
                  Verde: execuções concluídas · Vermelho no topo da barra: proporção de erros no dia.
                </p>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 py-4">Sem histórico diário registrado ainda.</p>
            )}
          </div>

          {/* DESEMPENHO HISTÓRICO NO BRAINSTORM */}
          <div className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-950">Aproveitamento de Modelos no Brainstorm</h2>
                <p className="text-xs text-zinc-500">
                  Quantas pautas cada IA gerou e quantas avançaram para Headlines/Criação ou foram rejeitadas.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200">
                  <tr>
                    {["Modelo", "Ideias Geradas", "Promovidas p/ Criação", "Aproveitamento", "Guardadas", "Rejeitadas"].map((h) => (
                      <th key={h} className="p-3 font-medium text-zinc-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {globalAi.brainstormModels.map((b) => (
                    <tr key={b.model} className="hover:bg-zinc-50/70 transition">
                      <td className="p-3 font-mono text-[11px] font-semibold text-zinc-900 break-all">{b.model}</td>
                      <td className="p-3 font-mono">{b.ideasGenerated}</td>
                      <td className="p-3 font-mono font-semibold text-emerald-700">{b.promotedToCreation}</td>
                      <td className="p-3 font-bold text-emerald-800">{ratio(b.promotedToCreation, b.ideasGenerated)}</td>
                      <td className="p-3 font-mono text-zinc-600">{b.savedForLater}</td>
                      <td className="p-3 font-mono text-rose-700">{b.rejected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!globalAi.brainstormModels.length && (
              <p className="text-xs text-zinc-500 text-center py-3">Nenhuma pauta gerada no Brainstorm para este filtro.</p>
            )}
          </div>
        </section>
      )}

      {/* LOG DE FALHAS RECENTES */}
      {globalAi && globalAi.recentFailures.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle size={17} className="text-rose-600" />
            <div>
              <h2 className="text-base font-bold text-zinc-950">Últimas Falhas de Execução (Auditoria)</h2>
              <p className="text-xs text-zinc-500">Erros definitivos após tentativa(s) de fallback no OpenRouter.</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-rose-100">
            <table className="w-full text-left text-xs">
              <thead className="bg-rose-50/70 border-b border-rose-100">
                <tr>
                  {["Data", "Módulo", "Modelo Solicitado", "Código", "Mensagem", "Tempo"].map((h) => (
                    <th key={h} className="p-2.5 font-medium text-rose-900">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50">
                {globalAi.recentFailures.map((f) => (
                  <tr key={f.id}>
                    <td className="p-2.5 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                      {new Date(f.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="p-2.5 font-semibold text-zinc-800">
                      {f.featureLabel}
                      {f.operation && <span className="block text-[10px] font-normal text-zinc-400">{f.operation}</span>}
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-zinc-800">{f.requestedModel}</td>
                    <td className="p-2.5 font-mono text-[11px] font-bold text-rose-700">{f.errorCode || "ERR"}</td>
                    <td className="p-2.5 text-zinc-700 max-w-md truncate" title={f.errorMessage || ""}>{f.errorMessage || "—"}</td>
                    <td className="p-2.5 font-mono text-zinc-500">{formatDuration(f.durationMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* AVISO METODOLÓGICO */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 flex items-start gap-3">
        <Info size={18} className="text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Critérios de Auditoria (Laboratório de Headlines):</strong> O Time B geralmente é acionado quando o Time A não atinge o resultado desejado, portanto comparações brutas possuem viés de seleção. Avaliações neutras representam opções não avaliadas (não rejeitadas). Custos conhecidos estão em USD; valores não informados pelo provedor aparecem explicitamente como incompletos.
        </p>
      </div>

      {/* TABELA DE DESEMPENHO DOS MODELOS (HEADLINES LAB) */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-zinc-950">Desempenho no Laboratório de Headlines & Preferências Editoriais</h2>
            <p className="text-xs text-zinc-500">
              Taxa de aprovação, cobertura, tempo médio e custo por headline escolhida por cada IA dos times.
            </p>
          </div>
          <span className="rounded-xl bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
            Vitórias de autoria própria: <strong>{data?.humanWinners || 0}</strong>
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                {[
                  "Modelo",
                  "Time",
                  "Modo",
                  "Execuções / Falhas",
                  "Opções / Vistas",
                  "Aprovadas / Rejeitadas / Neutras",
                  "Aprovação¹",
                  "Cobertura²",
                  "Escolhidas³",
                  "Custo (USD)",
                  "Custo/Aprovada",
                  "Custo/Escolhida",
                  "Tempo Médio",
                ].map((t) => (
                  <th className="p-3 text-xs font-medium text-zinc-600" key={t}>
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {groups.map((g) => (
                <tr className="hover:bg-zinc-50/70 transition" key={`${g.model}|${g.team}|${g.mode}`}>
                  <td className="max-w-56 font-mono text-[11px] break-all p-3 font-semibold text-zinc-900">
                    {g.model}
                    {(g.fallbacks || 0) > 0 && (
                      <span className="block text-[10px] font-sans font-normal text-amber-700">
                        {g.fallbacks} fallback(s)
                      </span>
                    )}
                  </td>
                  <td className="p-3"><span className="rounded-md bg-zinc-100 px-2 py-0.5 font-bold">{g.team}</span></td>
                  <td className="p-3 text-zinc-600">{g.mode === "PROMPT" ? "Prompt" : "Meu estilo"}</td>
                  <td className="p-3">{g.runs} / {g.errors}</td>
                  <td className="p-3">{g.generated} / {g.presented}</td>
                  <td className="p-3 font-medium">{g.liked} / {g.disliked} / {g.neutral}</td>
                  <td className="p-3 font-bold text-emerald-700">
                    {ratio(g.liked, g.liked + g.disliked)}
                    {g.liked + g.disliked < 10 && <span className="block text-[10px] text-zinc-400 font-normal">amostra pequena</span>}
                  </td>
                  <td className="p-3">{ratio(g.liked + g.disliked, g.presented)}</td>
                  <td className="p-3 font-semibold text-zinc-950">{g.winners}</td>
                  <td className="p-3 font-mono">
                    ${Number(g.cost).toFixed(5)}
                    {g.unknownCost ? ` + ${g.unknownCost} desc.` : ""}
                  </td>
                  <td className="p-3 font-mono">
                    {g.unknownCost ? "Incompleto" : g.liked ? "$" + (g.cost / g.liked).toFixed(5) : "Sem dados"}
                  </td>
                  <td className="p-3 font-mono font-semibold text-emerald-800">
                    {g.unknownCost ? "Incompleto" : g.winners ? "$" + (g.cost / g.winners).toFixed(5) : "Sem dados"}
                  </td>
                  <td className="p-3 text-zinc-600">
                    {g.timedRuns ? (g.totalMs / g.timedRuns / 1000).toFixed(1) + "s" : "Sem dados"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!groups.length && <p className="text-sm text-zinc-500 text-center py-4">Nenhuma execução registrada no Laboratório de Headlines com estes filtros.</p>}

        <p className="text-[11px] text-zinc-400">
          ¹ Gostei ÷ avaliações explícitas. ² Avaliações ÷ opções apresentadas. ³ Headline atualmente escolhida para a peça; o histórico de escolhas fica auditado.
        </p>
      </section>

      {/* BIBLIOTECA DE ESTILO POSITIVO E NEGATIVO */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">Biblioteca de Estilo Aprendido</h2>
          <p className="text-xs text-zinc-500">
            Exemplos positivados e rejeitados que orientam dinamicamente a geração personalizada para este cliente.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {[1, -1].map((rating) => (
            <div key={rating} className="space-y-3">
              <h3 className={"font-bold text-sm flex items-center gap-2 " + (rating === 1 ? "text-emerald-800" : "text-rose-800")}>
                {rating === 1 ? <ThumbsUp size={16} /> : <ThumbsDown size={16} />}
                {rating === 1 ? "Meu Estilo Aprovado (Positivo)" : "Não Combina (Rejeitado)"}
              </h3>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {data?.library.filter((c) => c.rating === rating).map((c) => (
                  <article
                    key={c.id}
                    className={
                      "rounded-xl border p-3 text-xs space-y-1 " +
                      (rating === 1 ? "border-emerald-200 bg-emerald-50/50" : "border-rose-200 bg-rose-50/50")
                    }
                  >
                    <p className="font-bold text-zinc-900">{c.headline}</p>
                    {c.subheadline && <p className="text-zinc-600">{c.subheadline}</p>}
                    <p className="text-[10px] text-zinc-500 pt-1">
                      {c.format} · {c.source === "HUMAN" ? "Autoria própria" : "Gerada por IA"}
                      {c.reason && ` · Motivo: "${c.reason}"`}
                    </p>
                  </article>
                ))}

                {!data?.library.filter((c) => c.rating === rating).length && (
                  <p className="text-xs text-zinc-400 italic">Nenhum exemplo registrado nesta categoria.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* MÉTRICAS REAIS DAS PEÇAS PUBLICADAS */}
      <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">Métricas Reais de Desempenho Publicado</h2>
          <p className="text-xs text-zinc-500">
            Registro manual de métricas consolidadas após veiculação real (sem simulação de integrações).
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4 bg-zinc-50 p-4 rounded-xl border border-zinc-200">
          <label className="text-xs font-semibold text-zinc-700 md:col-span-2">
            Headline Publicada
            <select className={ctl + " block w-full mt-1"} value={form.id} onChange={(e) => setForm((v) => ({ ...v, id: e.target.value }))}>
              <option value="">Escolher headline do histórico</option>
              {data?.selectedOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.headline}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Data De
            <input className={ctl + " block w-full mt-1"} type="date" value={form.from} onChange={(e) => setForm((v) => ({ ...v, from: e.target.value }))} />
          </label>
          <label className="text-xs font-semibold text-zinc-700">
            Data Até
            <input className={ctl + " block w-full mt-1"} type="date" value={form.to} onChange={(e) => setForm((v) => ({ ...v, to: e.target.value }))} />
          </label>

          {(["impressions", "clicks", "leads", "sales", "spend"] as const).map((key, i) => (
            <label className="text-xs font-semibold text-zinc-700" key={key}>
              {["Impressões", "Cliques", "Leads", "Vendas", "Gasto (BRL)"][i]}
              <input
                className={ctl + " block w-full mt-1"}
                type="number"
                min={0}
                step={key === "spend" ? 0.01 : 1}
                value={form[key]}
                onChange={(e) => setForm((v) => ({ ...v, [key]: Number(e.target.value) }))}
              />
            </label>
          ))}

          <label className="text-xs font-semibold text-zinc-700 md:col-span-3">
            Fonte / Referência da Campanha
            <input
              className={ctl + " block w-full mt-1"}
              value={form.source}
              onChange={(e) => setForm((v) => ({ ...v, source: e.target.value }))}
              placeholder="Ex: Gerenciador de Anúncios Meta, Campanha Black Friday Conversão"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            className={buttonPrimary}
            onClick={() => void saveMeasurement()}
            disabled={!form.id || !form.from || !form.to || !form.source.trim()}
          >
            Registrar Métricas da Peça
          </button>
          {notice && <p role="status" className="text-xs font-bold text-emerald-800">{notice}</p>}
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 mt-4">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                {["Headline / Autoria", "Fonte & Período", "Impressões", "Cliques / CTR", "Leads / Conv.", "CPL (BRL)", "Vendas"].map((v) => (
                  <th className="p-3 font-medium text-zinc-600 text-xs" key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {data?.performance.map((m) => (
                <tr className="hover:bg-zinc-50/70 transition" key={m.id}>
                  <td className="max-w-64 p-3 font-medium">
                    {m.headline}
                    <p className="text-[11px] text-zinc-400 font-normal">
                      {m.author_source === "HUMAN" ? "Autoria própria" : m.actual_model || m.requested_model}
                    </p>
                  </td>
                  <td className="p-3">
                    <span className="font-semibold text-zinc-800">{m.source}</span>
                    <p className="text-[11px] text-zinc-500">
                      {String(m.date_from).slice(0, 10)} a {String(m.date_to).slice(0, 10)}
                    </p>
                  </td>
                  <td className="p-3 font-mono">{m.impressions.toLocaleString("pt-BR")}</td>
                  <td className="p-3 font-mono">{m.clicks.toLocaleString("pt-BR")} / {ratio(m.clicks, m.impressions)}</td>
                  <td className="p-3 font-mono">{m.leads.toLocaleString("pt-BR")} / {ratio(m.leads, m.clicks)}</td>
                  <td className="p-3 font-mono font-semibold text-emerald-800">
                    {m.leads ? `R$ ${(Number(m.spend) / m.leads).toFixed(2)}` : "Sem leads"}
                  </td>
                  <td className="p-3 font-mono font-bold text-zinc-950">{m.sales}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* EXPERIMENTOS A/B */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">Hipóteses e Experimentos A/B</h2>
          <p className="text-xs text-zinc-500">
            Acompanhe os testes entre variantes criativas com controle de variável única.
          </p>
        </div>

        {data?.experiments.map((item) => (
          <ExperimentCard key={item.id} item={item} onSaved={() => setReload((v) => v + 1)} />
        ))}

        {!data?.experiments.length && (
          <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-500">
            Planeje um teste A/B no laboratório de headlines para comparar variantes com a mesma audiência e canal.
          </div>
        )}
      </section>
    </main>
  );
}
