// npm install --no-save @electric-sql/pglite, then node tests/account-db-check.mjs
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const {PGlite}=await import(process.env.CAREERPILOT_PGLITE||'@electric-sql/pglite')
const db=new PGlite()
const alice='10000000-0000-0000-0000-000000000001'
const bob='10000000-0000-0000-0000-000000000002'
const owner='10000000-0000-0000-0000-000000000003'
try{
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users(id,email) values ('${alice}','alice@example.org'),('${bob}','bob@example.org'),('${owner}','owner@example.org');
  `)
  const migration=await readFile(new URL('../supabase/001_accounts.sql',import.meta.url),'utf-8')
  await db.exec(migration)
  await db.query('insert into public.careerpilot_admins values ($1)',[owner])
  const user=async id=>{
    await db.exec('reset role; set role authenticated')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
  }
  await user(alice)
  const state={tracker:{first:{status:'draft'},second:{status:'applied'},third:{status:'interview'}},answers:{private:'Example'}}
  await db.query('insert into public.careerpilot_workspaces(owner_id,state) values ($1,$2)',[alice,JSON.stringify(state)])
  assert.equal((await db.query('select * from public.careerpilot_workspaces')).rows.length,1)
  await assert.rejects(()=>db.query('insert into public.careerpilot_workspaces(owner_id,state) values ($1,$2)',[bob,'{}']),/row.level security/i)
  const update='update public.careerpilot_workspaces set revision=2 where owner_id=$1 and revision=1 returning revision'
  assert.equal((await db.query(update,[alice])).rows.length,1)
  assert.equal((await db.query(update,[alice])).rows.length,0)
  await assert.rejects(()=>db.query('select * from public.careerpilot_members()'),/Administrator access required/)
  await assert.rejects(()=>db.query('insert into public.careerpilot_admins values ($1)',[alice]),/permission denied/)
  await user(bob)
  assert.equal((await db.query('select * from public.careerpilot_workspaces')).rows.length,0)
  assert.equal((await db.query('update public.careerpilot_workspaces set state=$1 where owner_id=$2 returning revision',['{}',alice])).rows.length,0)
  await user(owner)
  assert.equal((await db.query('select * from public.careerpilot_workspaces')).rows.length,0)
  const members=(await db.query('select * from public.careerpilot_members()')).rows
  const summary=members.find(x=>x.user_id===alice)
  assert.equal(members.length,3); assert.equal(Number(summary.tracked),3); assert.equal(Number(summary.submitted),2)
  assert.deepEqual(Object.keys(summary).sort(),['email','joined_at','last_sign_in_at','submitted','tracked','user_id'])
  await db.exec("reset role; set role anon")
  await assert.rejects(()=>db.query('select * from public.careerpilot_workspaces'),/permission denied/)
  await assert.rejects(()=>db.query('select * from public.careerpilot_members()'),/permission denied/)
  console.log('PostgreSQL checks passed for private workspaces, stale saves, admin totals and anonymous access.')
}finally{await db.close()}
