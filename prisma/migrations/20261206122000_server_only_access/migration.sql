-- Prisma and Better Auth access these tables through the trusted server connection.
-- Supabase's browser/Data API roles must not bypass draft, media or session authorization.
-- Owners and BYPASSRLS server roles retain access; deliberately add no browser policies.
BEGIN;
DO $$
DECLARE
  app_table text;
  api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY[
    'admin_user', 'admin_session', 'admin_account', 'admin_verification',
    'login_attempt', 'import_record', 'media_asset', 'content_revision',
    'activity_log', 'service_category', 'service', 'service_relation',
    'industry', 'industry_service', 'consultant', 'article_category', 'article', 'faq',
    '_prisma_migrations'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      -- These roles exist on Supabase but need not exist on local PostgreSQL/CI.
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END;
$$;
COMMIT;
