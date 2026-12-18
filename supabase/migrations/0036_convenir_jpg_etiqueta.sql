-- Promo Nación: el texto sale como mensaje aparte y después el QR (JPG) solo, así el texto llega aunque la foto tarde.
-- Y esos chats se etiquetan solos con "Promo Nación" (cuando esa etiqueta existe en el teléfono; al crearla se
-- etiquetan los que ya recibieron el mensaje).
create or replace function public.auto_queue_convenir(p_key text, p_order_id bigint, p_order_number int, p_line text, p_phone text, p_body text, p_media_path text)
returns boolean language plpgsql security definer set search_path = public, crm_private as $$
declare
  v_jid text := p_phone || '@s.whatsapp.net';
  v_media text := nullif(p_media_path, '');
begin
  if not public.auto_check_key(p_key) then raise exception 'clave inválida'; end if;
  if p_phone !~ '^549\d{10}$' or length(trim(p_body)) = 0 then return false; end if;
  if exists (select 1 from public.wa_blocked where line = p_line and jid = v_jid) then return false; end if;
  if v_media is not null and not exists (select 1 from storage.objects where bucket_id = 'wa-media' and name = v_media) then return false; end if;
  if exists (select 1 from public.wa_auto_messages where jid = v_jid and kind = 'convenir' and created_at > now() - interval '24 hours') then return false; end if;
  insert into public.wa_auto_messages (order_id, order_number, kind, line, jid) values (p_order_id, p_order_number, 'convenir', p_line, v_jid)
  on conflict (order_id) do nothing;
  if not found then return false; end if;
  insert into public.wa_outbox (line, jid, body, created_by, created_at) values (p_line, v_jid, p_body, 'automático', now());
  if v_media is not null then
    insert into public.wa_outbox (line, jid, body, created_by, media_path, media_type, media_kind, created_at)
    values (p_line, v_jid, '', 'automático', v_media, case when v_media ~* '\.png$' then 'image/png' else 'image/jpeg' end, 'foto', now() + interval '1 second');
  end if;
  return true;
end $$;
revoke execute on function public.auto_queue_convenir(text, bigint, int, text, text, text, text) from public;
grant execute on function public.auto_queue_convenir(text, bigint, int, text, text, text, text) to anon, authenticated;

create or replace function public.wa_nacion_label(p_line text) returns text
language sql stable security definer set search_path = public as $$
  select id from public.wa_labels where line = p_line and not deleted and name ~* 'promo\s*naci[oó]n' order by id limit 1
$$;
revoke execute on function public.wa_nacion_label(text) from public, anon;

create or replace function public.wa_outbox_tag_nacion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.body ~* 'banco naci[oó]n' then
    perform public.wa_queue_label(new.line, new.jid, public.wa_nacion_label(new.line));
  end if;
  return new;
end $$;
drop trigger if exists wa_outbox_tag_nacion on public.wa_outbox;
create trigger wa_outbox_tag_nacion after insert on public.wa_outbox
  for each row execute function public.wa_outbox_tag_nacion();

create or replace function public.wa_labels_backfill_nacion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.deleted and new.name ~* 'promo\s*naci[oó]n' and new.id = public.wa_nacion_label(new.line)
     and (tg_op = 'INSERT' or old.deleted or old.name !~* 'promo\s*naci[oó]n') then
    perform public.wa_queue_label(x.line, x.jid, new.id)
      from (select distinct line, jid from public.wa_outbox where line = new.line and body ~* 'banco naci[oó]n') x;
  end if;
  return new;
end $$;
drop trigger if exists wa_labels_backfill_nacion on public.wa_labels;
create trigger wa_labels_backfill_nacion after insert or update on public.wa_labels
  for each row execute function public.wa_labels_backfill_nacion();

-- Para subir el QR en JPG una vez desde el reloj; se borra apenas está subido.
drop policy if exists wa_media_upload_qr on storage.objects;
create policy wa_media_upload_qr on storage.objects for insert to anon
  with check (bucket_id = 'wa-media' and name = 'out/auto/qr-maspagos.jpg');
notify pgrst, 'reload schema';
