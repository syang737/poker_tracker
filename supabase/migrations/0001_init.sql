-- Poker tracker initial schema. Run in the Supabase SQL editor (or `supabase db push`).

create table public.venues (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users on delete cascade,
  name               text not null check (name = btrim(name) and name <> ''),
  kind               text not null default 'casino'
                       check (kind in ('casino', 'home', 'online_site', 'club')),
  is_online_default  boolean not null default false,
  location           text,
  archived           boolean not null default false,
  created_at         timestamptz not null default now()
);
-- Case-insensitive uniqueness per user: prevents "Home Game" vs "home game" duplicates.
create unique index venues_user_name_uq on public.venues (user_id, lower(name));

create table public.sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  status        text not null default 'completed' check (status in ('active', 'completed')),
  date          date not null,
  start_at      timestamptz,
  end_at        timestamptz,
  duration_min  integer check (duration_min >= 0),
  break_min     integer not null default 0 check (break_min >= 0),
  venue_id      uuid not null references public.venues on delete restrict,
  is_online     boolean not null default false,
  format        text not null default 'cash' check (format in ('cash', 'tournament')),
  games         text[] not null default '{NLH}',
  stakes        text,
  big_blind     numeric(12, 2) check (big_blind > 0),
  buy_in        numeric(12, 2) check (buy_in >= 0),
  cash_out      numeric(12, 2) check (cash_out >= 0),
  net           numeric(12, 2),
  tags          text[] not null default '{}',
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint end_after_start check (end_at is null or start_at is null or end_at >= start_at),
  -- A completed session must have a result.
  constraint completed_has_net check (status = 'active' or net is not null),
  -- If in/out are both present, net must agree with them.
  constraint net_matches_in_out check (
    buy_in is null or cash_out is null or net is null or net = cash_out - buy_in
  )
);
create index sessions_user_date_idx on public.sessions (user_id, date desc);
-- At most one live session at a time.
create unique index sessions_one_active_uq on public.sessions (user_id) where status = 'active';

-- Fill net from in/out when it's omitted; keep updated_at current.
create function public.sessions_before_write() returns trigger
language plpgsql as $$
begin
  if new.net is null and new.buy_in is not null and new.cash_out is not null then
    new.net := new.cash_out - new.buy_in;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger sessions_before_write
  before insert or update on public.sessions
  for each row execute function public.sessions_before_write();

-- Row-level security: each user sees only their own rows.
alter table public.venues   enable row level security;
alter table public.sessions enable row level security;

create policy venues_own   on public.venues   for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy sessions_own on public.sessions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
