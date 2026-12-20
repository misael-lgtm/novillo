-- Promo Nación ("A convenir"): el mensaje con el QR sale a los 3 minutos del pedido. Un reloj liviano, cada minuto,
-- que solo mira esos pedidos (no recalcula ventas ni carritos).
select cron.schedule('auto-convenir', '* * * * *', $$
  select net.http_get(
    url := 'https://wayfarer-crm.vercel.app/api/auto/transferencias?parte=convenir&key=' || (select value from crm_private.secrets where name = 'cron'),
    timeout_milliseconds := 30000
  )
$$);
