-- Card #119: the public forms save and send what visitors write.
--   1. messages keeps the contact messages and mentoring requests of visitors.
--   2. A limit per IP address on the public forms (form_attempts).
--   3. Messages are deleted 3 years after they arrived (Datenschutz page).

-- 1. Messages of visitors without an account: who wrote, and about what.
alter table public.messages
  add column kind text check (kind in ('contact', 'mentoring')),
  add column sender_name text check (char_length(sender_name) <= 120),
  add column sender_email text check (char_length(sender_email) <= 254),
  add column topic text,
  add column arrival_date date,
  add column locale text check (locale in ('de', 'fr', 'en')),
  -- A visitor's message always says who to answer.
  add constraint messages_visitor_has_sender check (
    kind is null or (sender_name is not null and sender_email is not null and locale is not null)
  );

create index messages_created_at_idx on public.messages (created_at);

-- Chair, vice-chair and secretary read the messages of visitors. Only the
-- server writes them (secret key), after its checks: no insert policy.
create policy messages_select_board on public.messages
  for select to authenticated
  using (kind is not null and (select public.has_board_role(array['president', 'vice', 'secretary'])));

-- 2. One row per form sent: which form, and a hash of the IP address (never
-- the address itself). Kept one day, only to count.
create table public.form_attempts (
  id bigint generated always as identity primary key,
  form text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index form_attempts_lookup_idx on public.form_attempts (form, ip_hash, created_at);

alter table public.form_attempts enable row level security;
revoke all on public.form_attempts from anon, authenticated;

-- Counts one more attempt and says whether it is allowed: at most p_max per
-- p_window for the same form and IP. Called by the server only.
create or replace function public.allow_form_attempt(p_form text, p_ip_hash text, p_max integer, p_window interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  -- Two visitors with the same IP at the same moment: counted one after the other.
  perform pg_advisory_xact_lock(hashtext(p_form || p_ip_hash));
  select count(*) into recent from public.form_attempts
  where form = p_form and ip_hash = p_ip_hash and created_at > now() - p_window;
  if recent >= p_max then
    return false;
  end if;
  insert into public.form_attempts (form, ip_hash) values (p_form, p_ip_hash);
  return true;
end;
$$;

revoke execute on function public.allow_form_attempt(text, text, integer, interval) from public, anon, authenticated;
grant execute on function public.allow_form_attempt(text, text, integer, interval) to service_role;

-- 3. Every night: messages older than 3 years and attempts older than a day.
create or replace function public.delete_expired_form_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.messages where created_at < now() - interval '3 years';
  delete from public.form_attempts where created_at < now() - interval '1 day';
$$;

revoke execute on function public.delete_expired_form_data() from public, anon, authenticated;
grant execute on function public.delete_expired_form_data() to service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('delete-expired-form-data', '17 3 * * *', 'select public.delete_expired_form_data()');
