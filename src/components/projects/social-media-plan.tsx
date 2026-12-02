"use client";

import Link from "next/link";
import { useEffect, useState, useMemo, useRef, type TextareaHTMLAttributes } from "react";
import { nextProjectMonth, type SocialMediaSchedule } from "@/modules/projects/social-media-schedule";
import { FUNNEL_STAGES, JOURNEY_STAGES } from "@/modules/clients/content-brief";
import { calculateHamiltonQuotas } from "@/modules/clients/editorial-guardrails";
import {
  CAROUSEL_DENSITY_OPTIONS,
  CAROUSEL_SLIDE_COUNTS,
  CAROUSEL_TYPE_OPTIONS,
  CAPTION_EMOJI_OPTIONS,
  CAPTION_LENGTH_OPTIONS,
  CAPTION_STRUCTURE_OPTIONS,
  DEFAULT_CTAS,
  DEFAULT_TONES,
  LP_GOAL_OPTIONS,
  REELS_DURATION_OPTIONS,
  REELS_STYLE_OPTIONS,
  normalizeWriterFormat,
  parseFormatSpecs,
  type FormatSpecsConfig,
} from "@/modules/headlines/format-specs";
import { confirmAction } from "@/components/ui/confirm-dialog";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Sparkles,
  Sliders,
  Check,
  RotateCcw,
  Trash2,
  Wand2,
  ArrowUpRight,
  Plus,
  ShieldAlert,
} from "lucide-react";

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const defaultSchedule = { postsPerMonth: 12, weekdays: [1, 3, 5] };
function AutoTextarea({
  className = "",
  value,
  defaultValue,
  onInput,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    resize();
  }, [value, defaultValue]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      defaultValue={defaultValue}
      onInput={(e) => {
        resize();
        onInput?.(e);
      }}
      className={`resize-none overflow-hidden leading-relaxed ${className}`}
      {...props}
    />
  );
}

const PILLAR_GOAL_PRESETS: Record<string, string[]> = {
  ATRACAO: [
    "Atrair novos seguidores qualificados pelo problema central",
    "Gerar compartilhamentos por identificação imediata",
    "Despertar consciência para um erro silencioso do dia a dia",
    "Quebrar um mito comum do mercado para chamar atenção",
    "Ampliar alcance orgânico com curiosidade ou fato surpreendente",
    "Mostrar contraste visual entre jeito amador e jeito estratégico",
    "Chamar atenção para sinais de alerta (red flags) que o público ignora",
    "Gerar identificação rápida com humor situacional do nicho",
    "Traduzir um termo técnico complexo em linguagem simples",
    "Conectar uma notícia ou trend atual à realidade do público",
  ],
  AUTORIDADE: [
    "Educar o público e consolidar autoridade técnica no assunto",
    "Gerar salvamentos como material prático de consulta",
    "Ensinar critério técnico para o cliente saber escolher melhor",
    "Explicar o passo a passo de um processo ou método próprio",
    "Demonstrar profundidade técnica sem jargão excessivo",
    "Responder uma dúvida frequente com clareza e embasamento",
    "Apresentar diagnóstico estruturado de causa e consequência",
    "Comparar alternativas do mercado com critérios objetivos",
    "Construir confiança mostrando bastidores técnicos do trabalho",
    "Preparar o público para entender por que a solução funciona",
  ],
  CONEXAO: [
    "Humanizar a marca mostrando equipe, rotina e bastidores reais",
    "Gerar conversa e comentários espontâneos da audiência",
    "Reforçar valores, propósito e o que a marca defende",
    "Criar vínculo emocional com a história e trajetória do negócio",
    "Aproximar o porta-voz do público com opinião autêntica",
    "Mostrar o cuidado por trás da entrega além do serviço em si",
    "Valorizar conquistas e marcos reais do cliente ou da equipe",
    "Gerar identificação com desafios reais da rotina do público",
    "Fortalecer comunidade convidando o público a participar",
    "Transmitir acolhimento, transparência e proximidade",
  ],
  PROVA_SOCIAL: [
    "Comprovar resultado real com história e contexto do cliente",
    "Quebrar objeção de preço mostrando o valor percebido da entrega",
    "Quebrar objeção de prazo ou dificuldade de execução",
    "Reduzir medo ou insegurança de dar o primeiro passo",
    "Validar a metodologia com depoimento ou avaliação autêntica",
    "Mostrar evolução real do antes para o depois com transparência",
    "Responder publicamente uma dúvida crítica de quem está quase fechando",
    "Demonstrar consistência com múltiplos casos ou feedbacks reais",
    "Reforçar segurança e previsibilidade para quem compara opções",
    "Ajudar o indeciso a se enxergar tendo o mesmo resultado",
  ],
  CONVERSAO: [
    "Conduzir o interessado para agendamento de avaliação ou diagnóstico",
    "Gerar pedidos de orçamento direto no WhatsApp ou Direct",
    "Apresentar oferta ou serviço principal com clareza de benefícios",
    "Explicar como funciona a contratação e os próximos passos",
    "Mostrar o que está incluso na entrega para acelerar a decisão",
    "Direcionar para página de vendas, link da bio ou formulário",
    "Criar motivo claro para agir agora sem promessa milagrosa",
    "Destacar diferencial exclusivo da oferta frente às alternativas",
    "Filtrar e atrair o cliente certo para o atendimento comercial",
    "Converter audiência já aquecida em oportunidade comercial",
  ],
};

function getGoalPresetsForPillar(pillarName?: string | null): string[] {
  const norm = (pillarName || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (norm.includes("atrac")) return PILLAR_GOAL_PRESETS.ATRACAO;
  if (norm.includes("autorid") || norm.includes("educac")) return PILLAR_GOAL_PRESETS.AUTORIDADE;
  if (norm.includes("conex")) return PILLAR_GOAL_PRESETS.CONEXAO;
  if (norm.includes("prova") || norm.includes("objec")) return PILLAR_GOAL_PRESETS.PROVA_SOCIAL;
  if (norm.includes("conver") || norm.includes("ofert")) return PILLAR_GOAL_PRESETS.CONVERSAO;
  return [
    ...PILLAR_GOAL_PRESETS.ATRACAO.slice(0, 2),
    ...PILLAR_GOAL_PRESETS.AUTORIDADE.slice(0, 2),
    ...PILLAR_GOAL_PRESETS.CONEXAO.slice(0, 2),
    ...PILLAR_GOAL_PRESETS.PROVA_SOCIAL.slice(0, 2),
    ...PILLAR_GOAL_PRESETS.CONVERSAO.slice(0, 2),
  ];
}

const statusLabels: Record<string, string> = {
  PLANNED: "Planejado", IN_CREATION: "Em criação", APPROVED: "Aprovado",
  SCHEDULED: "Agendado", PUBLISHED: "Publicado",
};

export function SocialMediaScheduleFields({
  value,
  onChange,
  baseDate,
}: {
  value: SocialMediaSchedule;
  onChange: (value: SocialMediaSchedule) => void;
  baseDate?: string;
}) {
  const [formatInputMode, setFormatInputMode] = useState<"count" | "percent">("count");
  const [formatPercents, setFormatPercents] = useState<{ reels: number; staticPost: number; carousel: number }>({
    reels: 0,
    staticPost: 0,
    carousel: 0,
  });

  // Mês selecionado no calendário (YYYY-MM)
  const [currentMonth, setCurrentMonth] = useState<string>(() => {
    if (baseDate && /^\d{4}-\d{2}/.test(baseDate)) {
      return baseDate.slice(0, 7);
    }
    return new Date().toISOString().slice(0, 7);
  });

  // Atualiza se baseDate mudar e ainda não tiver sido mexido
  useEffect(() => {
    if (baseDate && /^\d{4}-\d{2}/.test(baseDate)) {
      setCurrentMonth(baseDate.slice(0, 7));
    }
  }, [baseDate]);

  const isByWeekdays = value.cadenceMode === "WEEKDAYS" || Boolean(value.formatCounts?.byWeekdays);

  // Lista de datas selecionadas
  const selectedDates = useMemo(() => {
    if (value.customDates && value.customDates.length > 0) {
      return [...new Set(value.customDates)].sort();
    }
    // Se não tiver customDates, gera as datas sugeridas a partir de postsPerMonth + weekdays (ou todos os dias no modo WEEKDAYS)
    try {
      const [year, monthNum] = currentMonth.split("-").map(Number);
      const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
      const matchingDates = Array.from({ length: lastDay }, (_, i) => {
        const d = new Date(Date.UTC(year, monthNum - 1, i + 1));
        return { str: d.toISOString().slice(0, 10), day: d.getUTCDay() };
      }).filter(item => value.weekdays.includes(item.day));

      if (matchingDates.length === 0) return [];
      if (isByWeekdays) return matchingDates.map(m => m.str);

      const count = Math.min(value.postsPerMonth, matchingDates.length);
      const dates: string[] = [];
      for (let i = 0; i < count; i++) {
        const idx = count === 1 ? 0 : Math.round(i * (matchingDates.length - 1) / (count - 1));
        dates.push(matchingDates[idx].str);
      }
      return [...new Set(dates)].sort();
    } catch {
      return [];
    }
  }, [value.customDates, value.postsPerMonth, value.weekdays, currentMonth, isByWeekdays]);

  // Navegação de mês
  const handlePrevMonth = () => {
    const [y, m] = currentMonth.split("-").map(Number);
    const prev = new Date(Date.UTC(y, m - 2, 1));
    setCurrentMonth(prev.toISOString().slice(0, 7));
  };

  const handleNextMonth = () => {
    const [y, m] = currentMonth.split("-").map(Number);
    const next = new Date(Date.UTC(y, m, 1));
    setCurrentMonth(next.toISOString().slice(0, 7));
  };

  // Alterna data ao clicar no dia
  const toggleDate = (dateStr: string) => {
    const exists = selectedDates.includes(dateStr);
    let nextDates: string[];
    if (exists) {
      nextDates = selectedDates.filter(d => d !== dateStr);
    } else {
      nextDates = [...selectedDates, dateStr].sort();
    }
    onChange({
      ...value,
      postsPerMonth: nextDates.length > 0 ? nextDates.length : value.postsPerMonth,
      customDates: nextDates,
    });
  };

  // Auto-distribuir pelos dias da semana selecionados
  const handleAutoDistribute = () => {
    try {
      const [year, monthNum] = currentMonth.split("-").map(Number);
      const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
      const matchingDates = Array.from({ length: lastDay }, (_, i) => {
        const d = new Date(Date.UTC(year, monthNum - 1, i + 1));
        return { str: d.toISOString().slice(0, 10), day: d.getUTCDay() };
      }).filter(item => value.weekdays.includes(item.day));

      const count = Math.min(value.postsPerMonth, matchingDates.length);
      const dates: string[] = [];
      for (let i = 0; i < count; i++) {
        const idx = count === 1 ? 0 : Math.round(i * (matchingDates.length - 1) / (count - 1));
        dates.push(matchingDates[idx].str);
      }
      const unique = [...new Set(dates)].sort();
      onChange({
        ...value,
        postsPerMonth: unique.length,
        customDates: unique,
      });
    } catch { }
  };

  // Construir grade do calendário
  const calendarGrid = useMemo(() => {
    const [year, monthNum] = currentMonth.split("-").map(Number);
    const firstDayOfWeek = new Date(Date.UTC(year, monthNum - 1, 1)).getUTCDay();
    const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();

    const cells: Array<{ dayNumber: number; dateStr: string; isCurrentMonth: boolean }> = [];

    // Células em branco / dias anteriores
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dayNumber: 0, dateStr: "", isCurrentMonth: false });
    }

    // Dias do mês
    for (let d = 1; d <= lastDay; d++) {
      const dateStr = `${currentMonth}-${String(d).padStart(2, "0")}`;
      cells.push({ dayNumber: d, dateStr, isCurrentMonth: true });
    }

    return cells;
  }, [currentMonth]);

  // Formatação de nome do mês
  const monthLabel = useMemo(() => {
    const [y, m] = currentMonth.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1, 1));
    return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  }, [currentMonth]);

  const presetCounts = [4, 8, 12, 16, 20];

  return (
    <div className="space-y-4 pt-1">
      {/* 1. Quantidade de posts com atalhos rápidos */}
      <div className="bg-zinc-50/70 border border-zinc-200 rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-zinc-200/60">
          <span className="text-[11px] font-semibold text-zinc-600">Modo de cadência</span>
          <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  cadenceMode: "COUNT",
                  customDates: undefined,
                  formatCounts: {
                    reels: value.formatCounts?.reels ?? 0,
                    staticPost: value.formatCounts?.staticPost ?? 0,
                    carousel: value.formatCounts?.carousel ?? 0,
                    stories: value.formatCounts?.stories ?? 0,
                    byWeekdays: false,
                  },
                })
              }
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                !isByWeekdays ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Quantidade fixa
            </button>
            <button
              type="button"
              onClick={() => {
                const [year, monthNum] = currentMonth.split("-").map(Number);
                const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
                const matchingCount = Array.from({ length: lastDay }, (_, i) =>
                  new Date(Date.UTC(year, monthNum - 1, i + 1)).getUTCDay(),
                ).filter(day => value.weekdays.includes(day)).length;
                onChange({
                  ...value,
                  cadenceMode: "WEEKDAYS",
                  postsPerMonth: Math.max(1, matchingCount),
                  customDates: undefined,
                  formatCounts: {
                    reels: value.formatCounts?.reels ?? 0,
                    staticPost: value.formatCounts?.staticPost ?? 0,
                    carousel: value.formatCounts?.carousel ?? 0,
                    stories: value.formatCounts?.stories ?? 0,
                    byWeekdays: true,
                  },
                });
              }}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition cursor-pointer ${
                isByWeekdays ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Por dias da semana
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <label className="block text-xs font-medium text-zinc-900">
              {isByWeekdays ? "Publicações seguindo dias da semana" : "Quantidade de publicações no ciclo"}
            </label>
            <span className="text-xs text-zinc-500">
              {isByWeekdays
                ? "Usa todas as ocorrências dos dias selecionados em cada mês (12, 13, 14...)"
                : "Meta mensal para geração de pautas"}
            </span>
          </div>
          {isByWeekdays ? (
            <span className="inline-flex items-center rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 tabular-nums">
              {selectedDates.length} posts neste mês
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={31}
                value={value.postsPerMonth || ""}
                onChange={e => {
                  const num = Math.max(1, Math.min(31, Number(e.target.value) || 1));
                  onChange({ ...value, postsPerMonth: num, customDates: undefined });
                }}
                className="w-18 h-8 px-2.5 bg-white border border-zinc-200 rounded-lg text-center font-mono font-medium text-zinc-900 text-sm focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400"
              />
              <span className="text-xs text-zinc-500">posts</span>
            </div>
          )}
        </div>

        {/* Atalhos rápidos de quantidade */}
        {!isByWeekdays && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-xs text-zinc-400 mr-1">Atalhos:</span>
          {presetCounts.map(count => (
            <button
              key={count}
              type="button"
              onClick={() => onChange({ ...value, postsPerMonth: count, customDates: undefined })}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${value.postsPerMonth === count
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50"
                }`}
            >
              {count} posts
            </button>
          ))}
        </div>
        )}
        {/* Mix de Formatos do Feed (Vídeos, Artes Estáticas, Carrosséis) + Stories Extras */}
        <div className="pt-2 border-t border-zinc-200/70 space-y-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-zinc-900">
                  Quantidade por formato no Feed (opcional)
                </span>
                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setFormatInputMode("count")}
                    className={`rounded-md px-2 py-0.5 transition ${
                      formatInputMode === "count" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-500 hover:text-zinc-700"
                    }`}
                  >
                    Qtd fixa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fc = value.formatCounts || { reels: 0, staticPost: 0, carousel: 0, stories: 0 };
                      const total = Math.max(1, value.postsPerMonth || 1);
                      setFormatPercents({
                        reels: Math.round(((fc.reels || 0) / total) * 100),
                        staticPost: Math.round(((fc.staticPost || 0) / total) * 100),
                        carousel: Math.round(((fc.carousel || 0) / total) * 100),
                      });
                      setFormatInputMode("percent");
                    }}
                    className={`rounded-md px-2 py-0.5 transition ${
                      formatInputMode === "percent" ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-500 hover:text-zinc-700"
                    }`}
                  >
                    % aprox.
                  </button>
                </div>
              </div>
              {(() => {
                const fc = value.formatCounts || { reels: 0, staticPost: 0, carousel: 0, stories: 0 };
                const sum = (fc.reels || 0) + (fc.staticPost || 0) + (fc.carousel || 0);
                if (formatInputMode === "percent") {
                  const pctSum = formatPercents.reels + formatPercents.staticPost + formatPercents.carousel;
                  return pctSum > 0 ? (
                    <span className={`text-[11px] font-semibold ${pctSum === 100 ? "text-emerald-700" : "text-amber-700"}`}>
                      Soma: {pctSum}% (≈ {sum} / {value.postsPerMonth} posts)
                    </span>
                  ) : (
                    <span className="text-[11px] text-zinc-400">Deixe 0% para distribuir automaticamente</span>
                  );
                }
                return sum > 0 ? (
                  <span className={`text-[11px] font-semibold ${sum === value.postsPerMonth ? "text-emerald-700" : "text-amber-700"}`}>
                    Soma Feed: {sum} / {value.postsPerMonth} posts
                  </span>
                ) : (
                  <span className="text-[11px] text-zinc-400">Deixe 0 para distribuir automaticamente</span>
                );
              })()}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { key: "reels", label: "Vídeos (Reels)" },
                  { key: "staticPost", label: "Artes estáticas" },
                  { key: "carousel", label: "Carrosséis" },
                ] as const
              ).map(({ key, label }) => {
                const currentCounts = {
                  reels: value.formatCounts?.reels ?? 0,
                  staticPost: value.formatCounts?.staticPost ?? 0,
                  carousel: value.formatCounts?.carousel ?? 0,
                  stories: value.formatCounts?.stories ?? 0,
                };
                if (formatInputMode === "percent") {
                  return (
                    <label key={key} className="block text-[11px] font-medium text-zinc-600">
                      {label} (%) — ≈ {currentCounts[key]}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={formatPercents[key]}
                        onChange={e => {
                          const nextPct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          const nextPercents = { ...formatPercents, [key]: nextPct };
                          setFormatPercents(nextPercents);
                          const total = value.postsPerMonth || 0;
                          onChange({
                            ...value,
                            formatCounts: {
                              ...currentCounts,
                              [key]: Math.round((nextPct / 100) * total),
                            },
                          });
                        }}
                        className="mt-1 w-full h-8 px-2 bg-white border border-zinc-200 rounded-lg text-center font-mono text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                      />
                    </label>
                  );
                }
                return (
                  <label key={key} className="block text-[11px] font-medium text-zinc-600">
                    {label}
                    <input
                      type="number"
                      min={0}
                      max={31}
                      value={currentCounts[key]}
                      onChange={e => {
                        const nextVal = Math.max(0, Math.min(31, Number(e.target.value) || 0));
                        onChange({
                          ...value,
                          formatCounts: { ...currentCounts, [key]: nextVal },
                        });
                      }}
                      className="mt-1 w-full h-8 px-2 bg-white border border-zinc-200 rounded-lg text-center font-mono text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Stories Extras (fora da grade do Feed) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2">
            <div>
              <span className="block text-xs font-semibold text-zinc-800">
                Stories (Extra · fora da grade do Feed)
              </span>
              <span className="text-[11px] text-zinc-500">
                Não soma nos {value.postsPerMonth} posts do Feed; entra como conteúdo extra em qualquer dia.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                min={0}
                max={31}
                aria-label="Stories extras"
                value={value.formatCounts?.stories ?? 0}
                onChange={e => {
                  const nextVal = Math.max(0, Math.min(31, Number(e.target.value) || 0));
                  const currentCounts = {
                    reels: value.formatCounts?.reels ?? 0,
                    staticPost: value.formatCounts?.staticPost ?? 0,
                    carousel: value.formatCounts?.carousel ?? 0,
                    stories: nextVal,
                  };
                  onChange({ ...value, formatCounts: currentCounts });
                }}
                className="w-16 h-8 px-2 bg-zinc-50 border border-zinc-200 rounded-lg text-center font-mono text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
              <span className="text-[11px] text-zinc-500">extras</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Dias da semana preferenciais */}
      <div className="bg-zinc-50/70 border border-zinc-200 rounded-xl p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-medium text-zinc-900">
            Dias da semana preferenciais
          </label>
          <span className="text-xs text-zinc-500">Distribuição sugerida</span>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {weekdays.map((day, idx) => {
            const isSelected = value.weekdays.includes(idx);
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  const nextWeekdays = isSelected
                    ? value.weekdays.filter(item => item !== idx)
                    : [...value.weekdays, idx];
                  let nextCount = value.postsPerMonth;
                  if (isByWeekdays) {
                    const [year, monthNum] = currentMonth.split("-").map(Number);
                    const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
                    const matchingCount = Array.from({ length: lastDay }, (_, i) =>
                      new Date(Date.UTC(year, monthNum - 1, i + 1)).getUTCDay(),
                    ).filter(day => nextWeekdays.includes(day)).length;
                    nextCount = Math.max(1, matchingCount);
                  }
                  onChange({
                    ...value,
                    weekdays: nextWeekdays,
                    postsPerMonth: nextCount,
                    customDates: undefined, // recalcula baseado nos novos dias
                  });
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${isSelected
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300"
                  }`}
              >
                {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={1.5} />}
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Calendário Interativo para Planejamento de Datas */}
      <div className="border border-zinc-200 rounded-xl overflow-hidden bg-white">
        {/* Cabeçalho do Calendário */}
        <div className="bg-zinc-900 text-white px-3.5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-zinc-400" strokeWidth={1.5} />
            <span className="text-xs font-medium capitalize">{monthLabel}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              title="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              title="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Sub-barra com resumo e ações rápidas */}
        <div className="px-3.5 py-2 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-zinc-800 font-mono tabular-nums">
              {selectedDates.length} de {value.postsPerMonth} posts planejados
            </span>
            {selectedDates.length === value.postsPerMonth ? (
              <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.2 rounded font-medium border border-emerald-200 text-[11px]">
                <Check className="w-3 h-3" strokeWidth={1.5} /> Completo
              </span>
            ) : selectedDates.length < value.postsPerMonth ? (
              <span className="text-amber-800 bg-amber-50 px-2 py-0.2 rounded font-medium border border-amber-200 text-[11px]">
                Faltam {value.postsPerMonth - selectedDates.length} datas
              </span>
            ) : (
              <span className="text-zinc-700 bg-zinc-100 px-2 py-0.2 rounded font-medium border border-zinc-200 text-[11px]">
                +{selectedDates.length - value.postsPerMonth} extras
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoDistribute}
              className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-950 font-medium px-2 py-1 rounded hover:bg-zinc-100 transition-colors text-[11px]"
              title="Auto-distribuir pelos dias da semana"
            >
              <Sparkles className="w-3 h-3 text-zinc-400" strokeWidth={1.5} />
              Auto-distribuir
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...value, customDates: [] })}
              className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-700 font-medium px-2 py-1 rounded hover:bg-zinc-100 transition-colors text-[11px]"
              title="Limpar todas as datas deste mês"
            >
              <RotateCcw className="w-3 h-3 text-zinc-400" strokeWidth={1.5} />
              Limpar
            </button>
          </div>
        </div>

        {/* Grade dos dias da semana */}
        <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-[11px] font-medium text-zinc-500 py-1.5">
          {weekdays.map(w => (
            <div key={w}>{w}</div>
          ))}
        </div>

        {/* Células do Calendário */}
        <div className="grid grid-cols-7 gap-1 p-2 bg-zinc-50/40">
          {calendarGrid.map((cell, idx) => {
            if (!cell.isCurrentMonth) {
              return <div key={`empty-${idx}`} className="h-10 rounded-lg bg-transparent" />;
            }

            const isSelected = selectedDates.includes(cell.dateStr);
            const postOrder = isSelected ? selectedDates.indexOf(cell.dateStr) + 1 : null;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => toggleDate(cell.dateStr)}
                className={`relative h-10 rounded-lg border text-xs flex flex-col items-center justify-center transition-colors ${isSelected
                  ? "bg-zinc-900 text-white font-medium border-zinc-900"
                  : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50"
                  }`}
                title={isSelected ? `Post #${postOrder}: ${cell.dateStr} (Clique para remover)` : `Clique para agendar post em ${cell.dateStr}`}
              >
                <span className="text-xs leading-none font-mono tabular-nums">{cell.dayNumber}</span>
                {isSelected && (
                  <span className="text-[9px] font-mono font-medium text-zinc-300 mt-0.5">
                    #{postOrder}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Lista/Timeline resumida dos posts */}
        {selectedDates.length > 0 && (
          <div className="p-3 bg-white border-t border-zinc-200">
            <span className="block text-[11px] font-medium text-zinc-500 mb-2">
              Cronograma de datas agendadas ({selectedDates.length} posts):
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {selectedDates.map((dateStr, i) => {
                const [y, m, d] = dateStr.split("-");
                return (
                  <span
                    key={dateStr}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-50 border border-zinc-200 text-zinc-800 text-xs font-mono tabular-nums"
                  >
                    <span className="text-[10px] text-zinc-400">#{i + 1}</span>
                    <span>{d}/{m}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

type ProjectPost = {
  id: string;
  title: string;
  centralIdea?: string | null;
  scheduledDate: string | null;
  scheduledTime?: string | null;
  status: string;
  archivedAt: string | null;
  format?: string | null;
  editorialLineId?: string | null;
  pillarId?: string | null;
  pillarName?: string | null;
  themeName?: string | null;
  themeObjective?: string | null;
  offerName?: string | null;
  targetAudienceName?: string | null;
  toneOfVoice?: string | null;
  callToAction?: string | null;
  editorialBrief?: Record<string, unknown> | null;
  formatConfig?: Record<string, unknown> | null;
  projectPostNumber?: number | null;
  macroTopicId?: string | null;
  microTopicId?: string | null;
  hookType?: "SEASONAL" | "NEWS" | "TREND" | "CAMPAIGN" | null;
  hookLabel?: string | null;
};
type PillarBalanceOption = {
  id: string;
  name: string;
  weightPercent: number;
  defaultCta?: string | null;
};
type EditorialLineOption = {
  id: string;
  pillarId: string | null;
  pillarName: string;
  theme: string;
  objective?: string | null;
  preferredFormats?: string[];
  isFixedSeries?: boolean;
  seriesName?: string | null;
};
type MacroTopicOption = {
  id: string;
  name: string;
  catalogItemId?: string | null;
  weightPercent?: number | null;
};
type MicroTopicOption = {
  id: string;
  macroTopicId: string;
  name: string;
};
type CatalogOfferOption = {
  id: string;
  name: string;
  type: string;
  category?: string | null;
  targetPainPoints?: string | null;
};
type ClientStrategyOptions = {
  audiences: { id: string; name: string; painPoints?: string[]; isDefault?: boolean }[];
  speakers: string[];
  voices: string[];
  tones: string[];
  ctas: string[];
  pains: string[];
  regulatoryRestrictions?: string;
};
type Plan = {
  schedule: SocialMediaSchedule | null;
  months: string[];
  posts: ProjectPost[];
  pillars?: PillarBalanceOption[];
  editorialLines?: EditorialLineOption[];
  macroTopics?: MacroTopicOption[];
  microTopics?: MicroTopicOption[];
  catalogOffers?: CatalogOfferOption[];
  clientStrategy?: ClientStrategyOptions;
};
const POST_FORMATS = ["Carrossel", "Reels", "Post estático", "Stories", "Post em texto"];
const actionClass = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer";

export function ProjectSocialMediaPlan({ projectId, startDate, archived }: {
  projectId: string;
  startDate: string;
  archived: boolean;
}) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [schedule, setSchedule] = useState<SocialMediaSchedule>(defaultSchedule);
  const [month, setMonth] = useState("");
  const [firstMonth, setFirstMonth] = useState(startDate.slice(0, 7));
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [savingPostId, setSavingPostId] = useState<string | null>(null);
  const [titleDrafts, setTitleDrafts] = useState<Record<string, string>>({});
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({});
  const [ideaDrafts, setIdeaDrafts] = useState<Record<string, string>>({});
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [configCollapsed, setConfigCollapsed] = useState(false);
  const url = `/api/projects/${projectId}/social-media`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(month ? `${url}?month=${month}` : url, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        return data as Plan;
      })
      .then(data => {
        setPlan(data);
        setSchedule(data.schedule ?? defaultSchedule);
        const drafts: Record<string, string> = {};
        const nextIdeas: Record<string, string> = {};
        const nextGoals: Record<string, string> = {};
        for (const p of data.posts) {
          drafts[p.id] = p.title;
          nextIdeas[p.id] = p.centralIdea || "";
          const briefGoal = typeof p.editorialBrief?.goal === "string" ? p.editorialBrief.goal : "";
          nextGoals[p.id] = briefGoal || p.themeObjective || "";
        }
        setTitleDrafts(drafts);
        setIdeaDrafts(nextIdeas);
        setGoalDrafts(nextGoals);
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [url, month, revision]);

  const latest = plan?.months[0];
  const activeMonth = month || latest || "";
  const nextMonth = latest ? nextProjectMonth(latest) : firstMonth;
  const dirty = !plan?.schedule || schedule.postsPerMonth !== plan.schedule.postsPerMonth ||
    schedule.weekdays.length !== plan.schedule.weekdays.length ||
    schedule.weekdays.some(day => !plan.schedule?.weekdays.includes(day)) ||
    JSON.stringify(schedule.formatCounts || {}) !== JSON.stringify(plan.schedule.formatCounts || {}) ||
    JSON.stringify(schedule.customDates || []) !== JSON.stringify(plan.schedule.customDates || []);

  async function save(action: "SAVE" | "PLAN") {
    if (action === "SAVE" && !schedule.weekdays.length) {
      setError("Selecione pelo menos um dia de publicação.");
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "SAVE"
            ? { action, schedule, ...(activeMonth ? { month: activeMonth } : {}) }
            : { action, month: nextMonth },
        ),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (action === "PLAN") setMonth(nextMonth);
      if (action === "SAVE") {
        setFeedback(
          activeMonth
            ? "Configuração salva e posts em planejamento reorganizados (posts que já avançaram de status foram preservados)."
            : "Configuração salva.",
        );
      }
      setRevision(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar o planejamento.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePost(
    postId: string,
    patch: {
      title?: string;
      centralIdea?: string | null;
      scheduledDate?: string | null;
      scheduledTime?: string | null;
      format?: string | null;
      editorialLineId?: string | null;
      offerName?: string | null;
      targetAudienceName?: string | null;
      toneOfVoice?: string | null;
      callToAction?: string | null;
      editorialBrief?: Record<string, unknown> | null;
      formatConfig?: Record<string, unknown> | null;
      macroTopicId?: string | null;
      microTopicId?: string | null;
      hookType?: "SEASONAL" | "NEWS" | "TREND" | "CAMPAIGN" | null;
      hookLabel?: string | null;
    }
  ) {
    setSavingPostId(postId);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_POST", postId, ...patch }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRevision(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar o post.");
    } finally {
      setSavingPostId(null);
    }
  }

  async function autoOrganizeMonth() {
    if (!activeMonth) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "AUTO_ORGANIZE", month: activeMonth }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setFeedback("Pilares, serviços e formatos distribuídos automaticamente nos posts deste mês.");
      setRevision(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível organizar os posts.");
    } finally {
      setBusy(false);
    }
  }

  async function addPostToMonth(format: "Carrossel" | "Stories" = "Carrossel") {
    if (!activeMonth) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADD_POST", month: activeMonth, format }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setFeedback(
        format === "Stories"
          ? "Story extra adicionado ao planejamento do mês."
          : "Novo post de feed adicionado ao planejamento do mês.",
      );
      setRevision(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível adicionar o post.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePost(post: ProjectPost) {
    if (!(await confirmAction({ title: "Excluir post planejado", message: `Excluir o post "${post.title}"? Esta ação remove o post do planejamento e do calendário.`, confirmLabel: "Excluir post", tone: "danger" }))) return;
    setSavingPostId(post.id);
    setError("");
    setFeedback("");
    try {
      const response = await fetch(`${url}?postId=${encodeURIComponent(post.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRevision(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir o post.");
    } finally {
      setSavingPostId(null);
    }
  }

  async function deleteMonth() {
    if (!activeMonth) return;
    if (!(await confirmAction({ title: "Excluir posts do mês", message: `Excluir todos os posts planejados do mês ${activeMonth.split("-").reverse().join("/")}?`, confirmLabel: "Excluir mês", tone: "danger" }))) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch(`${url}?month=${encodeURIComponent(activeMonth)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMonth("");
      setFeedback("Mês removido do planejamento.");
      setRevision(v => v + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir o mês.");
    } finally {
      setBusy(false);
    }
  }

  const editorialLines = plan?.editorialLines ?? [];
  const catalogOffers = plan?.catalogOffers ?? [];

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Planejamento de Social Media</h2>
          <p className="text-xs text-slate-500">Defina a cadência, organize pilares, serviços e formatos antes de enviar para o Brainstorm.</p>
        </div>
        {plan && !archived && (
          <button
            type="button"
            onClick={() => setConfigCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-slate-500" />
            {configCollapsed ? "Expandir configuração" : "Minimizar configuração"}
            {configCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
      {feedback && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{feedback}</p>}
      {!plan && !error && <p className="text-sm text-slate-600">Carregando planejamento…</p>}
      {!configCollapsed && plan && !archived && (
        <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save("SAVE"); }}>
          <SocialMediaScheduleFields value={schedule} onChange={setSchedule} baseDate={nextMonth || startDate} />
          <button className={actionClass} disabled={busy || !dirty}>Salvar configuração</button>
        </form>
      )}
      {!configCollapsed && plan?.schedule && !archived && (
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          {!latest && <label className="text-sm font-medium text-slate-700">Primeiro mês
            <input className="ml-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm" type="month" min={startDate.slice(0, 7)}
              value={firstMonth} onChange={event => setFirstMonth(event.target.value)} />
          </label>}
          <button type="button" className={actionClass} disabled={busy || dirty || !nextMonth} onClick={() => void save("PLAN")}>
            {latest ? "Planejar próximo mês" : "Planejar primeiro mês"} {nextMonth && `(${nextMonth.split("-").reverse().join("/")})`}
          </button>
        </div>
      )}
      {!!plan?.months.length && (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-slate-700">Mês planejado
                <select
                  className="ml-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  value={activeMonth}
                  onChange={event => setMonth(event.target.value)}
                >
                  {plan.months.map(value => <option key={value} value={value}>{value.split("-").reverse().join("/")}</option>)}
                </select>
              </label>
              {(() => {
                const feedCount = plan.posts.filter((p) => p.format !== "Stories").length;
                const storiesCount = plan.posts.filter((p) => p.format === "Stories").length;
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                      {feedCount} {feedCount === 1 ? "post de feed" : "posts de feed"}
                    </span>
                    {storiesCount > 0 && (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                        +{storiesCount} {storiesCount === 1 ? "story extra" : "stories extras"}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>

            {!archived && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void addPostToMonth("Carrossel")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                  title="Adicionar mais um post de feed planejado neste mês"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar post
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void addPostToMonth("Stories")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 transition cursor-pointer"
                  title="Adicionar um Story extra fora da grade de feed em qualquer dia"
                >
                  <Plus className="h-3.5 w-3.5" />
                  + Story Extra
                </button>
                {!!plan.posts.length && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void autoOrganizeMonth()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                    title="Distribui automaticamente pilares da linha editorial, produtos/serviços e formatos variados nos posts do mês"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Organização Automática
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void deleteMonth()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition cursor-pointer"
                  title="Excluir todos os posts deste mês"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir mês
                </button>
              </div>
            )}
          </div>

          {/* Alerta fixo de restrição regulatória */}
          {plan.clientStrategy?.regulatoryRestrictions?.trim() && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Restrição Regulatória: </span>
                <span>{plan.clientStrategy.regulatoryRestrictions}</span>
              </div>
            </div>
          )}

          {/* Barra de Saldo ao Vivo das Cotas (%) dos Pilares */}
          {(() => {
            const pillarsList = (plan.pillars || []).filter((p) => p.weightPercent > 0);
            if (!pillarsList.length || !plan.posts.length) return null;
            const activePosts = plan.posts.filter((p) => !p.archivedAt && p.format !== "Stories");
            const quotas = calculateHamiltonQuotas(
              pillarsList.map((p) => ({ id: p.id, weightPercent: p.weightPercent })),
              activePosts.length,
            );
            const linePillarMap = new Map((plan.editorialLines || []).map((l) => [l.id, l.pillarId]));
            return (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
                <span className="font-bold text-slate-600 text-[11px] uppercase tracking-wider">
                  Saldo do Mês:
                </span>
                {pillarsList.map((p) => {
                  const used = activePosts.filter(
                    (post) => post.editorialLineId && linePillarMap.get(post.editorialLineId) === p.id,
                  ).length;
                  const target = quotas[p.id] ?? 0;
                  const ok = used === target;
                  return (
                    <span
                      key={p.id}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                        ok
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : used > target
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {p.name}: {used}/{target}
                    </span>
                  );
                })}
              </div>
            );
          })()}

          <div className="space-y-2.5">
            {plan.posts.map((post, idx) => {
              const isSaving = savingPostId === post.id;
              const draftTitle = titleDrafts[post.id] ?? post.title;
              const numberLabel = String(post.projectPostNumber ?? idx + 1).padStart(2, "0");
              const locked = Boolean(post.archivedAt || archived);
              return (
                <div
                  key={post.id}
                  className={`rounded-xl border-2 border-emerald-300/90 bg-white p-3.5 shadow-2xs transition hover:border-emerald-400 ${isSaving ? "opacity-75" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-1 min-w-[220px] items-center gap-2">
                      {!draftTitle.trim().startsWith("#") && (
                        <span className="inline-flex h-6 min-w-7 items-center justify-center rounded-md bg-zinc-900 px-1.5 text-[11px] font-mono font-bold text-white">
                          #{numberLabel}
                        </span>
                      )}
                      <input
                        type="text"
                        disabled={locked}
                        value={draftTitle}
                        onChange={e => setTitleDrafts(prev => ({ ...prev, [post.id]: e.target.value }))}
                        onBlur={() => {
                          const trimmed = draftTitle.trim();
                          if (trimmed && trimmed !== post.title) {
                            void updatePost(post.id, { title: trimmed });
                          }
                        }}
                        onKeyDown={e => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        aria-label={`Título do post ${numberLabel}`}
                        className="w-full rounded-lg border border-transparent bg-slate-50/70 px-2.5 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {post.archivedAt ? "Arquivado" : statusLabels[post.status] || post.status}
                      </span>
                      {!locked && (
                        <>
                          <Link
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 transition"
                            href={`/prompt-creator/saved?postId=${post.id}`}
                          >
                            Feed & Criativos
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-2xs"
                            href={`/prompt-creator?projectPostId=${post.id}`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Abrir no Estúdio Criativo
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setExpandedPosts(prev => ({ ...prev, [post.id]: !prev[post.id] }))}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                            title="Definir público, tom, CTA e especificações técnicas deste post"
                          >
                            <Sliders className="h-3 w-3" />
                            Especificações
                            {expandedPosts[post.id] ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => void deletePost(post)}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                            title="Excluir post do planejamento"
                            aria-label={`Excluir ${post.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <label className="block">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Data agendada
                      </span>
                      <input
                        type="date"
                        disabled={locked}
                        value={post.scheduledDate?.slice(0, 10) || ""}
                        onChange={e => void updatePost(post.id, { scheduledDate: e.target.value || null })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                      />
                    </label>

                    <label className="block">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Pilar / Linha Editorial
                      </span>
                      <select
                        disabled={locked}
                        value={post.editorialLineId || ""}
                        onChange={e => void updatePost(post.id, { editorialLineId: e.target.value || null })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                      >
                        <option value="">Definir no brainstorm</option>
                        {editorialLines.map(line => (
                          <option key={line.id} value={line.id}>
                            [{line.pillarName}] {line.theme}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Serviço / Produto
                      </span>
                      <select
                        disabled={locked}
                        value={post.offerName === "Institucional / Marca" ? "" : (post.offerName || "")}
                        onChange={e => void updatePost(post.id, { offerName: e.target.value || null })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                      >
                        <option value="">Institucional / Marca</option>
                        {catalogOffers.map(offer => (
                          <option key={offer.id} value={offer.name}>
                            {offer.type === "SERVICE" ? "Serviço" : "Produto"}: {offer.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Tipo / Formato
                      </span>
                      <select
                        disabled={locked}
                        value={post.format || "Post estático"}
                        onChange={e => void updatePost(post.id, { format: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                      >
                        {POST_FORMATS.map(fmt => (
                          <option key={fmt} value={fmt}>
                            {fmt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Linha complementar: Assunto Macro, Micro Assunto e Gancho de Momento */}
                  {((plan.macroTopics && plan.macroTopics.length > 0) || post.hookType || post.hookLabel || true) && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-2.5 pt-2.5 border-t border-slate-100">
                      <label className="block">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Assunto Macro
                        </span>
                        <select
                          disabled={locked}
                          value={post.macroTopicId || ""}
                          onChange={e =>
                            void updatePost(post.id, {
                              macroTopicId: e.target.value || null,
                              microTopicId: null,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                        >
                          <option value="">Opcional / Livre</option>
                          {(plan.macroTopics || []).map(m => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Micro Assunto
                        </span>
                        <select
                          disabled={locked || !post.macroTopicId}
                          value={post.microTopicId || ""}
                          onChange={e => void updatePost(post.id, { microTopicId: e.target.value || null })}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                        >
                          <option value="">
                            {post.macroTopicId ? "Escolha um recorte..." : "Selecione o Macro antes"}
                          </option>
                          {(plan.microTopics || [])
                            .filter(mi => mi.macroTopicId === post.macroTopicId)
                            .map(mi => (
                              <option key={mi.id} value={mi.id}>{mi.name}</option>
                            ))}
                        </select>
                      </label>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Gancho Momento
                          </span>
                          <select
                            disabled={locked}
                            value={post.hookType || ""}
                            onChange={e =>
                              void updatePost(post.id, {
                                hookType: (e.target.value || null) as ProjectPost["hookType"],
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                          >
                            <option value="">Evergreen</option>
                            <option value="SEASONAL">Sazonal</option>
                            <option value="NEWS">Notícia</option>
                            <option value="TREND">Trend</option>
                            <option value="CAMPAIGN">Campanha</option>
                          </select>
                        </label>
                        <label className="block">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Detalhe Gancho
                          </span>
                          <AutoTextarea
                            disabled={locked || !post.hookType}
                            defaultValue={post.hookLabel || ""}
                            onBlur={e => {
                              const next = e.target.value.trim() || null;
                              if (next !== (post.hookLabel || null)) {
                                void updatePost(post.id, { hookLabel: next });
                              }
                            }}
                            placeholder="Ex.: Dia das Mães"
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Resumo estratégico rápido */}
                  {(() => {
                    const specs = parseFormatSpecs(post.formatConfig);
                    const writerFmt = normalizeWriterFormat(post.format);
                    const eb = (post.editorialBrief || {}) as Record<string, unknown>;
                    const specPill =
                      writerFmt === "REELS"
                        ? `${specs.reelsDuration.split("(")[0].trim()} · ${specs.reelsStyle.split("(")[0].trim()}`
                        : writerFmt === "CAROUSEL"
                          ? `${specs.carouselSlides} slides · ${specs.carouselType.split("/")[0].trim()}`
                          : `${specs.captionLength.split("(")[0].trim()} · ${specs.captionStructure.split("(")[0].trim()}`;
                    const aud = post.targetAudienceName || (typeof eb.audience === "string" ? eb.audience : "");
                    const funnel = typeof eb.funnel === "string" ? FUNNEL_STAGES[eb.funnel as keyof typeof FUNNEL_STAGES] : "";
                    return (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium">{specPill}</span>
                        {aud && <span className="rounded-md bg-emerald-50 text-emerald-800 px-2 py-0.5 font-medium">Público: {aud}</span>}
                        {funnel && <span className="rounded-md bg-blue-50 text-blue-800 px-2 py-0.5 font-medium">{funnel}</span>}
                        {post.centralIdea?.trim() && <span className="rounded-md bg-amber-50 text-amber-900 px-2 py-0.5 font-medium truncate max-w-xs">Pauta: {post.centralIdea}</span>}
                      </div>
                    );
                  })()}

                  {/* Detalhes & Especificações Técnicas Expansíveis do Post */}
                  {expandedPosts[post.id] && (() => {
                    const specs = parseFormatSpecs(post.formatConfig);
                    const writerFmt = normalizeWriterFormat(post.format);
                    const eb = (post.editorialBrief || {}) as Record<string, string | undefined>;
                    const strat = plan?.clientStrategy;
                    const audiences = Array.from(new Set(strat?.audiences.map(a => a.name) || []));
                    const speakers = Array.from(new Set(strat?.speakers || []));
                    const voices = Array.from(new Set(strat?.voices || []));
                    const tones = Array.from(new Set([...(strat?.tones || []), ...DEFAULT_TONES]));
                    const ctas = Array.from(new Set([...(strat?.ctas || []), ...DEFAULT_CTAS]));
                    const matchedOfferObj = catalogOffers.find(o => o.name === post.offerName);
                    const offerPains = (matchedOfferObj?.targetPainPoints || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                    const pains = Array.from(new Set([...offerPains, ...(strat?.audiences.flatMap(a => a.painPoints || []) || []), ...(strat?.pains || [])]));

                    const patchBrief = (briefPatch: Record<string, string>) => {
                      const merged = {
                        themeId: post.editorialLineId || eb.themeId || "",
                        speaker: eb.speaker || speakers[0] || "",
                        voice: eb.voice || voices[0] || "",
                        audience: post.targetAudienceName || eb.audience || audiences[0] || "",
                        funnel: eb.funnel || "TOP",
                        journey: eb.journey || "DISCOVERY",
                        goal: goalDrafts[post.id] || eb.goal || post.themeObjective || "",
                        pain: eb.pain || "NOT_APPLICABLE",
                        tone: post.toneOfVoice || eb.tone || tones[0] || "",
                        cta: post.callToAction || eb.cta || ctas[0] || "",
                        ...briefPatch,
                      };
                      void updatePost(post.id, { editorialBrief: merged });
                    };

                    const patchSpecs = (nextPartial: Partial<FormatSpecsConfig>) => {
                      void updatePost(post.id, { formatConfig: { ...specs, ...nextPartial } });
                    };

                    return (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-3 bg-slate-50/60 rounded-xl p-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Horário</span>
                            <input
                              type="time"
                              disabled={locked}
                              value={(post.scheduledTime || "18:00").slice(0, 5)}
                              onChange={e => void updatePost(post.id, { scheduledTime: e.target.value ? `${e.target.value}:00` : null })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            />
                          </label>
                          <label className="block sm:col-span-2">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Ideia Central / Pauta Inicial</span>
                            <AutoTextarea
                              disabled={locked}
                              placeholder="Descreva a pauta ou gancho inicial já definido..."
                              value={ideaDrafts[post.id] ?? (post.centralIdea || "")}
                              onChange={e => setIdeaDrafts(prev => ({ ...prev, [post.id]: e.target.value }))}
                              onBlur={() => {
                                const val = (ideaDrafts[post.id] ?? "").trim();
                                if (val !== (post.centralIdea || "").trim()) void updatePost(post.id, { centralIdea: val });
                              }}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Público-Alvo</span>
                            <select
                              disabled={locked}
                              value={post.targetAudienceName || eb.audience || ""}
                              onChange={e => {
                                void updatePost(post.id, {
                                  targetAudienceName: e.target.value || null,
                                  editorialBrief: { ...(post.editorialBrief || {}), audience: e.target.value },
                                });
                              }}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Padrão do cliente</option>
                              {audiences.map(a => <option key={a} value={a}>{a}</option>)}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Quem Comunica</span>
                            <select
                              disabled={locked}
                              value={eb.speaker || ""}
                              onChange={e => patchBrief({ speaker: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Padrão do DNA</option>
                              {speakers.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Porta-Voz / Estilo</span>
                            <select
                              disabled={locked}
                              value={eb.voice || ""}
                              onChange={e => patchBrief({ voice: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Padrão do DNA</option>
                              {voices.map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Funil & Jornada</span>
                            <select
                              disabled={locked}
                              value={eb.funnel || "TOP"}
                              onChange={e => {
                                const f = e.target.value;
                                const j = f === "BOTTOM" ? "DECISION" : f === "AFTER_SALE" ? "RETENTION" : f === "MIDDLE" ? "CONSIDERATION" : "DISCOVERY";
                                patchBrief({ funnel: f, journey: j });
                              }}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              {Object.entries(FUNNEL_STAGES).map(([k, label]) => (
                                <option key={k} value={k}>{label} ({JOURNEY_STAGES[k === "BOTTOM" ? "DECISION" : k === "AFTER_SALE" ? "RETENTION" : k === "MIDDLE" ? "CONSIDERATION" : "DISCOVERY"]})</option>
                              ))}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Dor Abordada</span>
                            <select
                              disabled={locked}
                              value={eb.pain || ""}
                              onChange={e => patchBrief({ pain: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Definir / Automática</option>
                              <option value="NOT_APPLICABLE">Não se aplica (pauta educativa)</option>
                              {pains.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Tom de Voz</span>
                            <select
                              disabled={locked}
                              value={post.toneOfVoice || eb.tone || ""}
                              onChange={e => void updatePost(post.id, { toneOfVoice: e.target.value || null, editorialBrief: { ...(post.editorialBrief || {}), tone: e.target.value } })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Padrão do cliente</option>
                              {tones.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          </label>

                          <label className="block">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">CTA</span>
                            <select
                              disabled={locked}
                              value={post.callToAction || eb.cta || ""}
                              onChange={e => void updatePost(post.id, { callToAction: e.target.value || null, editorialBrief: { ...(post.editorialBrief || {}), cta: e.target.value } })}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <option value="">Padrão do cliente</option>
                              {ctas.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </label>

                          <div className="block space-y-1">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Objetivo da Peça</span>
                            {!locked && (
                              <select
                                value=""
                                onChange={e => {
                                  const chosen = e.target.value;
                                  if (!chosen) return;
                                  setGoalDrafts(prev => ({ ...prev, [post.id]: chosen }));
                                  patchBrief({ goal: chosen });
                                }}
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 focus:outline-none focus:border-emerald-500"
                              >
                                <option value="">Atalhos por pilar (10 sugestões)...</option>
                                {getGoalPresetsForPillar(post.pillarName).map(preset => (
                                  <option key={preset} value={preset}>{preset}</option>
                                ))}
                              </select>
                            )}
                            <AutoTextarea
                              disabled={locked}
                              placeholder="Ex.: Educar e gerar autoridade"
                              value={goalDrafts[post.id] ?? (eb.goal || post.themeObjective || "")}
                              onChange={e => setGoalDrafts(prev => ({ ...prev, [post.id]: e.target.value }))}
                              onBlur={() => {
                                const val = (goalDrafts[post.id] ?? "").trim();
                                if (val && val !== (eb.goal || "")) patchBrief({ goal: val });
                              }}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                            />
                          </div>
                        </div>

                        {/* Especificações Técnicas Específicas do Formato */}
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                            Especificações Técnicas ({post.format || "Post estático"})
                          </span>
                          {writerFmt === "REELS" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select disabled={locked} value={specs.reelsDuration} onChange={e => patchSpecs({ reelsDuration: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {REELS_DURATION_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                              </select>
                              <select disabled={locked} value={specs.reelsStyle} onChange={e => patchSpecs({ reelsStyle: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {REELS_STYLE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                            </div>
                          )}
                          {writerFmt === "CAROUSEL" && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select disabled={locked} value={specs.carouselSlides} onChange={e => patchSpecs({ carouselSlides: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAROUSEL_SLIDE_COUNTS.map(n => <option key={n} value={n}>{n} slides</option>)}
                              </select>
                              <select disabled={locked} value={specs.carouselType} onChange={e => patchSpecs({ carouselType: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAROUSEL_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                              <select disabled={locked} value={specs.carouselWordLimit} onChange={e => patchSpecs({ carouselWordLimit: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAROUSEL_DENSITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                            </div>
                          )}
                          {writerFmt === "CAPTION" && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select disabled={locked} value={specs.captionLength} onChange={e => patchSpecs({ captionLength: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAPTION_LENGTH_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                              </select>
                              <select disabled={locked} value={specs.captionStructure} onChange={e => patchSpecs({ captionStructure: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAPTION_STRUCTURE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                              <select disabled={locked} value={specs.captionEmojiLevel} onChange={e => patchSpecs({ captionEmojiLevel: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                                {CAPTION_EMOJI_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                            </div>
                          )}
                          {writerFmt === "LANDING_PAGE" && (
                            <select disabled={locked} value={specs.lpGoal} onChange={e => patchSpecs({ lpGoal: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                              {LP_GOAL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
          {!plan.posts.length && <p className="text-sm text-slate-600">Nenhum post neste planejamento.</p>}
        </div>
      )}
    </section>
  );
}
