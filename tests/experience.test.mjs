import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {experience} from '../docs/experience.mjs'
import {matcher,starter} from '../docs/engine.mjs'
const engine=matcher(JSON.parse(fs.readFileSync(new URL('../docs/rules.json',import.meta.url))))
test('Education, projects and internships do not inflate work history',()=>{
 assert.equal(experience('Education\n2023 - 2027\nExperience\nDesign Intern\nJan 2024 - Dec 2024\nProjects\n2021 - 2025').years,0)
 assert.equal(starter({title:'Data Entry Coordinator'}),false)
})
test('Overlapping employment counts once and stated experience takes priority',()=>{
 const jobs='Work Experience\nAnalyst Jan 2022 - Jul 2023\nWriter Jan 2023 - Jan 2024\nEducation\n2018 - 2022'
 assert.equal(experience(jobs).years,2)
 assert.equal(experience('6 Months of professional experience\n'+jobs).years,.5)
 assert.equal(experience('3+ years of industry experience').years,3)
})
test('Beginner jobs first, unknown last, explicit search years override inferred years',()=>{
 const jobs=['Artist','Senior Artist','Artist Intern','Artist Trainee','Artist II'].map((title,i)=>({title,company:'Studio',location:'India',skills:[],india:true,months:i===4?24:null}))
 const f={search:'artist',years:'0',city:''}
 const rows=engine.filter(jobs,null,f)
 assert.deepEqual(rows.map(r=>r.j.title),['Artist Intern','Artist Trainee','Artist'])
 assert.equal(engine.filter(jobs,null,{...f,search:'artist 2 years'}).length,5)
})
