export interface WeightedItem {
  id: string;
  weightPercent: number;
}

export interface MacroTopicHealthInput {
  id: string;
  name: string;
  catalogItemId?: string | null;
  weightPercent?: number | null;
  isArchived?: boolean;
}

export interface PriorityCatalogOffer {
  id: string;
  name: string;
}

export interface GuardrailWarning {
  code:
    | "PILLAR_WEIGHT_SUM"
    | "TOO_MANY_MACRO_TOPICS"
    | "UNCOVERED_OFFERS"
    | "MACRO_WEIGHT_SUM"
    | "REGULATORY_ALERT"
    | "FORBIDDEN_WORDS";
  severity: "info" | "warning" | "error";
  message: string;
  details?: string[];
}

/**
 * Allocates integer monthly post quotas from percentage weights using Hamilton (largest-remainder) method.
 * When small monthly totals cause active items with >0% weight to round to 0, rotates them using previousMonthCounts.
 */
export function calculateHamiltonQuotas(
  items: WeightedItem[],
  totalSlots: number,
  previousMonthCounts: Record<string, number> = {},
): Record<string, number> {
  const result: Record<string, number> = {};
  if (totalSlots <= 0 || items.length === 0) return result;

  const active = items.filter((item) => item.weightPercent > 0);
  if (active.length === 0) {
    items.forEach((item) => {
      result[item.id] = 0;
    });
    return result;
  }

  const totalWeight = active.reduce((sum, item) => sum + item.weightPercent, 0);
  const exactShares = active.map((item) => {
    const exact = (item.weightPercent / totalWeight) * totalSlots;
    const base = Math.floor(exact);
    return {
      id: item.id,
      base,
      remainder: exact - base,
      prevCount: previousMonthCounts[item.id] ?? 0,
      weight: item.weightPercent,
    };
  });

  let allocated = 0;
  for (const share of exactShares) {
    result[share.id] = share.base;
    allocated += share.base;
  }

  let remaining = totalSlots - allocated;
  // Sort by: largest remainder first; if tied or competing for scarce slots, prefer items that had fewer posts last month
  const sortedForRemainder = [...exactShares].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-6) {
      return b.remainder - a.remainder;
    }
    if (a.prevCount !== b.prevCount) {
      return a.prevCount - b.prevCount;
    }
    return b.weight - a.weight;
  });

  let idx = 0;
  while (remaining > 0 && sortedForRemainder.length > 0) {
    const target = sortedForRemainder[idx % sortedForRemainder.length];
    result[target.id] = (result[target.id] ?? 0) + 1;
    remaining--;
    idx++;
  }

  return result;
}

/**
 * Validates that active editorial pillars sum to 100%.
 */
export function validatePillarWeights(
  pillars: Array<{ id: string; name: string; weightPercent: number; isArchived?: boolean }>,
): GuardrailWarning | null {
  const active = pillars.filter((p) => !p.isArchived);
  if (active.length === 0) return null;

  const sum = active.reduce((acc, p) => acc + (Number.isFinite(p.weightPercent) ? p.weightPercent : 0), 0);
  if (sum === 100) return null;

  return {
    code: "PILLAR_WEIGHT_SUM",
    severity: "warning",
    message: `A soma dos pesos dos pilares ativos está em ${sum}% (o ideal é fechar exatamente em 100%).`,
  };
}

/**
 * Evaluates Macro Topics health: positioning dilution (>5 active) and uncovered priority offers.
 */
export function validateMacroTopicsHealth(
  macroTopics: MacroTopicHealthInput[],
  priorityOffers: PriorityCatalogOffer[] = [],
): GuardrailWarning[] {
  const warnings: GuardrailWarning[] = [];
  const active = macroTopics.filter((m) => !m.isArchived);

  if (active.length > 5) {
    warnings.push({
      code: "TOO_MANY_MACRO_TOPICS",
      severity: "warning",
      message: `Você tem ${active.length} Assuntos Macro ativos. O recomendado é manter entre 3 e 5 territórios para não diluir o posicionamento.`,
    });
  }

  const weighted = active.filter((m) => typeof m.weightPercent === "number" && m.weightPercent > 0);
  if (weighted.length > 0) {
    const sum = weighted.reduce((acc, m) => acc + (m.weightPercent || 0), 0);
    if (sum !== 100) {
      warnings.push({
        code: "MACRO_WEIGHT_SUM",
        severity: "info",
        message: `Os pesos dos Assuntos Macro configurados somam ${sum}% (feche em 100% para balanceamento automático).`,
      });
    }
  }

  if (priorityOffers.length > 0 && active.length > 0) {
    const coveredIds = new Set(active.map((m) => m.catalogItemId).filter(Boolean));
    const uncovered = priorityOffers.filter((offer) => !coveredIds.has(offer.id));
    if (uncovered.length > 0) {
      warnings.push({
        code: "UNCOVERED_OFFERS",
        severity: "info",
        message: "Existem serviços/produtos ativos sem Assunto Macro vinculado.",
        details: uncovered.map((o) => o.name),
      });
    }
  }

  return warnings;
}

/**
 * Finds any forbidden words present in a piece of content (case-insensitive, word-boundary safe).
 */
export function findForbiddenWordsInText(text: string, forbiddenWords: string[]): string[] {
  const normalizedText = text.trim();
  if (!normalizedText || forbiddenWords.length === 0) return [];

  const matched: string[] = [];
  for (const rawTerm of forbiddenWords) {
    const term = rawTerm.trim();
    if (!term) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}([^\\p{L}\\p{N}_]|$)`, "iu");
    if (regex.test(normalizedText)) {
      matched.push(term);
    }
  }

  return Array.from(new Set(matched));
}

/**
 * Formats regulatory restrictions into a UI warning if present.
 */
export function buildRegulatoryAlert(regulatoryRestrictions?: string | null): GuardrailWarning | null {
  const clean = regulatoryRestrictions?.trim();
  if (!clean) return null;
  return {
    code: "REGULATORY_ALERT",
    severity: "warning",
    message: clean,
  };
}
