-- Database test for 20261206120000_fenced_provider_webhooks_and_nxn_membership.sql.
-- Usage (disposable database only, connected as postgres):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/test/provider-webhook-fencing/run.sql
-- Builds the pre-migration catalog, applies the tracked forward migration in one
-- transaction, then runs the shared assertions (which always roll back).

\set ON_ERROR_STOP on
\ir fixture.sql
begin;
\ir ../../migrations/20261206120000_fenced_provider_webhooks_and_nxn_membership.sql
commit;
\ir assertions.sql
