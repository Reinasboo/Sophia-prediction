-- Normalized target schema (the live runtime stores equivalent records in its private aggregate).
-- Preserve historical units; never convert old balances or stakes into USDC.
begin;
alter table public.profiles rename column points to legacy_points;
alter table public.profiles alter column legacy_points set default 0;
alter table public.predictions rename column points_committed to legacy_points_committed;
alter table public.predictions alter column legacy_points_committed drop not null;
alter table public.predictions add column usdc_amount_atomic bigint check(usdc_amount_atomic between 1000000 and 1000000000);
alter table public.predictions add column funding_signature text unique check(funding_signature ~ '^[1-9A-HJ-NP-Za-km-z]{64,100}$');
alter table public.predictions add column funding_vault text;
alter table public.predictions add column funding_cluster text check(funding_cluster = 'devnet');
-- Existing historical records remain intact. Every new insert must have USDC funding metadata.
alter table public.predictions add constraint new_predictions_usdc_only check(
  legacy_points_committed is null and usdc_amount_atomic is not null and
  funding_signature is not null and funding_vault is not null and funding_cluster = 'devnet'
) not valid;
create or replace function sophia_private.guard_original() returns trigger language plpgsql as $$begin
  if new.commitment_hash is distinct from old.commitment_hash or new.profile_id is distinct from old.profile_id or new.arena_id is distinct from old.arena_id or new.submitted_at is distinct from old.submitted_at or new.legacy_points_committed is distinct from old.legacy_points_committed or new.usdc_amount_atomic is distinct from old.usdc_amount_atomic or new.funding_signature is distinct from old.funding_signature or new.funding_vault is distinct from old.funding_vault or new.funding_cluster is distinct from old.funding_cluster then raise exception 'Original predictions are immutable';end if;
  if old.revealed is not null and new.revealed is distinct from old.revealed then raise exception 'Revealed originals cannot be rewritten';end if;return new;
end$$;
comment on column public.profiles.legacy_points is 'Archived pre-USDC units. Never a spendable balance or currency.';
comment on column public.predictions.legacy_points_committed is 'Historical units only. New predictions require verified USDC funding.';
commit;
