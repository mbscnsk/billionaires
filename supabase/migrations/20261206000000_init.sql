-- Схема базы Billionaires: у каждого пользователя свои данные (RLS), список покупок общий

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade default auth.uid(),
  name text, plan_key text check (plan_key in ('masha', 'vitya')), sex text, age int, height numeric,
  start_weight numeric, goal_weight numeric, start_date date, settings jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- Общий шаблон личной таблицы
create or replace function public._personal(t text, cols text) returns void language plpgsql as $$
begin
  execute format('create table if not exists public.%I (
    id text primary key,
    user_id uuid not null references auth.users on delete cascade default auth.uid(),
    created_at timestamptz default now(),
    %s)', t, cols);
  execute format('alter table public.%I enable row level security', t);
  execute format('drop policy if exists own on public.%I', t);
  execute format('create policy own on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  execute format('create index if not exists %I on public.%I (user_id)', t || '_user_idx', t);
end $$;

select public._personal('diary', 'date date not null, meal text, name text, source text, items jsonb, kcal numeric, p numeric, f numeric, c numeric, tags jsonb');
select public._personal('water', 'date date not null, ml int not null, at text');
select public._personal('steps', 'date date not null, steps int');
select public._personal('body', 'date date not null, weight numeric, waist numeric, hips numeric, chest numeric, bp_sys numeric, bp_dia numeric, pulse numeric');
select public._personal('photos', 'date date not null, data text');
select public._personal('workout_log', 'date date not null, workout_key text, week int, sets jsonb, done boolean default false');
select public._personal('supplements', 'name text not null, kind text, dose text, slots jsonb, active boolean default true, start date, end_date date, prescribed text, notes text');
select public._personal('supp_log', 'supplement_id text, date date not null, slot text, at text');
select public._personal('custom_foods', 'name text not null, kcal numeric, p numeric, f numeric, c numeric, tags jsonb');
select public._personal('push_subs', 'endpoint text not null, p256dh text, auth text, ua text');

create index if not exists diary_date_idx on public.diary (user_id, date);
create index if not exists water_date_idx on public.water (user_id, date);

alter table public.profiles enable row level security;
drop policy if exists own on public.profiles;
create policy own on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Общий список покупок: видят и отмечают оба (регистрацию после создания двух аккаунтов отключаем)
create table if not exists public.shopping (
  id text primary key, week date not null, key text, name text, custom boolean default false, checked boolean default false,
  created_at timestamptz default now()
);
alter table public.shopping enable row level security;
drop policy if exists household on public.shopping;
create policy household on public.shopping for all to authenticated using (true) with check (true);

-- Журнал отправленных уведомлений, чтобы не слать дважды (только для серверной функции)
create table if not exists public.push_log (
  user_id uuid references auth.users on delete cascade, kind text, day date, slot text, sent_at timestamptz default now(),
  primary key (user_id, kind, day, slot)
);
alter table public.push_log enable row level security;

drop function public._personal(text, text);
