import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matcher} from '../docs/engine.mjs'
import {markets,publicLinks} from '../docs/geo.mjs'
const engine=matcher(JSON.parse(readFileSync('docs/rules.json')))
const j={company:'Example',skills:[],title:'Cloud Engineering Intern',location:'Kuala Lumpur',india:false,months:0}
const rows=[j,{...j,employment:'Part-time',title:'Retail assistant',location:'Bayan Lepas, Penang, Malaysia'},
 {...j,title:'Senior Cloud Engineer'},{...j,months:36},{...j,location:'Chennai',india:true},
 {...j,location:'Singapore'},{...j,title:'Cloud Engineer',location:'Cyberjaya, Malaysia',level:'Mid-Senior Level'}]
const find=(search,city='',type='')=>engine.filter(rows,null,{search,city,world:false,years:'0',type}).map(r=>r.j)
test('Explicit international destinations override the default',()=>{
 assert.deepEqual(find('cloud engineer'),[rows[4]])
 assert.deepEqual(find('cloud engineer','Malaysia'),[j])
 assert.deepEqual(find('cloud engineer in Malaysia with zero years experience'),[j])
 assert.deepEqual(find('cloud engineer','KL'),[j])
 assert.deepEqual(find('cloud engineer','Kuala Lumpur, Malaysia'),[j])
 assert.deepEqual(find('cloud engineer','Singapore'),[rows[5]])
})
test('Part-time searches require schedule evidence',()=>{
 assert.deepEqual(find('part time jobs in Malaysia'),[rows[1]])
 assert.deepEqual(find('part-time cloud engineer','Malaysia'),[])
 assert.deepEqual(find('','malaysia','part'),[rows[1]])
 assert.deepEqual(find('','Malaysia','intern'),[j])
})
test('Local links retain location and filters',()=>{
 assert.deepEqual([...markets({location:'Kuala Lumpur'})],['MY'])
 const links=publicLinks('cloud engineer','Malaysia','MY',true,true)
 assert.ok(links.some(([_,url])=>url.startsWith('https://my.jobstreet.com/')))
 assert.ok(links.some(([_,url])=>url.includes('f_E=1%2C2')&&url.includes('f_JT=P')))
 assert.ok(!links.some(([_,url])=>url.includes('naukri')))
})
