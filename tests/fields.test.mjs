import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matcher} from '../docs/engine.mjs'
import {explore} from '../docs/fields.mjs'
const m=matcher(JSON.parse(readFileSync(new URL('../docs/rules.json',import.meta.url))))
const rows=['3D Artist','Senior Concept Artist','Graphic Designer','Accountant','Cartographer','Software Engineer','Chef','Financial Analyst','Finance Intern','Sales Clerk','Nurse','Art Director'].map((title,i)=>({title,company:'Example',skills:[],location:i===11?'London':'Bengaluru',india:i!==11,months:i===1?60:0,url:'https://example.org/'+i}))
const find=(search,filters={},p=null)=>m.filter(rows,p,{search,city:'',years:'',world:false,...filters}).map(x=>x.j.title)
test('art searches stay relevant with location, experience and résumé constraints',()=>{
 const p=m.analyze('Python Developer, Django, Python')
 assert.deepEqual(find('art jobs in bangalore',{years:0},p),['3D Artist','Graphic Designer'])
 assert.deepEqual(find('artist',{type:'zero'}),['3D Artist','Graphic Designer'])
 assert.ok(find('art',{world:true}).includes('Art Director'))
 assert.ok(!find('art').includes('Cartographer'))
 assert.deepEqual(find('finanec'),find('finance'))
 assert.ok(find('finance').includes('Accountant'))
 assert.deepEqual(find('nurses'),['Nurse'])
})
test('mixed fields retain every role, keep pagination stable and vary by seed',()=>{
 const list=rows.map(j=>({j}))
 assert.deepEqual(explore(list,123),explore(list,123))
 assert.notDeepEqual(explore(list,123),explore(list,987))
 assert.equal(new Set(explore(list,99)).size,list.length)
})
test('Workable validates destination and country before exposing jobs',()=>{
 const j={title:'Accountant',city:'Pune',country:'India',url:'https://apply.workable.com/j/A'}
 const data={name:'Sample',jobs:[j,{...j,country:'Nepal'},{...j,url:'javascript:alert(1)'}]}
 assert.deepEqual(m.normalize('w_sample',data).map(x=>x.india),[true,false])
})
import {listing} from '../docs/engine.mjs'
test('title-only minimums and expired walk-ins',()=>{
 assert.equal(listing({title:'Graphic artist – 2 to 4 years'})[0].months,24)
 assert.equal(listing({title:'Min Exp 2yrs in Agriculture'})[0].months,24)
 assert.equal(listing({title:'Designer 2 year contract'})[0].months,undefined)
 assert.equal(listing({title:'Walk-in 12 May 2026'},Date.UTC(2026,6,1)).length,0)
})
