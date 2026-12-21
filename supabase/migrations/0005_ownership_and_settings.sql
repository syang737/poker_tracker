-- Idempotent: safe to re-run if a previous attempt partly applied.

-- 1. A session may only reference a venue owned by the same user.
--    (RLS hides other users' venues, but a plain FK would still accept their IDs.)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'venues_id_user_uq') then
    alter table public.venues add constraint venues_id_user_uq unique (id, user_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'sessions_venue_owned_fk') then
    alter table public.sessions drop constraint if exists sessions_venue_id_fkey;
    alter table public.sessions add constraint sessions_venue_owned_fk
      foreign key (venue_id, user_id) references public.venues (id, user_id) on delete restrict;
  end if;
end $$;

-- 2. Each session has its own currency (stakes, buy-in and cash-out are all in it).
alter table public.sessions add column if not exists currency text not null default 'USD'
  check (currency ~ '^[A-Z]{3}$');

-- 3. Per-user settings: default currency for new sessions.
create table if not exists public.user_settings (
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  currency    text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  updated_at  timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists user_settings_own on public.user_settings;
create policy user_settings_own on public.user_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.user_settings to authenticated;
revoke all on public.user_settings from anon;
