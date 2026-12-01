import {z} from "zod";
import {CommunicationProfileSchema} from "./communication-profile";

export type FrequencyLevel = "Alta" | "Média" | "Baixa";

export function normalizeFrequencyLevel(val: unknown): FrequencyLevel {
  if (typeof val === "string") {
    const s = val.trim().toLowerCase();
    if (s === "alta" || s === "high") return "Alta";
    if (s === "baixa" || s === "low") return "Baixa";
    if (s === "média" || s === "media" || s === "medium") return "Média";
    const num = Number(val);
    if (!isNaN(num)) {
      if (num >= 6) return "Alta";
      if (num <= 2 && num > 0) return "Baixa";
      return "Média";
    }
  }
  if (typeof val === "number") {
    if (val >= 6) return "Alta";
    if (val <= 2) return "Baixa";
    return "Média";
  }
  return "Média";
}

const id=z.string().uuid(),text=z.string().trim(),list=z.array(text.min(1).max(2000)).max(50);
const funnelStageEnum = z.enum(["TOP", "MIDDLE", "BOTTOM", "AFTER_SALE"]);
const journeyStageEnum = z.enum(["DISCOVERY", "PROBLEM", "CONSIDERATION", "DECISION", "RETENTION"]);
const pillarRoleEnum = z.enum(["ATRACAO", "AUTORIDADE", "CONEXAO", "PROVA_SOCIAL", "CONVERSAO", "CUSTOM"]);

export const toneSlidersSchema = z.object({
  technicalVsAccessible: z.number().int().min(1).max(5).default(3),
  directVsNarrative: z.number().int().min(1).max(5).default(3),
  seriousVsHumorous: z.number().int().min(1).max(5).default(2),
  provocativeVsDiplomatic: z.number().int().min(1).max(5).default(3),
});

export const visualGuidelinesSchema = z.object({
  aesthetic: z.string().trim().max(600).default(""),
  allowedStyles: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  reelsCoverStyle: z.string().trim().max(500).default(""),
  carouselStyle: z.string().trim().max(500).default(""),
  allowAiImages: z.boolean().default(false),
  notes: z.string().trim().max(2000).default(""),
});

export const featuredPersonObjectSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(150),
  role: z.string().trim().max(150).default(""),
  hasPhotos: z.boolean().default(false),
  recordsTalkingVideo: z.boolean().default(false),
  recordsVoiceOnly: z.boolean().default(false),
});

export const featuredPersonSchema = z.union([
  featuredPersonObjectSchema,
  z.string().trim().min(1).max(150).transform((name) => ({
    id: `person-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item"}`,
    name,
    role: "",
    hasPhotos: true,
    recordsTalkingVideo: true,
    recordsVoiceOnly: false,
  })),
]);

export const captureProfileSchema = z.object({
  featuredPeople: z.array(featuredPersonSchema).max(50).default([]),
  photoAssets: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  videoSources: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  videoStyles: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  productionNotes: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  recordingCadence: z.string().trim().max(100).default("Sob demanda"),
  archiveLevel: z.enum(["ALTO", "MEDIO", "BAIXO"]).default("MEDIO"),
  archiveDriveUrl: z.string().trim().max(1000).default(""),
});

export const momentOpennessSchema = z.object({
  level: z.enum(["CONSERVATIVE", "BALANCED", "AGILE"]).default("BALANCED"),
  allowSeasonal: z.boolean().default(true),
  allowNews: z.boolean().default(true),
  allowTrends: z.boolean().default(false),
  allowMemes: z.boolean().default(false),
  reactiveSlotsPerMonth: z.number().int().min(0).max(15).default(1),
});

export const editorialDirectionSchema = z.object({
  cycleObjective: z.string().trim().max(500).default(""),
  brandDefends: z.string().trim().max(3000).default(""),
  brandCriticizes: z.string().trim().max(3000).default(""),
  toneSliders: toneSlidersSchema.default({
    technicalVsAccessible: 3,
    directVsNarrative: 3,
    seriousVsHumorous: 2,
    provocativeVsDiplomatic: 3,
  }),
  mandatoryTerms: z.array(text.min(1).max(300)).max(100).default([]),
  forbiddenWords: z.array(text.min(1).max(300)).max(100).default([]),
  regulatoryRestrictions: z.string().trim().max(3000).default(""),
  activeChannels: z.array(z.string().trim().min(1).max(80)).min(1).max(10).default(["Instagram"]),
  visualGuidelines: visualGuidelinesSchema.default({
    aesthetic: "",
    allowedStyles: [],
    reelsCoverStyle: "",
    carouselStyle: "",
    allowAiImages: false,
    notes: "",
  }),
  captureProfile: captureProfileSchema.default({
    featuredPeople: [],
    photoAssets: [],
    videoSources: [],
    videoStyles: [],
    productionNotes: [],
    recordingCadence: "Sob demanda",
    archiveLevel: "MEDIO",
    archiveDriveUrl: "",
  }),
  momentOpenness: momentOpennessSchema.default({
    level: "BALANCED",
    allowSeasonal: true,
    allowNews: true,
    allowTrends: false,
    allowMemes: false,
    reactiveSlotsPerMonth: 1,
  }),
});

export const customEditorialFieldsSchema=z.array(z.object({label:text.min(1).max(100),value:text.max(3000)})).max(30).refine(fields=>new Set(fields.map(f=>f.label.toLowerCase())).size===fields.length,"Não repita o nome dos campos.");
export const contentSettingsSchema=z.intersection(z.object({clientId:id}),z.discriminatedUnion("action",[
 z.object({action:z.literal("PROFILE_SAVE"),profile:CommunicationProfileSchema.refine(p=>p.speakerTypes.length>0&&p.contentVoices.length>0,"Selecione quem comunica e como aparece.")}),
 z.object({action:z.literal("DIRECTION_SAVE"),direction:editorialDirectionSchema}),
 z.object({
   action:z.literal("APPLY_STANDARD_STRUCTURE"),
   archiveLegacyPillars:z.boolean().default(false),
   activateStarterAngles:z.boolean().default(true),
 }),
 z.object({
   action:z.literal("PILLAR_SAVE"),
   id:id.optional(),
   name:text.min(1).max(200),
   functionRole:pillarRoleEnum.optional(),
   funnelStage:funnelStageEnum.optional(),
   weightPercent:z.number().int().min(0).max(100).optional(),
   defaultCta:text.max(1000).optional(),
   description:text.max(2000).optional(),
   orderIndex:z.number().int().min(0).max(100).optional(),
 }),
 z.object({action:z.literal("PILLAR_VISIBILITY"),id,archived:z.boolean()}),
 z.object({action:z.literal("THEME_VISIBILITY"),id,archived:z.boolean()}),
 z.object({action:z.literal("AUDIENCE_VISIBILITY"),id,archived:z.boolean()}),
 z.object({action:z.literal("PILLAR_DELETE"),id}),
 z.object({
   action:z.literal("THEME_SAVE"),
   id:id.optional(),
   pillarId:id,
   theme:text.min(1).max(255),
   objective:text.max(4000),
   notes:text.max(5000),
   preferredFormats:list,
   frequencyPerMonth:z.union([z.enum(["Alta","Média","Baixa"]),z.string(),z.number()]).transform(normalizeFrequencyLevel).default("Média"),
   customFields:customEditorialFieldsSchema,
   catalogAngleKey:text.max(80).nullable().optional(),
   journeyStage:journeyStageEnum.nullable().optional(),
   isFixedSeries:z.boolean().optional(),
   seriesName:text.max(200).nullable().optional(),
   recurrenceWeekday:z.number().int().min(0).max(6).nullable().optional(),
 }),
 z.object({action:z.literal("THEME_DELETE"),id}),
 z.object({
   action:z.literal("MACRO_TOPIC_SAVE"),
   id:id.optional(),
   catalogItemId:id.nullable().optional(),
   name:text.min(1).max(200),
   description:text.max(3000).default(""),
   weightPercent:z.number().int().min(0).max(100).nullable().optional(),
   orderIndex:z.number().int().min(0).max(100).optional(),
 }),
 z.object({action:z.literal("MACRO_TOPIC_VISIBILITY"),id,archived:z.boolean()}),
 z.object({action:z.literal("MACRO_TOPIC_DELETE"),id}),
 z.object({
   action:z.literal("MICRO_TOPIC_SAVE"),
   id:id.optional(),
   macroTopicId:id,
   targetAudienceId:id.nullable().optional(),
   name:text.min(1).max(255),
   description:text.max(3000).default(""),
   journeyStage:journeyStageEnum.nullable().optional(),
 }),
 z.object({action:z.literal("MICRO_TOPIC_VISIBILITY"),id,archived:z.boolean()}),
 z.object({action:z.literal("MICRO_TOPIC_DELETE"),id}),
 z.object({action:z.literal("AUDIENCE_SAVE"),id:id.optional(),name:text.min(1).max(200),description:text.max(6000),demographics:text.max(3000),digitalBehavior:text.max(4000).optional().default(""),catalogItemIds:z.array(id).max(50).optional().default([]),painPoints:list,desires:list,objections:list,isDefault:z.boolean()}),
 z.object({action:z.literal("AUDIENCE_DELETE"),id}),
]));
