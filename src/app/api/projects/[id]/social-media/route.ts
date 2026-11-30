import { isEditorialTemplate, isOnboardingTemplate } from "@/modules/projects/editorial-template";
import { CommunicationProfileSchema } from "@/modules/clients/communication-profile";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { query, withTransaction } from "@/lib/db/pool";
import {
  buildAutoOrganizedPostAssignments,
  createSocialMediaMonth,
  saveSocialMediaSchedule,
} from "@/modules/projects/social-media-planning";
import { nextProjectMonth, projectMonthSchema, socialMediaScheduleSchema, buildProjectPostTitle, type SocialMediaSchedule } from "@/modules/projects/social-media-schedule";

type RouteContext = { params: Promise<{ id: string }> };
const inputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("SAVE"), schedule: socialMediaScheduleSchema }),
  z.object({ action: z.literal("PLAN"), month: projectMonthSchema }),
  z.object({
    action: z.literal("UPDATE_POST"),
    postId: z.string().uuid(),
    title: z.string().trim().min(1).max(255).optional(),
    centralIdea: z.string().trim().max(5000).nullable().optional(),
    scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    scheduledTime: z.string().trim().max(20).nullable().optional(),
    format: z.string().trim().max(100).nullable().optional(),
    editorialLineId: z.string().uuid().nullable().optional(),
    offerName: z.string().trim().max(255).nullable().optional(),
    targetAudienceName: z.string().trim().max(500).nullable().optional(),
    toneOfVoice: z.string().trim().max(500).nullable().optional(),
    callToAction: z.string().trim().max(1000).nullable().optional(),
    editorialBrief: z.record(z.string(), z.unknown()).nullable().optional(),
    formatConfig: z.record(z.string(), z.unknown()).nullable().optional(),
    macroTopicId: z.string().uuid().nullable().optional(),
    microTopicId: z.string().uuid().nullable().optional(),
    hookType: z.enum(["SEASONAL", "NEWS", "TREND", "CAMPAIGN"]).nullable().optional(),
    hookLabel: z.string().trim().max(300).nullable().optional(),
    hookSourceUrl: z.string().trim().max(1000).nullable().optional(),
  }),
  z.object({
    action: z.literal("AUTO_ORGANIZE"),
    month: projectMonthSchema,
  }),
  z.object({
    action: z.literal("ADD_POST"),
    month: projectMonthSchema,
  }),
]);
const scheduleSql = `SELECT posts_per_month AS "postsPerMonth", weekdays
  FROM project_social_media_plans WHERE project_id = $1`;
const monthsSql = `SELECT to_char(month, 'YYYY-MM') AS month
  FROM project_social_media_months WHERE project_id = $1 ORDER BY month DESC`;

export async function GET(request: Request, { params }: RouteContext) {
  try { await requireAdminUser(); } catch { return Response.json({ error: "Acesso não autorizado." }, { status: 401 }); }
  try {
    const { id } = await params;
    const requestedMonth = new URL(request.url).searchParams.get("month");
    const [projectMeta, schedule, months] = await Promise.all([
      query<{ clientId: string }>(
        `SELECT client_id AS "clientId" FROM projects WHERE id = $1 LIMIT 1`,
        [id],
      ),
      query<SocialMediaSchedule>(scheduleSql, [id]),
      query<{ month: string }>(monthsSql, [id]),
    ]);
    const clientId = projectMeta.rows[0]?.clientId;
    const month = requestedMonth ? projectMonthSchema.parse(requestedMonth) : months.rows[0]?.month;
    const [posts, pillarsRes, editorialLines, catalogOffers, audiencesRes, identityRes, macroTopicsRes, microTopicsRes] = await Promise.all([
      month ? query(
        `SELECT c.id, c.title, c.central_idea AS "centralIdea", c.scheduled_date::text AS "scheduledDate",
                c.scheduled_time::text AS "scheduledTime", c.status, c.archived_at AS "archivedAt",
                c.format, c.editorial_line_id AS "editorialLineId", el.pillar_id AS "pillarId",
                el.pillar_name AS "pillarName", el.theme AS "themeName", el.objective AS "themeObjective",
                c.offer_name AS "offerName", c.project_post_number AS "projectPostNumber",
                c.target_audience_name AS "targetAudienceName", c.tone_of_voice AS "toneOfVoice",
                c.call_to_action AS "callToAction", c.editorial_brief AS "editorialBrief",
                c.format_config AS "formatConfig",
                c.macro_topic_id AS "macroTopicId", c.micro_topic_id AS "microTopicId",
                c.hook_type AS "hookType", c.hook_label AS "hookLabel", c.hook_source_url AS "hookSourceUrl"
         FROM content_calendar_items c
         LEFT JOIN client_editorial_lines el ON el.id = c.editorial_line_id
         WHERE c.project_id = $1 AND c.project_month = $2
         ORDER BY c.project_post_number, c.scheduled_date`,
        [id, month + "-01"],
      ) : Promise.resolve(null),
      clientId ? query(
        `SELECT id, name, function_role AS "functionRole", funnel_stage AS "funnelStage",
                weight_percent AS "weightPercent", default_cta AS "defaultCta"
         FROM client_editorial_pillars
         WHERE client_id = $1 AND archived_at IS NULL
         ORDER BY order_index, name`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT el.id, el.pillar_id AS "pillarId", el.pillar_name AS "pillarName", el.theme, el.objective,
                el.preferred_formats AS "preferredFormats",
                el.is_fixed_series AS "isFixedSeries", el.series_name AS "seriesName",
                el.recurrence_weekday AS "recurrenceWeekday", el.journey_stage AS "journeyStage"
         FROM client_editorial_lines el
         LEFT JOIN client_editorial_pillars p ON p.id = el.pillar_id
         WHERE el.client_id = $1 AND el.is_active = true AND el.archived_at IS NULL
           AND (p.id IS NULL OR p.archived_at IS NULL)
         ORDER BY el.pillar_name, el.theme`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT id, name, type, target_pain_points AS "targetPainPoints"
         FROM client_catalog_items
         WHERE client_id = $1 AND is_active = true
         ORDER BY order_index, created_at`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT id, name, pain_points AS "painPoints", is_default AS "isDefault"
         FROM client_audiences
         WHERE client_id = $1 AND archived_at IS NULL
         ORDER BY is_default DESC, name`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT communication_profile, tone_of_voice, default_ctas, pain_points,
                regulatory_restrictions, capture_profile
         FROM client_identities
         WHERE client_id = $1 LIMIT 1`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT id, name, catalog_item_id AS "catalogItemId", weight_percent AS "weightPercent"
         FROM client_macro_topics
         WHERE client_id = $1 AND archived_at IS NULL
         ORDER BY order_index, name`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
      clientId ? query(
        `SELECT id, macro_topic_id AS "macroTopicId", name, journey_stage AS "journeyStage"
         FROM client_micro_topics
         WHERE client_id = $1 AND archived_at IS NULL
         ORDER BY name`,
        [clientId],
      ) : Promise.resolve({ rows: [] }),
    ]);
    const idRow = identityRes.rows[0] as Record<string, unknown> | undefined;
    const commProfile = CommunicationProfileSchema.parse(idRow?.communication_profile || {});
    return Response.json({
      schedule: schedule.rows[0] ?? null,
      months: months.rows.map(row => row.month),
      posts: posts?.rows ?? [],
      pillars: pillarsRes.rows,
      editorialLines: editorialLines.rows,
      macroTopics: macroTopicsRes.rows,
      microTopics: microTopicsRes.rows,
      catalogOffers: catalogOffers.rows,
      clientStrategy: {
        audiences: audiencesRes.rows,
        speakers: commProfile.speakerTypes,
        voices: commProfile.contentVoices,
        tones: Array.isArray(idRow?.tone_of_voice) ? idRow.tone_of_voice : [],
        ctas: Array.isArray(idRow?.default_ctas) ? idRow.default_ctas : [],
        pains: Array.isArray(idRow?.pain_points) ? idRow.pain_points : [],
        regulatoryRestrictions: typeof idRow?.regulatory_restrictions === "string" ? idRow.regulatory_restrictions : "",
        captureProfile: idRow?.capture_profile || null,
      },
    });
  } catch {
    return Response.json({ error: "Não foi possível carregar o planejamento do projeto." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try { await requireAdminUser(); } catch { return Response.json({ error: "Acesso não autorizado." }, { status: 401 }); }
  const input = inputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Informe dados válidos para o planejamento." }, { status: 400 });
  try {
    const { id } = await params;
    const data = input.data;
    await withTransaction(async db => {
      const project = (await db.query<{ id: string; clientId: string; company: string; code: string | null; name: string | null; legacyPlan: boolean; startMonth: string }>(
        `SELECT t.code, t.name, (p.project_type='RECURRING' AND EXISTS(SELECT 1 FROM project_social_media_plans plan WHERE plan.project_id=p.id)) AS "legacyPlan", p.id, p.client_id AS "clientId", to_char(p.start_date, 'YYYY-MM') AS "startMonth",
                COALESCE(NULLIF(c.trade_name, ''), c.name) AS company
         FROM projects p JOIN clients c ON c.id = p.client_id
         LEFT JOIN project_templates t ON t.id=p.template_id
         WHERE p.id = $1 AND p.archived_at IS NULL FOR UPDATE OF p`,
        [id],
      )).rows[0];
      if (!project) throw new Error("Selecione um projeto ativo vinculado a uma empresa.");

      if (!isEditorialTemplate(project.code, project.name) && !(project.legacyPlan && !isOnboardingTemplate(project.code)))
        throw new Error("O planejamento de publicações exige um projeto de entrega editorial.");

      if (data.action === "SAVE") {
        await saveSocialMediaSchedule(db, id, data.schedule);
        return;
      }

      if (data.action === "UPDATE_POST") {
        const currentPost = (await db.query<{
          projectPostNumber: number | null;
          format: string | null;
          selectedHeadline: string | null;
          centralIdea: string | null;
        }>(
          `SELECT project_post_number AS "projectPostNumber", format, selected_headline AS "selectedHeadline", central_idea AS "centralIdea"
           FROM content_calendar_items WHERE id = $1 AND project_id = $2 FOR UPDATE`,
          [data.postId, id],
        )).rows[0];
        if (!currentPost) throw new Error("Post planejado não encontrado neste projeto.");

        const updates: string[] = [];
        const paramsList: unknown[] = [data.postId, id];
        const nextFormat = data.format !== undefined ? (data.format || "Post estático") : currentPost.format;
        const nextCentralIdea = data.centralIdea !== undefined ? (data.centralIdea || "") : currentPost.centralIdea;

        if (data.title !== undefined) {
          paramsList.push(data.title);
          updates.push(`title = $${paramsList.length}`);
        } else if (data.format !== undefined || data.centralIdea !== undefined) {
          const dynamicTitle = buildProjectPostTitle({
            postNumber: currentPost.projectPostNumber,
            clientName: project.company,
            format: nextFormat,
            headline: currentPost.selectedHeadline,
            centralIdea: nextCentralIdea,
          });
          paramsList.push(dynamicTitle);
          updates.push(`title = $${paramsList.length}`);
        }
        if (data.centralIdea !== undefined) {
          paramsList.push(data.centralIdea || "");
          updates.push(`central_idea = $${paramsList.length}`);
        }
        if (data.scheduledDate !== undefined) {
          paramsList.push(data.scheduledDate);
          updates.push(`scheduled_date = $${paramsList.length}`);
        }
        if (data.scheduledTime !== undefined) {
          paramsList.push(data.scheduledTime || null);
          updates.push(`scheduled_time = $${paramsList.length}`);
        }
        if (data.format !== undefined) {
          paramsList.push(nextFormat);
          updates.push(`format = $${paramsList.length}`);
          updates.push(
            `post_tag = CASE WHEN NULLIF(btrim(COALESCE(post_tag, '')), '') IS NULL OR post_tag = format THEN $${paramsList.length} ELSE post_tag END`,
          );
        }
        if (data.editorialLineId !== undefined) {
          paramsList.push(data.editorialLineId);
          updates.push(`editorial_line_id = $${paramsList.length}`);
        }
        if (data.offerName !== undefined) {
          paramsList.push(data.offerName || null);
          updates.push(`offer_name = $${paramsList.length}`);
        }
        if (data.targetAudienceName !== undefined) {
          paramsList.push(data.targetAudienceName || null);
          updates.push(`target_audience_name = $${paramsList.length}`);
        }
        if (data.toneOfVoice !== undefined) {
          paramsList.push(data.toneOfVoice || null);
          updates.push(`tone_of_voice = $${paramsList.length}`);
        }
        if (data.callToAction !== undefined) {
          paramsList.push(data.callToAction || null);
          updates.push(`call_to_action = $${paramsList.length}`);
        }
        if (data.editorialBrief !== undefined) {
          paramsList.push(data.editorialBrief ? JSON.stringify(data.editorialBrief) : null);
          updates.push(`editorial_brief = COALESCE(editorial_brief, '{}'::jsonb) || COALESCE($${paramsList.length}::jsonb, '{}'::jsonb)`);
        }
        if (data.formatConfig !== undefined) {
          paramsList.push(data.formatConfig ? JSON.stringify(data.formatConfig) : "{}");
          updates.push(`format_config = $${paramsList.length}::jsonb`);
        }
        if (data.macroTopicId !== undefined) {
          paramsList.push(data.macroTopicId);
          updates.push(`macro_topic_id = $${paramsList.length}`);
        }
        if (data.microTopicId !== undefined) {
          paramsList.push(data.microTopicId);
          updates.push(`micro_topic_id = $${paramsList.length}`);
        }
        if (data.hookType !== undefined) {
          paramsList.push(data.hookType);
          updates.push(`hook_type = $${paramsList.length}`);
        }
        if (data.hookLabel !== undefined) {
          paramsList.push(data.hookLabel || null);
          updates.push(`hook_label = $${paramsList.length}`);
        }
        if (data.hookSourceUrl !== undefined) {
          paramsList.push(data.hookSourceUrl || null);
          updates.push(`hook_source_url = $${paramsList.length}`);
        }
        if (!updates.length) return;
        updates.push("updated_at = NOW()");
        await db.query(
          `UPDATE content_calendar_items SET ${updates.join(", ")} WHERE id = $1 AND project_id = $2 RETURNING id`,
          paramsList,
        );
        return;
      }

      if (data.action === "AUTO_ORGANIZE") {
        const monthDate = data.month + "-01";
        const [postsRes, pillarsRes, linesRes, offersRes, macroRes, microRes, idRes, prevCountsRes] = await Promise.all([
          db.query<{
            id: string;
            projectPostNumber: number | null;
            selectedHeadline: string | null;
            centralIdea: string | null;
            scheduledDate: string | null;
            status: string | null;
            editorialLineId: string | null;
            macroTopicId: string | null;
          }>(
            `SELECT id, project_post_number AS "projectPostNumber", selected_headline AS "selectedHeadline",
                    central_idea AS "centralIdea", scheduled_date::text AS "scheduledDate", status,
                    editorial_line_id AS "editorialLineId", macro_topic_id AS "macroTopicId"
             FROM content_calendar_items
             WHERE project_id = $1 AND project_month = $2 AND archived_at IS NULL
             ORDER BY project_post_number, scheduled_date`,
            [id, monthDate],
          ),
          db.query<{ id: string; name: string; weightPercent: number }>(
            `SELECT id, name, weight_percent AS "weightPercent"
             FROM client_editorial_pillars
             WHERE client_id = $1 AND archived_at IS NULL
             ORDER BY order_index, name`,
            [project.clientId],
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
            `SELECT el.id, el.pillar_id AS "pillarId", el.pillar_name AS "pillarName", el.theme,
                    el.preferred_formats AS "preferredFormats",
                    el.is_fixed_series AS "isFixedSeries", el.recurrence_weekday AS "recurrenceWeekday"
             FROM client_editorial_lines el
             LEFT JOIN client_editorial_pillars p ON p.id = el.pillar_id
             WHERE el.client_id = $1 AND el.is_active = true AND el.archived_at IS NULL
               AND (p.id IS NULL OR p.archived_at IS NULL)
             ORDER BY el.pillar_name, el.theme`,
            [project.clientId],
          ),
          db.query<{ id: string; name: string }>(
            `SELECT id, name FROM client_catalog_items
             WHERE client_id = $1 AND is_active = true
             ORDER BY order_index, created_at`,
            [project.clientId],
          ),
          db.query<{ id: string; name: string; weightPercent: number | null; catalogItemId: string | null }>(
            `SELECT id, name, weight_percent AS "weightPercent", catalog_item_id AS "catalogItemId"
             FROM client_macro_topics
             WHERE client_id = $1 AND archived_at IS NULL
             ORDER BY order_index, name`,
            [project.clientId],
          ),
          db.query<{ id: string; macroTopicId: string; name: string }>(
            `SELECT id, macro_topic_id AS "macroTopicId", name
             FROM client_micro_topics
             WHERE client_id = $1 AND archived_at IS NULL
             ORDER BY name`,
            [project.clientId],
          ),
          db.query<{ capture_profile: Record<string, unknown> | null }>(
            `SELECT capture_profile FROM client_identities WHERE client_id = $1 LIMIT 1`,
            [project.clientId],
          ),
          db.query<{ pillarId: string | null; total: number }>(
            `SELECT el.pillar_id AS "pillarId", count(*)::int AS total
             FROM content_calendar_items c
             JOIN client_editorial_lines el ON el.id = c.editorial_line_id
             WHERE c.project_id = $1 AND c.project_month = ($2::date - INTERVAL '1 month')::date
               AND c.archived_at IS NULL
             GROUP BY el.pillar_id`,
            [id, monthDate],
          ),
        ]);

        const prevCounts: Record<string, number> = {};
        for (const row of prevCountsRes.rows) {
          if (row.pillarId) prevCounts[row.pillarId] = row.total;
        }

        const postMap = new Map(postsRes.rows.map((r) => [r.id, r]));
        const assignments = buildAutoOrganizedPostAssignments({
          posts: postsRes.rows,
          pillars: pillarsRes.rows,
          editorialLines: linesRes.rows,
          offers: offersRes.rows,
          macroTopics: macroRes.rows,
          microTopics: microRes.rows,
          captureProfile: idRes.rows[0]?.capture_profile || null,
          previousMonthPillarCounts: prevCounts,
        });
        for (const item of assignments) {
          const meta = postMap.get(item.postId);
          const dynamicTitle = buildProjectPostTitle({
            postNumber: meta?.projectPostNumber,
            clientName: project.company,
            format: item.format,
            headline: meta?.selectedHeadline,
            centralIdea: meta?.centralIdea,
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
              id,
              item.editorialLineId,
              item.macroTopicId,
              item.microTopicId,
              item.offerName,
              item.format,
              dynamicTitle,
            ],
          );
        }
        return;
      }

      if (data.action === "ADD_POST") {
        const monthDate = data.month + "-01";
        const maxRes = await db.query<{ nextNum: number }>(
          `SELECT COALESCE(MAX(project_post_number), 0) + 1 AS "nextNum"
           FROM content_calendar_items
           WHERE project_id = $1 AND project_month = $2`,
          [id, monthDate],
        );
        const nextNum = Number(maxRes.rows[0]?.nextNum || 1);
        const [yr, mo] = data.month.split("-").map(Number);
        const defaultTitle = buildProjectPostTitle({
          postNumber: nextNum,
          clientName: project.company,
          format: "Carrossel",
        });
        const defaultDate = `${yr}-${String(mo).padStart(2, "0")}-01`;
        await db.query(
          `INSERT INTO content_calendar_items
             (project_id, project_month, project_post_number, client_id, scheduled_date, title, central_idea, format, post_tag, status, content_type)
           VALUES ($1, $2, $3, $4, $5, $6, '', 'Carrossel', 'Carrossel', 'PLANNED', 'SOCIAL_MEDIA')`,
          [id, monthDate, nextNum, project.clientId, defaultDate, defaultTitle],
        );
        return;
      }

      const schedule = (await db.query<SocialMediaSchedule>(scheduleSql, [id])).rows[0];
      if (!schedule) throw new Error("Configure a quantidade de posts e os dias de publicação.");
      const months = (await db.query<{ month: string }>(monthsSql, [id])).rows;
      if (months.some(row => row.month === data.month)) return;
      const latest = months[0]?.month;
      if (latest ? data.month !== nextProjectMonth(latest) : data.month < project.startMonth) {
        throw new Error("Selecione o primeiro mês a partir do início do projeto ou atualize para planejar o próximo mês.");
      }
      await createSocialMediaMonth(db, project, data.month, schedule);
    });
    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Não foi possível atualizar o planejamento." }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try { await requireAdminUser(); } catch { return Response.json({ error: "Acesso não autorizado." }, { status: 401 }); }
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");
    const monthParam = searchParams.get("month");
    const deleteAll = searchParams.get("all") === "true";

    await withTransaction(async db => {
      if (postId) {
        const validId = z.string().uuid().parse(postId);
        await db.query(`DELETE FROM headline_measurements WHERE content_id = $1`, [validId]);
        const del = await db.query(
          `DELETE FROM content_calendar_items WHERE id = $1 AND project_id = $2 RETURNING id`,
          [validId, id],
        );
        if (!del.rows.length) throw new Error("Post não encontrado neste projeto.");
        return;
      }

      if (monthParam) {
        const validMonth = projectMonthSchema.parse(monthParam);
        const monthDate = validMonth + "-01";
        await db.query(
          `DELETE FROM headline_measurements WHERE content_id IN (
            SELECT id FROM content_calendar_items WHERE project_id = $1 AND project_month = $2
          )`,
          [id, monthDate],
        );
        await db.query(
          `DELETE FROM content_calendar_items WHERE project_id = $1 AND project_month = $2`,
          [id, monthDate],
        );
        await db.query(
          `DELETE FROM project_social_media_months WHERE project_id = $1 AND month = $2`,
          [id, monthDate],
        );
        return;
      }

      if (deleteAll) {
        await db.query(
          `DELETE FROM headline_measurements WHERE content_id IN (
            SELECT id FROM content_calendar_items WHERE project_id = $1
          )`,
          [id],
        );
        await db.query(`DELETE FROM content_calendar_items WHERE project_id = $1`, [id]);
        await db.query(`DELETE FROM project_social_media_months WHERE project_id = $1`, [id]);
        return;
      }

      throw new Error("Informe postId, month ou all=true para excluir.");
    });

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Não foi possível excluir." }, { status: 400 });
  }
}
