import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matcher} from '../docs/engine.mjs'
const load=n=>JSON.parse(readFileSync(new URL('../docs/'+n+'.json',import.meta.url)))
const m=matcher(load('rules'))
const filters={world:false,city:'',search:'',years:0,type:''}
const role={title:'Data Analyst',skills:['sql','excel'],india:true,company:'Example',location:'Bengaluru',months:0}
const p=m.analyze('Final year student, class of 2027. Power BI, SQL, Excel. Data Analyst')
test('Student filter separates unknown experience, seniority, country and graduation year',()=>{
 const jobs=[role,{...role,months:null},{...role,india:false},{...role,months:12},{...role,title:'Senior Data Analyst'},{...role,years:[2026]}]
 assert.equal(p.years,0)
 assert.equal(p.year,2027)
 assert.equal(m.filter(jobs,p,filters).length,2)
 assert.equal(m.filter(jobs,p,{...filters,city:'Bangalore',type:'zero'}).length,1)
 assert.equal(m.filter(jobs,p,{...filters,type:'unknown'}).length,1)
 assert.equal(m.filter(jobs,p,{...filters,world:true}).length,3)
})
test('Skills remain separate across people',()=>{
 const q=m.analyze('Graphic designer with 3 years of experience in Illustrator and Photoshop')
 assert.equal(q.years,3)
 assert.equal(m.filter([role],q,filters).length,0)
 assert.equal(m.filter([role],p,filters).length,1)
})
test('The public fallback contains unique HTTPS destinations',()=>{
 const jobs=[...load('catalog').jobs,...load('spotlight')]
 assert.ok(jobs.length>0)
 assert.equal(new Set(jobs.map(j=>j.url)).size,jobs.length)
 assert.ok(jobs.every(j=>new URL(j.url).protocol==='https:'))
})
