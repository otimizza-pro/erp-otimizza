import { parseFragment } from "parse5";
import { isMajorHolidayOrCommercial, seasonalDates } from "@/modules/clients/seasonal-calendar";
import { loadSeasonalMonth } from "@/modules/clients/seasonal-source";
import { loadAiClientContext, type AiClientContext } from "@/lib/ai/client-context";
import { query } from "@/lib/db/pool";
import type { BrainstormMode } from "./brainstorm-modes";

export interface BrainstormSource {
  key: string;
  title: string;
  date: string;
  url?: string;
  horizon?: "10_DAYS" | "60_DAYS_HOLIDAY";
}

export function normalizeBrainstormText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function brainstormDay(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(now);
}

export function shiftBrainstormDay(day: string, days: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function seasonalKey(date: string, title: string) {
  return date + ":" + normalizeBrainstormText(title);
}

async function readDailyDiscoveryCache(cacheKey: string, today: string): Promise<BrainstormSource[] | null> {
  try {
    const res = await query<{ payload: BrainstormSource[] }>(
      `SELECT payload FROM content_brainstorm_discovery_cache
       WHERE cache_key = $1 AND cache_date = $2::date
       LIMIT 1`,
      [cacheKey, today],
    );
    const payload = res.rows[0]?.payload;
    return Array.isArray(payload) ? payload : null;
  } catch {
    return null;
  }
}

async function writeDailyDiscoveryCache(cacheKey: string, today: string, payload: BrainstormSource[]): Promise<void> {
  try {
    await query(
      `INSERT INTO content_brainstorm_discovery_cache (cache_key, cache_date, payload)
       VALUES ($1, $2::date, $3::jsonb)
       ON CONFLICT (cache_key, cache_date) DO UPDATE
       SET payload = EXCLUDED.payload, created_at = NOW()`,
      [cacheKey, today, JSON.stringify(payload)],
    );
    await query(
      `DELETE FROM content_brainstorm_discovery_cache WHERE cache_date < ($1::date - INTERVAL '7 days')`,
      [today],
    );
  } catch {
    // Non-blocking if cache table isn't available yet
  }
}

export function seasonalSources(today: string): BrainstormSource[] {
  const end10 = shiftBrainstormDay(today, 9);
  const end60 = shiftBrainstormDay(today, 59);
  const years = new Set([Number(today.slice(0, 4)), Number(end60.slice(0, 4))]);
  return [...years]
    .flatMap(seasonalDates)
    .filter((event) => {
      if (event.date < today || event.date > end60) return false;
      if (event.date <= end10) return true;
      return isMajorHolidayOrCommercial(event);
    })
    .map((event) => ({
      date: event.date,
      title: event.name,
      key: seasonalKey(event.date, event.name),
      horizon: event.date <= end10 ? ("10_DAYS" as const) : ("60_DAYS_HOLIDAY" as const),
    }));
}

export async function clientSeasonalSources(today: string, clientId: string): Promise<BrainstormSource[]> {
  const end10 = shiftBrainstormDay(today, 9);
  const end60 = shiftBrainstormDay(today, 59);
  const months10 = [...new Set(Array.from({ length: 10 }, (_, offset) => shiftBrainstormDay(today, offset).slice(0, 7)))];

  // 1) Datas próprias cadastradas para este cliente + calendário externo dos próximos 10 dias
  const [custom, ...reference] = await Promise.all([
    query<{ date: string; name: string }>(
      "SELECT event_date::text AS date, name FROM content_seasonal_dates WHERE client_id = $1 AND archived_at IS NULL AND event_date BETWEEN $2 AND $3 ORDER BY event_date",
      [clientId, today, end60],
    ),
    ...months10.map((month) => {
      const [year, number] = month.split("-").map(Number);
      return loadSeasonalMonth(year, number);
    }),
  ]);

  const external10: BrainstormSource[] = reference.flatMap(({ events, sourceUrl, sourceAvailable }) =>
    events
      .filter((event) => event.date >= today && event.date <= end10)
      .map((event) => ({
        date: event.date,
        title: event.name,
        key: seasonalKey(event.date, event.name),
        url: sourceAvailable ? sourceUrl : undefined,
        horizon: "10_DAYS" as const,
      })),
  );

  // 2) Próximos 60 dias: apenas feriados nacionais e grandes datas comerciais (Páscoa, Dia das Mães, Black Friday, Natal...)
  const years = new Set([Number(today.slice(0, 4)), Number(end60.slice(0, 4))]);
  const major60: BrainstormSource[] = [...years]
    .flatMap(seasonalDates)
    .filter((event) => event.date > end10 && event.date <= end60 && isMajorHolidayOrCommercial(event))
    .map((event) => ({
      date: event.date,
      title: event.name,
      key: seasonalKey(event.date, event.name),
      horizon: "60_DAYS_HOLIDAY" as const,
    }));

  const own: BrainstormSource[] = custom.rows.map(({ date, name }) => ({
    date,
    title: name,
    key: seasonalKey(date, name),
    horizon: date <= end10 ? ("10_DAYS" as const) : ("60_DAYS_HOLIDAY" as const),
  }));

  return [...new Map([...external10, ...major60, ...own].map((source) => [source.key, source])).values()]
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function listUpcomingSeasonalSources(clientId: string) {
  const today = brainstormDay();
  const cacheKey = `SEASONAL:${clientId}`;
  const cached = await readDailyDiscoveryCache(cacheKey, today);
  if (cached) return cached;
  const fresh = await clientSeasonalSources(today, clientId);
  if (fresh.length > 0) await writeDailyDiscoveryCache(cacheKey, today, fresh);
  return fresh;
}

function rssField(item: string, name: string) {
  const raw = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1].trim() || "";
  const value = raw.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1");
  return parseFragment(value).childNodes.map((node) => (node.nodeName === "#text" && "value" in node ? node.value : "")).join("").trim();
}

function extractNewsSearchTopic(context: AiClientContext): string {
  const rawNiche = String(context.identity.market_niche || "").trim();
  const cleanNiche = rawNiche
    .split(/[.(;\n]/)[0]
    ?.replace(/\b(em|no|na|nos|nas|e região|região|sob medida|para)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleanNiche && cleanNiche.length >= 4) {
    return cleanNiche.split(" ").slice(0, 5).join(" ").slice(0, 60);
  }
  const firstMacro = context.macroTopics?.[0]?.name;
  if (typeof firstMacro === "string" && firstMacro.trim().length >= 4) {
    return firstMacro.trim().slice(0, 60);
  }
  return String(context.company.trade_name || context.company.name || "negócios").slice(0, 60);
}

export async function discoverBrainstormSources(
  mode: Exclude<BrainstormMode, "PILLARS" | "FREE">,
  today: string,
  context: AiClientContext,
): Promise<BrainstormSource[]> {
  if (mode === "SEASONAL") return clientSeasonalSources(today, context.companyId);

  const trends = mode === "TRENDS";
  const topic = trends ? "" : extractNewsSearchTopic(context);
  const feed = trends
    ? new URL("https://trends.google.com/trending/rss?geo=BR")
    : new URL("https://news.google.com/rss/search?hl=pt-BR&gl=BR&ceid=BR%3Apt-419");
  if (!trends) feed.searchParams.set("q", `${topic} when:7d`);

  const response = await fetch(feed.toString(), { signal: AbortSignal.timeout(8000), next: { revalidate: 900 } });
  if (!response.ok) throw new Error("A fonte de pesquisa do Brainstorm está indisponível.");
  const xml = await response.text();
  if (!/<rss[\s>]/i.test(xml)) throw new Error("A fonte de pesquisa retornou um formato inválido.");

  const cutoff = shiftBrainstormDay(today, trends ? -2 : -7);
  const sources = new Map<string, BrainstormSource>();
  for (const [item] of xml.matchAll(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi)) {
    const title = rssField(item, "title").slice(0, 250);
    const published = new Date(rssField(item, "pubDate"));
    const url = URL.parse(rssField(item, trends ? "ht:news_item_url" : "link"));
    if (!title || !Number.isFinite(published.getTime()) || (!trends && url?.protocol !== "https:")) continue;
    const date = brainstormDay(published);
    if (date < cutoff || date > today) continue;
    const key = normalizeBrainstormText(title.replace(/\s+-\s+[^-]+$/, ""));
    if (key && !sources.has(key)) {
      sources.set(key, {
        key,
        title,
        date,
        url: url?.protocol === "https:" ? url.href : "https://trends.google.com/trending?geo=BR",
      });
    }
  }

  return [...sources.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
}

export async function listDailyNewsAndTrends(clientId: string, forceRefresh = false): Promise<{
  news: BrainstormSource[];
  trends: BrainstormSource[];
}> {
  const today = brainstormDay();
  const newsKey = `NEWS:${clientId}`;
  const trendsKey = "TRENDS_BR";

  const [cachedNews, cachedTrends] = forceRefresh
    ? [null, null]
    : await Promise.all([readDailyDiscoveryCache(newsKey, today), readDailyDiscoveryCache(trendsKey, today)]);

  if (cachedNews && cachedTrends) {
    return { news: cachedNews, trends: cachedTrends };
  }

  const context = await loadAiClientContext(clientId);
  const [news, trends] = await Promise.all([
    cachedNews
      ? Promise.resolve(cachedNews)
      : discoverBrainstormSources("NEWS", today, context)
          .then(async (list) => {
            if (list.length > 0) await writeDailyDiscoveryCache(newsKey, today, list);
            return list;
          })
          .catch(() => []),
    cachedTrends
      ? Promise.resolve(cachedTrends)
      : discoverBrainstormSources("TRENDS", today, context)
          .then(async (list) => {
            if (list.length > 0) await writeDailyDiscoveryCache(trendsKey, today, list);
            return list;
          })
          .catch(() => []),
  ]);
  return { news, trends };
}
