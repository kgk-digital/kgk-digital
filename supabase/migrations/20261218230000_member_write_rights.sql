-- Card #111: only the chair and the secretary write member records.
--
-- Until now every board role with the second factor could change any record,
-- also the e-mail, which is the sign-in address, the admission status or the
-- honorary membership, even on their own record.
-- From now on:
--   - chair and secretary (with the second factor): every record, every field;
--   - everyone else, other board roles included: their own record only, and
--     only the fields of "Mein Profil" (card #80).
-- Reading does not change. The server key is not limited: it creates
-- applications (card #77) and links the login account (card #66).

-- New members by hand. The public form goes through the server.
drop policy members_insert on public.members;
create policy members_insert on public.members
  for insert to authenticated
  with check ((select public.has_board_role(array['president', 'secretary'])));

drop policy members_update on public.members;
create policy members_update on public.members
  for update to authenticated
  using (auth_user_id = (select auth.uid())
    or (select public.has_board_role(array['president', 'secretary'])))
  with check (auth_user_id = (select auth.uid())
    or (select public.has_board_role(array['president', 'secretary'])));

-- Same function as in card #80, with the two roles instead of the whole board.
create or replace function public.members_guard_self_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allowed constant text[] := array[
    'first_name', 'last_name', 'phone', 'address',
    'fee_category_id', 'wants_mentor', 'newsletter_opt_in',
    'updated_at' -- set by members_set_updated_at
  ];
begin
  if (select auth.uid()) is null
    or public.has_board_role(array['president', 'secretary']) then
    return new;
  end if;

  if to_jsonb(new) - v_allowed is distinct from to_jsonb(old) - v_allowed then
    raise exception 'Only the chair or the secretary can change these fields'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  return new;
end;
$$;
