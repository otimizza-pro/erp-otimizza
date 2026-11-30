import {NextResponse} from "next/server";
import {z} from "zod";
import {query,withTransaction} from "@/lib/db/pool";
import {requireAdminUser} from "@/lib/auth/require-auth";
import {contentSettingsSchema} from "@/modules/clients/content-settings";
import {
  DEFAULT_EDITORIAL_PILLARS,
  getCompatibleFormatsForClient,
  getRecommendedStarterAngles,
  type CaptureProfile,
} from "@/modules/clients/editorial-angles-catalog";
import {CommunicationProfileSchema} from "@/modules/clients/communication-profile";
import {
  ensureDefaultMacroTopicsForClient,
  ensureSystemEditorialPillarsForClient,
  SYSTEM_PILLAR_ROLES,
} from "@/modules/clients/system-editorial-pillars";

function failure(error:unknown){
 const code=error&&typeof error==="object"&&"code" in error?String(error.code):"";
 if(code==="42P01"||code==="42703")return NextResponse.json({error:"A configuração editorial precisa da migração 033 no banco."},{status:503});
 if(code==="23505")return NextResponse.json({error:"Já existe um pilar com esse nome para esta empresa."},{status:409});
 console.error("Configuração de conteúdo",error);
 return NextResponse.json({error:error instanceof Error?error.message:"Não foi possível salvar a configuração."},{status:400});
}
export async function GET(request:Request){
 try{await requireAdminUser();}catch{return NextResponse.json({error:"Acesso não autorizado."},{status:401});}
 const parsed=z.string().uuid().safeParse(new URL(request.url).searchParams.get("clientId"));
 if(!parsed.success)return NextResponse.json({error:"Selecione uma empresa válida."},{status:400});
 try{
  await Promise.all([
    ensureSystemEditorialPillarsForClient(parsed.data),
    ensureDefaultMacroTopicsForClient(parsed.data),
  ]);
  const params=[parsed.data];
  const [clientRow,identity,pillars,lines,audiences,macroTopics,microTopics,catalogItems,monthStats]=await Promise.all([
   query("SELECT business_sector FROM clients WHERE id=$1",params),
   query(`SELECT communication_profile, cycle_objective, brand_defends, brand_criticizes,
                 tone_sliders, mandatory_terms, forbidden_words, regulatory_restrictions,
                 active_channels, visual_guidelines, capture_profile, moment_openness
          FROM client_identities WHERE client_id=$1`,params),
   query("SELECT id,name,function_role,funnel_stage,weight_percent,default_cta,description,order_index,archived_at FROM client_editorial_pillars WHERE client_id=$1 AND function_role = ANY($2::text[]) ORDER BY order_index,name",[parsed.data,[...SYSTEM_PILLAR_ROLES]]),
   query("SELECT * FROM client_editorial_lines WHERE client_id=$1 ORDER BY pillar_name,theme",params),
   query("SELECT * FROM client_audiences WHERE client_id=$1 ORDER BY is_default DESC,name",params),
   query("SELECT * FROM client_macro_topics WHERE client_id=$1 ORDER BY order_index,name",params),
   query("SELECT * FROM client_micro_topics WHERE client_id=$1 ORDER BY name",params),
   query("SELECT id,name,type FROM client_catalog_items WHERE client_id=$1 AND is_active=true ORDER BY order_index,name",params),
   query(
     `SELECT editorial_line_id, macro_topic_id, format, count(*)::int AS total
      FROM content_calendar_items
      WHERE client_id=$1 AND archived_at IS NULL AND content_type='SOCIAL_MEDIA'
        AND to_char(scheduled_date,'YYYY-MM')=to_char(CURRENT_DATE,'YYYY-MM')
      GROUP BY editorial_line_id, macro_topic_id, format`,
     params,
   ),
  ]);
  const idRow = identity.rows[0];
  return NextResponse.json({
   businessSector: clientRow.rows[0]?.business_sector || null,
   profile: idRow?.communication_profile || {},
   direction: idRow ? {
    cycleObjective: idRow.cycle_objective || "",
    brandDefends: idRow.brand_defends || "",
    brandCriticizes: idRow.brand_criticizes || "",
    toneSliders: idRow.tone_sliders || {},
    mandatoryTerms: idRow.mandatory_terms || [],
    forbiddenWords: idRow.forbidden_words || [],
    regulatoryRestrictions: idRow.regulatory_restrictions || "",
    activeChannels: idRow.active_channels?.length ? idRow.active_channels : ["Instagram"],
    visualGuidelines: idRow.visual_guidelines || {},
    captureProfile: idRow.capture_profile || {},
    momentOpenness: idRow.moment_openness || {},
   } : null,
   pillars: pillars.rows,
   lines: lines.rows,
   audiences: audiences.rows,
   macroTopics: macroTopics.rows,
   microTopics: microTopics.rows,
   catalogItems: catalogItems.rows,
   monthStats: monthStats.rows,
  });
 }catch(error){return failure(error);}
}
export async function POST(request:Request){
 try{await requireAdminUser();}catch{return NextResponse.json({error:"Acesso não autorizado."},{status:401});}
 try{
  const parsed=contentSettingsSchema.safeParse(await request.json());
  if(!parsed.success)return NextResponse.json({error:parsed.error.issues.map(i=>i.message).join(" ")},{status:400});
  const body=parsed.data;
  const result=await withTransaction(async client=>{
   const company=await client.query("SELECT id FROM clients WHERE id=$1 FOR UPDATE",[body.clientId]);
   if(!company.rows.length)throw new Error("Empresa não encontrada.");
   let savedId=body.clientId;
   if(body.action==="PROFILE_SAVE"){
    await client.query("INSERT INTO client_identities(client_id,communication_profile) VALUES($1,$2::jsonb) ON CONFLICT(client_id) DO UPDATE SET communication_profile=EXCLUDED.communication_profile,updated_at=NOW()",[body.clientId,JSON.stringify(body.profile)]);
   }else if(body.action==="DIRECTION_SAVE"){
    const d=body.direction;
    const existingId=await client.query<{communication_profile:unknown}>("SELECT communication_profile FROM client_identities WHERE client_id=$1",[body.clientId]);
    const currentComm=CommunicationProfileSchema.parse(existingId.rows[0]?.communication_profile||{});
    // Sync defaults into communication_profile when empty so resolveContentBrief never fails with 422
    const nextSpeakerTypes=currentComm.speakerTypes.length>0
      ? currentComm.speakerTypes
      : d.captureProfile.featuredPeople.length>0
        ? ["Profissional autônomo / especialista"]
        : ["Empresa / marca institucional"];
    const nextContentVoices=currentComm.contentVoices.length>0
      ? currentComm.contentVoices
      : d.captureProfile.videoStyles.includes("PROFISSIONAL_FALANDO")
        ? ["Profissional / especialista como porta-voz"]
        : d.captureProfile.videoStyles.includes("APENAS_VOZ")
          ? ["Narração sem apresentador"]
          : ["Institucional, em nome da empresa"];
    const syncedComm={...currentComm,speakerTypes:nextSpeakerTypes,contentVoices:nextContentVoices};
    await client.query(
      `INSERT INTO client_identities(
         client_id, communication_profile, cycle_objective, brand_defends, brand_criticizes, tone_sliders,
         mandatory_terms, forbidden_words, regulatory_restrictions, active_channels,
         visual_guidelines, capture_profile, moment_openness
       ) VALUES($1,$2::jsonb,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb)
       ON CONFLICT(client_id) DO UPDATE SET
         communication_profile=EXCLUDED.communication_profile,
         cycle_objective=EXCLUDED.cycle_objective,
         brand_defends=EXCLUDED.brand_defends,
         brand_criticizes=EXCLUDED.brand_criticizes,
         tone_sliders=EXCLUDED.tone_sliders,
         mandatory_terms=EXCLUDED.mandatory_terms,
         forbidden_words=EXCLUDED.forbidden_words,
         regulatory_restrictions=EXCLUDED.regulatory_restrictions,
         active_channels=EXCLUDED.active_channels,
         visual_guidelines=EXCLUDED.visual_guidelines,
         capture_profile=EXCLUDED.capture_profile,
         moment_openness=EXCLUDED.moment_openness,
         updated_at=NOW()`,
      [
        body.clientId,
        JSON.stringify(syncedComm),
        d.cycleObjective || null,
        d.brandDefends || null,
        d.brandCriticizes || null,
        JSON.stringify(d.toneSliders),
        d.mandatoryTerms,
        d.forbiddenWords,
        d.regulatoryRestrictions || null,
        d.activeChannels,
        JSON.stringify(d.visualGuidelines),
        JSON.stringify(d.captureProfile),
        JSON.stringify(d.momentOpenness),
      ]
    );
   }else if(body.action==="APPLY_STANDARD_STRUCTURE"){
    const standardNames = new Set(DEFAULT_EDITORIAL_PILLARS.map((p) => p.name.toLowerCase()));
    if (body.archiveLegacyPillars) {
      await client.query(
        `UPDATE client_editorial_pillars
         SET archived_at = COALESCE(archived_at, NOW()), weight_percent = 0
         WHERE client_id = $1 AND NOT (name_key = ANY($2::text[]))`,
        [body.clientId, Array.from(standardNames)],
      );
    }
    const pillarMap = new Map<string, { id: string; name: string }>();
    for (const tpl of DEFAULT_EDITORIAL_PILLARS) {
      const upserted = await client.query<{ id: string; name: string }>(
        `INSERT INTO client_editorial_pillars(
           client_id, name, function_role, funnel_stage, weight_percent, default_cta, description, order_index, archived_at
         ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,NULL)
         ON CONFLICT(client_id, name_key) DO UPDATE SET
           function_role = EXCLUDED.function_role,
           funnel_stage = EXCLUDED.funnel_stage,
           weight_percent = EXCLUDED.weight_percent,
           default_cta = COALESCE(NULLIF(client_editorial_pillars.default_cta, ''), EXCLUDED.default_cta),
           description = COALESCE(NULLIF(client_editorial_pillars.description, ''), EXCLUDED.description),
           order_index = EXCLUDED.order_index,
           archived_at = NULL
         RETURNING id, name`,
        [body.clientId, tpl.name, tpl.functionRole, tpl.funnelStage, tpl.weightPercent, tpl.defaultCta, tpl.description, tpl.orderIndex],
      );
      pillarMap.set(tpl.functionRole, upserted.rows[0]);
    }
    if (body.activateStarterAngles) {
      const [idRes, clientRes] = await Promise.all([
        client.query<{ capture_profile: Partial<CaptureProfile> | null }>(
          "SELECT capture_profile FROM client_identities WHERE client_id=$1",
          [body.clientId],
        ),
        client.query<{ business_sector: "COMERCIO" | "SERVICOS" | "SAUDE" | null }>(
          "SELECT business_sector FROM clients WHERE id=$1",
          [body.clientId],
        ),
      ]);
      const captureProfile = idRes.rows[0]?.capture_profile || null;
      const businessSector = clientRes.rows[0]?.business_sector || null;
      const starterAngles = getRecommendedStarterAngles(captureProfile, businessSector);
      for (const angle of starterAngles) {
        const pillar = pillarMap.get(angle.pillarRole);
        if (!pillar) continue;
        const exists = await client.query(
          `SELECT id FROM client_editorial_lines
           WHERE client_id=$1 AND (catalog_angle_key=$2 OR (lower(trim(pillar_name))=lower(trim($3)) AND lower(trim(theme))=lower(trim($4))))`,
          [body.clientId, angle.key, pillar.name, angle.name],
        );
        if (exists.rows.length > 0) continue;
        const formats = getCompatibleFormatsForClient(angle.recommendedFormats, captureProfile);
        await client.query(
          `INSERT INTO client_editorial_lines(
             client_id, pillar_name, theme, objective, preferred_formats, frequency_per_month,
             notes, catalog_angle_key, journey_stage, is_active
           ) VALUES($1,$2,$3,$4,$5,'Média',$6,$7,$8,true)`,
          [
            body.clientId,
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
   }else if(body.action==="PILLAR_SAVE"){
    const saved=body.id
      ? await client.query(
          `UPDATE client_editorial_pillars
           SET name=$3,
               function_role=COALESCE($4, function_role),
               funnel_stage=COALESCE($5, funnel_stage),
               weight_percent=COALESCE($6, weight_percent),
               default_cta=COALESCE($7, default_cta),
               description=COALESCE($8, description),
               order_index=COALESCE($9, order_index)
           WHERE id=$1 AND client_id=$2 RETURNING id`,
          [body.id,body.clientId,body.name,body.functionRole??null,body.funnelStage??null,body.weightPercent??null,body.defaultCta??null,body.description??null,body.orderIndex??null]
        )
      : await client.query(
          `INSERT INTO client_editorial_pillars(client_id,name,function_role,funnel_stage,weight_percent,default_cta,description,order_index)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [body.clientId,body.name,body.functionRole??null,body.funnelStage??null,body.weightPercent??0,body.defaultCta??null,body.description??null,body.orderIndex??0]
        );
    if(!saved.rows.length)throw new Error("Pilar não encontrado nesta empresa.");
    savedId=String(saved.rows[0].id);
    if(body.id)await client.query("UPDATE client_editorial_lines SET pillar_name=$3,updated_at=NOW() WHERE pillar_id=$1 AND client_id=$2",[body.id,body.clientId,body.name]);
   }else if(body.action==="THEME_SAVE"){
    const pillar=await client.query("SELECT name,archived_at FROM client_editorial_pillars WHERE id=$1 AND client_id=$2",[body.pillarId,body.clientId]);
    if(!pillar.rows.length)throw new Error("Pilar não pertence à empresa selecionada.");
    if(pillar.rows[0].archived_at)throw new Error("Restaure o pilar antes de cadastrar ou editar seus temas.");
    const values=[
      body.clientId,
      pillar.rows[0].name,
      body.theme,
      body.objective,
      body.preferredFormats,
      body.frequencyPerMonth,
      body.notes,
      JSON.stringify(body.customFields),
      body.catalogAngleKey ?? null,
      body.journeyStage ?? null,
      body.isFixedSeries ?? false,
      body.seriesName ?? null,
      body.recurrenceWeekday ?? null,
    ];
    const saved=body.id
      ? await client.query(
          `UPDATE client_editorial_lines
           SET pillar_name=$2,theme=$3,objective=$4,preferred_formats=$5,frequency_per_month=$6,
               notes=$7,custom_fields=$8::jsonb,
               catalog_angle_key=COALESCE($9, catalog_angle_key),
               journey_stage=COALESCE($10, journey_stage),
               is_fixed_series=COALESCE($11, is_fixed_series),
               series_name=COALESCE($12, series_name),
               recurrence_weekday=COALESCE($13, recurrence_weekday),
               updated_at=NOW()
           WHERE client_id=$1 AND id=$14 RETURNING id`,
          [...values,body.id]
        )
      : await client.query(
          `INSERT INTO client_editorial_lines(
             client_id,pillar_name,theme,objective,preferred_formats,frequency_per_month,notes,custom_fields,
             catalog_angle_key,journey_stage,is_fixed_series,series_name,recurrence_weekday
           ) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13) RETURNING id`,
          values
        );
    if(!saved.rows.length)throw new Error("Tema não encontrado nesta empresa.");savedId=String(saved.rows[0].id);
   }else if(body.action==="MACRO_TOPIC_SAVE"){
    const saved=body.id
      ? await client.query(
          `UPDATE client_macro_topics
           SET catalog_item_id=$3,name=$4,description=$5,weight_percent=$6,order_index=COALESCE($7, order_index),updated_at=NOW()
           WHERE id=$1 AND client_id=$2 RETURNING id`,
          [body.id,body.clientId,body.catalogItemId??null,body.name,body.description,body.weightPercent??null,body.orderIndex??null]
        )
      : await client.query(
          `INSERT INTO client_macro_topics(client_id,catalog_item_id,name,description,weight_percent,order_index)
           VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
          [body.clientId,body.catalogItemId??null,body.name,body.description,body.weightPercent??null,body.orderIndex??0]
        );
    if(!saved.rows.length)throw new Error("Assunto Macro não encontrado nesta empresa.");savedId=String(saved.rows[0].id);
   }else if(body.action==="MICRO_TOPIC_SAVE"){
    const macro=await client.query("SELECT id,archived_at FROM client_macro_topics WHERE id=$1 AND client_id=$2",[body.macroTopicId,body.clientId]);
    if(!macro.rows.length)throw new Error("Assunto Macro não pertence à empresa selecionada.");
    if(macro.rows[0].archived_at)throw new Error("Restaure o Assunto Macro antes de cadastrar micro assuntos.");
    const saved=body.id
      ? await client.query(
          `UPDATE client_micro_topics
           SET macro_topic_id=$3,target_audience_id=$4,name=$5,description=$6,journey_stage=$7,updated_at=NOW()
           WHERE id=$1 AND client_id=$2 RETURNING id`,
          [body.id,body.clientId,body.macroTopicId,body.targetAudienceId??null,body.name,body.description,body.journeyStage??null]
        )
      : await client.query(
          `INSERT INTO client_micro_topics(client_id,macro_topic_id,target_audience_id,name,description,journey_stage)
           VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
          [body.clientId,body.macroTopicId,body.targetAudienceId??null,body.name,body.description,body.journeyStage??null]
        );
    if(!saved.rows.length)throw new Error("Micro Assunto não encontrado nesta empresa.");savedId=String(saved.rows[0].id);
   }else if(body.action==="AUDIENCE_SAVE"){
    const duplicate=await client.query("SELECT id FROM client_audiences WHERE client_id=$1 AND lower(trim(name))=lower(trim($2)) AND ($3::uuid IS NULL OR id<>$3)",[body.clientId,body.name,body.id||null]);
    if(duplicate.rows.length)throw new Error("Já existe um público com esse nome. Edite ou restaure o cadastro existente.");
    if(body.id){const exists=await client.query("SELECT id FROM client_audiences WHERE id=$1 AND client_id=$2",[body.id,body.clientId]);if(!exists.rows.length)throw new Error("Público não encontrado nesta empresa.");}
    if(body.isDefault)await client.query("UPDATE client_audiences SET is_default=false WHERE client_id=$1",[body.clientId]);
    const values=[body.clientId,body.name,body.description,body.demographics,body.digitalBehavior || null,body.painPoints,body.desires,body.objections,body.isDefault];
    const saved=body.id?await client.query("UPDATE client_audiences SET name=$2,description=$3,demographics=$4,digital_behavior=$5,pain_points=$6,desires=$7,objections=$8,is_default=$9,updated_at=NOW() WHERE client_id=$1 AND id=$10 RETURNING id",[...values,body.id]):await client.query("INSERT INTO client_audiences(client_id,name,description,demographics,digital_behavior,pain_points,desires,objections,is_default) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",values);
    if(!saved.rows.length)throw new Error("Público não encontrado nesta empresa.");savedId=String(saved.rows[0].id);
    if (body.catalogItemIds) {
      await client.query("DELETE FROM client_audience_catalog_items WHERE audience_id=$1", [savedId]);
      if (body.catalogItemIds.length > 0) {
        await client.query(
          `INSERT INTO client_audience_catalog_items(audience_id, catalog_item_id)
           SELECT $1, cid FROM unnest($2::uuid[]) AS cid ON CONFLICT DO NOTHING`,
          [savedId, body.catalogItemIds]
        );
      }
    }
   }else if(body.action==="PILLAR_VISIBILITY"||body.action==="THEME_VISIBILITY"||body.action==="AUDIENCE_VISIBILITY"||body.action==="MACRO_TOPIC_VISIBILITY"||body.action==="MICRO_TOPIC_VISIBILITY"){
    const tables={
      PILLAR_VISIBILITY:"client_editorial_pillars",
      THEME_VISIBILITY:"client_editorial_lines",
      AUDIENCE_VISIBILITY:"client_audiences",
      MACRO_TOPIC_VISIBILITY:"client_macro_topics",
      MICRO_TOPIC_VISIBILITY:"client_micro_topics",
    } as const;
    const extra=body.action==="THEME_VISIBILITY"?",is_active=NOT $3,updated_at=NOW()":body.action==="PILLAR_VISIBILITY"?"":",updated_at=NOW()";
    const changed=await client.query(`UPDATE ${tables[body.action]} SET archived_at=CASE WHEN $3 THEN NOW() ELSE NULL END${extra} WHERE id=$1 AND client_id=$2 RETURNING id`,[body.id,body.clientId,body.archived]);
    if(!changed.rows.length)throw new Error("Registro não encontrado nesta empresa.");savedId=body.id;
   }else{
    const tables={
      PILLAR_DELETE:"client_editorial_pillars",
      THEME_DELETE:"client_editorial_lines",
      AUDIENCE_DELETE:"client_audiences",
      MACRO_TOPIC_DELETE:"client_macro_topics",
      MICRO_TOPIC_DELETE:"client_micro_topics",
    } as const;
    const removed=await client.query(`DELETE FROM ${tables[body.action]} WHERE id=$1 AND client_id=$2 RETURNING id`,[body.id,body.clientId]);
    if(!removed.rows.length)throw new Error("Registro não encontrado nesta empresa.");savedId=body.id;
   }
   await client.query("INSERT INTO audit_logs(entity_name,entity_id,action,new_data) VALUES('content_configuration',$1,$2,$3)",[savedId,body.action.endsWith("DELETE")?"DELETE":"UPDATE",JSON.stringify(body)]);
   return {success:true,id:savedId};
  });
  return NextResponse.json(result);
 }catch(error){return failure(error);}
}
