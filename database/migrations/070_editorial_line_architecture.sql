-- ==============================================================================
-- Migração 070: Arquitetura Completa da Linha Editorial de Social Media
-- ==============================================================================

-- 1. Estender client_identities (Direção, Regras, Canais, Visual, Captação e Momento)
ALTER TABLE public.client_identities
  ADD COLUMN IF NOT EXISTS cycle_objective TEXT,
  ADD COLUMN IF NOT EXISTS brand_defends TEXT,
  ADD COLUMN IF NOT EXISTS brand_criticizes TEXT,
  ADD COLUMN IF NOT EXISTS tone_sliders JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS regulatory_restrictions TEXT,
  ADD COLUMN IF NOT EXISTS active_channels TEXT[] NOT NULL DEFAULT '{Instagram}'::text[],
  ADD COLUMN IF NOT EXISTS visual_guidelines JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS capture_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS moment_openness JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Estender client_editorial_pillars (Função no funil, peso % e CTA padrão)
ALTER TABLE public.client_editorial_pillars
  ADD COLUMN IF NOT EXISTS function_role VARCHAR(40),
  ADD COLUMN IF NOT EXISTS funnel_stage VARCHAR(20) CHECK (funnel_stage IS NULL OR funnel_stage IN ('TOP', 'MIDDLE', 'BOTTOM', 'AFTER_SALE')),
  ADD COLUMN IF NOT EXISTS weight_percent INTEGER NOT NULL DEFAULT 0 CHECK (weight_percent BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS default_cta TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS order_index INTEGER NOT NULL DEFAULT 0;

-- 3. Estender client_editorial_lines (Ângulos de Abordagem ativos e Quadros Fixos)
ALTER TABLE public.client_editorial_lines
  ADD COLUMN IF NOT EXISTS catalog_angle_key VARCHAR(80),
  ADD COLUMN IF NOT EXISTS journey_stage VARCHAR(30) CHECK (journey_stage IS NULL OR journey_stage IN ('DISCOVERY', 'PROBLEM', 'CONSIDERATION', 'DECISION', 'RETENTION')),
  ADD COLUMN IF NOT EXISTS is_fixed_series BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS series_name VARCHAR(200),
  ADD COLUMN IF NOT EXISTS recurrence_weekday SMALLINT CHECK (recurrence_weekday IS NULL OR recurrence_weekday BETWEEN 0 AND 6);

CREATE INDEX IF NOT EXISTS idx_editorial_lines_catalog_key
  ON public.client_editorial_lines(client_id, catalog_angle_key)
  WHERE catalog_angle_key IS NOT NULL;

-- 4. Árvore Temática do Cliente: Assuntos Macro
CREATE TABLE IF NOT EXISTS public.client_macro_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  catalog_item_id UUID REFERENCES public.client_catalog_items(id) ON DELETE SET NULL,
  name VARCHAR(200) NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  name_key TEXT GENERATED ALWAYS AS (lower(btrim(name))) STORED,
  description TEXT,
  weight_percent INTEGER CHECK (weight_percent IS NULL OR weight_percent BETWEEN 0 AND 100),
  order_index INTEGER NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (client_id, name_key)
);

CREATE INDEX IF NOT EXISTS idx_client_macro_topics_client
  ON public.client_macro_topics(client_id, order_index);

ALTER TABLE public.client_macro_topics ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_macro_topics FROM anon, authenticated;

-- 5. Árvore Temática do Cliente: Micro Assuntos
CREATE TABLE IF NOT EXISTS public.client_micro_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  macro_topic_id UUID NOT NULL REFERENCES public.client_macro_topics(id) ON DELETE CASCADE,
  target_audience_id UUID REFERENCES public.client_audiences(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 255),
  name_key TEXT GENERATED ALWAYS AS (lower(btrim(name))) STORED,
  description TEXT,
  journey_stage VARCHAR(30) CHECK (journey_stage IS NULL OR journey_stage IN ('DISCOVERY', 'PROBLEM', 'CONSIDERATION', 'DECISION', 'RETENTION')),
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (macro_topic_id, name_key)
);

CREATE INDEX IF NOT EXISTS idx_client_micro_topics_client_macro
  ON public.client_micro_topics(client_id, macro_topic_id);

ALTER TABLE public.client_micro_topics ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_micro_topics FROM anon, authenticated;

-- 6. Estender content_calendar_items (Vínculo com Assuntos e Ganchos de Momento)
ALTER TABLE public.content_calendar_items
  ADD COLUMN IF NOT EXISTS macro_topic_id UUID REFERENCES public.client_macro_topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS micro_topic_id UUID REFERENCES public.client_micro_topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hook_type VARCHAR(30) CHECK (hook_type IS NULL OR hook_type IN ('SEASONAL', 'NEWS', 'TREND', 'CAMPAIGN')),
  ADD COLUMN IF NOT EXISTS hook_label TEXT,
  ADD COLUMN IF NOT EXISTS hook_source_url TEXT;

CREATE INDEX IF NOT EXISTS idx_content_calendar_macro_topic
  ON public.content_calendar_items(client_id, macro_topic_id)
  WHERE macro_topic_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_content_calendar_micro_topic
  ON public.content_calendar_items(client_id, micro_topic_id)
  WHERE micro_topic_id IS NOT NULL;
