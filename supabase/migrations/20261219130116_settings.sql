-- Card #61, part 2: settings editable by the board, with their history (specs § 2.2).
-- Who may change them (chair, treasurer) comes with a later card: until then
-- RLS is on with no policy, so only the server (secret key) reads and writes.
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create table public.settings_history (
  id uuid primary key default gen_random_uuid(),
  setting_id uuid not null references public.settings (id) on delete cascade,
  old_value jsonb not null,
  new_value jsonb not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null
);

create index settings_history_setting_id_idx on public.settings_history (setting_id);

create trigger settings_set_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- Writes the old and the new value after each real change.
-- The signed-in user if there is one, otherwise updated_by (server jobs).
create or replace function public.log_setting_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.settings_history (setting_id, old_value, new_value, changed_by)
  values (new.id, old.value, new.value, coalesce((select auth.uid()), new.updated_by));
  return new;
end;
$$;

create trigger settings_log_change after update on public.settings
  for each row when (old.value is distinct from new.value)
  execute function public.log_setting_change();

alter table public.settings enable row level security;
alter table public.settings_history enable row level security;

insert into public.settings (key, value) values
  ('fee.student', '{"amount": 25, "currency": "EUR"}'),
  ('fee.worker', '{"amount": 30, "currency": "EUR"}'),
  ('fee.due_date', 'null'),
  ('payment.paypal_me_url', '""'),
  ('payment.bank', 'null'),
  ('payment.reference_template', '"Mitgliedsbeitrag {year} {name}"'),
  ('site.default_locale', '"de"'),
  ('site.locales', '["de", "fr", "en"]'),
  ('site.contact_email', 'null'),
  ('site.social_links', '[]'),
  ('association.legal', '{"name": "Kamerunische Gemeinschaft in Kaiserslautern e.V.", "register_number": "VR 30581", "court": "Amtsgericht Kaiserslautern", "address": null}'),
  ('features.mutual_aid', 'false'),
  ('features.ideas', 'false'),
  ('features.paypal_auto', 'false');

-- Audit trail (card #62): every change to rules and settings is logged, like
-- members and payments. Created after the inserts above, so the reference
-- values are not logged as changes.
create trigger rules_audit after insert or update or delete on public.rules
  for each row execute function public.audit_row();
create trigger settings_audit after insert or update or delete on public.settings
  for each row execute function public.audit_row();