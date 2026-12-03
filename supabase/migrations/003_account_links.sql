begin;
create table if not exists sophia_private.runtime_platform_links(token_hash text primary key,user_id text not null,platform text not null check(platform in ('telegram','discord')),external_id text,external_name text,expires bigint not null,confirmed integer not null default 0);
alter table sophia_private.runtime_platform_links enable row level security;
revoke all on sophia_private.runtime_platform_links from public,anon,authenticated;
commit;
