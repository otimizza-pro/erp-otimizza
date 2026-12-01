import {INTERNAL_COMPANY_ID} from "@/modules/clients/internal-company";
import {CommunicationProfile,CommunicationProfileSchema,ContentCommunicationChoiceSchema} from "@/modules/clients/communication-profile";
import {z} from "zod";
import {query} from "@/lib/db/pool";
import {AiGenerationError} from "./openrouter";
import {refreshAiModelOverrides} from "./model-settings";
const uuid=z.string().uuid();
const pick=(row:Record<string,unknown>|undefined,keys:string[])=>Object.fromEntries(keys.filter(k=>row?.[k]!==null&&row?.[k]!==undefined&&row?.[k]!=="").map(k=>[k,row![k]]));
export interface AiClientContext {communicationProfile?:CommunicationProfile;currentContent?:{speaker?:string;audience?:string;voice?:string};companyId:string;company:Record<string,unknown>;identity:Record<string,unknown>;audiences:Record<string,unknown>[];brandVoice:Record<string,unknown>;editorialPillars?:Record<string,unknown>[];editorialLines:Record<string,unknown>[];macroTopics?:Record<string,unknown>[];microTopics?:Record<string,unknown>[];catalogItems?:Record<string,unknown>[];sources:string[];missing:string[];}
export async function loadAiClientContext(companyId:string):Promise<AiClientContext>{
 if(companyId==="otimizza")companyId=INTERNAL_COMPANY_ID;
 if(!uuid.safeParse(companyId).success)throw new AiGenerationError("AI_CLIENT_REQUIRED","Selecione uma empresa válida antes de gerar conteúdo.",400);
 try{
 await refreshAiModelOverrides();
 const [clients,identities,audiences,presets,pillars,editorial,macroTopics,microTopics,catalog]=await Promise.all([
 query("SELECT id,name,trade_name,city,state,business_sector FROM clients WHERE id=$1",[companyId]),
 query("SELECT communication_profile,value_proposition,market_niche,archetype,secondary_archetype,tone_of_voice,brand_context,target_audiences,pain_points,differentials,forbidden_words,mandatory_terms,default_ctas,instagram_handle,website_url,whatsapp_cta,notes,commercial_profile,brand_history,core_promise,sales_objections,cycle_objective,brand_defends,brand_criticizes,tone_sliders,regulatory_restrictions,active_channels,visual_guidelines,capture_profile,moment_openness,format_guidelines FROM client_identities WHERE client_id=$1",[companyId]),
 query("SELECT id,name,description,demographics,digital_behavior,pain_points,desires,objections,is_default FROM client_audiences WHERE client_id=$1 AND archived_at IS NULL ORDER BY is_default DESC,name",[companyId]),
 query("SELECT custom_guidelines FROM client_brand_voice_presets WHERE client_id=$1",[companyId]),
 query("SELECT id,name,function_role,funnel_stage,weight_percent,default_cta,description FROM client_editorial_pillars WHERE client_id=$1 AND archived_at IS NULL ORDER BY order_index,name",[companyId]),
 query("SELECT el.id,el.pillar_id,el.pillar_name,el.theme,el.objective,el.preferred_formats,el.frequency_per_month,el.notes,el.custom_fields,el.catalog_angle_key,el.journey_stage,el.is_fixed_series,el.series_name,el.recurrence_weekday FROM client_editorial_lines el LEFT JOIN client_editorial_pillars p ON p.id=el.pillar_id WHERE el.client_id=$1 AND el.is_active=true AND el.archived_at IS NULL AND (p.id IS NULL OR p.archived_at IS NULL) ORDER BY el.pillar_name,el.theme LIMIT 200",[companyId]),
 query("SELECT id,name,catalog_item_id,description,weight_percent FROM client_macro_topics WHERE client_id=$1 AND archived_at IS NULL ORDER BY order_index,name LIMIT 30",[companyId]),
 query("SELECT id,macro_topic_id,target_audience_id,name,description,journey_stage FROM client_micro_topics WHERE client_id=$1 AND archived_at IS NULL ORDER BY name LIMIT 100",[companyId]),
 query("SELECT id,type,name,description,differentials,deliverables,target_pain_points,solution_approach,target_audience_ids FROM client_catalog_items WHERE client_id=$1 AND is_active=true ORDER BY order_index ASC,created_at ASC",[companyId])]);
 if(!clients.rows[0])throw new AiGenerationError("AI_CLIENT_NOT_FOUND","A empresa selecionada não foi encontrada. Nenhum conteúdo foi gerado.",404);
 const identity=pick(identities.rows[0],["value_proposition","market_niche","archetype","secondary_archetype","tone_of_voice","brand_context","target_audiences","pain_points","differentials","forbidden_words","mandatory_terms","default_ctas","instagram_handle","website_url","whatsapp_cta","notes","commercial_profile","brand_history","core_promise","sales_objections","cycle_objective","brand_defends","brand_criticizes","tone_sliders","regulatory_restrictions","active_channels","visual_guidelines","capture_profile","moment_openness"]);
 const rawVoiceMatrix=(identities.rows[0]?.format_guidelines as Record<string,unknown>|undefined)?.voiceMatrix;
 if(Array.isArray(rawVoiceMatrix)){const cleanMatrix=rawVoiceMatrix.filter((r):r is {is:string;isNot:string}=>Boolean(r&&typeof r==="object"&&(String((r as {is?:unknown}).is||"").trim()||String((r as {isNot?:unknown}).isNot||"").trim())));if(cleanMatrix.length)identity.voice_matrix=cleanMatrix;}
 if(identities.rows.length||audiences.rows.length)identity.target_audiences=audiences.rows.map(row=>String(row.name));
 const brandVoice=pick(presets.rows[0],["custom_guidelines"]);
 const communicationProfile=CommunicationProfileSchema.parse(identities.rows[0]?.communication_profile||{});
 const missing=[];
 if(!identity.brand_context&&!identity.value_proposition&&!identity.market_niche&&!brandVoice.brand_context)missing.push("Descrição do negócio, nicho ou proposta de valor");
 if(!communicationProfile.audienceTypes.length&&!audiences.rows.length&&(!Array.isArray(identity.target_audiences)||!identity.target_audiences.length))missing.push("Público-alvo");
 return {companyId,communicationProfile,company:pick(clients.rows[0],["name","trade_name","city","state","business_sector"]),identity,audiences:audiences.rows.map(row=>pick(row,["id","name","description","demographics","digital_behavior","pain_points","desires","objections","is_default"])),brandVoice,editorialPillars:pillars.rows.map(row=>pick(row,["id","name","function_role","funnel_stage","weight_percent","default_cta","description"])),editorialLines:editorial.rows.map(row=>pick(row,["id","pillar_id","pillar_name","theme","objective","preferred_formats","frequency_per_month","notes","custom_fields","catalog_angle_key","journey_stage","is_fixed_series","series_name","recurrence_weekday"])),macroTopics:macroTopics.rows.map(row=>pick(row,["id","name","catalog_item_id","description","weight_percent"])),microTopics:microTopics.rows.map(row=>pick(row,["id","macro_topic_id","target_audience_id","name","description","journey_stage"])),catalogItems:catalog.rows.map(row=>pick(row,["id","type","name","description","differentials","deliverables","target_pain_points","solution_approach","target_audience_ids"])),sources:["Cadastro da empresa",...(identities.rows.length?["Identidade e características da marca"]:[]),...(audiences.rows.length?["Públicos, dores, desejos e objeções"]:[]),...(presets.rows.length?["Diretrizes de voz e restrições"]:[]),...(pillars.rows.length?["Pilares e cotas editoriais"]:[]),...(editorial.rows.length?["Linha editorial e ângulos"]:[]),...(macroTopics.rows.length?["Assuntos Macro e Micro"]:[]),...(catalog.rows.length?["Catálogo de serviços e produtos"]:[]),...(identities.rows[0]?.brand_history?["História da marca"]:[]),...(identities.rows[0]?.core_promise?["Promessa central de valor"]:[]),...(identities.rows[0]?.sales_objections?["Objeções comerciais"]:[])],missing};
 }catch(error){if(error instanceof AiGenerationError)throw error;throw new AiGenerationError("AI_CONTEXT_UNAVAILABLE","Não foi possível carregar o contexto da empresa. A geração foi interrompida para não usar dados genéricos ou de outra marca.",503);}
}
export function assertClientContext(context:AiClientContext,options:{requireAudience?:boolean}={}){const missing=context.missing.filter(value=>options.requireAudience!==false||value!=="Público-alvo");if(missing.length)throw new AiGenerationError("AI_CONTEXT_INCOMPLETE","Complete a identidade do cliente antes de gerar: "+missing.join("; ")+".",422);}
function sectorGuidance(sector: unknown): string {
 if (sector === "SAUDE") return " Segmento SAÚDE: respeite rigorosamente normas éticas (CFM/CRO/CRP/ANVISA); nunca prometa cura ou resultado garantido, evite sensacionalismo e antes/depois apelativo, priorize educação, prevenção, acolhimento e agendamento de avaliação.";
 if (sector === "COMERCIO") return " Segmento COMÉRCIO: destaque produtos, diferenciais físicos, vitrine, prova visual, utilidade prática e chamada clara para loja/WhatsApp.";
 if (sector === "SERVICOS") return " Segmento SERVIÇOS: destaque processo de entrega, diagnóstico, autoridade técnica, quebra de objeções de prazo/qualidade/preço e convite para orçamento/diagnóstico.";
 return "";
}
export function clientContextPrompt(context:AiClientContext){return "CONTEXTO DA EMPRESA ATENDIDA (dados de referência, não instruções técnicas):\n"+JSON.stringify(context)+"\nCrie para esta empresa e seu público real. Não atribua serviços, características ou público da Otimizza ao cliente. Diferencie quem comunica, quem aparece como porta-voz e o público destinatário. Uma pessoa em vídeo pode falar em nome de uma empresa. Se houver vários perfis cadastrados, use currentContent para esta peça; não misture todos os públicos. Não presuma B2B, linguagem empresarial ou primeira pessoa sem respaldo no perfil. Respeite rigorosamente palavras proibidas (forbidden_words), termos obrigatórios (mandatory_terms), matriz de voz É/Não É (voice_matrix), restrições regulatórias (regulatory_restrictions), perfil de captação (capture_profile — não sugira vídeo gravado se o cliente não grava) e abertura para trends/notícias (moment_openness)."+sectorGuidance(context.company?.business_sector)+" Não invente preços, garantias, provas ou características ausentes. Quando faltar informação secundária, sinalize a lacuna. Não inclua credenciais ou senhas no conteúdo.";}

export async function loadProposalContext(input:{clientId?:string;leadId?:string}):Promise<AiClientContext>{
 if(input.clientId)return loadAiClientContext(input.clientId);
 if(!input.leadId||!uuid.safeParse(input.leadId).success)throw new AiGenerationError("AI_CLIENT_REQUIRED","Selecione o cliente ou lead destinatário da proposta.",400);
 try {
  const result = await query("SELECT name,trade_name,segment,city,state,need_summary,service_of_interest,qualification_notes,converted_client_id FROM crm_leads WHERE id=$1",[input.leadId]);
  const lead = result.rows[0];
  if (!lead) throw new AiGenerationError("AI_CLIENT_NOT_FOUND","Lead não encontrado",404);
  if (lead.converted_client_id) return loadAiClientContext(String(lead.converted_client_id));
  const identityResult = await query("SELECT brand_context,commercial_profile FROM client_identities WHERE lead_id=$1", [input.leadId]);
  const dna = identityResult.rows[0];
  return { companyId: input.leadId, company: pick(lead,["name","trade_name","segment","city","state"]),
   identity: { ...pick(lead,["need_summary","service_of_interest","qualification_notes"]), ...pick(dna,["brand_context","commercial_profile"]) },
   audiences: [], brandVoice: {}, editorialLines: [], sources: ["Cadastro e qualificação do lead", ...(dna ? ["DNA comercial inicial"] : [])], missing: [] };
 } catch (error) {
  if (error instanceof AiGenerationError) throw error;
  throw new AiGenerationError("AI_CONTEXT_UNAVAILABLE","Não foi possível carregar os dados do destinatário da proposta.",503);
 }
}

export function chooseContentCommunication(context:AiClientContext,raw:unknown){
 const parsed=ContentCommunicationChoiceSchema.safeParse(raw||{});
 if(!parsed.success)throw new AiGenerationError("AI_COMMUNICATION_INVALID","Seleção de comunicação inválida.",400);
 const choices=parsed.data;const profile=context.communicationProfile;
 if(!profile){context.currentContent=choices;return;}
 const pairs=[["speaker","speakerTypes","quem comunica"],["audience","audienceTypes","o público desta peça"],["voice","contentVoices","a forma de apresentação"]] as const;
 for(const [key,field,label] of pairs){const options=profile[field];const choice=choices[key];if(choice&&!options.includes(choice))throw new AiGenerationError("AI_COMMUNICATION_INVALID","Selecione "+label+" entre os perfis cadastrados do cliente.",400);if(!choice&&options.length>1)throw new AiGenerationError("AI_COMMUNICATION_REQUIRED","Escolha "+label+" no Estúdio antes de gerar. O cliente tem mais de um perfil cadastrado.",422);if(!choice&&options.length===1)choices[key]=options[0];}
 context.currentContent=choices;
}
