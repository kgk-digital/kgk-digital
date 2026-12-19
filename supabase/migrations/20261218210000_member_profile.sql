-- Card #80: "Mein Profil". A member corrects their own record (GDPR, right to
-- rectification) and changes their fee category (PRD M5).
--
-- Same trigger as in card #62, now with the list of the fields a member MAY
-- change: every other column, also one added later, stays with the board.
-- The fee category is new in the list. It is the member's own statement, as in
-- the membership form (proof on request), and the audit log keeps every change.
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
  if (select auth.uid()) is null or public.has_board_access() then
    return new;
  end if;

  if to_jsonb(new) - v_allowed is distinct from to_jsonb(old) - v_allowed then
    raise exception 'Only the board can change these fields'
      using errcode = '42501'; -- insufficient_privilege
  end if;

  return new;
end;
$$;
