-- Active aggregate repository used when DATABASE_URL points to Supabase Postgres.
-- These tables are server-only; the application filters every state response.
begin;
create schema if not exists sophia_private;
create table if not exists sophia_private.runtime_app_state(id integer primary key check(id=1),json jsonb not null);
create table if not exists sophia_private.runtime_sessions(token text primary key,user_id text not null,expires bigint not null);
create table if not exists sophia_private.runtime_challenges(token text primary key,message text not null,expires bigint not null);
create table if not exists sophia_private.runtime_rate_limits(key text primary key,count integer not null,window_start bigint not null);
create table if not exists sophia_private.runtime_state_revision(id integer primary key check(id=1),version bigint not null);
create table if not exists sophia_private.runtime_platform_accounts(platform text not null,external_id text not null,user_id text not null,primary key(platform,external_id));
create table if not exists sophia_private.runtime_platform_updates(id text primary key,created_at bigint not null);
revoke all on all tables in schema sophia_private from public;
revoke all on sophia_private.runtime_app_state,sophia_private.runtime_sessions,sophia_private.runtime_challenges,sophia_private.runtime_rate_limits,sophia_private.runtime_state_revision,sophia_private.runtime_platform_accounts,sophia_private.runtime_platform_updates from anon,authenticated;
alter table sophia_private.runtime_app_state enable row level security;
alter table sophia_private.runtime_sessions enable row level security;
alter table sophia_private.runtime_challenges enable row level security;
alter table sophia_private.runtime_rate_limits enable row level security;
alter table sophia_private.runtime_state_revision enable row level security;
alter table sophia_private.runtime_platform_accounts enable row level security;
alter table sophia_private.runtime_platform_updates enable row level security;
-- The server connects as the schema/table owner. No browser role gets a policy.
commit;
