import test from 'node:test'
import assert from 'node:assert/strict'
import {evidence,writeAnswers,reusable} from '../docs/apply.mjs'
import {suggest} from '../extension/form.mjs'
const role={title:'Data Analyst',company:'Example',skills:['sql','java','python']}
test('Grounded output uses only matching skills and includes the selected role',()=>{
 const proof=evidence(role,{found:['git','sql','python'],text:'Anya Rao\nanya@example.org\nBuilt a tracker with Python and SQL.\nhttps://github.com/anya'})
 assert.equal(proof.fields.email,'anya@example.org')
 assert.equal(proof.fields.first,'Anya')
 assert.equal(proof.fields.github,'https://github.com/anya')
 assert.deepEqual(proof.skills,['SQL','Python'])
 const result=writeAnswers(role,proof.proof,proof.skills)
 assert.match(result.about,/Example/)
 assert.match(result.why,/Data Analyst/)
 assert.match(result.cover,/I built a tracker with Python and SQL\./)
 assert.doesNotMatch(JSON.stringify(result),/Java|Git|anya@|\d+%/)
})
test('Missing evidence does not invent achievements or graduation dates',()=>{
 const e=evidence(role,null)
 const answer=writeAnswers(role,e.proof,e.skills)
 assert.doesNotMatch(JSON.stringify(answer),/years|university|built|graduated|Python|Java/)
})
test('Only approved reusable answers are saved and attestations stay manual',()=>{
 const answers=reusable({email:'a@example.org',phone:'123',why:'Role-specific text'},new Set(['email','why']),[
  {question:'When can you start?',value:'June',remember:true},
  {question:'Why this company?',value:'My reason',remember:true},
  {question:'What is your passport number?',value:'must stay private',remember:true},
  {question:'Notice period?',value:'1 week',remember:false}
 ])
 assert.deepEqual(answers.fields,{email:'a@example.org'})
 assert.deepEqual(answers.custom,[{question:'When can you start?',value:'June'}])
 assert.equal(suggest({label:'When can you start?'},answers),'June')
 assert.equal(suggest({label:'When can you start in Pune?'},answers),'')
 assert.equal(suggest({label:'E-mail address *'},answers),'a@example.org')
 assert.equal(suggest({label:'E-mail address',manual:true},answers),'')
})
