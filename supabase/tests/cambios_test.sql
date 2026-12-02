-- Cambios en los locales (migración 0033): permisos, identificar, cerrar, reabrir y que nada se borre.
-- Lo corre run.sh después de schema_test.sql.
insert into team_members (email, name, is_admin) values ('chico@w.test', 'Chico', false) on conflict do nothing;
set role authenticated;
-- Un extraño no ve ni escribe nada
set request.jwt.claims = '{"email":"extrano@gmail.com"}';
do $$ begin
  insert into local_exchanges (order_id, ordered_at, local) values (1, now(), 'guemes');
  raise exception 'FALLO: un extraño pudo insertar';
exception when insufficient_privilege then null; end $$;
-- El equipo sí
set request.jwt.claims = '{"email":"chico@w.test"}';
insert into local_exchanges (order_id, number, ordered_at, local, note, took) values
  (52854, 52854, now(), 'guemes', 'local/cambio/g deja identity L blanca', '[{"name":"Identity Negro M","sku":null,"qty":1}]'),
  (52567, 52567, now(), 'palermo', 'descuento camisa manchada no tiene cambio', '[]');
insert into local_exchanges (order_id, ordered_at, local) values (52854, now(), 'guemes') on conflict (order_id) do nothing;
select public.identify_local_exchange(52854, '[{"product_id":1,"variant_id":11,"product":"Remera Identity Blanco","variant":"L","sku":"ID-L","qty":2}]');
do $$ begin
  if (select status from local_exchanges where order_id = 52854) <> 'identificado' then raise exception 'FALLO: no quedó identificado'; end if;
  if (select sum(qty) from local_exchange_items where local = 'guemes' and loaded_at is null and voided_at is null) <> 2 then raise exception 'FALLO: ingresos'; end if;
  if (select created_by from local_exchange_items limit 1) <> 'chico@w.test' then raise exception 'FALLO: quién'; end if;
end $$;
-- No se identifica dos veces
do $$ begin perform public.identify_local_exchange(52854, '[{"variant_id":11,"product":"x","qty":1}]'); raise exception 'FALLO: doble';
exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end $$;
-- Vacío o cantidad mala: no
do $$ begin perform public.identify_local_exchange(52567, '[]'); raise exception 'FALLO: vacío';
exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end $$;
do $$ begin perform public.identify_local_exchange(52567, '[{"variant_id":1,"product":"x","qty":0}]'); raise exception 'FALLO: qty 0';
exception when check_violation then null; end $$;
-- Cerrar sin motivo: no
do $$ begin update local_exchanges set status = 'cerrado' where order_id = 52567; raise exception 'FALLO: cerrar sin motivo';
exception when check_violation then null; end $$;
update local_exchanges set status = 'cerrado', close_reason = 'no es cambio' where order_id = 52567;
-- Reabrir anula los ingresos (no los borra)
select public.reopen_local_exchange(52854);
do $$ begin
  if (select status from local_exchanges where order_id = 52854) <> 'pendiente' then raise exception 'FALLO: reabrir'; end if;
  if (select count(*) from local_exchange_items where voided_at is null) <> 0 then raise exception 'FALLO: no anuló'; end if;
  if (select count(*) from local_exchange_items) <> 1 then raise exception 'FALLO: borró'; end if;
end $$;
-- Ya cargado en Ecomm-App: no se reabre
select public.identify_local_exchange(52854, '[{"variant_id":11,"product":"Remera Identity Blanco","variant":"L","qty":1}]');
update local_exchange_items set loaded_at = now(), loaded_by = 'chico@w.test' where voided_at is null;
do $$ begin perform public.reopen_local_exchange(52854); raise exception 'FALLO: reabrió cargado';
exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end $$;
-- Nada se borra
delete from local_exchanges where order_id = 52567;
delete from local_exchange_items;
do $$ begin if (select count(*) from local_exchanges) <> 2 or (select count(*) from local_exchange_items) <> 2 then raise exception 'FALLO: borró'; end if; end $$;
reset role;
-- Ni siquiera sin RLS (admin de la base): el trigger lo frena
do $$ begin delete from local_exchanges where order_id = 52567; raise exception 'FALLO: borró sin RLS';
exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; end $$;
set role authenticated;
-- Hasta dónde se revisó
insert into local_exchange_sync (id, scanned_to) values (1, now()) on conflict (id) do update set scanned_to = excluded.scanned_to;
do $$ begin insert into local_exchange_sync (id, scanned_to) values (2, now()); raise exception 'FALLO: dos filas';
exception when check_violation then null; end $$;
select 'TODO OK';
