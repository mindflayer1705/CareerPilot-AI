import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matcher} from '../docs/engine.mjs'
const load=n=>JSON.parse(readFileSync(new URL('../docs/'+n+'.json',import.meta.url)))
const m=matcher(load('rules'))
const job={title:'Cloud Engineer',company:'Example',location:'Bengaluru',india:true,skills:[],months:0}
const jobs=[job,{...job,location:'Bangalore',title:'Azure Infrastructure Engineer'},
 {...job,title:'Sales Manager',skills:['aws']},{...job,title:'Senior Cloud Engineer',months:48},
 {...job,title:'Cloud Engineering Intern',location:'Gurgaon'},
 {...job,location:'London',india:false}]
const find=(search,city='',opts={},rows=jobs)=>m.filter(rows,null,{search,city,years:'',world:false,...opts}).map(r=>r.j)
test('Typos in a sentence match both city names, with direct matches ranked first',()=>{
 const expected=find('cloud engineer','Bengaluru')
 assert.deepEqual(expected,[jobs[0],jobs[3],jobs[1]])
 for(const city of ['banglore','Bangalore','Bengalru','BLR','bangalroe']){
  assert.deepEqual(find('cluod enginer',city),expected)
  assert.deepEqual(find('show me cloud enginner jobs in '+city),expected)
 }
})
test('Country, experience, internships and seniority are respected',()=>{
 assert.deepEqual(find('fresher cloud engineer in bangalore'),[jobs[0],jobs[1]])
 assert.deepEqual(find('cloud enginer in bengaluru with 0 years experience'),[jobs[0],jobs[1]])
 assert.deepEqual(find('cloud internships near Gurugram'),[jobs[4]])
 assert.deepEqual(find('cloud engineer in London'),[jobs[5]])
 assert.deepEqual(find('cloud engineer in London','',{world:true}),[jobs[5]])
 assert.deepEqual(find('cloud engineer','blr or gurgaon',{years:0,type:'intern'}),[jobs[4]])
})
test('Skills, multiple alternatives and city aliases',()=>{
 const rows=['Python Developer','Machine Learning Engineer','Java Developer','JavaScript Developer'].map(title=>({...job,title,location:'Bombay'}))
 assert.deepEqual(find('pythn developer or ML engineer','mumbai',{},rows),rows.slice(0,2))
 assert.deepEqual(find('machine lerning engineer','mumbai',{},rows),[rows[1]])
 assert.deepEqual(find('java','',{},rows),[rows[2]])
 assert.equal(find('unrelatedxyz','',{},rows).length,0)
 assert.equal(m.cityName('hyderbad'),'Hyderabad')
 assert.ok(m.suggestions('Pythn').some(([w,f])=>w==='pythn'&&f==='python'))
 assert.ok(!m.analyze('Pythn').found.includes('python'))
})
test('Live catalogue uses the same results for city variants',()=>{
 const rows=load('catalog').jobs
 const expected=find('cloud engineer','Bangalore',{},rows)
 assert.deepEqual(find('cluod enginer','Bengaluru',{},rows),expected)
 assert.deepEqual(find('cloud enginer in banglore','',{},rows),expected)
})
