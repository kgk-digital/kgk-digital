-- Card #130: expense claims (from Armand's demo, #120). A member who paid
-- something for the association files a claim with the receipt; the treasurer
-- or the chair approves or rejects it, then marks it as paid. The app never
-- moves money.
-- Open questions for Armand (card #130): who may file (here: every admitted
-- member) and a limit per claim (here: none besides 5,000 EUR).

-- ---------------------------------------------------------------------------
-- 1. Claims
-- ---------------------------------------------------------------------------
create table public.reimbursements (
  id uuid primary key default gen_random_uuid(),
  -- Receipts are kept 10 years (§ 147 AO): no cascade, the member record is
  -- anonymised, not deleted.
  member_id uuid not null references public.members (id) on delete restrict,
  amount numeric(8, 2) not null check (amount > 0 and amount <= 5000),
  spent_on date not null,
  purpose text not null check (length(purpose) between 3 and 300),
  event_id uuid references public.events (id) on delete set null,
  -- Object in the private bucket "receipts": <member id>/<random>.<ext>
  receipt_path text not null unique,
  receipt_name text not null check (length(receipt_name) between 1 and 200),
  state text not null default 'submitted' check (state in ('submitted', 'approved', 'rejected', 'paid')),
  decision_note text check (length(decision_note) <= 300),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(receipt_path, '/', 1) = member_id::text)
);

create index reimbursements_member_id_idx on public.reimbursements (member_id);
create index reimbursements_state_idx on public.reimbursements (state);

create trigger reimbursements_set_updated_at before update on public.reimbursements
  for each row execute function public.set_updated_at();
create trigger reimbursements_audit after insert or update or delete on public.reimbursements
  for each row execute function public.audit_row();

-- Who decides (treasurer, chair) and who only reads (auditor, statute § 6.4.7).
create or replace function public.can_decide_reimbursements()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.has_board_role(array['treasurer', 'president']);
$$;

create or replace function public.can_read_reimbursements()
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.has_board_role(array['treasurer', 'president', 'auditor']);
$$;

revoke execute on function public.can_decide_reimbursements() from public, anon;
revoke execute on function public.can_read_reimbursements() from public, anon;
grant execute on function public.can_decide_reimbursements() to authenticated;
grant execute on function public.can_read_reimbursements() to authenticated;

alter table public.reimbursements enable row level security;

create policy reimbursements_select on public.reimbursements
  for select to authenticated
  using (member_id = (select public.current_member_id()) or (select public.can_read_reimbursements()));

-- A member files a claim for themselves; the state and the decision are not
-- theirs to set (column grants below).
create policy reimbursements_insert on public.reimbursements
  for insert to authenticated
  with check (
    member_id = (select public.current_member_id())
    and (select public.is_admitted_member())
    and state = 'submitted'
  );

-- A claim not decided yet can be withdrawn.
create policy reimbursements_delete on public.reimbursements
  for delete to authenticated
  using (member_id = (select public.current_member_id()) and state = 'submitted');

revoke insert, update, delete on public.reimbursements from authenticated;
grant insert (member_id, amount, spent_on, purpose, event_id, receipt_path, receipt_name)
  on public.reimbursements to authenticated;
grant delete on public.reimbursements to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Decision
-- ---------------------------------------------------------------------------
-- submitted -> approved or rejected, approved -> paid. Answers: done,
-- forbidden, own_claim, not_found, wrong_state.
-- Four eyes: nobody decides on their own claim (the chair decides on the
-- treasurer's, the treasurer on the chair's).
create or replace function public.decide_reimbursement(p_id uuid, p_decision text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state text;
  v_member uuid;
begin
  if not coalesce(public.can_decide_reimbursements(), false) then
    return 'forbidden';
  end if;
  if p_decision not in ('approved', 'rejected', 'paid') or length(p_note) > 300 then
    return 'wrong_state';
  end if;

  select state, member_id into v_state, v_member from public.reimbursements where id = p_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_member = public.current_member_id() then
    return 'own_claim';
  end if;
  if (p_decision in ('approved', 'rejected') and v_state <> 'submitted')
    or (p_decision = 'paid' and v_state <> 'approved') then
    return 'wrong_state';
  end if;

  update public.reimbursements set
    state = p_decision,
    decision_note = case when p_decision = 'paid' then decision_note else nullif(trim(p_note), '') end,
    decided_at = case when p_decision = 'paid' then decided_at else now() end,
    decided_by = case when p_decision = 'paid' then decided_by else (select auth.uid()) end,
    paid_at = case when p_decision = 'paid' then now() else null end
  where id = p_id;
  return 'done';
end;
$$;

revoke execute on function public.decide_reimbursement(uuid, text, text) from public, anon;
grant execute on function public.decide_reimbursement(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Receipts: private bucket, 4 MB, photos and PDF
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 4194304, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

-- A member uploads into their own folder only.
create policy receipts_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select public.current_member_id())::text
    and (select public.is_admitted_member())
  );

-- Their own receipts, or every receipt for treasurer, chair and auditor.
create policy receipts_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (
      (storage.foldername(name))[1] = (select public.current_member_id())::text
      or (select public.can_read_reimbursements())
    )
  );

-- Only a file no claim points to (an upload whose claim failed, or a withdrawn
-- claim). Receipts of claims stay (tax law).
create policy receipts_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select public.current_member_id())::text
    and not exists (select 1 from public.reimbursements r where r.receipt_path = objects.name)
  );
