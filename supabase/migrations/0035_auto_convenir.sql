-- Pedidos con pago "A convenir" (promo Banco Nación por +Pagos): mensaje con la foto del QR, uno por pedido,
-- y si la misma persona ya lo recibió en las últimas 24 h no se repite. Nunca a bloqueados.
create or replace function public.auto_queue_convenir(p_key text, p_order_id bigint, p_order_number int, p_line text, p_phone text, p_body text, p_media_path text)
returns boolean language plpgsql security definer set search_path = public, crm_private as $$
declare
  v_jid text := p_phone || '@s.whatsapp.net';
begin
  if not public.auto_check_key(p_key) then raise exception 'clave inválida'; end if;
  if p_phone !~ '^549\d{10}$' or length(trim(p_body)) = 0 then return false; end if;
  if exists (select 1 from public.wa_blocked where line = p_line and jid = v_jid) then return false; end if;
  -- Sin la foto del QR subida, todavía no se manda (sale en la próxima vuelta).
  if coalesce(p_media_path, '') <> '' and not exists (select 1 from storage.objects where bucket_id = 'wa-media' and name = p_media_path) then return false; end if;
  if exists (select 1 from public.wa_auto_messages where jid = v_jid and kind = 'convenir' and created_at > now() - interval '24 hours') then return false; end if;
  insert into public.wa_auto_messages (order_id, order_number, kind, line, jid) values (p_order_id, p_order_number, 'convenir', p_line, v_jid)
  on conflict (order_id) do nothing;
  if not found then return false; end if;
  insert into public.wa_outbox (line, jid, body, created_by, media_path, media_type, media_kind)
  values (p_line, v_jid, p_body, 'automático', nullif(p_media_path, ''), case when coalesce(p_media_path, '') <> '' then 'image/png' end, case when coalesce(p_media_path, '') <> '' then 'foto' end);
  return true;
end $$;
revoke execute on function public.auto_queue_convenir(text, bigint, int, text, text, text, text) from public;
grant execute on function public.auto_queue_convenir(text, bigint, int, text, text, text, text) to anon, authenticated;
notify pgrst, 'reload schema';

-- Para subir esa foto una vez desde el reloj (que entra sin usuario). Se borra en cuanto está subida (0036).
drop policy if exists wa_media_upload_qr on storage.objects;
create policy wa_media_upload_qr on storage.objects for insert to anon
  with check (bucket_id = 'wa-media' and name = 'out/auto/qr-maspagos.png');
