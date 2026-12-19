-- Card #85: the assembly decides about an application (statute § 3), the chair
-- or the secretary general records it.

-- Answers: admitted, rejected, not_found, already_decided or assembly_invalid
-- (unknown, cancelled or not started yet). admitted_at_assembly_id names the
-- assembly that decided, also for a rejection.
--
-- Runs with the rights of the caller: Row Level Security and the rights of card
-- #111 apply, and the audit log names the person.
create or replace function public.decide_application(p_member_id uuid, p_assembly_id uuid, p_admitted boolean)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_answer text := case when p_admitted then 'admitted' else 'rejected' end;
  v_fiscal_year integer;
  v_status text;
begin
  if not public.has_board_role(array['president', 'secretary']) then
    raise exception 'Only the chair or the secretary general records decisions' using errcode = '42501';
  end if;

  select a.fiscal_year into v_fiscal_year
  from public.assemblies a
  join public.assembly_statuses s on s.id = a.status_id
  where a.id = p_assembly_id and s.code <> 'cancelled' and a.held_at <= now();
  if not found then
    return 'assembly_invalid';
  end if;

  -- The lock: two people who decide at the same time do not overwrite each other.
  select s.code into v_status
  from public.members m
  join public.admission_statuses s on s.id = m.admission_status_id
  where m.id = p_member_id
  for update of m;
  if not found then
    return 'not_found';
  end if;
  if v_status <> 'pending' then
    return 'already_decided';
  end if;

  update public.members
  set admission_status_id = (select id from public.admission_statuses where code = v_answer),
      admitted_at_assembly_id = p_assembly_id,
      -- Applied in one fiscal year, admitted in the next: no fee for the first.
      joined_fiscal_year = case
        when p_admitted then greatest(joined_fiscal_year, v_fiscal_year) else joined_fiscal_year
      end
  where id = p_member_id;
  return v_answer;
end;
$$;

revoke execute on function public.decide_application(uuid, uuid, boolean) from public, anon;
grant execute on function public.decide_application(uuid, uuid, boolean) to authenticated;
