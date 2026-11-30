import { randomUUID } from "node:crypto";
import { withTransaction } from "@/lib/db/pool";

export interface ClientStrategyBlockContent {
  text?: string;
  list?: string[];
  [key: string]: unknown;
}

export interface ClientStrategyBlockOverride {
  title?: string;
  content?: ClientStrategyBlockContent;
  classification?: string;
  deleted?: boolean;
  updatedAt?: string;
}

export interface ClientStrategyCustomBlock {
  id: string;
  sectionId: string;
  blockType: string;
  title: string;
  content: ClientStrategyBlockContent;
  classification?: string;
  gridWidth?: number;
}

const CLIENT_BLOCK_RE = /^blk_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_(.+)$/i;
const CLIENT_SECTION_RE = /^sec_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_(.+)$/i;

export function parseClientBlockId(id: string): { clientId: string; blockKey: string } | null {
  const m = CLIENT_BLOCK_RE.exec(id.trim());
  return m ? { clientId: m[1], blockKey: m[2] } : null;
}

export function parseClientSectionId(sectionId: string): { clientId: string; sectionKey: string } | null {
  const m = CLIENT_SECTION_RE.exec(sectionId.trim());
  return m ? { clientId: m[1], sectionKey: m[2] } : null;
}

const IDENTITY_TEXT_COLUMN_BY_KEY: Record<string, string> = {
  nicho: "market_niche",
  uvp: "value_proposition",
  momento: "brand_context",
};

const IDENTITY_ARRAY_COLUMN_BY_KEY: Record<string, string> = {
  diffs: "differentials",
  pains: "pain_points",
  tone: "tone_of_voice",
  ctas: "default_ctas",
};

export async function updateClientStrategyBlock(
  blockId: string,
  patch: { title?: string; content?: ClientStrategyBlockContent; classification?: string },
) {
  const parsed = parseClientBlockId(blockId);
  if (!parsed) throw new Error("Identificador de bloco do cliente inválido.");

  return withTransaction(async (db) => {
    const res = await db.query<{ commercial_profile: Record<string, unknown> | null }>(
      `SELECT commercial_profile FROM public.client_identities WHERE client_id = $1 FOR UPDATE`,
      [parsed.clientId],
    );

    const profile = { ...(res.rows[0]?.commercial_profile || {}) };
    if (parsed.blockKey.startsWith("custom_")) {
      const customList = Array.isArray(profile.unifiedStrategyCustomBlocks)
        ? ([...profile.unifiedStrategyCustomBlocks] as ClientStrategyCustomBlock[])
        : [];
      const idx = customList.findIndex((b) => b.id === blockId);
      if (idx === -1) throw new Error("Bloco personalizado não encontrado.");
      customList[idx] = {
        ...customList[idx],
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.content !== undefined ? { content: patch.content } : {}),
        ...(patch.classification !== undefined ? { classification: patch.classification } : {}),
      };
      profile.unifiedStrategyCustomBlocks = customList;
    } else {
      const overrides =
        profile.unifiedStrategyBlocks && typeof profile.unifiedStrategyBlocks === "object"
          ? { ...(profile.unifiedStrategyBlocks as Record<string, ClientStrategyBlockOverride>) }
          : {};
      overrides[blockId] = {
        ...(overrides[blockId] || {}),
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.content !== undefined ? { content: patch.content } : {}),
        ...(patch.classification !== undefined ? { classification: patch.classification } : {}),
        deleted: false,
        updatedAt: new Date().toISOString(),
      };
      profile.unifiedStrategyBlocks = overrides;
    }

    await db.query(
      `INSERT INTO public.client_identities (client_id, commercial_profile, version, updated_at)
       VALUES ($1, $2::jsonb, 1, NOW())
       ON CONFLICT (client_id) DO UPDATE SET
         commercial_profile = $2::jsonb,
         version = COALESCE(public.client_identities.version, 1) + 1,
         updated_at = NOW()`,
      [parsed.clientId, JSON.stringify(profile)],
    );

    // Sincronizar campos principais de client_identities quando editados diretamente
    const textCol = IDENTITY_TEXT_COLUMN_BY_KEY[parsed.blockKey];
    if (textCol && typeof patch.content?.text === "string") {
      await db.query(
        `UPDATE public.client_identities SET "${textCol}" = $2, updated_at = NOW() WHERE client_id = $1`,
        [parsed.clientId, patch.content.text],
      );
    }
    const arrCol = IDENTITY_ARRAY_COLUMN_BY_KEY[parsed.blockKey];
    if (arrCol && Array.isArray(patch.content?.list)) {
      await db.query(
        `UPDATE public.client_identities SET "${arrCol}" = $2, updated_at = NOW() WHERE client_id = $1`,
        [parsed.clientId, patch.content.list],
      );
    }

    return {
      id: blockId,
      title: patch.title,
      content: patch.content,
      classification: patch.classification,
    };
  });
}

export async function createClientStrategyBlock(input: {
  sectionId: string;
  blockType: string;
  title: string;
  content?: ClientStrategyBlockContent;
  classification?: string;
}) {
  const parsed = parseClientSectionId(input.sectionId);
  if (!parsed) throw new Error("Seção do cliente inválida.");

  const newBlock: ClientStrategyCustomBlock = {
    id: `blk_${parsed.clientId}_custom_${randomUUID()}`,
    sectionId: input.sectionId,
    blockType: input.blockType || "TEXT",
    title: input.title.trim(),
    content: input.content || { text: "" },
    classification: input.classification || "DECIDIDO",
    gridWidth: 12,
  };

  return withTransaction(async (db) => {
    const res = await db.query<{ commercial_profile: Record<string, unknown> | null }>(
      `SELECT commercial_profile FROM public.client_identities WHERE client_id = $1 FOR UPDATE`,
      [parsed.clientId],
    );

    const profile = { ...(res.rows[0]?.commercial_profile || {}) };
    const customList = Array.isArray(profile.unifiedStrategyCustomBlocks)
      ? ([...profile.unifiedStrategyCustomBlocks] as ClientStrategyCustomBlock[])
      : [];
    customList.push(newBlock);
    profile.unifiedStrategyCustomBlocks = customList;

    await db.query(
      `INSERT INTO public.client_identities (client_id, commercial_profile, version, updated_at)
       VALUES ($1, $2::jsonb, 1, NOW())
       ON CONFLICT (client_id) DO UPDATE SET
         commercial_profile = $2::jsonb,
         version = COALESCE(public.client_identities.version, 1) + 1,
         updated_at = NOW()`,
      [parsed.clientId, JSON.stringify(profile)],
    );

    return newBlock;
  });
}

export async function deleteClientStrategyBlock(blockId: string) {
  const parsed = parseClientBlockId(blockId);
  if (!parsed) throw new Error("Identificador de bloco do cliente inválido.");

  return withTransaction(async (db) => {
    const res = await db.query<{ commercial_profile: Record<string, unknown> | null }>(
      `SELECT commercial_profile FROM public.client_identities WHERE client_id = $1 FOR UPDATE`,
      [parsed.clientId],
    );
    if (!res.rows[0]) return;

    const profile = { ...(res.rows[0].commercial_profile || {}) };
    if (parsed.blockKey.startsWith("custom_")) {
      const customList = Array.isArray(profile.unifiedStrategyCustomBlocks)
        ? (profile.unifiedStrategyCustomBlocks as ClientStrategyCustomBlock[]).filter((b) => b.id !== blockId)
        : [];
      profile.unifiedStrategyCustomBlocks = customList;
    } else {
      const overrides =
        profile.unifiedStrategyBlocks && typeof profile.unifiedStrategyBlocks === "object"
          ? { ...(profile.unifiedStrategyBlocks as Record<string, ClientStrategyBlockOverride>) }
          : {};
      overrides[blockId] = { ...(overrides[blockId] || {}), deleted: true, updatedAt: new Date().toISOString() };
      profile.unifiedStrategyBlocks = overrides;
    }

    await db.query(
      `UPDATE public.client_identities
       SET commercial_profile = $2::jsonb,
           version = COALESCE(version, 1) + 1,
           updated_at = NOW()
       WHERE client_id = $1`,
      [parsed.clientId, JSON.stringify(profile)],
    );
  });
}

export function applyClientStrategyBlockOverrides<
  TBlock extends { id: string; title: string; content: ClientStrategyBlockContent },
  TSection extends { id: string; blocks: TBlock[] },
  THeadline extends { sections: TSection[] },
>(headlines: THeadline[], commercialProfile: Record<string, unknown> | null | undefined): THeadline[] {
  const profile = commercialProfile || {};
  const overrides =
    profile.unifiedStrategyBlocks && typeof profile.unifiedStrategyBlocks === "object"
      ? (profile.unifiedStrategyBlocks as Record<string, ClientStrategyBlockOverride>)
      : {};
  const customBlocks = Array.isArray(profile.unifiedStrategyCustomBlocks)
    ? (profile.unifiedStrategyCustomBlocks as ClientStrategyCustomBlock[])
    : [];

  return headlines.map((headline) => ({
    ...headline,
    sections: headline.sections.map((section) => {
      const baseBlocks = section.blocks
        .filter((b) => !overrides[b.id]?.deleted)
        .map((b) => {
          const ov = overrides[b.id];
          if (!ov) return b;
          return {
            ...b,
            ...(ov.title !== undefined ? { title: ov.title } : {}),
            ...(ov.content !== undefined ? { content: ov.content } : {}),
            ...(ov.classification !== undefined ? { classification: ov.classification } : {}),
          };
        });
      const added = customBlocks.filter((cb) => cb.sectionId === section.id) as unknown as TBlock[];
      return {
        ...section,
        blocks: [...baseBlocks, ...added],
      };
    }),
  }));
}
