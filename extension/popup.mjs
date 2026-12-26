import {inspectFields,suggest} from './form.mjs'
const root=document.querySelector('main')
const status=document.getElementById('status')
const node=(type,text)=>{const n=document.createElement(type);n.textContent=text;return n}
const tell=message=>status.textContent=message
function button(label,fn){
  const b=node('button',label)
  b.onclick=async()=>{b.disabled=true;try{await fn()}catch{tell('Page changed or permission unavailable. Reopen the extension on the application form.')}finally{b.disabled=false}}
  root.append(b)
}
const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
const call=async(func,...args)=>{
  const current=await chrome.tabs.get(tab.id)
  if(current.url!==tab.url)throw Error('Page changed')
  const [response]=await chrome.scripting.executeScript({target:{tabId:tab.id},func,args})
  return response.result
}
const approved=()=>document.querySelector('dialog.cp-application[open] #careerpilot-ready')?.textContent||''
async function forget(){
  await chrome.storage.session.remove('packet')
  await chrome.alarms.clear('forget')
}
document.getElementById('clear').onclick=async()=>{await forget();root.replaceChildren();tell('Cleared the session copy. Reopen to scan again.')}
function opt(label){
  const row=node('label',''),check=document.createElement('input')
  check.type='checkbox';row.append(check,document.createTextNode(' '+label));root.append(row)
  return check
}
async function scan(packet){
  const {fields,error}=await call(inspectFields)
  if(error){tell(error);return}
  root.replaceChildren()
  const choices=[],missing=[]
  for(const item of fields){
    const value=suggest(item,packet)
    if(typeof value!=='string'||!value.trim()){
      if(!item.manual)missing.push(item.label)
      continue
    }
    const check=opt(item.label)
    check.parentElement.append(node('small',value))
    choices.push({check,field:{...item,value}})
  }
  const manual=fields.filter(x=>x.manual)
  tell(choices.length+' suggested · '+missing.length+' unanswered · '+manual.length+' manual')
  if(missing.length){
    root.append(node('p','Answer in CareerPilot or directly on this form. '+missing.join(' · ')))
    button('Copy unanswered questions',async()=>{
      await navigator.clipboard.writeText(missing.join('\n'))
      tell('Paste these into Employer questions in CareerPilot. Then prepare and take the updated answers.')
    })
  }
  if(manual.length)root.append(node('p','Check manually · '+manual.map(x=>x.label).join(' · ')))
  if(!choices.length){
    root.append(node('p','Only empty, visible fields in the main page are checked. Handle embedded forms, file uploads and declarations yourself.'))
    return
  }
  const target=new URL(tab.url).hostname
  const confirm=opt('I trust '+target+' and confirm this is the application for '+packet.company+'.')
  root.append(node('p','Fields may be saved immediately by the employer. Review all answers before you submit.'))
  button('Fill selected',async()=>{
    const selected=choices.filter(c=>c.check.checked).map(c=>c.field)
    if(!confirm.checked||!selected.length){tell('Select answers and confirm this application.');return}
    const {packet:current}=await chrome.storage.session.get('packet')
    if(!current||current.id!==packet.id||Date.now()>=current.expires){tell('Session changed or expired. Take your draft again.');return}
    const {results,error}=await call(inspectFields,selected)
    if(error){tell(error);return}
    tell('Filled '+results.length+' of '+selected.length+'. Nothing submitted.')
    root.replaceChildren(node('p','Check all visible fields, fix any remaining answers and submit manually. Reopen the extension for the next page.'))
  })
}
async function start(){
  if(!tab.url?.startsWith('https://')&&!/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//.test(tab.url||'')){
    tell('Open CareerPilot or a secure HTTPS employer page first.');return
  }
  const host=new URL(tab.url).hostname
  document.getElementById('host').textContent=host
  if(await call(()=>Boolean(document.querySelector('dialog.cp-application[open]')))){
    tell('On Fill & track, review and prepare autofill first.')
    button('Take answers',async()=>{
      const raw=await call(approved)
      if(!raw||raw.length>200000){tell('Review and prepare this draft in CareerPilot first.');return}
      const packet=JSON.parse(raw)
      if(packet.version!==1||!packet.fields||!Array.isArray(packet.custom)||!packet.url.startsWith('https://'))throw Error()
      packet.expires=Date.now()+30*60*1000
      packet.id=crypto.randomUUID()
      await chrome.storage.session.set({packet})
      await chrome.alarms.create('forget',{when:packet.expires})
      tell('Ready for '+packet.company+'. Open its application page and select Scan form. Answers expire in 30 minutes.')
    })
    return
  }
  let {packet}=await chrome.storage.session.get('packet')
  if(packet&&packet.expires<=Date.now()){await forget();packet=null}
  if(packet)tell(packet.company+' · '+packet.title+' · Original listing on '+new URL(packet.url).hostname+'.')
  else tell('No active draft. Scan for questions, or take answers from a prepared draft in CareerPilot.')
  root.append(node('p','Check this website before filling. Use only on job forms where assistance is permitted.'))
  button('Scan form',()=>scan(packet))
}
start().catch(()=>tell('Cannot read this page. Open a standard application form and try again.'))
