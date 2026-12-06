-- Ejecutar DESPUÉS de desplegar la Edge Function y definir sus secretos.
-- Sustituye TU-REF por la referencia de tu proyecto (la parte antes de .supabase.co)
-- y CAMBIA-ESTE-SECRETO por el mismo valor que pongas en el secreto CRON_SECRET de la función.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('classpay-deadline-reminders')
where exists (select 1 from cron.job where jobname = 'classpay-deadline-reminders');

-- 07:00 y 12:00 UTC (≈ 08:00–09:00 y 13:00–14:00 en España). La segunda ejecución reintenta si falló algo;
-- la tabla payment_reminders_sent impide enviar el mismo aviso dos veces.
select cron.schedule('classpay-deadline-reminders', '0 7,12 * * *', $$
  select net.http_post(
    url     := 'https://TU-REF.supabase.co/functions/v1/send-deadline-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'CAMBIA-ESTE-SECRETO'),
    body    := '{}'::jsonb
  );
$$);
