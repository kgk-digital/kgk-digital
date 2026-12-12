-- Card #66: find the login account of a member by e-mail. Used by the sign-in
-- action when an earlier attempt created the account but could not link it to
-- the member (members.auth_user_id). security definer: it reads auth.users,
-- which the API cannot read. Only the server (secret key) may call it.
create or replace function public.auth_user_id_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;

revoke execute on function public.auth_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.auth_user_id_by_email(text) to service_role;