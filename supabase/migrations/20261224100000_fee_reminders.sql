-- Card #47 (T1): reminder of the fee before the due date, and the group e-mails
-- that are not assembly invitations.

-- ---------------------------------------------------------------------------
-- 1. Setting: how many days before the due date the reminder goes out
-- ---------------------------------------------------------------------------
-- Changed in the database for now (not on the settings page). Null: no reminder.
insert into public.settings (key, value) values ('fee.reminder_days_before', '14')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Queue: data of other e-mails than invitations
-- ---------------------------------------------------------------------------
-- An invitation reads its assembly; a reminder carries its own data here
-- (fiscal year, amount, due date). Never more personal data than the e-mail shows.
alter table public.email_queue add column payload jsonb not null default '{}';

-- One reminder per member and fiscal year, also when the job runs every day of
-- the reminder period or a sent line has left the queue.
create table public.fee_reminders (
  member_id uuid not null references public.members (id) on delete cascade,
  fiscal_year integer not null,
  queued_at timestamptz not null default now(),
  primary key (member_id, fiscal_year)
);
alter table public.fee_reminders enable row level security;
revoke all on public.fee_reminders from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. The reminder
-- ---------------------------------------------------------------------------
-- From fee.reminder_days_before days before fee.due_date until the due date
-- (days in Kaiserslautern): every member who has not paid this year's fee and
-- has not reported a payment gets one reminder. Not the excluded (statute § 4),
-- the honorary members or the applicants. Returns the number of reminders queued.
create or replace function public.queue_fee_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due date;
  v_days integer;
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_year integer := public.current_fiscal_year();
  v_count integer;
begin
  select (value #>> '{}')::date into v_due from public.settings where key = 'fee.due_date';
  select (value #>> '{}')::integer into v_days from public.settings where key = 'fee.reminder_days_before';
  if v_due is null or v_days is null or v_today < v_due - v_days or v_today > v_due then
    return 0;
  end if;

  with due as (
    select m.id, m.email, m.first_name, public.member_fee(m.id) as amount
    from public.member_statuses(v_year) ms
    join public.members m on m.id = ms.member_id
    where ms.status = 'dormant'
      and not exists (
        select 1
        from public.payments p
        join public.payment_states s on s.id = p.state_id
        where p.member_id = m.id and p.fiscal_year = v_year and s.code = 'declared'
      )
  ),
  marked as (
    insert into public.fee_reminders (member_id, fiscal_year)
    select id, v_year from due
    on conflict do nothing
    returning member_id
  ),
  queued as (
    insert into public.email_queue (template, recipient_email, first_name, payload)
    select 'fee-reminder', d.email, d.first_name,
      jsonb_build_object('memberId', d.id, 'fiscalYear', v_year, 'amount', d.amount, 'dueDate', v_due)
    from due d
    join marked k on k.member_id = d.id
    returning 1
  )
  select count(*) into v_count from queued;
  return v_count;
end;
$$;

revoke execute on function public.queue_fee_reminders() from public, anon, authenticated;
grant execute on function public.queue_fee_reminders() to service_role;

-- Every night, before the daily sending of the queue (Vercel, 06:00 UTC).
select cron.schedule('queue-fee-reminders', '41 4 * * *', 'select public.queue_fee_reminders()');
