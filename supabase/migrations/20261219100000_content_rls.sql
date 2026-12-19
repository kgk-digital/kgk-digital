-- Card #60, part 5: who may read and write the tables of parts 1 to 4
-- (Row Level Security, specs § 6). Same helpers as card #62.
--
-- Still closed (no policy), opened by the card that needs them: messages,
-- email_log, writing news, pages, board_profiles, statute_articles and
-- agenda_proposals.

-- True for an admitted member. A person whose application is pending or
-- rejected may have a login account: they see public events only.
create or replace function public.is_admitted_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    join public.admission_statuses s on s.id = m.admission_status_id
    where m.auth_user_id = (select auth.uid()) and s.code = 'admitted'
  );
$$;

revoke execute on function public.is_admitted_member() from public, anon;
grant execute on function public.is_admitted_member() to authenticated;

-- Reference lists: readable by everyone, changed by migrations only.
create policy event_categories_select on public.event_categories
  for select to anon, authenticated using (true);
create policy event_statuses_select on public.event_statuses
  for select to anon, authenticated using (true);
create policy registration_statuses_select on public.registration_statuses
  for select to anon, authenticated using (true);
create policy assembly_types_select on public.assembly_types
  for select to anon, authenticated using (true);
create policy assembly_statuses_select on public.assembly_statuses
  for select to anon, authenticated using (true);
create policy attendance_statuses_select on public.attendance_statuses
  for select to anon, authenticated using (true);
create policy proposal_statuses_select on public.proposal_statuses
  for select to anon, authenticated using (true);
create policy email_statuses_select on public.email_statuses
  for select to anon, authenticated using (true);

-- events: public ones for everyone, the others for members, drafts for the
-- board. Managed by the vice chair, sport and culture (card #89).
create policy events_select_public on public.events
  for select to anon, authenticated
  using (
    is_public
    and status_id <> (select s.id from public.event_statuses s where s.code = 'draft')
  );
create policy events_select_members on public.events
  for select to authenticated
  using (
    (select public.has_board_access())
    or ((select public.is_admitted_member())
      and status_id <> (select s.id from public.event_statuses s where s.code = 'draft'))
  );
create policy events_insert on public.events
  for insert to authenticated
  with check ((select public.has_board_role(array['vice', 'sport', 'culture'])));
create policy events_update on public.events
  for update to authenticated
  using ((select public.has_board_role(array['vice', 'sport', 'culture'])))
  with check ((select public.has_board_role(array['vice', 'sport', 'culture'])));
create policy events_delete on public.events
  for delete to authenticated
  using ((select public.has_board_role(array['vice', 'sport', 'culture'])));

-- registrations: their own for a member, all of them (with the e-mails of the
-- guests) for those who manage the events. Signing up goes through a function
-- that checks the number of places (card #83), so there is no insert policy.
create policy registrations_select on public.registrations
  for select to authenticated
  using (
    member_id = (select public.current_member_id())
    or (select public.has_board_role(array['vice', 'sport', 'culture']))
  );

-- assemblies and attendance: every admitted member sees the assemblies, and
-- their own attendance. Managed by the chair and the secretary general.
create policy assemblies_select on public.assemblies
  for select to authenticated
  using ((select public.is_admitted_member()) or (select public.has_board_access()));
create policy assemblies_insert on public.assemblies
  for insert to authenticated
  with check ((select public.has_board_role(array['president', 'secretary'])));
create policy assemblies_update on public.assemblies
  for update to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])))
  with check ((select public.has_board_role(array['president', 'secretary'])));

create policy attendance_select on public.attendance
  for select to authenticated
  using (member_id = (select public.current_member_id()) or (select public.has_board_access()));
create policy attendance_insert on public.attendance
  for insert to authenticated
  with check ((select public.has_board_role(array['president', 'secretary'])));
create policy attendance_update on public.attendance
  for update to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])))
  with check ((select public.has_board_role(array['president', 'secretary'])));
create policy attendance_delete on public.attendance
  for delete to authenticated
  using ((select public.has_board_role(array['president', 'secretary'])));

create policy agenda_proposals_select on public.agenda_proposals
  for select to authenticated
  using (
    proposed_by_member_id = (select public.current_member_id())
    or (select public.has_board_access())
  );

-- Public content of the website: only what is published or in force.
create policy statute_articles_select on public.statute_articles
  for select to anon, authenticated using (is_current);
create policy news_select on public.news
  for select to anon, authenticated using (published_at <= now());
create policy pages_select on public.pages
  for select to anon, authenticated using (is_published);
create policy board_profiles_select on public.board_profiles
  for select to anon, authenticated using (true);
