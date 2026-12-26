-- Apply once, using the Supabase SQL Editor or a database migration.
begin;

create table public.careerpilot_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 4194304),
  revision bigint not null default 1 check (revision > 0)
);
alter table public.careerpilot_workspaces enable row level security;
revoke all on public.careerpilot_workspaces from public, anon, authenticated;
grant select, insert, update (state, revision) on public.careerpilot_workspaces to authenticated;
create policy read_own_workspace on public.careerpilot_workspaces for select to authenticated
  using (owner_id = (select auth.uid()));
create policy create_own_workspace on public.careerpilot_workspaces for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy edit_own_workspace on public.careerpilot_workspaces for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create table public.careerpilot_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.careerpilot_admins enable row level security;
revoke all on public.careerpilot_admins from public, anon, authenticated;
grant select on public.careerpilot_admins to authenticated;
create policy check_own_admin_role on public.careerpilot_admins for select to authenticated
  using (user_id = (select auth.uid()));

create function public.careerpilot_members(page_offset integer default 0)
returns table (user_id uuid, email text, joined_at timestamptz, last_sign_in_at timestamptz,
               tracked bigint, submitted bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.careerpilot_admins a where a.user_id = auth.uid()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at, counts.tracked, counts.submitted
    from (
      select au.id, au.email, au.created_at, au.last_sign_in_at from auth.users au
      order by au.created_at desc, au.id limit 50 offset greatest(coalesce(page_offset,0),0)
    ) u
    left join public.careerpilot_workspaces w on w.owner_id = u.id
    cross join lateral (
      select count(*) as tracked,
             count(*) filter (where entry.value->>'status' in ('applied','interview','offer','rejected')) as submitted
      from jsonb_each(case when jsonb_typeof(w.state->'tracker')='object'
                           then w.state->'tracker' else '{}'::jsonb end) entry
    ) counts
    order by u.created_at desc, u.id;
end
$$;
revoke all on function public.careerpilot_members(integer) from public, anon, authenticated;
grant execute on function public.careerpilot_members(integer) to authenticated;
commit;
