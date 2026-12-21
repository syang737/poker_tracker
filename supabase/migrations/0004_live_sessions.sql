-- Live session support: track an in-progress break.
-- break_min accumulates completed breaks; paused_at marks a break that's currently running.
alter table public.sessions add column paused_at timestamptz;
alter table public.sessions add constraint paused_only_when_active
  check (paused_at is null or status = 'active');
