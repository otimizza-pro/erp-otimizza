BEGIN;

ALTER TABLE public.content_calendar_items
  ADD COLUMN IF NOT EXISTS approved_script_text TEXT,
  ADD COLUMN IF NOT EXISTS production_breakdown TEXT,
  ADD COLUMN IF NOT EXISTS reels_category TEXT;

ALTER TABLE public.content_calendar_items
  DROP CONSTRAINT IF EXISTS content_calendar_items_reels_category_check;

ALTER TABLE public.content_calendar_items
  ADD CONSTRAINT content_calendar_items_reels_category_check
  CHECK (
    reels_category IS NULL OR reels_category IN (
      'TALKING_HEAD',
      'VOICE_OVER',
      'TELA_VERDE_REACT',
      'VOX_POP',
      'B_ROLL_MUDO',
      'ASMR',
      'MOTION_INFOGRAFICO'
    )
  );

COMMIT;
