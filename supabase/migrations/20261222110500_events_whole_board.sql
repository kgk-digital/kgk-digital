-- Card #89: the whole board manages the events and sees who signed up (team
-- decision of 20.12.2026). Before: vice chair, sport and culture only.
-- has_board_access() = a current board role and the second factor.
drop policy events_insert on public.events;
create policy events_insert on public.events
  for insert to authenticated
  with check ((select public.has_board_access()));

drop policy events_update on public.events;
create policy events_update on public.events
  for update to authenticated
  using ((select public.has_board_access()))
  with check ((select public.has_board_access()));

drop policy events_delete on public.events;
create policy events_delete on public.events
  for delete to authenticated
  using ((select public.has_board_access()));

drop policy registrations_select on public.registrations;
create policy registrations_select on public.registrations
  for select to authenticated
  using (
    member_id = (select public.current_member_id())
    or (select public.has_board_access())
  );
