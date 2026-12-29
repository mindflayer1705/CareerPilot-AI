import test from 'node:test'
import assert from 'node:assert/strict'
import {extend,skillsReport,countries,passes} from '../docs/pro.mjs'
import {matcher} from '../docs/engine.mjs'
import fs from 'node:fs'
test('Pro extends the standard set without duplicating or changing it',()=>{
 const base=[{url:'a'}]
 const result=extend(base,[{url:'a'},{url:'b'},{url:'b'}])
 assert.equal(base.length,1)
 assert.deepEqual(result.map(x=>x.url),['a','b'])
 assert.equal(new Set(passes.map(p=>p[2])).size,5)
})
test('Count a skill once per listing and highlight evidence only',()=>{
 assert.deepEqual(skillsReport([{j:{skills:['sql','sql','excel']}},{j:{skills:['sql']}}],['excel']),[{skill:'sql',count:2,known:false},{skill:'excel',count:1,known:true}])
})
test('Countries use explicit locations, including multinational postings',()=>{
 assert.deepEqual([...countries({location:'Berlin, Germany; London, England'})],['DE','GB'])
 assert.deepEqual([...countries({location:'Bangalore',india:true})],['IN'])
 assert.equal(countries({location:'Remote'}).size,0)
})
test('Extra boards still exclude overseas and experienced jobs for Indian freshers',()=>{
 const engine=matcher(JSON.parse(fs.readFileSync('docs/rules.json')))
 const job={title:'Artist',skills:[],location:'India',india:true,months:0,extraBoard:true}
 const f={world:false,years:'0',city:'',search:'',type:''}
 const results=engine.filter([job,{...job,months:24},{...job,india:false},{...job,title:'Senior Artist'}],null,f)
 assert.deepEqual(results.map(x=>x.j),[job])
})
import {similarJobs} from '../docs/pro.mjs'
test('Related roles stay inside the current filtered pool, ignore generic titles and exclude picks',()=>{
 const j={url:'picked',title:'Cloud Engineer',skills:['aws','python']}
 const match={...j,url:'different'}
 const other={url:'unrelated',title:'Civil Engineer',skills:['python']}
 const result=similarJobs([j],[{j},{j:other},{j:match}])
 assert.deepEqual(result.map(x=>x.j.url),['different'])
 assert.deepEqual(similarJobs([j],[]),[])
})
