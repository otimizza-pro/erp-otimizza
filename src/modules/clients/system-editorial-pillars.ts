import { query, withTransaction } from "@/lib/db/pool";
import { DEFAULT_EDITORIAL_PILLARS } from "./editorial-angles-catalog";

export const SYSTEM_PILLAR_ROLES = [
  "ATRACAO",
  "AUTORIDADE",
  "CONEXAO",
  "PROVA_SOCIAL",
  "CONVERSAO",
] as const;

/**
 * Ensures the 5 fixed System Editorial Pillars exist and are active for a given client.
 * Idempotent: safe to call on client creation or on any configuration/brainstorm load.
 */
export async function ensureSystemEditorialPillarsForClient(clientId: string): Promise<void> {
  if (!clientId) return;

  const existing = await query<{ id: string; function_role: string | null; name: string; archived_at: string | null }>(
    `SELECT id, function_role, name, archived_at
     FROM client_editorial_pillars
     WHERE client_id = $1`,
    [clientId],
  );

  const byRole = new Map<string, { id: string; archived_at: string | null }>();
  const byName = new Map<string, { id: string; archived_at: string | null }>();
  for (const row of existing.rows) {
    if (row.function_role) byRole.set(row.function_role, { id: row.id, archived_at: row.archived_at });
    byName.set(row.name.trim().toLowerCase(), { id: row.id, archived_at: row.archived_at });
  }

  const missingOrArchived = DEFAULT_EDITORIAL_PILLARS.filter((tpl) => {
    const found = byRole.get(tpl.functionRole) || byName.get(tpl.name.toLowerCase());
    return !found || Boolean(found.archived_at);
  });

  if (missingOrArchived.length === 0) return;

  await withTransaction(async (db) => {
    for (const tpl of DEFAULT_EDITORIAL_PILLARS) {
      const found = byRole.get(tpl.functionRole) || byName.get(tpl.name.toLowerCase());
      if (found) {
        if (found.archived_at) {
          await db.query(
            `UPDATE client_editorial_pillars
             SET archived_at = NULL,
                 function_role = COALESCE(function_role, $2),
                 funnel_stage = COALESCE(funnel_stage, $3),
                 order_index = $4
             WHERE id = $1`,
            [found.id, tpl.functionRole, tpl.funnelStage, tpl.orderIndex],
          );
        }
        continue;
      }

      await db.query(
        `INSERT INTO client_editorial_pillars(
           client_id, name, function_role, funnel_stage, weight_percent, default_cta, description, order_index
         ) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          clientId,
          tpl.name,
          tpl.functionRole,
          tpl.funnelStage,
          tpl.weightPercent,
          tpl.defaultCta,
          tpl.description,
          tpl.orderIndex,
        ],
      );
    }
  });
}

const INSTITUTIONAL_DEFAULT_MICROS = [
  {
    name: "História, propósito e visão da marca",
    description: "Por que a empresa existe, trajetória e o impacto que busca gerar nos clientes.",
    journeyStage: "DISCOVERY",
  },
  {
    name: "Bastidores, equipe e rotina real",
    description: "Pessoas por trás da entrega, cultura interna, cuidados e processos do dia a dia.",
    journeyStage: "CONSIDERATION",
  },
  {
    name: "Valores, metodologia e diferenciais",
    description: "O que a marca defende, critérios de qualidade e por que trabalha desse jeito.",
    journeyStage: "DECISION",
  },
] as const;

/**
 * Creates the factory "Institucional" Macro Topic with 3 starter Micro Topics.
 */
export async function createInstitutionalMacroTopic(clientId: string): Promise<void> {
  if (!clientId) return;

  await withTransaction(async (db) => {
    const existing = await db.query<{ id: string }>(
      `SELECT id FROM client_macro_topics
       WHERE client_id = $1 AND lower(trim(name)) = 'institucional' AND archived_at IS NULL
       LIMIT 1`,
      [clientId],
    );
    if (existing.rows.length > 0) return;

    const inserted = await db.query<{ id: string }>(
      `INSERT INTO client_macro_topics (client_id, catalog_item_id, name, description, weight_percent, order_index)
       VALUES ($1, NULL, $2, $3, NULL, 0)
       RETURNING id`,
      [
        clientId,
        "Institucional",
        "Posicionamento da marca, história, valores, equipe, bastidores e cultura do negócio.",
      ],
    );
    const macroId = inserted.rows[0].id;

    for (const micro of INSTITUTIONAL_DEFAULT_MICROS) {
      await db.query(
        `INSERT INTO client_micro_topics (client_id, macro_topic_id, target_audience_id, name, description, journey_stage)
         VALUES ($1, $2, NULL, $3, $4, $5)`,
        [clientId, macroId, micro.name, micro.description, micro.journeyStage],
      );
    }
  });
}

/**
 * Seeds the factory "Institucional" Macro Topic only when the client has no macro topics yet.
 */
export async function ensureDefaultMacroTopicsForClient(clientId: string): Promise<void> {
  if (!clientId) return;
  const countRes = await query<{ total: number }>(
    `SELECT count(*)::int AS total FROM client_macro_topics WHERE client_id = $1`,
    [clientId],
  );
  if ((countRes.rows[0]?.total ?? 0) === 0) {
    await createInstitutionalMacroTopic(clientId);
  }
}
