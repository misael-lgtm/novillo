-- Etiquetas nuevas creadas desde el CRM: el conector las crea en el WhatsApp Business de ese teléfono.
create table if not exists public.wa_label_new (
  id         bigint generated always as identity primary key,
  line       text not null references public.wa_lines (id),
  label_id   text not null,
  name       text not null,
  color      int not null default 0,
  created_by text not null default coalesce(public.current_member(), 'sistema'),
  created_at timestamptz not null default now(),
  done_at    timestamptz,
  error      text
);
alter table public.wa_label_new enable row level security;
create policy wa_label_new_read on public.wa_label_new for select to authenticated using ((select public.is_team_member()));

-- "Promo Nación" en el Teléfono Carritos: al crearse, se etiquetan solos los que recibieron el mensaje (0036).
insert into public.wa_label_new (line, label_id, name, color, created_by)
select 'carritos',
       (select (coalesce(max(id::int), 0) + 1)::text from public.wa_labels where line = 'carritos' and id ~ '^\d+$'),
       'Promo Nación', 7, 'automático'
where public.wa_nacion_label('carritos') is null
  and not exists (select 1 from public.wa_label_new where line = 'carritos' and name = 'Promo Nación');
