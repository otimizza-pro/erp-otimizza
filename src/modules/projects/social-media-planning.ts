import type { PoolClient } from "pg";
import {
  buildProjectPostTitle,
  projectPostSlots,
  type SocialFormatCounts,
  type SocialMediaSchedule,
} from "./social-media-schedule";
import {
  DEFAULT_EDITORIAL_PILLARS,
  getCompatibleFormatsForClient,
  getRecommendedStarterAngles,
  type CaptureProfile,
} from "@/modules/clients/editorial-angles-catalog";
import type { BusinessSector } from "@/modules/clients/types";
import { calculateHamiltonQuotas } from "@/modules/clients/editorial-guardrails";

export async function saveSocialMediaSchedule(db: PoolClient, projectId: string, schedule: SocialMediaSchedule) {
  await db.query(
    `INSERT INTO project_social_media_plans (project_id, posts_per_month, weekdays, format_counts)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (project_id) DO UPDATE
     SET posts_per_month = EXCLUDED.posts_per_month,
         weekdays = EXCLUDED.weekdays,
         format_counts = COALESCE(EXCLUDED.format_counts, project_social_media_plans.format_counts)`,
    [projectId, schedule.postsPerMonth, schedule.weekdays, schedule.formatCounts ? JSON.stringify(schedule.formatCounts) : null],
  );
}

export async function createSocialMediaMonth(
  db: PoolClient,
  project: { id: string; clientId: string; company: string },
  month: string,
  schedule: SocialMediaSchedule,
) {
  const monthDate = month + "-01";
  const existing = await db.query(
    "SELECT 1 FROM project_social_media_months WHERE project_id = $1 AND month = $2",
    [project.id, monthDate],
  );
  if (existing.rows.length) return;

  const slots = projectPostSlots(month, schedule, project.company);
  await db.query("INSERT INTO project_social_media_months (project_id, month) VALUES ($1, $2)", [project.id, monthDate]);
  await db.query(
    `INSERT INTO content_calendar_items
       (project_id, project_month, project_post_number, client_id, scheduled_date, title, central_idea, status, content_type)
     SELECT $1, $2, slot.number, $3, slot.date, slot.title, '', 'PLANNED', 'SOCIAL_MEDIA'
     FROM unnest($4::integer[], $5::date[], $6::text[]) AS slot(number, date, title)`,
    [project.id, monthDate, project.clientId, slots.map(slot => slot.number), slots.map(slot => slot.date), slots.map(slot => slot.title)],
  );
}

export const SOCIAL_MEDIA_POST_FORMATS = ["Carrossel", "Reels", "Post estático", "Stories"] as const;

export type EditorialOption = {
  id: string;
  pillarId: string | null;
  pillarName: string;
  theme: string;
  preferredFormats?: string[];
  isFixedSeries?: boolean;
  recurrenceWeekday?: number | null;
};

export type PillarQuotaInput = {
  id: string;
  name: string;
  weightPercent: number;
};

export type MacroTopicInput = {
  id: string;
  name: string;
  weightPercent?: number | null;
  catalogItemId?: string | null;
};

export type MicroTopicInput = {
  id: string;
  macroTopicId: string;
  name: string;
};

export type PostSlotInput = {
  id: string;
  scheduledDate?: string | null;
  status?: string | null;
  centralIdea?: string | null;
  format?: string | null;
  editorialLineId?: string | null;
  macroTopicId?: string | null;
};

export type AutoOrganizeAssignment = {
  postId: string;
  editorialLineId: string | null;
  macroTopicId: string | null;
  microTopicId: string | null;
  offerName: string;
  format: string;
};

function buildDesiredFormatQueue(
  editableCount: number,
  protectedPosts: PostSlotInput[],
  formatCounts?: Partial<SocialFormatCounts> | null,
): string[] {
  if (!formatCounts || editableCount <= 0) return [];
  // Stories são extras à parte do feed e não consomem vagas da grade de feed.
  const targets: Record<string, number> = {
    Reels: Math.max(0, Number(formatCounts.reels || 0)),
    "Post estático": Math.max(0, Number(formatCounts.staticPost || 0)),
    Carrossel: Math.max(0, Number(formatCounts.carousel || 0)),
  };
  const totalRequested = Object.values(targets).reduce((a, b) => a + b, 0);
  if (totalRequested <= 0) return [];

  for (const pp of protectedPosts) {
    const raw = (pp.format || "").trim();
    const norm = raw === "Estático" ? "Post estático" : raw;
    if (norm && targets[norm] > 0) targets[norm] -= 1;
  }

  // Intercalate feed formats evenly across the month instead of clumping
  const queue: string[] = [];
  const order = ["Reels", "Carrossel", "Post estático"] as const;
  while (queue.length < editableCount) {
    let addedAny = false;
    for (const fmt of order) {
      if (targets[fmt] > 0 && queue.length < editableCount) {
        queue.push(fmt);
        targets[fmt] -= 1;
        addedAny = true;
      }
    }
    if (!addedAny) break;
  }
  return queue;
}

/**
 * Distributes editorial pillars (via Hamilton percentage quotas), fixed weekly series,
 * macro/micro topics, offers, and requested/capture-compatible formats across editable PLANNED slots,
 * while protecting posts that already have content or left PLANNED status.
 */
export function buildAutoOrganizedPostAssignments(params: {
  postIds?: string[];
  posts?: PostSlotInput[];
  pillars?: PillarQuotaInput[];
  editorialLines: EditorialOption[];
  offers: { id?: string; name: string }[];
  macroTopics?: MacroTopicInput[];
  microTopics?: MicroTopicInput[];
  captureProfile?: Partial<CaptureProfile> | null;
  previousMonthPillarCounts?: Record<string, number>;
  formatCounts?: Partial<SocialFormatCounts> | null;
}): AutoOrganizeAssignment[] {
  const {
    postIds,
    posts,
    pillars = [],
    editorialLines,
    offers,
    macroTopics = [],
    microTopics = [],
    captureProfile,
    previousMonthPillarCounts = {},
    formatCounts,
  } = params;

  const normalizedPosts: PostSlotInput[] =
    posts ?? (postIds ?? []).map((id) => ({ id, status: "PLANNED", centralIdea: "" }));

  // Protect posts already in creation/approved/published or with a defined centralIdea
  const isProtected = (p: PostSlotInput) =>
    (p.status && p.status !== "PLANNED") || Boolean(p.centralIdea && p.centralIdea.trim().length > 0);

  const protectedPosts = normalizedPosts.filter(isProtected);
  const editablePosts = normalizedPosts.filter((p) => !isProtected(p));

  if (editablePosts.length === 0) return [];

  const offerPool = offers.length > 0
    ? [...offers.map((o) => o.name), "Institucional / Marca"]
    : ["Institucional / Marca"];

  const lineById = new Map(editorialLines.map((l) => [l.id, l]));
  const totalSlots = normalizedPosts.length;

  // Build pillar quota pool
  const activeWeightedPillars = pillars.filter((p) => p.weightPercent > 0);
  const pillarQueue: string[] = [];

  if (activeWeightedPillars.length > 0) {
    const quotas = calculateHamiltonQuotas(
      activeWeightedPillars.map((p) => ({ id: p.id, weightPercent: p.weightPercent })),
      totalSlots,
      previousMonthPillarCounts,
    );
    // Subtract quotas already fulfilled by protected posts
    for (const pp of protectedPosts) {
      if (!pp.editorialLineId) continue;
      const line = lineById.get(pp.editorialLineId);
      if (line?.pillarId && (quotas[line.pillarId] ?? 0) > 0) {
        quotas[line.pillarId] -= 1;
      }
    }
    for (const p of activeWeightedPillars) {
      const remaining = Math.max(0, quotas[p.id] ?? 0);
      for (let i = 0; i < remaining; i++) pillarQueue.push(p.id);
    }
  }

  // Build macro topic queue
  const macroQueue: string[] = [];
  if (macroTopics.length > 0) {
    const weightedMacros = macroTopics.map((m) => ({
      id: m.id,
      weightPercent: m.weightPercent && m.weightPercent > 0 ? m.weightPercent : Math.round(100 / macroTopics.length),
    }));
    const macroQuotas = calculateHamiltonQuotas(weightedMacros, totalSlots);
    for (const pp of protectedPosts) {
      if (pp.macroTopicId && (macroQuotas[pp.macroTopicId] ?? 0) > 0) {
        macroQuotas[pp.macroTopicId] -= 1;
      }
    }
    for (const m of macroTopics) {
      const remaining = Math.max(0, macroQuotas[m.id] ?? 0);
      for (let i = 0; i < remaining; i++) macroQueue.push(m.id);
    }
    for (let i = macroQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [macroQueue[i], macroQueue[j]] = [macroQueue[j], macroQueue[i]];
    }
  }

  const assignedByPostId = new Map<string, AutoOrganizeAssignment>();
  const usedLineCounts = new Map<string, number>();
  const usedMicroCounts = new Map<string, number>();
  const desiredFormatQueue = buildDesiredFormatQueue(editablePosts.length, protectedPosts, formatCounts);
  let formatCursor = 0;

  const takeConfiguredFormat = (fallbackPool: string[], fallbackIdx: number) => {
    if (formatCursor < desiredFormatQueue.length) {
      return desiredFormatQueue[formatCursor++];
    }
    return fallbackPool[fallbackIdx % fallbackPool.length];
  };

  const pickLineForPillar = (pillarId: string | null, preferFixedWeekday?: number): EditorialOption | null => {
    const candidates = pillarId
      ? editorialLines.filter((l) => l.pillarId === pillarId)
      : editorialLines;
    const pool = candidates.length > 0 ? candidates : editorialLines;
    if (pool.length === 0) return null;

    if (preferFixedWeekday != null) {
      const fixedMatch = pool.find((l) => l.isFixedSeries && l.recurrenceWeekday === preferFixedWeekday);
      if (fixedMatch) return fixedMatch;
    }

    // Recency: pick the least-used line so angles rotate naturally
    const sorted = [...pool].sort(
      (a, b) => (usedLineCounts.get(a.id) ?? 0) - (usedLineCounts.get(b.id) ?? 0),
    );
    return sorted[0];
  };

  // Pass 1: Allocate Fixed Series on matching weekdays
  const fixedSeriesLines = editorialLines.filter(
    (l) => l.isFixedSeries && l.recurrenceWeekday !== null && l.recurrenceWeekday !== undefined,
  );
  for (const fixedLine of fixedSeriesLines) {
    for (const post of editablePosts) {
      if (assignedByPostId.has(post.id) || !post.scheduledDate) continue;
      const weekday = new Date(`${post.scheduledDate.slice(0, 10)}T00:00:00Z`).getUTCDay();
      if (weekday !== fixedLine.recurrenceWeekday) continue;

      // Consume one slot from pillarQueue if available
      if (fixedLine.pillarId) {
        const qIdx = pillarQueue.indexOf(fixedLine.pillarId);
        if (qIdx >= 0) pillarQueue.splice(qIdx, 1);
      }
      usedLineCounts.set(fixedLine.id, (usedLineCounts.get(fixedLine.id) ?? 0) + 1);
      const formatPool = getCompatibleFormatsForClient(fixedLine.preferredFormats || [], captureProfile);
      assignedByPostId.set(post.id, {
        postId: post.id,
        editorialLineId: fixedLine.id,
        macroTopicId: null,
        microTopicId: null,
        offerName: offerPool[assignedByPostId.size % offerPool.length],
        format: formatPool[assignedByPostId.size % formatPool.length],
      });
      break;
    }
  }

  // Pass 2: Fill remaining editable posts with pillar quotas, macro/micro topics, and formats
  let macroIdx = 0;
  let fallbackIdx = 0;

  return editablePosts.map((post, idx) => {
    const preAssigned = assignedByPostId.get(post.id);
    let line: EditorialOption | null = preAssigned?.editorialLineId
      ? lineById.get(preAssigned.editorialLineId) ?? null
      : null;

    if (!line) {
      const nextPillarId = pillarQueue.length > 0 ? pillarQueue.shift()! : null;
      line = nextPillarId
        ? pickLineForPillar(nextPillarId)
        : editorialLines.length > 0
          ? editorialLines[fallbackIdx++ % editorialLines.length]
          : null;
      if (line) usedLineCounts.set(line.id, (usedLineCounts.get(line.id) ?? 0) + 1);
    }

    // Pick Macro & Micro Topic
    let macroTopicId: string | null = null;
    let microTopicId: string | null = null;
    let offerName = preAssigned?.offerName ?? offerPool[idx % offerPool.length];

    if (macroTopics.length > 0) {
      macroTopicId =
        macroQueue.length > 0
          ? macroQueue.shift()!
          : macroTopics[macroIdx++ % macroTopics.length].id;

      const macroObj = macroTopics.find((m) => m.id === macroTopicId);
      if (macroObj?.catalogItemId) {
        const linkedOffer = offers.find((o) => o.id === macroObj.catalogItemId);
        if (linkedOffer) offerName = linkedOffer.name;
      }

      const microPool = microTopics.filter((mi) => mi.macroTopicId === macroTopicId);
      if (microPool.length > 0) {
        const minUsed = Math.min(...microPool.map((mi) => usedMicroCounts.get(mi.id) ?? 0));
        const leastUsedMicros = microPool.filter((mi) => (usedMicroCounts.get(mi.id) ?? 0) === minUsed);
        microTopicId = leastUsedMicros[Math.floor(Math.random() * leastUsedMicros.length)].id;
        usedMicroCounts.set(microTopicId, (usedMicroCounts.get(microTopicId) ?? 0) + 1);
      }
    }

    const formatPool = getCompatibleFormatsForClient(line?.preferredFormats || [], captureProfile);
    const format = preAssigned?.format ?? takeConfiguredFormat(formatPool, idx);

    return {
      postId: post.id,
      editorialLineId: line?.id ?? null,
      macroTopicId,
      microTopicId,
      offerName,
      format,
    };
  });
}

/**
 * Ensures the client has the 5 Editorial Pillars + compatible angles if none exist yet,
 * and distributes the project month's posts using pillar % quotas, formatCounts, and macro/micro topics.
 */
export async function ensureClientEditorialBaselineAndOrganizeMonth(
  db: PoolClient,
  params: {
    projectId: string;
    clientId: string;
    companyName: string;
    month: string;
    formatCounts?: Partial<SocialFormatCounts> | null;
  },
) {
  const monthDate = params.month + "-01";

  const [existingPillars, identityRow, clientRow] = await Promise.all([
    db.query<{ id: string }>(
      `SELECT id FROM client_editorial_pillars WHERE client_id = $1 AND archived_at IS NULL LIMIT 1`,
      [params.clientId],
    ),
    db.query<{ capture_profile: Partial<CaptureProfile> | null }>(
      `SELECT capture_profile FROM client_identities WHERE client_id = $1 LIMIT 1`,
      [params.clientId],
    ),
    db.query<{ business_sector: BusinessSector | null }>(
      `SELECT business_sector FROM clients WHERE id = $1 LIMIT 1`,
      [params.clientId],
    ),
  ]);

  const captureProfile = identityRow.rows[0]?.capture_profile || null;
  const businessSector = clientRow.rows[0]?.business_sector || null;

  if (existingPillars.rows.length === 0) {
    const pillarMap = new Map<string, { id: string; name: string }>();
    for (const tpl of DEFAULT_EDITORIAL_PILLARS) {
      const inserted = await db.query<{ id: string; name: string }>(
        `INSERT INTO client_editorial_pillars(
           client_id, name, function_role, funnel_stage, weight_percent, default_cta, description, order_index
         ) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, name`,
        [
          params.clientId,
          tpl.name,
          tpl.functionRole,
          tpl.funnelStage,
          tpl.weightPercent,
          tpl.defaultCta,
          tpl.description,
          tpl.orderIndex,
        ],
      );
      pillarMap.set(tpl.functionRole, inserted.rows[0]);
    }
    const starterAngles = getRecommendedStarterAngles(captureProfile, businessSector);
    for (const angle of starterAngles) {
      const pillar = pillarMap.get(angle.pillarRole);
      if (!pillar) continue;
      const formats = getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile);
      await db.query(
        `INSERT INTO client_editorial_lines(
           client_id, pillar_id, pillar_name, theme, objective, preferred_formats, frequency_per_month,
           notes, catalog_angle_key, journey_stage, is_active
         ) VALUES($1,$2,$3,$4,$5,$6,'Média',$7,$8,$9,true)`,
        [
          params.clientId,
          pillar.id,
          pillar.name,
          angle.name,
          angle.description,
          formats,
          `Gancho exemplo: ${angle.exampleHook}`,
          angle.key,
          angle.journeyStage,
        ],
      );
    }
  } else {
    const activeLinesCount = await db.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM client_editorial_lines WHERE client_id = $1 AND is_active = true AND archived_at IS NULL`,
      [params.clientId],
    );
    if ((activeLinesCount.rows[0]?.total ?? 0) === 0) {
      const existingPillarRows = (
        await db.query<{ id: string; name: string; function_role: string | null }>(
          `SELECT id, name, function_role FROM client_editorial_pillars WHERE client_id = $1 AND archived_at IS NULL`,
          [params.clientId],
        )
      ).rows;
      const starterAngles = getRecommendedStarterAngles(captureProfile, businessSector);
      for (const angle of starterAngles) {
        const pillar =
          existingPillarRows.find((p) => p.function_role === angle.pillarRole) ||
          existingPillarRows.find((p) =>
            p.name.trim().toLowerCase() ===
            (DEFAULT_EDITORIAL_PILLARS.find((t) => t.functionRole === angle.pillarRole)?.name || "").toLowerCase(),
          );
        if (!pillar) continue;
        const formats = getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile);
        await db.query(
          `INSERT INTO client_editorial_lines(
             client_id, pillar_id, pillar_name, theme, objective, preferred_formats, frequency_per_month,
             notes, catalog_angle_key, journey_stage, is_active
           ) VALUES($1,$2,$3,$4,$5,$6,'Média',$7,$8,$9,true)`,
          [
            params.clientId,
            pillar.id,
            pillar.name,
            angle.name,
            angle.description,
            formats,
            `Gancho exemplo: ${angle.exampleHook}`,
            angle.key,
            angle.journeyStage,
          ],
        );
      }
    }
  }

  const [postsRes, pillarsRes, linesRes, offersRes, macroRes, microRes, prevCountsRes, planRes] = await Promise.all([
    db.query<{
      id: string;
      projectPostNumber: number | null;
      selectedHeadline: string | null;
      centralIdea: string | null;
      scheduledDate: string | null;
      status: string | null;
      format: string | null;
      editorialLineId: string | null;
      macroTopicId: string | null;
    }>(
      `SELECT id, project_post_number AS "projectPostNumber", selected_headline AS "selectedHeadline",
              central_idea AS "centralIdea", scheduled_date::text AS "scheduledDate", status, format,
              editorial_line_id AS "editorialLineId", macro_topic_id AS "macroTopicId"
       FROM content_calendar_items
       WHERE project_id = $1 AND project_month = $2 AND archived_at IS NULL
         AND COALESCE(format, '') <> 'Stories'
       ORDER BY project_post_number, scheduled_date`,
      [params.projectId, monthDate],
    ),
    db.query<{ id: string; name: string; weightPercent: number }>(
      `SELECT id, name, weight_percent AS "weightPercent"
       FROM client_editorial_pillars
       WHERE client_id = $1 AND archived_at IS NULL
       ORDER BY order_index, name`,
      [params.clientId],
    ),
    db.query<{
      id: string;
      pillarId: string | null;
      pillarName: string;
      theme: string;
      preferredFormats: string[];
      isFixedSeries: boolean;
      recurrenceWeekday: number | null;
    }>(
      `SELECT el.id, COALESCE(el.pillar_id, p.id) AS "pillarId", p.name AS "pillarName", el.theme,
              el.preferred_formats AS "preferredFormats",
              el.is_fixed_series AS "isFixedSeries", el.recurrence_weekday AS "recurrenceWeekday"
       FROM client_editorial_lines el
       JOIN client_editorial_pillars p
         ON (p.id = el.pillar_id OR (el.pillar_id IS NULL AND lower(trim(p.name)) = lower(trim(el.pillar_name))))
        AND p.client_id = el.client_id
       WHERE el.client_id = $1 AND el.is_active = true AND el.archived_at IS NULL
         AND p.archived_at IS NULL
       ORDER BY p.order_index, el.theme`,
      [params.clientId],
    ),
    db.query<{ id: string; name: string }>(
      `SELECT id, name FROM client_catalog_items
       WHERE client_id = $1 AND is_active = true
       ORDER BY order_index, created_at`,
      [params.clientId],
    ),
    db.query<{ id: string; name: string; weightPercent: number | null; catalogItemId: string | null }>(
      `SELECT id, name, weight_percent AS "weightPercent", catalog_item_id AS "catalogItemId"
       FROM client_macro_topics
       WHERE client_id = $1 AND archived_at IS NULL
       ORDER BY order_index, name`,
      [params.clientId],
    ),
    db.query<{ id: string; macroTopicId: string; name: string }>(
      `SELECT id, macro_topic_id AS "macroTopicId", name
       FROM client_micro_topics
       WHERE client_id = $1 AND archived_at IS NULL
       ORDER BY name`,
      [params.clientId],
    ),
    db.query<{ pillarId: string | null; total: number }>(
      `SELECT el.pillar_id AS "pillarId", count(*)::int AS total
       FROM content_calendar_items c
       JOIN client_editorial_lines el ON el.id = c.editorial_line_id
       WHERE c.project_id = $1 AND c.project_month = ($2::date - INTERVAL '1 month')::date
         AND c.archived_at IS NULL
       GROUP BY el.pillar_id`,
      [params.projectId, monthDate],
    ),
    db.query<{ format_counts: Partial<SocialFormatCounts> | null }>(
      `SELECT format_counts FROM project_social_media_plans WHERE project_id = $1 LIMIT 1`,
      [params.projectId],
    ),
  ]);

  const prevCounts: Record<string, number> = {};
  for (const row of prevCountsRes.rows) {
    if (row.pillarId) prevCounts[row.pillarId] = row.total;
  }

  const effectiveFormatCounts = params.formatCounts ?? planRes.rows[0]?.format_counts ?? null;
  const assignments = buildAutoOrganizedPostAssignments({
    posts: postsRes.rows,
    pillars: pillarsRes.rows,
    editorialLines: linesRes.rows,
    offers: offersRes.rows,
    macroTopics: macroRes.rows,
    microTopics: microRes.rows,
    captureProfile,
    previousMonthPillarCounts: prevCounts,
    formatCounts: effectiveFormatCounts,
  });

  const postMap = new Map(postsRes.rows.map((r) => [r.id, r]));
  const lineMap = new Map(linesRes.rows.map((l) => [l.id, l]));
  const macroMap = new Map(macroRes.rows.map((m) => [m.id, m]));
  const microMap = new Map(microRes.rows.map((mi) => [mi.id, mi]));

  for (const item of assignments) {
    const meta = postMap.get(item.postId);
    const line = item.editorialLineId ? lineMap.get(item.editorialLineId) : undefined;
    const macro = item.macroTopicId ? macroMap.get(item.macroTopicId) : undefined;
    const micro = item.microTopicId ? microMap.get(item.microTopicId) : undefined;

    const dynamicTitle = buildProjectPostTitle({
      postNumber: meta?.projectPostNumber,
      clientName: params.companyName,
      format: item.format,
      headline: meta?.selectedHeadline,
      centralIdea: meta?.centralIdea,
      scheduledDate: meta?.scheduledDate,
      pillarName: line?.pillarName ?? null,
      macroTopicName: macro?.name ?? null,
      microTopicName: micro?.name ?? null,
    });

    await db.query(
      `UPDATE content_calendar_items
       SET editorial_line_id = COALESCE($3, editorial_line_id),
           macro_topic_id = COALESCE($4, macro_topic_id),
           micro_topic_id = COALESCE($5, micro_topic_id),
           offer_name = $6,
           format = $7,
           title = $8,
           post_tag = CASE WHEN NULLIF(btrim(COALESCE(post_tag, '')), '') IS NULL OR post_tag = format THEN $7 ELSE post_tag END,
           updated_at = NOW()
       WHERE id = $1 AND project_id = $2`,
      [
        item.postId,
        params.projectId,
        item.editorialLineId,
        item.macroTopicId,
        item.microTopicId,
        item.offerName,
        item.format,
        dynamicTitle,
      ],
    );
  }

  // Stories extras (à parte da grade de feed, distribuídos em qualquer dia do mês)
  const extraStoriesCount = Math.max(0, Number(effectiveFormatCounts?.stories || 0));
  if (extraStoriesCount > 0) {
    const existingStoriesRes = await db.query<{ total: number }>(
      `SELECT count(*)::int AS total
       FROM content_calendar_items
       WHERE project_id = $1 AND project_month = $2 AND archived_at IS NULL AND format = 'Stories'`,
      [params.projectId, monthDate],
    );
    const currentStories = existingStoriesRes.rows[0]?.total ?? 0;
    const missingStories = Math.max(0, extraStoriesCount - currentStories);
    if (missingStories > 0) {
      const [yr, mo] = params.month.split("-").map(Number);
      const lastDay = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
      const maxNumRes = await db.query<{ maxNum: number }>(
        `SELECT COALESCE(MAX(project_post_number), 0)::int AS "maxNum"
         FROM content_calendar_items
         WHERE project_id = $1 AND project_month = $2`,
        [params.projectId, monthDate],
      );
      let nextNum = Number(maxNumRes.rows[0]?.maxNum || 0) + 1;
      for (let i = 0; i < missingStories; i++) {
        const day = missingStories === 1
          ? Math.min(lastDay, 15)
          : Math.max(1, Math.min(lastDay, Math.round(1 + (i * (lastDay - 1)) / (missingStories - 1))));
        const dateStr = `${params.month}-${String(day).padStart(2, "0")}`;
        const line = linesRes.rows.length > 0 ? linesRes.rows[i % linesRes.rows.length] : undefined;
        const macro = macroRes.rows.length > 0 ? macroRes.rows[i % macroRes.rows.length] : undefined;
        const microPool = macro ? microRes.rows.filter((mi) => mi.macroTopicId === macro.id) : [];
        const micro = microPool.length > 0 ? microPool[i % microPool.length] : undefined;
        const offer = offersRes.rows.length > 0 ? offersRes.rows[i % offersRes.rows.length].name : "Institucional / Marca";
        const storyTitle = buildProjectPostTitle({
          postNumber: nextNum,
          clientName: params.companyName,
          format: "Stories",
          scheduledDate: dateStr,
          pillarName: line ? `${line.pillarName} (Stories Extra)` : "Stories Extra",
          macroTopicName: macro?.name ?? null,
          microTopicName: micro?.name ?? null,
        });
        await db.query(
          `INSERT INTO content_calendar_items
             (project_id, project_month, project_post_number, client_id, scheduled_date, title, central_idea,
              format, post_tag, editorial_line_id, macro_topic_id, micro_topic_id, offer_name, status, content_type)
           VALUES ($1, $2, $3, $4, $5, $6, '', 'Stories', 'Stories (Extra)', $7, $8, $9, $10, 'PLANNED', 'SOCIAL_MEDIA')`,
          [
            params.projectId,
            monthDate,
            nextNum++,
            params.clientId,
            dateStr,
            storyTitle,
            line?.id ?? null,
            macro?.id ?? null,
            micro?.id ?? null,
            offer,
          ],
        );
      }
    }
  }
}
