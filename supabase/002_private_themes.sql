create schema if not exists careerpilot_private;
create table careerpilot_private.careerpilot_themes (
 email text primary key check(email=lower(trim(email))),
 theme text not null check(theme in ('bat','cat','sketch','ronin'))
);
alter table careerpilot_private.careerpilot_themes enable row level security;
revoke all on careerpilot_private.careerpilot_themes from public, anon, authenticated;

create function public.careerpilot_my_theme() returns text
language sql stable security definer set search_path = ''
as $$
 select t.theme from careerpilot_private.careerpilot_themes t
 join auth.users u on lower(u.email)=t.email
 where u.id=auth.uid() and u.email_confirmed_at is not null
$$;
revoke all on function public.careerpilot_my_theme() from public, anon, authenticated;
grant execute on function public.careerpilot_my_theme() to authenticated;
