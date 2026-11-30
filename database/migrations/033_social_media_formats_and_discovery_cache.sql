-- 033_social_media_formats_and_discovery_cache.sql
-- 1) Quantidades por formato (Vídeos, Artes estáticas, Carrosséis, Stories) no planejamento de Social Media do projeto.
ALTER TABLE project_social_media_plans
  ADD COLUMN IF NOT EXISTS format_counts JSONB;

-- 2) Cache diário no banco para datas sazonais (10 dias + feriados 60 dias), notícias e tendências (renova após 00h00).
CREATE TABLE IF NOT EXISTS content_brainstorm_discovery_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key TEXT NOT NULL,
  cache_date DATE NOT NULL,
  payload JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cache_key, cache_date)
);

CREATE INDEX IF NOT EXISTS idx_brainstorm_discovery_cache_lookup
  ON content_brainstorm_discovery_cache (cache_key, cache_date DESC);
