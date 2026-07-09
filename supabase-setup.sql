create table if not exists app_storage (
    key text primary key,
    value jsonb not null default '{}'::jsonb,
    updated_at bigint not null default 0
);

alter table app_storage enable row level security;
