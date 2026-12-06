-- Личный ключ для быстрой записи воды без входа в приложение (виджет «Команды», Siri, кнопки уведомлений)
alter table public.profiles add column if not exists quick_token text unique;
