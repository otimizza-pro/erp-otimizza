-- ==============================================================================
-- Migração 071: Brainstorm 2.0 (INBOX, Teses, Big Ideas) e Mecanismos de Atenção
-- ==============================================================================

-- 1. Ampliar CHECK de status em content_brainstorm_ideas para incluir 'INBOX'
ALTER TABLE public.content_brainstorm_ideas
  DROP CONSTRAINT IF EXISTS content_brainstorm_ideas_status_check;

ALTER TABLE public.content_brainstorm_ideas
  ADD CONSTRAINT content_brainstorm_ideas_status_check
  CHECK (status IN (
    'INBOX',
    'IDEA',
    'SAVED_FOR_LATER',
    'REJECTED',
    'HEADLINES_IN_PROGRESS',
    'HEADLINE_CHOSEN',
    'IN_CREATION',
    'DONE',
    'ARCHIVED'
  ));

-- 2. Adicionar campos de Mineração, Big Idea, Linha Editorial e Atenção
ALTER TABLE public.content_brainstorm_ideas
  ADD COLUMN IF NOT EXISTS origin_type VARCHAR(40),
  ADD COLUMN IF NOT EXISTS idea_scope VARCHAR(20) NOT NULL DEFAULT 'POST' CHECK (idea_scope IN ('POST', 'BIG_IDEA')),
  ADD COLUMN IF NOT EXISTS thesis_hook TEXT,
  ADD COLUMN IF NOT EXISTS raw_note TEXT,
  ADD COLUMN IF NOT EXISTS macro_topic_id UUID REFERENCES public.client_macro_topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS micro_topic_id UUID REFERENCES public.client_micro_topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS attention_capture VARCHAR(80),
  ADD COLUMN IF NOT EXISTS attention_sustain VARCHAR(80),
  ADD COLUMN IF NOT EXISTS qualification JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_brainstorm_ideas_client_status
  ON public.content_brainstorm_ideas(client_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_brainstorm_ideas_macro_topic
  ON public.content_brainstorm_ideas(client_id, macro_topic_id)
  WHERE macro_topic_id IS NOT NULL;
