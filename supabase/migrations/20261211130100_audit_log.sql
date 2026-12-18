-- Card #62, part 2: audit trail (specs § 5 and § 6).
-- Every insert / update / delete on the sensitive tables writes one row here:
-- who, which row, when, and the values before and after.
-- Written only by triggers, so no page can forget it; nobody can change or
-- delete an entry through the API. settings and rules get their trigger with
-- card #61.

create table public.audit_log (
  id bigint generated always as identity primary key,
  -- Login account that made the change; null = server job or migration.
  -- No foreign key: the trail stays even when the account is deleted.
  actor uuid,
  table_name text not null,
  row_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

create index audit_log_table_row_idx on public.audit_log (table_name, row_id);
create index audit_log_at_idx on public.audit_log (at desc);

-- Read-only: only the board (with 2FA) can read it, nobody can write through
-- the API. Even the server key cannot change or delete an entry.
alter table public.audit_log enable row level security;

-- The board reads the trail, but the payment entries only with the right to
-- read payments: treasurer, chair, auditors (client, 17.12.2026).
create policy audit_log_select on public.audit_log
  for select to authenticated using (
    case when table_name = 'payments'
      then (select public.has_board_role(array['treasurer', 'president', 'auditor']))
      else (select public.has_board_access())
    end
  );

revoke insert, update, delete, truncate on public.audit_log from anon, authenticated, service_role;

-- security definer: writes to audit_log, which the caller cannot write to.
create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (actor, table_name, row_id, action, after)
    values ((select auth.uid()), tg_table_name, new.id, 'insert', to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    -- Saving without any change: nothing to record.
    if to_jsonb(new) - 'updated_at' = to_jsonb(old) - 'updated_at' then
      return new;
    end if;
    insert into public.audit_log (actor, table_name, row_id, action, before, after)
    values ((select auth.uid()), tg_table_name, new.id, 'update', to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_log (actor, table_name, row_id, action, before)
    values ((select auth.uid()), tg_table_name, old.id, 'delete', to_jsonb(old));
    return old;
  end if;
end;
$$;

revoke execute on function public.audit_row() from public, anon, authenticated;

-- after: only changes that really happened are recorded.
create trigger members_audit after insert or update or delete on public.members
  for each row execute function public.audit_row();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function public.audit_row();
create trigger payments_audit after insert or update or delete on public.payments
  for each row execute function public.audit_row();
create trigger board_roles_audit after insert or update or delete on public.board_roles
  for each row execute function public.audit_row();
