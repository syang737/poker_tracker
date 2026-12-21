-- Allow casino table games (blackjack, roulette, craps, pai gow) as their own format,
-- so they can be tracked but excluded from poker stats.
alter table public.sessions drop constraint sessions_format_check;
alter table public.sessions add constraint sessions_format_check
  check (format in ('cash', 'tournament', 'table_game'));
