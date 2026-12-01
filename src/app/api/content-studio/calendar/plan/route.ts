export const maxDuration = 120;
import { resolveContentBrief } from "@/modules/clients/content-brief";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-auth";
import { loadAiClientContext, assertClientContext } from "@/lib/ai/client-context";
import { generateWithOpenRouter, strategyModel, parseAiJson, aiFailure, AiGenerationError } from "@/lib/ai/openrouter";
import { query, withTransaction } from "@/lib/db/pool";
import {
  calendarPlanItemSchema,
  calendarPlanSchema,
  getCalendarLiteralOptions,
  getEligibleCalendarDays,
  reuseCalendarIdeas,
  validateAndRepairCalendarItems,
  validateCalendarMonth,
  type CalendarPlanItem,
} from "@/modules/clients/calendar-plan";
import { brainstormDay, normalizeBrainstormText } from "@/modules/headlines/brainstorm-sources";

const WEEKDAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

function buildCalendarPlanSystemPrompt(targetCount: number): string {
  return `Você é planejador editorial e estrategista de conteúdo sênior. Sua ÚNICA função nesta chamada é planejar exatamente ${targetCount} pautas FALTANTES do calendário mensal do cliente, com data/horário no mês, formato, linha editorial e o editorialBrief completo que alimentará o Estúdio. NÃO escreva roteiros, lâminas de carrossel, legendas ou headlines de capa; NÃO crie pilares, linhas ou assuntos novos — use exclusivamente os cadastrados. Escreva em português do Brasil.

A mensagem do usuário traz: mês e quantidade, data de hoje e dias_elegiveis, orientações do usuário, opcoes_literais do brief (speakers, voices, audiences, pains), pilares com pesos e cotas, linhas_editoriais (com séries fixas, formatos preferidos e estágio), macros/micros vinculáveis, públicos, ofertas_reais, identidade/voz/restrições, formatos_permitidos (perfil de captação já filtrado), datas_referencia, ja_programado (existentes + reaproveitados, com linha e data) e titulos_mes_anterior.

## 1. Valores literais (regra nº 1 — o backend rejeita qualquer desvio)
Os campos abaixo são validados por comparação EXATA no backend. Copie o valor LITERAL das listas enviadas — mesma grafia, mesmos espaços, mesma pontuação. Nunca resuma, traduza, corrija ou parafraseie:
- editorialBrief.speaker ∈ opcoes_literais.speakers
- editorialBrief.voice ∈ opcoes_literais.voices
- editorialBrief.audience ∈ opcoes_literais.audiences (nome exato do público)
- editorialBrief.pain ∈ opcoes_literais.pains OU a string exata "NOT_APPLICABLE" (quando a pauta não ataca uma dor específica — ex.: bastidores, conexão). Escolha a dor da lista que a pauta realmente resolve; na dúvida entre dor aproximada e nenhuma exata, use NOT_APPLICABLE.
- editorialLineId ∈ UUIDs das linhas_editoriais enviadas; editorialBrief.themeId = o MESMO UUID de editorialLineId, sempre.
- macroTopicId/microTopicId: UUIDs literais enviados, ou null. O micro deve ser filho do macro escolhido.

## 2. Distribuição estratégica (contas com o que já existe)
- Leia ja_programado como cobertura já cumprida do mês: conte por pilar e por linha antes de decidir as novas.
- Pilares: as novas pautas completam a proporção de weight_percent considerando o mês INTEIRO (ja_programado + novas), não apenas a leva nova.
- Linhas com frequency_per_month: respeite a cota mensal descontando o que já está programado nela. Não estoure a cota; se a soma das cotas não fechar com a quantidade pedida, priorize as linhas mais distantes da cota e as orientações do usuário.
- Séries fixas (is_fixed_series): cada ocorrência nova DEVE cair no recurrence_weekday/recurrence_dia da linha, dentro de dias_elegiveis, nomeada com series_name de forma reconhecível (variação de episódio, nunca o mesmo título repetido).
- Funil × jornada (matriz obrigatória): TOP → DISCOVERY ou PROBLEM; MIDDLE → PROBLEM ou CONSIDERATION; BOTTOM → DECISION; AFTER_SALE → RETENTION. Distribua conforme o objetivo do ciclo e moment_openness (momento aberto pesa TOP/MIDDLE; maduro permite mais BOTTOM), e respeite o journey_stage da linha quando registrado — o journey do brief deve ser compatível com ele.
- Públicos: distribua entre os públicos cadastrados conforme as dores/temas; não concentre tudo no primeiro da lista.

## 3. Agenda (datas e horários)
- scheduledDate: SOMENTE datas de dias_elegiveis (já filtradas: dentro do mês e não anteriores a hoje). Nunca agende fora dessa lista.
- Distribua ao longo do mês sem empilhar: evite mais de 1 post por dia, salvo orientação explícita; espalhe as séries nos seus dias fixos e as demais nos intervalos.
- scheduledTime: sugestão editorial plausível (ex.: 18:00), coerente com digital_behavior dos públicos quando registrado. NÃO são horários medidos de maior desempenho — nunca afirme isso em notes.

## 4. Qualidade das pautas
- title: pauta concreta com recorte (público/situação/tensão), executável — não rótulo vago nem headline pronta. Não repita nem parafraseie ja_programado nem titulos_mes_anterior (mesma tese com outras palavras conta como repetição).
- centralIdea: o ângulo e a orientação de criação — o que a peça defende, com que abordagem, ancorada em dor/desejo real do público e no que o contexto sustenta (promessa, diferenciais, ofertas_reais, o_que_defende/o_que_critica). É briefing para o Estúdio, não copy.
- notes: orientação de produção útil e específica (o que mostrar/explicar, material necessário, cuidado do setor). Sem promessa de resultado de performance.
- Pautas BOTTOM/DECISION devem conectar a uma oferta REAL de ofertas_reais; o cta do brief parte de default_cta do pilar ou default_ctas da identidade, adaptado à peça sem inventar condição comercial.
- Formatos: somente de formatos_permitidos (perfil de captação já filtrou); diversifique e prefira preferred_formats da linha quando compatível.
- O fraseado de todos os campos respeita a voz da marca (matriz É/Não É, réguas de tom); nunca palavras proibidas; termos obrigatórios com naturalidade. Restrições regulatórias vencem tudo; na ausência delas, pelo setor: SAUDE = sem promessa de cura/resultado ou antes/depois; COMERCIO = sem preço/garantia não registrados; SERVICOS = sem prazo/resultado não sustentado.

## 5. Âncora temática e ganchos
- Toda pauta com microTopicId deve servir à description e ao journey_stage dele (coerente com o journey do brief); o macro deve ser o território pai. Use null quando não houver encaixe real — vínculo errado polui a árvore.
- hookType/hookLabel: use SOMENTE as datas_referencia enviadas e apenas quando a pauta de fato se apoia nelas. hookType ∈ SEASONAL|NEWS|TREND|CAMPAIGN conforme a natureza do evento enviado; hookLabel = o label do evento. Data de referência NÃO significa promoção ou participação confirmada do cliente — não invente campanha, desconto ou presença. Sem gancho real: hookType e hookLabel null. Nunca invente data comemorativa.

## 6. Contrato de saída (obrigatório)
Retorne SOMENTE array JSON válido, cru, sem markdown, sem cercas, com EXATAMENTE ${targetCount} objetos:
[{"title":"1–255 chars","centralIdea":"1–4000 chars","scheduledDate":"YYYY-MM-DD de dias_elegiveis","scheduledTime":"HH:MM","format":"Post estático"|"Reels"|"Carrossel"|"Stories","editorialLineId":"UUID literal","notes":"≤3000 chars","editorialBrief":{"themeId":"MESMO UUID de editorialLineId","speaker":"literal","voice":"literal","audience":"literal","funnel":"TOP"|"MIDDLE"|"BOTTOM"|"AFTER_SALE","journey":"DISCOVERY"|"PROBLEM"|"CONSIDERATION"|"DECISION"|"RETENTION","goal":"objetivo da peça","pain":"literal da lista ou NOT_APPLICABLE","tone":"tom coerente com a voz","cta":"chamada","macroTopicId":"UUID ou null","microTopicId":"UUID ou null","hookType":"SEASONAL"|"NEWS"|"TREND"|"CAMPAIGN"|null,"hookLabel":"string ou null"}}]
- Chaves exatamente como acima, sem campos extras.
- Autoverificação silenciosa: contagem exata (${targetCount}); todos os literais ∈ opcoes_literais (pain incluso); themeId === editorialLineId; matriz funil×journey respeitada; datas ∈ dias_elegiveis; séries no weekday certo e cotas fechadas com ja_programado; formatos permitidos; micro filho do macro; zero repetição; zero fatos inventados; JSON parseável. Corrija antes de emitir.`;
}

function getPreviousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export async function POST(request: Request) {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ success: false, error: "Acesso não autorizado" }, { status: 401 });
  }

  const input = z
    .object({
      action: z.enum(["GENERATE", "SAVE"]),
      clientId: z.string().uuid(),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      count: z.number().int().min(1).max(31).default(12),
      guidance: z.string().max(4000).default(""),
      seasonalDates: z
        .array(
          z.object({
            date: z.iso.date(),
            name: z.string().max(300),
            category: z.enum(["commercial", "holiday", "cultural"]),
          }),
        )
        .max(500)
        .default([]),
      items: calendarPlanSchema.optional(),
    })
    .safeParse(await request.json().catch(() => null));

  if (!input.success) {
    return NextResponse.json({ success: false, error: "Confira mês, quantidade e dados do calendário" }, { status: 400 });
  }

  try {
    const data = input.data;
    const context = await loadAiClientContext(data.clientId);
    assertClientContext(context);

    if (data.action === "SAVE") {
      if (!data.items || !validateCalendarMonth(data.items, data.month)) {
        throw new AiGenerationError("AI_INVALID_PERIOD", "Todas as datas precisam pertencer ao mês selecionado.", 400);
      }
      const added = await withTransaction(async (client) => {
        const company = await client.query("SELECT id FROM clients WHERE id=$1 FOR UPDATE", [data.clientId]);
        if (!company.rows.length) throw new Error("Empresa não encontrada. Confira as migrações.");
        const allowed = await client.query<{ id: string }>("SELECT id FROM client_editorial_lines WHERE client_id=$1", [
          data.clientId,
        ]);
        const allowedIds = new Set(allowed.rows.map((line) => line.id));
        let count = 0;
        for (const item of data.items!) {
          const brief = resolveContentBrief(context, item.editorialBrief);
          if (item.editorialLineId !== brief.themeId) {
            throw new Error("O tema da pauta difere do direcionamento editorial.");
          }
          if (item.editorialLineId && !allowedIds.has(item.editorialLineId)) {
            throw new Error("O tema não pertence à empresa selecionada.");
          }
          const exists = await client.query(
            "SELECT id FROM content_calendar_items WHERE client_id=$1 AND scheduled_date=$2::date AND lower(trim(title))=lower(trim($3)) AND content_type='SOCIAL_MEDIA' AND archived_at IS NULL",
            [data.clientId, item.scheduledDate, item.title],
          );
          if (exists.rows.length) continue;
          if (item.brainstormIdeaId) {
            const idea = await client.query(
              "SELECT id FROM content_brainstorm_ideas WHERE id=$1 AND client_id=$2 AND content_id IS NULL AND status IN ('IDEA','SAVED_FOR_LATER') FOR UPDATE",
              [item.brainstormIdeaId, data.clientId],
            );
            if (!idea.rowCount) continue;
          }
          const created = await client.query(
            "INSERT INTO content_calendar_items(client_id,editorial_line_id,title,central_idea,scheduled_date,scheduled_time,format,status,content_type,notes,editorial_brief) VALUES($1,$2,$3,$4,$5,$6,$7,'PLANNED','SOCIAL_MEDIA',$8,$9) RETURNING id",
            [
              data.clientId,
              item.editorialLineId,
              item.title,
              item.centralIdea,
              item.scheduledDate,
              item.scheduledTime,
              item.format,
              item.notes,
              JSON.stringify(item.editorialBrief),
            ],
          );
          if (item.brainstormIdeaId) {
            await client.query(
              "UPDATE content_brainstorm_ideas SET content_id=$2,status='SAVED_FOR_LATER',updated_at=now() WHERE id=$1",
              [item.brainstormIdeaId, created.rows[0].id],
            );
          }
          count++;
        }
        return count;
      });
      return NextResponse.json({ success: true, added });
    }

    if (!context.editorialLines.length) {
      throw new AiGenerationError(
        "AI_EDITORIAL_REQUIRED",
        "Cadastre ou gere os pilares e temas antes de planejar o calendário.",
        422,
      );
    }
    if (!context.communicationProfile?.speakerTypes.length || !context.communicationProfile.contentVoices.length) {
      throw new AiGenerationError(
        "AI_COMMUNICATION_REQUIRED",
        "Complete quem comunica e como aparece na Identidade & DNA antes de planejar conteúdos.",
        422,
      );
    }

    const today = brainstormDay();
    const eligibleDays = getEligibleCalendarDays(data.month, today);
    if (!eligibleDays.length) {
      throw new AiGenerationError("AI_INVALID_PERIOD", "Não há dias disponíveis restantes no mês selecionado.", 400);
    }

    const prevMonth = getPreviousMonth(data.month);
    const [existing, prevMonthTitles, backlog] = await Promise.all([
      query<{ title: string; scheduled_date: string; format: string; editorial_line_id: string | null }>(
        `SELECT title, scheduled_date::text, format, editorial_line_id
         FROM content_calendar_items
         WHERE client_id = $1 AND archived_at IS NULL AND to_char(scheduled_date, 'YYYY-MM') = $2`,
        [data.clientId, data.month],
      ),
      query<{ title: string }>(
        `SELECT title FROM content_calendar_items
         WHERE client_id = $1 AND archived_at IS NULL AND to_char(scheduled_date, 'YYYY-MM') = $2
         ORDER BY scheduled_date DESC LIMIT 20`,
        [data.clientId, prevMonth],
      ),
      query<Parameters<typeof reuseCalendarIdeas>[1][number]>(
        `SELECT id,title,angle,target_audience,editorial_line_id,format,goal,rationale,source_date::text
         FROM content_brainstorm_ideas WHERE client_id=$1 AND content_id IS NULL AND status IN ('IDEA','SAVED_FOR_LATER')
           AND (source_date IS NULL OR to_char(source_date,'YYYY-MM')=$2)
         ORDER BY (status='SAVED_FOR_LATER') DESC, created_at DESC LIMIT 100`,
        [data.clientId, data.month],
      ),
    ]);

    const reused = reuseCalendarIdeas(context, backlog.rows, existing.rows, data.month, data.count, today);
    const remaining = data.count - reused.length;
    const literalOptions = getCalendarLiteralOptions(context);
    const options = {
      speakers: literalOptions.speakers,
      voices: literalOptions.voices,
      audiences: literalOptions.audiences,
      pains: literalOptions.pains,
    };

    if (!remaining) {
      return NextResponse.json({ success: true, source: "BANK", items: reused, options, reusedCount: reused.length });
    }

    const monthReferenceDates = data.seasonalDates
      .filter((event) => event.date.startsWith(`${data.month}-`))
      .map((event) => ({ date: event.date, label: event.name, type: event.category }));

    const unifiedScheduled = [
      ...existing.rows.map((r) => ({
        title: r.title,
        scheduled_date: r.scheduled_date,
        format: r.format,
        editorial_line_id: r.editorial_line_id,
      })),
      ...reused.map((r) => ({
        title: r.title,
        scheduled_date: r.scheduledDate,
        format: r.format,
        editorial_line_id: r.editorialLineId,
      })),
    ];

    const buildUserPayload = (targetCount: number, scheduledList: typeof unifiedScheduled) =>
      JSON.stringify({
        mes: data.month,
        quantidade: targetCount,
        hoje: today,
        dias_elegiveis: eligibleDays,
        orientacoes: data.guidance,
        opcoes_literais: {
          speakers: literalOptions.speakers,
          voices: literalOptions.voices,
          audiences: literalOptions.audiences,
          pains: literalOptions.pains,
        },
        pilares: (context.editorialPillars || []).map((p) => ({
          id: p.id,
          name: p.name,
          weight_percent: p.weight_percent ?? null,
          funnel_stage: p.funnel_stage || null,
          function_role: p.function_role || null,
          default_cta: p.default_cta || "",
        })),
        linhas_editoriais: context.editorialLines.map((l) => ({
          id: l.id,
          pillar_id: l.pillar_id || null,
          angle: l.theme,
          is_fixed_series: Boolean(l.is_fixed_series),
          series_name: l.series_name || null,
          recurrence_weekday: l.recurrence_weekday ?? null,
          recurrence_dia:
            l.recurrence_weekday != null ? WEEKDAY_NAMES[Number(l.recurrence_weekday)] || null : null,
          frequency_per_month: l.frequency_per_month ?? null,
          preferred_formats: l.preferred_formats || [],
          journey_stage: l.journey_stage || null,
          objective: l.objective || "",
        })),
        macros: (context.macroTopics || []).map((m) => ({
          id: m.id,
          name: m.name,
          description: m.description || "",
          catalog_item_id: m.catalog_item_id || null,
        })),
        micros: (context.microTopics || []).map((mi) => ({
          id: mi.id,
          macro_id: mi.macro_topic_id,
          name: mi.name,
          description: mi.description || "",
          journey_stage: mi.journey_stage || null,
          target_audience_id: mi.target_audience_id || null,
        })),
        publicos: context.audiences.map((a) => ({
          name: a.name,
          pain_points: a.pain_points || [],
          desires: a.desires || [],
          objections: a.objections || [],
          digital_behavior: a.digital_behavior || "",
        })),
        ofertas_reais: (context.catalogItems || []).map((c) => ({
          id: c.id,
          name: c.name,
          target_pain_points: c.target_pain_points || "",
          solution_approach: c.solution_approach || "",
        })),
        identidade: {
          core_promise: context.identity.core_promise || "",
          cycle_objective: context.identity.cycle_objective || "",
          brand_defends: context.identity.brand_defends || "",
          brand_criticizes: context.identity.brand_criticizes || "",
          voice_matrix: context.identity.voice_matrix || [],
          tone_sliders: context.identity.tone_sliders || {},
          mandatory_terms: context.identity.mandatory_terms || [],
          forbidden_words: context.identity.forbidden_words || [],
          regulatory_restrictions: context.identity.regulatory_restrictions || "",
          moment_openness: context.identity.moment_openness || {},
          default_ctas: context.identity.default_ctas || [],
          business_sector: context.company.business_sector || null,
        },
        formatos_permitidos: literalOptions.allowedFormats,
        datas_referencia: monthReferenceDates,
        ja_programado: scheduledList,
        titulos_mes_anterior: prevMonthTitles.rows.map((r) => String(r.title || "")).filter(Boolean),
      });

    try {
      const candidateSchema = z.array(calendarPlanItemSchema.omit({ brainstormIdeaId: true })).min(1).max(31);
      const existingTitles = new Set(unifiedScheduled.map((item) => normalizeBrainstormText(item.title)));
      const lineCounts = new Map<string, number>();
      for (const s of unifiedScheduled) {
        if (s.editorial_line_id) {
          lineCounts.set(s.editorial_line_id, (lineCounts.get(s.editorial_line_id) || 0) + 1);
        }
      }

      const result = await generateWithOpenRouter({
        model: strategyModel(),
        temperature: 0.4,
        reasoningEffort: "low",
        maxTokens: Math.min(48000, Math.max(6000, remaining * 2400)),
        telemetry: {
          feature: "calendar_plan",
          operation: "plan_month",
          roleKey: "strategy",
          clientId: data.clientId,
        },
        messages: [
          { role: "system", content: buildCalendarPlanSystemPrompt(remaining) },
          { role: "user", content: buildUserPayload(remaining, unifiedScheduled) },
        ],
      });

      const firstBatch = parseAiJson(result.text, candidateSchema);
      const validGenerated = validateAndRepairCalendarItems({
        candidates: firstBatch,
        context,
        eligibleDays,
        existingTitles,
        lineCounts,
        hasSeasonalDates: monthReferenceDates.length > 0,
      }).slice(0, remaining);

      if (validGenerated.length < remaining) {
        const missing = remaining - validGenerated.length;
        try {
          const retryRes = await generateWithOpenRouter({
            model: strategyModel(),
            temperature: 0.4,
            reasoningEffort: "low",
            maxTokens: Math.min(24000, Math.max(4000, missing * 2400)),
            telemetry: {
              feature: "calendar_plan",
              operation: "plan_month_retry",
              roleKey: "strategy",
              clientId: data.clientId,
            },
            messages: [
              { role: "system", content: buildCalendarPlanSystemPrompt(missing) },
              {
                role: "user",
                content: buildUserPayload(missing, [
                  ...unifiedScheduled,
                  ...validGenerated.map((g) => ({
                    title: g.title,
                    scheduled_date: g.scheduledDate,
                    format: g.format,
                    editorial_line_id: g.editorialLineId,
                  })),
                ]),
              },
            ],
          });
          const retryBatch = parseAiJson(retryRes.text, candidateSchema);
          const repairedExtra = validateAndRepairCalendarItems({
            candidates: retryBatch,
            context,
            eligibleDays,
            existingTitles,
            lineCounts,
            hasSeasonalDates: monthReferenceDates.length > 0,
          }).slice(0, missing);
          validGenerated.push(...repairedExtra);
        } catch {
          // Mantém os itens válidos já gerados caso o complemento parcial falhe
        }
      }

      if (!validGenerated.length) {
        throw new AiGenerationError(
          "AI_INVALID_STRUCTURE",
          "As sugestões geradas não atenderam às regras de datas e brief do cliente.",
        );
      }

      const items: CalendarPlanItem[] = [...reused, ...validGenerated];
      for (const item of items) resolveContentBrief(context, item.editorialBrief);

      return NextResponse.json({
        success: true,
        source: result.source,
        model: result.model,
        items,
        options,
        reusedCount: reused.length,
        warning: items.length < data.count ? "Sugestões repetidas ou incompatíveis foram removidas." : undefined,
      });
    } catch (error) {
      if (!reused.length) throw error;
      return NextResponse.json({
        success: true,
        source: "BANK",
        items: reused,
        options,
        reusedCount: reused.length,
        warning: "A IA não completou as lacunas. As ideias do banco estão disponíveis para revisão.",
      });
    }
  } catch (error) {
    const failure = aiFailure(error);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
