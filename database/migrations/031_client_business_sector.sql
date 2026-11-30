-- 031_client_business_sector.sql
-- Segmento de atuação imutável do cliente: Comércio, Serviços ou Saúde.

ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS business_sector TEXT
  CHECK (business_sector IN ('COMERCIO', 'SERVICOS', 'SAUDE'));

CREATE INDEX IF NOT EXISTS idx_clients_business_sector ON clients (business_sector);
