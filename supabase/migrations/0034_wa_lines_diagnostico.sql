-- Motivo del último corte con WhatsApp y versión que usa el conector (para diagnosticar sin ver el celu).
alter table public.wa_lines add column if not exists last_error text;
alter table public.wa_lines add column if not exists info text;
notify pgrst, 'reload schema';
