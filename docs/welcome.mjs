const messages=[
 ['Welcome back', 'Pick up where you left off. Your next application starts with one good match.'],
 ['Good to see you', 'A fresh search could turn up a role you missed. Try one of your strongest skills.'],
 ['Glad you’re here', 'Before you apply, choose one project that shows how you would do the work.'],
 ['Hello again', 'Check your saved roles and move one application forward today.']
]

export function displayName(person){
 const meta=person?.user_metadata||{}
 for(const raw of [meta.display_name,meta.full_name,meta.name,meta.given_name]){
  if(typeof raw==='string'&&raw.trim())return Array.from(raw.trim().replace(/\s+/g,' ')).slice(0,48).join('')
 }
 const base=person?.email?.split('@')[0].split(/[.+_-]/)[0].replace(/\d+$/,'')
 return base?base[0].toUpperCase()+base.slice(1):'there'
}

export function greeting(visits){
 if(!visits)return ['Welcome to CareerPilot','Start with your résumé. We’ll help you find roles that fit and keep track of where you apply.']
 return messages[(visits-1)%messages.length]
}

export function welcomeDialog(){
 const card=document.createElement('dialog')
 card.className='cp-welcome'
 card.setAttribute('aria-labelledby','welcome-title')
 card.innerHTML=`
  <div class="cp-horizon"><div class="cp-orbit"></div><img src="media/mark.svg" alt=""></div>
  <div class="cp-greeting">
   <div class="cp-eyebrow"></div>
   <h2 id="welcome-title"><span></span><em dir="auto"></em></h2>
   <p></p>
   <button type="button" class="primary" autofocus></button>
  </div>`
 document.body.append(card)
 const button=card.querySelector('button')
 button.onclick=()=>card.close()
 return {
  close(){if(card.open)card.close()},
  show(name,visits,guest=false){
   const [headline,detail]=greeting(visits)
   card.querySelector('.cp-eyebrow').textContent=guest?'Guest workspace':'CareerPilot'
   card.querySelector('span').textContent=headline+','
   card.querySelector('em').textContent=name+'.'
   card.querySelector('p').textContent=detail
   button.textContent=visits?'Continue  →':'Get started  →'
   if(!card.open)card.showModal()
  }
 }
}
