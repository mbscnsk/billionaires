-- Доступ сайта к таблицам через Data API (на случай, если автоматическая выдача прав выключена).
-- Что именно видит каждый — по-прежнему решают правила RLS: только свои записи, покупки — общие.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
