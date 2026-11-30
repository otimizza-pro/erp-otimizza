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
