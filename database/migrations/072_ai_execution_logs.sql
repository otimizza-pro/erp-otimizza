BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_execution_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  user_id TEXT,
  feature TEXT NOT NULL DEFAULT 'other',
  operation TEXT,
  role_key TEXT NOT NULL DEFAULT 'custom'
    CHECK (role_key IN ('strategy', 'content', 'ads', 'web', 'team_a', 'team_b', 'auto', 'custom')),
  requested_model TEXT NOT NULL,
  actual_model TEXT,
  used_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'ERROR')),
  error_code TEXT,
  error_message TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  prompt_tokens INTEGER CHECK (prompt_tokens IS NULL OR prompt_tokens >= 0),
  completion_tokens INTEGER CHECK (completion_tokens IS NULL OR completion_tokens >= 0),
  total_tokens INTEGER CHECK (total_tokens IS NULL OR total_tokens >= 0),
  cost_usd NUMERIC(14, 6) CHECK (cost_usd IS NULL OR cost_usd >= 0),
  provider_request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_execution_logs_created_at
  ON public.ai_execution_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_execution_logs_client_created
  ON public.ai_execution_logs (client_id, created_at DESC)
  WHERE client_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_execution_logs_feature_created
  ON public.ai_execution_logs (feature, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_execution_logs_model_created
  ON public.ai_execution_logs (COALESCE(actual_model, requested_model), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_execution_logs_status_created
  ON public.ai_execution_logs (status, created_at DESC);

ALTER TABLE public.ai_execution_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_execution_logs FROM anon, authenticated;

COMMIT;
