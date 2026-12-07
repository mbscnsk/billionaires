-- Расписание уведомлений: каждые 5 минут вызывает серверную функцию send-reminders.
-- Выполнить один раз в Supabase → SQL Editor, заменив три значения в кавычках.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Секреты хранятся в Vault, а не в тексте задания
select vault.create_secret('https://ВАШ-ПРОЕКТ.supabase.co', 'project_url');
select vault.create_secret('ПРИДУМАЙТЕ-ДЛИННЫЙ-СЕКРЕТ', 'cron_secret');

select cron.unschedule('send-reminders') where exists (select 1 from cron.job where jobname = 'send-reminders');
select cron.schedule('send-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    -- функция при «холодном» старте отвечает дольше 5 секунд (значение по умолчанию)
    timeout_milliseconds := 30000
  );
$$);
