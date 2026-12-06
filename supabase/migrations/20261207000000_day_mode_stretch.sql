-- Доработка v2: тип дня (с тренировкой или без) и журнал растяжки на шпагат
create table if not exists public.day_mode (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  created_at timestamptz default now(),
  date date not null,
  training boolean not null
);
create table if not exists public.stretch_log (
  id text primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  created_at timestamptz default now(),
  date date not null,
  done boolean default false,
  at text,
  left_cm numeric, right_cm numeric, side_cm numeric
);
alter table public.day_mode enable row level security;
alter table public.stretch_log enable row level security;
drop policy if exists own on public.day_mode;
drop policy if exists own on public.stretch_log;
create policy own on public.day_mode for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.stretch_log for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create unique index if not exists day_mode_user_date on public.day_mode (user_id, date);
create index if not exists stretch_log_user_idx on public.stretch_log (user_id, date);
