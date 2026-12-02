-- Armar el objetivo del mes (/armar-objetivo, solo admin).
-- month_history: lo vendido en un mes ya cerrado, por canal y por producto (se lee una vez de Tiendanube y queda guardado).
-- goal_plans: lo que carga el admin para cada mes (pauta, gastos fijos, margen, ajustes).
create table public.month_history (
  month      date primary key check (extract(day from month) = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.month_history enable row level security;
create policy month_history_read on public.month_history for select to authenticated using ((select public.is_team_member()));
create policy month_history_insert on public.month_history for insert to authenticated with check ((select public.is_admin()));
create policy month_history_update on public.month_history for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create table public.goal_plans (
  month      date primary key check (extract(day from month) = 1),
  inputs     jsonb not null default '{}'::jsonb,
  updated_by text not null default coalesce(public.current_member(), 'sistema'),
  updated_at timestamptz not null default now()
);
alter table public.goal_plans enable row level security;
create policy goal_plans_read on public.goal_plans for select to authenticated using ((select public.is_admin()));
create policy goal_plans_insert on public.goal_plans for insert to authenticated with check ((select public.is_admin()));
create policy goal_plans_update on public.goal_plans for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

notify pgrst, 'reload schema';
