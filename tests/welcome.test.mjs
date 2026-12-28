import test from 'node:test'
import assert from 'node:assert/strict'
import {displayName,greeting} from '../docs/welcome.mjs'
test('Names come from signup, Google or a readable fallback',()=>{
 assert.equal(displayName({user_metadata:{display_name:'  Sai   Kumar  ',full_name:'Other'}}),'Sai Kumar')
 assert.equal(displayName({user_metadata:{full_name:'மணி'}}),'மணி')
 assert.equal(displayName({email:'alex123+jobs@example.com'}),'Alex')
 assert.equal(displayName({email:'123@example.com'}),'there')
})
test('First welcome and returning greetings rotate separately',()=>{
 assert.equal(greeting(0)[0],'Welcome to CareerPilot')
 assert.equal(new Set([0,1,2,3,4].map(n=>greeting(n)[0])).size,5)
 assert.deepEqual(greeting(5),greeting(1))
})

import {themeFor} from '../docs/reveal.mjs'
test('Special greetings match first names and keep the owner preview guest-only by name',async()=>{
 assert.equal(await themeFor('NITHEESH Kumar'),0)
 assert.equal(await themeFor('Karishma'),1)
 assert.equal(await themeFor('MindFlayer.'),2)
 assert.equal(await themeFor('MindFlayer.','other@example.com'),-1)
 assert.equal(await themeFor('Karishmaa'),-1)
})
test('Sketch and sword names work for members and guests',async()=>{
 for(const email of ['','member@example.com']){
  assert.equal(await themeFor(' Derin M',email),3)
  assert.equal(await themeFor('TARUN',email),4)
  assert.equal(await themeFor('Taruna',email),-1)
 }
})
test('Nitesh and previous spellings keep the bat welcome',async()=>{
 for(const name of ['Nitesh','Nitish Kumar','Nitheesh'])assert.equal(await themeFor(name),0)
})
test('Only the verified role selects the member owner theme',()=>{
 assert.equal(themeFor('Dhaneshvar','user@example.org','red'),-1)
 assert.equal(themeFor('Other','user@example.org','',true),2)
 assert.equal(themeFor('Other','user@example.org','sketch'),3)
 assert.equal(themeFor('Other','user@example.org','ronin'),4)
})
test('A private cat assignment overrides an unrelated Google display name',()=>{
 assert.equal(themeFor('Other Name','member@example.org','cat'),1)
 assert.equal(themeFor('Tarun','member@example.org','cat'),1)
})
