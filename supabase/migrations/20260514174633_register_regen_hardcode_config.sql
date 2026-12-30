-- 20260514174633  register_regen_hardcode_config
--
-- Reconstructed 2026-09-26 from supabase_migrations.schema_migrations, which
-- stores the SQL each migration actually executed. This one was applied through
-- the Supabase dashboard and had no file in the repo, so `supabase db push`
-- refused every push with "remote migration versions not found in local".
-- It is a record of what ran, not hand-authored SQL. Do not edit to change
-- behaviour: the statements below have already executed in production.
--
-- 2026-12-30: the token this file carried was a private key in a public repo,
-- so it was taken out. That one value is the only change to the record. Do not
-- put a key back here or run this file on its own: 20260704000200 replaced the
-- function with one that reads its key from Supabase Vault.

-- Replace regen_register_async with hardcoded config (avoids ALTER DATABASE permission).
-- URL and token are embedded.
CREATE OR REPLACE FUNCTION regen_register_async(p_register_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  url        constant text := 'https://gndcjmxxgtnoidxgcdnx.supabase.co/functions/v1/sync-register-excel';
  auth_token constant text := 'removed-from-the-repo';
BEGIN
  PERFORM net.http_post(
    url     := url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || auth_token
    ),
    body    := jsonb_build_object('registerKey', p_register_key, 'clientId', NULL)
  );
END;
$$;

