import type { FrequencyLevel } from "@/modules/clients/content-settings";
import type {
  CaptureProfile,
  FunnelStage,
  JourneyStage,
  PillarFunctionRole,
} from "@/modules/clients/editorial-angles-catalog";

export interface EditorialDirectionState {
  cycleObjective: string;
  brandDefends: string;
  brandCriticizes: string;
  toneSliders: {
    technicalVsAccessible: number;
    directVsNarrative: number;
    seriousVsHumorous: number;
    provocativeVsDiplomatic: number;
  };
  mandatoryTerms: string[];
  forbiddenWords: string[];
  regulatoryRestrictions: string;
  activeChannels: string[];
  visualGuidelines: {
    aesthetic: string;
    allowedStyles: string[];
    reelsCoverStyle: string;
    carouselStyle: string;
    allowAiImages: boolean;
    notes: string;
  };
  captureProfile: CaptureProfile;
  momentOpenness: {
    level: "CONSERVATIVE" | "BALANCED" | "AGILE";
    allowSeasonal: boolean;
    allowNews: boolean;
    allowTrends: boolean;
    allowMemes: boolean;
    reactiveSlotsPerMonth: number;
  };
}

export interface EditorialPillarItem {
  id: string;
  name: string;
  function_role?: PillarFunctionRole | null;
  funnel_stage?: FunnelStage | null;
  weight_percent?: number | null;
  default_cta?: string | null;
  description?: string | null;
  order_index?: number | null;
  archived_at: string | null;
}

export interface EditorialAngleLineItem {
  id: string;
  pillar_id?: string | null;
  pillar_name: string;
  theme: string;
  objective: string | null;
  preferred_formats: string[];
  frequency_per_month: FrequencyLevel | string | number;
  notes: string | null;
  custom_fields?: { label: string; value: string }[];
  catalog_angle_key?: string | null;
  journey_stage?: JourneyStage | null;
  is_fixed_series?: boolean;
  series_name?: string | null;
  recurrence_weekday?: number | null;
  is_active: boolean;
  archived_at: string | null;
}

export interface MacroTopicItem {
  id: string;
  client_id: string;
  catalog_item_id?: string | null;
  name: string;
  description?: string | null;
  weight_percent?: number | null;
  order_index?: number;
  archived_at: string | null;
}

export interface MicroTopicItem {
  id: string;
  client_id: string;
  macro_topic_id: string;
  target_audience_id?: string | null;
  name: string;
  description?: string | null;
  journey_stage?: JourneyStage | null;
  archived_at: string | null;
}

export interface CatalogOfferOption {
  id: string;
  name: string;
  type: string;
}

export interface AudienceSummaryOption {
  id: string;
  name: string;
  is_default?: boolean;
  archived_at?: string | null;
}

export interface MonthStatRow {
  editorial_line_id: string | null;
  macro_topic_id: string | null;
  format: string;
  total: number;
}

export const EMPTY_DIRECTION: EditorialDirectionState = {
  cycleObjective: "",
  brandDefends: "",
  brandCriticizes: "",
  toneSliders: {
    technicalVsAccessible: 3,
    directVsNarrative: 3,
    seriousVsHumorous: 2,
    provocativeVsDiplomatic: 3,
  },
  mandatoryTerms: [],
  forbiddenWords: [],
  regulatoryRestrictions: "",
  activeChannels: ["Instagram"],
  visualGuidelines: {
    aesthetic: "",
    allowedStyles: [],
    reelsCoverStyle: "",
    carouselStyle: "",
    allowAiImages: false,
    notes: "",
  },
  captureProfile: {
    featuredPeople: [],
    photoAssets: [],
    videoSources: [],
    videoStyles: [],
    productionNotes: [],
    recordingCadence: "Sob demanda",
    archiveLevel: "MEDIO",
    archiveDriveUrl: "",
  },
  momentOpenness: {
    level: "BALANCED",
    allowSeasonal: true,
    allowNews: true,
    allowTrends: false,
    allowMemes: false,
    reactiveSlotsPerMonth: 1,
  },
};

export function normalizeDirectionState(raw: Partial<EditorialDirectionState> | null | undefined): EditorialDirectionState {
  if (!raw) return EMPTY_DIRECTION;
  return {
    cycleObjective: raw.cycleObjective || "",
    brandDefends: raw.brandDefends || "",
    brandCriticizes: raw.brandCriticizes || "",
    toneSliders: {
      technicalVsAccessible: raw.toneSliders?.technicalVsAccessible ?? 3,
      directVsNarrative: raw.toneSliders?.directVsNarrative ?? 3,
      seriousVsHumorous: raw.toneSliders?.seriousVsHumorous ?? 2,
      provocativeVsDiplomatic: raw.toneSliders?.provocativeVsDiplomatic ?? 3,
    },
    mandatoryTerms: Array.isArray(raw.mandatoryTerms) ? raw.mandatoryTerms : [],
    forbiddenWords: Array.isArray(raw.forbiddenWords) ? raw.forbiddenWords : [],
    regulatoryRestrictions: raw.regulatoryRestrictions || "",
    activeChannels: Array.isArray(raw.activeChannels) && raw.activeChannels.length > 0 ? raw.activeChannels : ["Instagram"],
    visualGuidelines: {
      aesthetic: raw.visualGuidelines?.aesthetic || "",
      allowedStyles: Array.isArray(raw.visualGuidelines?.allowedStyles) && raw.visualGuidelines.allowedStyles.length > 0
        ? raw.visualGuidelines.allowedStyles
        : raw.visualGuidelines?.aesthetic
          ? [raw.visualGuidelines.aesthetic]
          : [],
      reelsCoverStyle: raw.visualGuidelines?.reelsCoverStyle || "",
      carouselStyle: raw.visualGuidelines?.carouselStyle || "",
      allowAiImages: Boolean(raw.visualGuidelines?.allowAiImages),
      notes: raw.visualGuidelines?.notes || "",
    },
    captureProfile: {
      featuredPeople: Array.isArray(raw.captureProfile?.featuredPeople)
        ? raw.captureProfile.featuredPeople.map((person, idx) =>
            typeof person === "string"
              ? {
                  id: `person-${idx}`,
                  name: person,
                  role: "",
                  hasPhotos: true,
                  recordsTalkingVideo: true,
                  recordsVoiceOnly: false,
                }
              : person,
          )
        : [],
      photoAssets: Array.isArray(raw.captureProfile?.photoAssets) ? raw.captureProfile.photoAssets : [],
      videoSources: Array.isArray(raw.captureProfile?.videoSources) ? raw.captureProfile.videoSources : [],
      videoStyles: Array.isArray(raw.captureProfile?.videoStyles) ? raw.captureProfile.videoStyles : [],
      productionNotes: Array.isArray(raw.captureProfile?.productionNotes) ? raw.captureProfile.productionNotes : [],
      recordingCadence: raw.captureProfile?.recordingCadence || "Sob demanda",
      archiveLevel: raw.captureProfile?.archiveLevel || "MEDIO",
      archiveDriveUrl: raw.captureProfile?.archiveDriveUrl || "",
    },
    momentOpenness: {
      level: raw.momentOpenness?.level || "BALANCED",
      allowSeasonal: raw.momentOpenness?.allowSeasonal ?? true,
      allowNews: raw.momentOpenness?.allowNews ?? true,
      allowTrends: raw.momentOpenness?.allowTrends ?? false,
      allowMemes: raw.momentOpenness?.allowMemes ?? false,
      reactiveSlotsPerMonth: raw.momentOpenness?.reactiveSlotsPerMonth ?? 1,
    },
  };
}
