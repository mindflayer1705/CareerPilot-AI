// Executed in Chrome's isolated world. Return field names only, never current field values.
export function inspectFields(selected=[]) {
  const visible=e=>e.getClientRects().length>0&&!e.closest('[hidden],[inert],[aria-hidden="true"]')&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).opacity!=='0'
  if([...document.querySelectorAll('input[type=password]')].some(visible))return {error:'Finish signing in before scanning the application.'}
  const fields=[],results=[]
  for(const [index,e] of [...document.querySelectorAll('input,textarea,select')].entries()){
    if(e.disabled||e.readOnly||!visible(e))continue
    const type=e.type
    const labelled=[...(e.labels||[])].map(l=>l.innerText||l.textContent).join(' ')
    const aria=(e.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)?.textContent).filter(Boolean).join(' ')
    const label=(aria||e.getAttribute('aria-label')||labelled||e.placeholder||e.autocomplete||e.name||'').replace(/\s+/g,' ').trim().slice(0,240)
    const supported=['text','email','tel','number','url','textarea','select-one'].includes(type)
    const blocked=/password|passcode|secret|\botp\b|one.time|captcha|security|national id|passport|aadhaar|pan card|social security|\bssn\b|birth|religion|ethnic|race\b|gender|disabilit|veteran|orientation|medical|health|visa|immigration|citizen|sponsor|authori[zs]|consent|attest|certif|agree|signature|declaration|criminal|salary|compensation|credit.card|bank.account|\bcc[-_]|tax.id/i.test([label,e.name,e.id,e.autocomplete].join(' '))
    if(!label||blocked||!supported||e.getAttribute('role')==='combobox'&&type!=='select-one'){
      fields.push({index,manual:true,label:blocked?'Sensitive field or declaration':label||'Unlabeled field'})
      continue
    }
    if(e.value.trim())continue
    fields.push({index,type,label,required:e.required||e.getAttribute('aria-required')==='true'})
    const choice=selected.find(x=>x.index===index&&x.type===type&&x.label===label)
    if(!choice||typeof choice.value!=='string'||!choice.value.trim())continue
    let value=choice.value
    if(type==='select-one'){
      const options=[...e.options].filter(o=>!o.disabled&&o.text.trim().toLowerCase()===value.toLowerCase())
      if(options.length!==1)continue
      value=options[0].value
    }
    if(e.maxLength>=0&&value.length>e.maxLength||type!=='textarea'&&/[\n\r]/.test(value))continue
    const proto=type==='textarea'?HTMLTextAreaElement.prototype:type==='select-one'?HTMLSelectElement.prototype:HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto,'value').set.call(e,value)
    if(!e.validity.valid||e.value!==value){Object.getOwnPropertyDescriptor(proto,'value').set.call(e,'');continue}
    for(const event of ['input','change'])e.dispatchEvent(new Event(event,{bubbles:true}))
    if(e.isConnected&&e.value===value)results.push(index)
  }
  return {fields,results}
}
const patterns={
  first:/^(?:first|given) name$/,last:/^(?:last|family) name$|^surname$/,full:/^(?:full name|name|your name|applicant name)$/,
  email:/^(?:e ?mail|contact email)(?: address)?$/,phone:/^(?:phone|mobile|telephone|tel|contact number)(?: number)?$/,
  linkedin:/^linkedin(?: profile)?(?: url| link)?$/,github:/^github(?: profile)?(?: url| link)?$/,portfolio:/^(?:portfolio|personal website|website)(?: url| link)?$/,
  city:/^(?:current )?city$/,about:/^(?:tell (?:us|me) (?:a (?:little|bit) )?about yourself|about (?:you|yourself)|personal summary)$/,
  why:/^why (?:are you interested in (?:this|the) (?:role|job|position)|this (?:job|role|position)|do you want to (?:join us|work here))$/,
  cover:/^cover (?:letter|note)$/
}
const key=s=>s.toLowerCase().replace(/[?*.:]+$/g,'').trim().replace(/\s+/g,' ')
export function suggest(field,packet){
  if(!packet||field.manual)return ''
  const normalized=key(field.label)
  const custom=packet.custom.find(q=>key(q.question)===normalized)
  if(custom)return custom.value
  const alias=Object.keys(patterns).find(k=>patterns[k].test(normalized.replace(/[-_]/g,' ')))
  return alias?packet.fields[alias]||'':''
}
