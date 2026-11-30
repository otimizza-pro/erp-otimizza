-- 032_widen_client_identities_varchar.sql
-- Evita erro "value too long for type character varying(50)" ao salvar links/CTAs de WhatsApp ou Instagram na Estratégia.

ALTER TABLE client_identities
  ALTER COLUMN whatsapp_cta TYPE TEXT,
  ALTER COLUMN instagram_handle TYPE TEXT,
  ALTER COLUMN archetype TYPE TEXT,
  ALTER COLUMN secondary_archetype TYPE TEXT;
