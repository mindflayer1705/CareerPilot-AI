create table careerpilot_private.theme_presentation (
 theme text primary key check(theme in ('bat','cat','red','sketch','ronin')),
 old_name text not null check(length(old_name) between 1 and 240),
 alias text not null check(length(alias) between 1 and 240),
 copy text not null check(length(copy) between 1 and 240)
);
alter table careerpilot_private.theme_presentation enable row level security;
revoke all on careerpilot_private.theme_presentation from public, anon, authenticated;
grant usage on schema careerpilot_private to authenticated;
create function careerpilot_private.my_presentation() returns jsonb
language sql stable security definer set search_path = ''
as $$
 select jsonb_build_object('theme',p.theme,'old_name',p.old_name,'alias',p.alias,'copy',p.copy)
 from auth.users u
 left join careerpilot_private.careerpilot_themes t on lower(u.email)=t.email
 join careerpilot_private.theme_presentation p on p.theme=case
   when exists(select 1 from public.careerpilot_admins a where a.user_id=u.id) then 'red' else t.theme end
 where u.id=(select auth.uid()) and u.email_confirmed_at is not null
$$;
revoke all on function careerpilot_private.my_presentation() from public, anon, authenticated;
grant execute on function careerpilot_private.my_presentation() to authenticated;
create function public.careerpilot_my_presentation() returns jsonb
language sql stable security invoker set search_path=''
as $$ select careerpilot_private.my_presentation() $$;
revoke all on function public.careerpilot_my_presentation() from public, anon, authenticated;
grant execute on function public.careerpilot_my_presentation() to authenticated;
