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

import {themeFor,signature} from '../docs/reveal.mjs'
test('Names, email addresses, and unvalidated metadata cannot assign a theme',()=>{
 for(const input of [null,undefined,'Example','Owner','cat',{}, {theme:'cat'}, {theme:'unknown',alias:'B',old_name:'A',copy:'Hi'}])assert.equal(themeFor(input),-1)
})
test('Private presentation selects each animation and preserves its custom alias',()=>{
 for(const [i,theme] of ['bat','cat','red','sketch','ronin'].entries()){
  const personal={theme,alias:'Example.',old_name:'Original',copy:'Welcome back'}
  assert.equal(themeFor(personal),i)
  assert.equal(signature(i,personal).alias,'Example.')
  assert.equal(signature(i).alias,'')
  assert.equal(signature((i+1)%5,personal).alias,'')
 }
})
