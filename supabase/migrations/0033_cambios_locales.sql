-- Cambios en los locales (Palermo, Güemes): que lo que deja el cliente vuelva al stock.
--
-- Cómo trabajan los chicos: el cambio se hace con una orden del PDV de Tiendanube con lo que se lleva
-- el cliente (eso baja el stock) y en la nota anotan lo que dejó ("local/cambio/g dejo identity L blanca").
-- Lo que dejó nunca volvía a sumar. El CRM trae esas órdenes, el vendedor identifica la prenda y el talle
-- que dejó (o la cierra si no corresponde sumar), y queda la lista para cargar en Ecomm-App.
--
-- Nada se borra: reabrir una orden anula sus ingresos (voided_at), no los borra.

create table public.local_exchanges (
  order_id      bigint primary key,                       -- id del pedido en Tiendanube
  number        bigint,                                   -- número de pedido (#52854)
  ordered_at    timestamptz not null,
  local         text not null check (local in ('palermo', 'guemes')),
  note          text not null default '',
  took          jsonb not null default '[]',              -- lo que se llevó: [{name, sku, qty}]
  status        text not null default 'pendiente' check (status in ('pendiente', 'identificado', 'cerrado')),
  close_reason  text,
  resolved_by   text,
  resolved_at   timestamptz,
  created_at    timestamptz not null default now(),
  check (status <> 'cerrado' or length(trim(coalesce(close_reason, ''))) >= 3)
);
create index local_exchanges_local on public.local_exchanges (local, status, ordered_at desc);

create table public.local_exchange_items (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references public.local_exchanges (order_id),
  local       text not null check (local in ('palermo', 'guemes')),
  product_id  bigint,
  variant_id  bigint not null,
  product     text not null,
  variant     text not null default '',
  sku         text,
  qty         int not null default 1 check (qty between 1 and 20),
  created_by  text not null default coalesce(public.current_member(), 'sistema'),
  created_at  timestamptz not null default now(),
  loaded_by   text,                                       -- quién lo cargó en Ecomm-App
  loaded_at   timestamptz,
  voided_at   timestamptz                                 -- se reabrió la orden: este ingreso ya no va
);
create index local_exchange_items_pending on public.local_exchange_items (local) where loaded_at is null and voided_at is null;
create index local_exchange_items_order on public.local_exchange_items (order_id);

-- Hasta dónde se revisaron los pedidos de Tiendanube buscando cambios (una sola fila).
create table public.local_exchange_sync (
  id          int primary key default 1 check (id = 1),
  scanned_to  timestamptz not null,
  updated_at  timestamptz not null default now()
);

create trigger local_exchanges_no_delete      before delete on public.local_exchanges      for each row execute function public.prevent_delete();
create trigger local_exchange_items_no_delete before delete on public.local_exchange_items for each row execute function public.prevent_delete();

alter table public.local_exchanges      enable row level security;
alter table public.local_exchange_items enable row level security;
alter table public.local_exchange_sync  enable row level security;

create policy local_exchanges_read   on public.local_exchanges for select to authenticated using ((select public.is_team_member()));
create policy local_exchanges_insert on public.local_exchanges for insert to authenticated with check ((select public.is_team_member()));
create policy local_exchanges_update on public.local_exchanges for update to authenticated using ((select public.is_team_member())) with check ((select public.is_team_member()));

create policy local_exchange_items_read   on public.local_exchange_items for select to authenticated using ((select public.is_team_member()));
create policy local_exchange_items_insert on public.local_exchange_items for insert to authenticated with check ((select public.is_team_member()));
create policy local_exchange_items_update on public.local_exchange_items for update to authenticated using ((select public.is_team_member())) with check ((select public.is_team_member()));

create policy local_exchange_sync_read   on public.local_exchange_sync for select to authenticated using ((select public.is_team_member()));
create policy local_exchange_sync_insert on public.local_exchange_sync for insert to authenticated with check ((select public.is_team_member()));
create policy local_exchange_sync_update on public.local_exchange_sync for update to authenticated using ((select public.is_team_member())) with check ((select public.is_team_member()));

-- Identificar lo que dejó: guarda los ingresos y marca la orden, todo junto o nada.
create function public.identify_local_exchange(p_order_id bigint, p_items jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  ex public.local_exchanges;
  who text := coalesce(public.current_member(), 'sistema');
begin
  select * into ex from public.local_exchanges where order_id = p_order_id for update;
  if not found then raise exception 'Esa orden no está en la lista de cambios.'; end if;
  if ex.status <> 'pendiente' then raise exception 'Esa orden ya se resolvió. Reabrila desde el historial si hay que corregirla.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Elegí al menos una prenda que dejó el cliente.'; end if;
  insert into public.local_exchange_items (order_id, local, product_id, variant_id, product, variant, sku, qty, created_by)
  select ex.order_id, ex.local, nullif(i->>'product_id', '')::bigint, (i->>'variant_id')::bigint,
         coalesce(nullif(trim(i->>'product'), ''), 'Producto'), coalesce(i->>'variant', ''), nullif(i->>'sku', ''),
         coalesce((i->>'qty')::int, 1), who
  from jsonb_array_elements(p_items) i;
  update public.local_exchanges set status = 'identificado', resolved_by = who, resolved_at = now() where order_id = ex.order_id;
end $$;

-- Reabrir: vuelve a "por identificar". No si algo ya se cargó en Ecomm-App (quedaría contado dos veces).
create function public.reopen_local_exchange(p_order_id bigint) returns void
language plpgsql security invoker set search_path = public as $$
declare ex public.local_exchanges;
begin
  select * into ex from public.local_exchanges where order_id = p_order_id for update;
  if not found then raise exception 'Esa orden no está en la lista de cambios.'; end if;
  if ex.status = 'pendiente' then raise exception 'Esa orden ya está por identificar.'; end if;
  if exists (select 1 from public.local_exchange_items where order_id = p_order_id and loaded_at is not null and voided_at is null) then
    raise exception 'Lo que dejó ya se cargó en Ecomm-App: corregilo allá primero.';
  end if;
  update public.local_exchange_items set voided_at = now() where order_id = p_order_id and voided_at is null;
  update public.local_exchanges set status = 'pendiente', resolved_by = null, resolved_at = null, close_reason = null where order_id = p_order_id;
end $$;

grant execute on function public.identify_local_exchange(bigint, jsonb) to authenticated;
grant execute on function public.reopen_local_exchange(bigint) to authenticated;

notify pgrst, 'reload schema';
