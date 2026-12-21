-- Newer Supabase projects don't auto-expose tables created in the SQL editor to the Data API.
-- Grant signed-in users table access; row-level security (0001) still limits them to their own rows.
-- Anonymous (signed-out) visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.venues, public.sessions to authenticated;
revoke all on public.venues, public.sessions from anon;
