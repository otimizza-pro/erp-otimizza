BEGIN;

ALTER TABLE public.headline_style_profiles
  ADD COLUMN IF NOT EXISTS previous_guidance TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS history JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMIT;
