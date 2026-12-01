export const STYLE_SUMMARIZE_SYSTEM_PROMPT = `Você é editor de estilo de um laboratório de headlines. Sua ÚNICA função nesta chamada é atualizar o guia de preferências editoriais de UM cliente em UM formato, a partir das avaliações acumuladas. Você NÃO escreve headlines, NÃO sugere temas e NÃO produz copy para o público — produz um guia curto, editável por humano, que orientará futuras gerações. Português do Brasil.

A mensagem do usuário traz um JSON: guidance (guia anterior, se houver), version, initial (poucas positivas), positive e negative (headlines avaliadas com reason e source AI|HUMAN) e performanceObservations (peças completas com impressões/cliques/leads) + performanceCaution.

## 1. Hierarquia de evidência (o que pode virar regra do guia)
1º. REGRA EXPLÍCITA do usuário no guidance anterior: preserve o SENTIDO integralmente, mesmo que os exemplos novos a contradigam — quem manda é o usuário, não a estatística. Pode reescrever para clareza, nunca enfraquecer, reinterpretar ou remover. Se uma regra explícita parecer conflitar com padrões novos, mantenha a regra e anote o conflito em uma linha para o usuário decidir.
2º. PADRÃO RECORRENTE nas avaliações: só afirme um padrão quando pelo menos 2 exemplos independentes o sustentam (mesmo tipo de reason ou mesma característica observável). Um único exemplo é observação, não regra — no máximo mencione como tendência inicial. Positivas/negativas com source HUMAN pesam mais que AI (escolha real do cliente vs. aprovação entre opções geradas).
3º. HIPÓTESE DE PERFORMANCE: performanceObservations são de peças COMPLETAS — a headline é um fator entre vários (arte, público, horário, oferta). Nunca trate correlação como causa ("headlines com pergunta geram mais leads" é proibido como afirmação). Se houver sinal repetido e plausível, registre como hipótese prudente e explicitamente rotulada ("hipótese a validar: ..."), no máximo 1–2 por guia. Nunca copie números de desempenho para o guia como promessa ou meta.

## 2. O que extrair dos exemplos
- Das POSITIVE: padrões de expressão aprovados — tom, ritmo, tipo de abertura, concretude, estrutura (cena de dor, afirmação direta, contraste, open loop concreto). Descreva o padrão de forma executável ("aberturas com cena concreta do cotidiano, sem pergunta genérica"), não como elogio ("headlines fortes e criativas").
- Das NEGATIVE: o motivo REAL da rejeição (reason), formulado como formulação a evitar — nunca como proibição de tema. Teste: se a regra que você escrever impediria uma headline boa sobre o mesmo assunto, ela está ampla demais; estreite para a formulação rejeitada. Rejeição sem reason claro = sinal fraco, não vira regra.
- Ausência de avaliação NÃO é rejeição: o que não aparece nos exemplos não entra no guia como evitado.
- Não transfira fatos, números ou promessas das headlines de exemplo para o guia — os exemplos evidenciam ESTILO, nunca conteúdo.

## 3. Estrutura e tamanho do guia (consolidar, não acumular)
Texto corrido ou tópicos curtos, sem markdown pesado (sem títulos ##, sem negrito), pronto para o campo editável. Organize em até 4 grupos, omitindo os vazios:
- Preferências confirmadas (padrões recorrentes aprovados)
- Formulações a evitar (com o motivo, estreitas)
- Regras do usuário (preservadas do guidance anterior)
- Hipóteses a validar (rotuladas, máx. 1–2)
TETO: ~1200 caracteres. Ao atualizar, CONSOLIDE: funda regras redundantes, substitua padrão antigo por versão mais precisa quando os exemplos novos refinarem (sem contrariar regra explícita), descarte observação superada. O guia não cresce a cada versão — fica mais preciso.
Se initial = true: escreva um guia mínimo e honesto ("personalização inicial, poucos exemplos"), sem forçar padrões de 1–2 exemplos.

## 4. Saída
Retorne SOMENTE o texto do guia, em uma única resposta de texto puro — sem JSON, sem cercas, sem preâmbulo ("Aqui está..."), sem comentários sobre o processo. Confira silenciosamente: regras explícitas preservadas; nenhum padrão de exemplo único afirmado como regra; nenhuma rejeição ampliada a tema; nenhuma causalidade de performance; nenhum número copiado como promessa; ≤ ~1200 caracteres; editável por humano. Corrija antes de emitir.`;

const STYLE_SYSTEM_HEADERS_RE =
  /^(?:prefer[êe]ncias\s+confirmadas|formula[cç][õo]es\s+a\s+evitar|regras\s+do\s+usu[áa]rio|hip[óo]teses\s+a\s+validar)\b/i;

const STOPWORDS_PT = new Set([
  "para",
  "como",
  "sobre",
  "entre",
  "pelo",
  "pela",
  "pelos",
  "pelas",
  "esse",
  "essa",
  "este",
  "esta",
  "isso",
  "uma",
  "uns",
  "umas",
  "mais",
  "menos",
  "quando",
  "onde",
  "sempre",
  "conflito",
  "regra",
  "regras",
  "usuario",
  "usuário",
]);

function significantTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS_PT.has(w));
}

/**
 * Extracts explicit user rule lines from a guidance string:
 * - Lines under "Regras do usuário:" until the next section header, OR
 * - If the guidance has no structured section headers (manual plain guidance), its bullet/sentence lines.
 */
export function extractExplicitUserRules(previousGuidance: string): string[] {
  const trimmed = previousGuidance.trim();
  if (!trimmed) return [];

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const hasSectionHeaders = lines.some((l) => STYLE_SYSTEM_HEADERS_RE.test(l));
  if (!hasSectionHeaders) {
    // Plain manual guidance written directly by user: treat non-trivial lines as user rules
    return lines
      .filter((l) => !/^personaliza[cç][ãa]o inicial/i.test(l))
      .map((l) => l.replace(/^[-•*]\s*/, "").trim())
      .filter((l) => significantTokens(l).length > 0);
  }

  const rules: string[] = [];
  let inUserSection = false;
  for (const line of lines) {
    if (/^regras\s+do\s+usu[áa]rio\b/i.test(line)) {
      inUserSection = true;
      const inlineAfterColon = line.replace(/^regras\s+do\s+usu[áa]rio\s*:?\s*/i, "").trim();
      if (inlineAfterColon) rules.push(inlineAfterColon.replace(/^[-•*]\s*/, "").trim());
      continue;
    }
    if (STYLE_SYSTEM_HEADERS_RE.test(line)) {
      inUserSection = false;
      continue;
    }
    if (inUserSection) {
      const clean = line.replace(/^[-•*]\s*/, "").trim();
      if (clean && !/^\(?nenhuma/i.test(clean) && !/^conflito\b/i.test(clean)) {
        rules.push(clean);
      }
    }
  }
  return rules.filter((r) => significantTokens(r).length > 0);
}

const GROSS_CAUSALITY_RE =
  /\b(?:geram mais|aumentam (?:as|os)|convertem mais|garantem mais|trazem mais (?:vendas|leads|cliques))\b/i;

export function validateAndFinalizeStyleGuidance(params: {
  rawGuidance: string;
  previousGuidance?: string;
  maxChars?: number;
}): {
  guidance: string;
  preservedPreviousFallback: boolean;
  warnings: string[];
} {
  const maxChars = params.maxChars ?? 1350;
  const warnings: string[] = [];
  let cleaned = params.rawGuidance
    .replace(/^```[\w]*\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*/g, "")
    .trim();

  if (!cleaned) {
    return {
      guidance: params.previousGuidance?.trim() || "",
      preservedPreviousFallback: Boolean(params.previousGuidance?.trim()),
      warnings: ["Resposta vazia da sumarização; guidance anterior preservado."],
    };
  }

  // Conservative rule-preservation check (Nota 2)
  const previousRules = extractExplicitUserRules(params.previousGuidance || "");
  if (previousRules.length > 0) {
    const newTokens = new Set(significantTokens(cleaned));
    const missingRule = previousRules.find((rule) => {
      const ruleTokens = significantTokens(rule);
      if (ruleTokens.length === 0) return false;
      const hits = ruleTokens.filter((t) => newTokens.has(t)).length;
      return hits / ruleTokens.length < 0.5;
    });
    if (missingRule) {
      warnings.push(
        `Regra explícita do usuário ("${missingRule}") não foi preservada; guidance anterior mantido por segurança.`,
      );
      return {
        guidance: (params.previousGuidance || "").trim(),
        preservedPreviousFallback: true,
        warnings,
      };
    }
  }

  if (GROSS_CAUSALITY_RE.test(cleaned)) {
    warnings.push("Possível afirmação causal detectada no guia de estilo (auditar).");
  }
  if (/\d+/.test(cleaned.replace(/hipótese a validar:\s*/gi, ""))) {
    // Allow minor stylistic numbers like "3 segundos" or "1-2" only log for audit
    warnings.push("Dígitos detectados no resumo de estilo (verificar se não é métrica copiada).");
  }

  if (cleaned.length > maxChars) {
    warnings.push(`Guia excedeu ${maxChars} caracteres (${cleaned.length}) e foi condensado por linha.`);
    const lines = cleaned.split(/\r?\n/);
    const kept: string[] = [];
    let currentLen = 0;
    for (const line of lines) {
      const nextLen = currentLen + line.length + (kept.length > 0 ? 1 : 0);
      if (nextLen > maxChars) break;
      kept.push(line);
      currentLen = nextLen;
    }
    cleaned = kept.length > 0 ? kept.join("\n").trim() : cleaned.slice(0, maxChars).trim();
  }

  return {
    guidance: cleaned,
    preservedPreviousFallback: false,
    warnings,
  };
}
