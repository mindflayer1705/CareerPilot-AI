import {extend,passes,skillsReport,countries,marketLabel,similarJobs} from './pro.mjs?v=world2'
import {dress,followPage,milestone} from './details.mjs?v=afterhours1'
import {createSecrets} from "./secrets.mjs?v=stars1"
import {signature} from './reveal.mjs?v=privacy1'
import {experience} from './experience.mjs'
import {explore} from './fields.mjs'
let browseSeed=Math.floor(Math.random()*2**32)
import {initAccounts} from './accounts.mjs?v=privacy1'
import {openApplication} from './apply.mjs?v=smart1'
import {createBrain} from './brain.mjs?v=orbit4'
import {icons} from './icons.mjs'
import {publicLinks} from './geo.mjs'
import {listing,matcher,partTime,intern,starter,trainee,isSenior} from './engine.mjs?v=world2'
import {readResume} from './read.mjs'
const $=id=>document.getElementById(id)
const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
const link=(text,url,cls)=>{const el=node('a',text,cls);el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el}
const label=s=>['sql','ai','nlp','qa','api','llm','aws','html','css','sap','etl'].includes(s)?s.toUpperCase():s==='power bi'?'Power BI':s[0].toUpperCase()+s.slice(1)
const icon=name=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true')
 svg.innerHTML=icons[name]||'';return svg
}
document.querySelectorAll('[data-icon]').forEach(el=>el.replaceChildren(icon(el.dataset.icon)))
const btn=(title,run,cls='soft',symbol)=>{const el=node('button',title,cls);el.onclick=run;if(symbol)el.prepend(icon(symbol));return el}
const fields=['search','city','years']
const statuses={saved:'Saved',draft:'Draft',applied:'Applied',interview:'Interview',offer:'Offer',rejected:'Rejected'}
const sent=s=>['applied','interview','offer','rejected'].includes(s)
const json=async url=>{const r=await fetch(url,{cache:url.includes('catalog.json')?'no-cache':'default',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Cannot load listings');return r.json()}
let engine,feeds,jobs=[],shown=12,all=false,serial=0,refreshing=false,asof='',type='',tab='',accounts,epoch=0,profile=null,tracker={},answers={},toast,locked=true
const motion=matchMedia('(prefers-reduced-motion: reduce)')
function startVisualization(){
 try{return createBrain($('neural'))}
 catch{
  $('neural').textContent='Visualization unavailable in this browser. You can still search for jobs.'
  return {event(){},progress(){}}
 }
}
const brain=startVisualization()
function message(text){clearTimeout(toast);$('notice').textContent=text;$('notice').hidden=false;toast=setTimeout(()=>$('notice').hidden=true,4200)}
const syncSecrets=createSecrets(message)
function modal(title,...items){$('subject').textContent=title;$('content').replaceChildren(...items);$('modal').showModal()}
function confirmAction(title,info,run){modal(title,node('p',info),btn('Confirm',()=>{$('modal').close();run()},'primary'))}
const page=()=>location.hash==='#dashboard'&&accounts?.isAdmin?'dashboardPage':['tracker','resume','agent'].includes(location.hash.slice(1))?location.hash.slice(1):'jobs'
function route(){
 const where=page()
 const finderReady=$('opening').hidden
 const showHero=where==='jobs'&&finderReady&&!!accounts&&!accounts.user&&!profile
 $('hero').hidden=!showHero
 document.body.classList.toggle('home',showHero)
 $('profile').hidden=!profile
 for(const el of document.querySelectorAll('main>.page'))el.hidden=el.id!==(where==='jobs'?'finder':where)
 for(const a of $('nav').children){if(a.hash==='#'+(where==='dashboardPage'?'dashboard':where))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 followPage()
 $('nav').classList.remove('open');$('menu').setAttribute('aria-expanded','false')
 if(where==='dashboardPage')showMembers()
 else clearMembers()
 if(where==='tracker')drawTracker()
 if(where==='resume')studio()
 if(where==='jobs'&&finderReady)render()
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0);if(!motion.matches)document.querySelector('main>.page:not([hidden])').animate([{opacity:.25,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'})})
$('menu').onclick=()=>$('menu').setAttribute('aria-expanded',String($('nav').classList.toggle('open')))
$('nav').onclick=()=>{$('nav').classList.remove('open');$('menu').setAttribute('aria-expanded','false')}
let slide=0,sceneToken=0
const scenes=[[7,'move.'],[6,'role.'],[10,'path.'],[1,'chapter.']]
async function landscape(index){
 const token=++sceneToken
 index=(index+scenes.length)%scenes.length
 const [photo,word]=scenes[index],img=new Image()
 img.src='./media/'+photo+'.webp'
 try{await img.decode()}catch{return message('This landscape could not load.')}
 if(token!==sceneToken)return
 const layers=document.querySelectorAll('.scene')
 const layer=layers[0].style.opacity==='0'?layers[0]:layers[1]
 for(const l of layers){if(l===layer)l.style.backgroundImage='url("'+img.src+'")';l.style.opacity=l===layer?'1':'0'}
 $('word').textContent=word
 if(!motion.matches)$('word').animate([{opacity:0,transform:'rotate(-9deg) translateY(14px)'},{opacity:1,transform:'none'}],{duration:730,easing:'cubic-bezier(.18,.72,.24,1)'})
 slide=index;[...$('dots').children].forEach((b,i)=>b.classList.toggle('selected',i===index))
}
scenes.forEach((_,i)=>{const b=btn('',()=>landscape(i),i===0?'selected':'');b.setAttribute('aria-label','Landscape '+(i+1));$('dots').append(b)})
$('prev').onclick=()=>landscape(slide-1);$('next').onclick=()=>landscape(slide+1)
const picks=new Map()
let pool=[],clubState='',extrasOnly=false,reportRows=[],clubId=null
const pro=()=>accounts?.user?.pro===true
const batch=()=>pro()?24:12
function setupPro(){
 const id=pro()?accounts.user.id:null
 if(clubId===id)return
 clubId=id;pool=[];reportRows=[];picks.clear();extrasOnly=false;clubState=''
 $('market').replaceChildren()
 $('pro').hidden=!id
 shown=batch()
 if(!id)return
 const [name,,drawing]=passes[accounts.user.theme]
 $('clubName').textContent=name
 $('engraving').innerHTML='<svg viewBox="0 0 190 110">'+drawing+'</svg>'
 const version=epoch
 clubState='Checking additional employers…'
 $('clubCount').textContent=clubState
 json('./pro-catalog.json?v=1').then(data=>{
  if(version!==epoch||clubId!==id)return
  pool=data.jobs.filter(j=>Date.now()-Date.parse(j.lastChecked||data.asof)<21*86400000).flatMap(j=>listing(j)).map(j=>({...j,extraBoard:true}))
  clubState=pool.length?'':'Extra listings need a refresh.'
  render()
 }).catch(()=>{if(version===epoch&&clubId===id){clubState='Extra boards unavailable. Try reloading.';render()}})
}
function updateComparison(){
 $('compareJobs').textContent='Compare · '+picks.size+'/3'
 $('compareJobs').disabled=picks.size<2
}
function comparisonButton(j){
 const button=btn('',()=>{
  if(!pro())return
  if(picks.has(j.url))picks.delete(j.url)
  else if(picks.size<3)picks.set(j.url,j)
  else return message('Remove one comparison pick before adding another.')
  sync();updateComparison()
  if(picks.size===2)message('Compare your picks in the Pro panel.')
 },'pair')
 function sync(){
  const on=picks.has(j.url)
  button.setAttribute('aria-pressed',String(on))
  button.textContent=on?'✓ Selected':'＋ Compare'
 }
 sync()
 return button
}
$('compareJobs').onclick=()=>{
 if(!pro()||picks.size<2)return
 const items=[...picks.values()].map(j=>{
  const box=node('section','','insight')
  const known=j.skills.filter(x=>profile?.found.includes(x))
  const more=j.skills.filter(x=>!known.includes(x))
  box.append(node('strong',j.company+' · '+j.title),node('div',j.location+' · '+(j.months==null?'Experience unstated':j.months+' months minimum')))
  if(known.length)box.append(node('div','On your résumé · '+known.map(label).join(', ')))
  if(more.length)box.append(node('div','Check listing · '+more.slice(0,6).map(label).join(', ')))
  box.append(link('View posting',j.url))
  return box
 })
 const related=similarJobs([...picks.values()],reportRows)
 if(related.length){
  items.push(node('h3','Similar roles in your results'))
  for(const {j,shared} of related){
   const box=node('section','','insight')
   box.append(link(j.title+' · '+j.company,j.url),node('div',j.location+' · Shared terms: '+shared.map(x=>x.replace('skill · ','')).slice(0,4).join(', ')))
   items.push(box)
  }
 }
 modal('Compare roles',...items,btn('Clear picks',()=>{picks.clear();$('modal').close();render()}))
}
$('brief').onclick=()=>{
 if(!pro())return
 const list=skillsReport(reportRows,profile?.found)
 const rows=list.slice(0,8).map(({skill,count,known})=>node('div',label(skill)+' · '+count+' listing'+(count===1?'':'s')+(known?' · On your résumé':''),'insight'))
 modal('Skill report',node('p','Skills mentioned across '+reportRows.length.toLocaleString()+' matching listings. Check each posting for requirements.'),...rows,
 node('p',!rows.length?'Try a broader search for more skill data.':!profile?'Add your résumé to highlight the skills you already have.':'Use a real project to demonstrate a matching skill.'))
}
$('market').onchange=()=>{shown=batch();filterJobs()}
$('onlyPro').onclick=()=>{
 if(!pro())return
 extrasOnly=!extrasOnly
 shown=batch();filterJobs()
}
function updateBadge(){
 setupPro()
 $('badge').textContent=Object.keys(tracker).length;$('badge').hidden=!Object.keys(tracker).length
 document.querySelector('.spec').textContent='PDF, DOCX or TXT · 10 MB · '+(accounts?.user?'Text saved to your account':'Saved in this tab')
 $('admin').hidden=!accounts?.isAdmin
 const person=accounts?.user, theme=signature(person?.theme,person?.presentation)
 syncSecrets(person,theme)
 dress(theme)
 const alias=theme?.alias||person?.name?.split(' ')[0]||'Sign in'
 $('who').textContent=alias
 $('ownerAlias').textContent=accounts?.isAdmin?alias:'Owner'
 $('member').hidden=!person
 $('dashboard').hidden=!accounts?.isAdmin&&!person?.roleError
 $('dashboard').textContent=person?.roleError?'Retry dashboard access':'Member dashboard'
 $('myResume').textContent=profile?'Résumé studio':'Upload résumé'
 $('myPaste').hidden=!!profile
 const title=$('aliasTitle')
 if(theme){
  const secret=btn(alias,()=>{
   const line=$('dispatch')
   const words=['The night shift has begun.','You found my ninth life.','The gate is open.','Next stop, the Grand Line.','Hesitation is defeat.']
   line.textContent=line.textContent===theme.hint?words[person.theme]:theme.hint
   burst(secret)
  },'secret-name')
  title.replaceChildren(secret)
 }else title.textContent=person?alias:''
 $('dispatch').textContent=person?(theme?.hint||'Welcome back'):''
 $('sigil').hidden=!theme
 if(document.body.dataset.theme!==(theme?.id||'')){
  document.body.dataset.theme=theme?.id||''
  $('sigil').innerHTML=theme?.art||''
  $('account').querySelector('i').innerHTML=theme?.art||''
  if(!theme)$('account').querySelector('i').append(icon('user-round'))
 }
 $('account').setAttribute('aria-label',accounts?.user?'My account':$('who').textContent)
}
async function restore(){
 if(!accounts)return
 clubId=undefined;const id=++epoch;serial++;locked=true;profile=null;tracker={};answers={};all=false;tab=''
 for(const dialog of document.querySelectorAll('dialog[open]:not(.cp-account)'))dialog.close()
 for(const box of document.querySelectorAll('.word-help'))box.replaceChildren()
 for(const k of ['master','text','grad','work'])$(k).value=''
 for(const k of ['content','tracked','stats','calendar','companies','skills','traits','compare','target','tip','notice','answerCount'])$(k).replaceChildren()
 brain.event('idle');reset();updateBadge();route()
 try{
  const state=await accounts.load()
  if(id!==epoch)return
  profile=state?.profile||null;tracker=state?.tracker||{};answers=state?.answers||{}
  locked=false;showProfile();route()
 }catch(e){message(e.message+' Reload before editing.')}
}
async function persist(next){
 const id=epoch
 if(locked||!accounts)throw Error('Workspace unavailable. Reload to reconnect.')
 const data={profile,answers,tracker,...next}
 await accounts.save(data)
 if(id!==epoch)throw Error('Account changed')
 profile=data.profile;answers=data.answers;tracker=data.tracker;updateBadge()
}
let pending=Promise.resolve()
function change(fn){
 const id=epoch
 const work=pending.then(async()=>{if(epoch!==id)throw Error('Account changed');await persist(fn())})
 pending=work.catch(e=>{if(id===epoch)message(e.message)})
 return work
}
const safe=fn=>async(...args)=>{try{return await fn(...args)}catch(e){message(e.message)}}
$('account').onclick=()=>accounts?.profile()
$('dashboard').onclick=()=>accounts?.user?.roleError?location.reload():accounts?.admin()
$('replayOwner').onclick=()=>accounts?.replayOwner()
$('shadowMark').innerHTML=signature(2).art
let dashboardRun=0,memberOffset=0
function clearMembers(){
 dashboardRun++
 for(const id of ['ledger','ownerStatus','ownerTotals'])$(id).replaceChildren()
 $('previousMembers').hidden=$('nextMembers').hidden=true
}
async function showMembers(offset=0){
 clearMembers()
 if(!accounts?.isAdmin)return
 const run=dashboardRun
 $('ownerStatus').textContent='Loading members…'
 try{
  const members=await accounts.members(offset)
  if(run!==dashboardRun||!accounts.isAdmin)return
  memberOffset=offset
  const sum=key=>members.reduce((n,m)=>n+Number(m[key]||0),0)
  for(const [label,value] of [['Members',members.length],['Tracked jobs',sum('tracked')],['Applications',sum('submitted')]]){
   const tile=node('div')
   tile.append(node('span',label),node('strong',value))
   $('ownerTotals').append(tile)
  }
  $('ownerStatus').textContent=(offset||members.length===50)?'Totals for page '+(1+offset/50):'Sign-in times are shown in your local time.'
  const table=node('table'),head=table.createTHead().insertRow()
  const labels=['Member email','Joined','Last sign-in','Tracked','Applied']
  for(const label of labels)head.append(node('th',label))
  const body=table.createTBody()
  for(const m of members){
   const row=body.insertRow()
   const values=[m.email,m.joined_at&&new Date(m.joined_at).toLocaleDateString(),m.last_sign_in_at&&new Date(m.last_sign_in_at).toLocaleString(),m.tracked,m.submitted]
   values.forEach((v,i)=>{const cell=row.insertCell();cell.textContent=v??'—';cell.dataset.label=labels[i]})
  }
  $('ledger').append(table)
  $('previousMembers').hidden=!offset
  $('nextMembers').hidden=members.length<50
 }catch(e){if(run===dashboardRun)$('ownerStatus').textContent=e.message+' Click Refresh to retry.'}
}
$('refreshMembers').onclick=()=>showMembers(memberOffset)
$('previousMembers').onclick=()=>showMembers(Math.max(0,memberOffset-50))
$('nextMembers').onclick=()=>showMembers(memberOffset+50)
$('myResume').onclick=()=>{if(profile)location.hash='resume';else $('choose').click()}
$('myPaste').onclick=()=>$('paste').click()
$('sigil').onclick=()=>accounts?.profile()
document.addEventListener('careerpilot:account-permissions',()=>{updateBadge();route()})
// A slow account check must not block public job search.
function showFinder(){
 if($('opening').hidden)return
 $('opening').hidden=true
 if(page()==='jobs')route()
}
const openingTimer=setTimeout(showFinder,3000)
const session=initAccounts({onChange:restore})
 .then(a=>{accounts=a;accounts.greet();return restore()})
 .catch(()=>message('Could not start account storage. Please reload.'))
 .finally(()=>{clearTimeout(openingTimer);showFinder()})
function showProfile(){
 if(profile && profile.years==='' && !profile.experienceSource)Object.assign(profile,experience(profile.text||''))
 updateBadge();$('years').value=profile?.years??''
 if(!profile)return
 $('skills').replaceChildren(...[...profile.found,...profile.roles].map(s=>node('span',label(s),'tag hit')))
 $('tip').textContent=(profile.years===0?'Fresher focus · Entry-level jobs, internships and training first. Check unstated requirements.':profile.years!==''?'Matching up to '+profile.years+' years of experience.':'All experience levels.')+' Edit years below or save a preference in Résumé studio.'
}
function reset(){
 $('market').value=''
 extrasOnly=false
 $('order').value='rank'
 fields.forEach(k=>$(k).value='');for(const k of ['world','fresh','unsent'])$(k).checked=false
 type='';shown=batch();for(const b of $('types').children)b.classList.toggle('selected',!b.dataset.type)
}
async function record(job,patch,reuse){
 const before=tracker[job.url]?.status
 await change(()=>{
  const next={...tracker}
  if(!patch)delete next[job.url]
  else next[job.url]={job,...next[job.url],...patch,updatedAt:new Date().toISOString()}
  return {tracker:next,...(reuse?{answers:reuse}:{})}
 })
 brain.event(patch?.status==='applied'?'applied':'saved',job.company+' · '+(patch?statuses[tracker[job.url].status]:'Removed'))
 if(page()==='tracker')drawTracker();else render()
 if(patch?.status&&patch.status!==before)milestone(patch.status)
}
// Attach each burst to the current control so it follows scrolling and layout changes.
function burst(button){
 const theme=signature(accounts?.user?.theme,accounts?.user?.presentation)
 if(!theme||motion.matches||!button||button.hidden)return
 button.querySelectorAll('.member-spark').forEach(el=>el.remove())
 const up=button.getBoundingClientRect().top>80?-1:1
 for(const [x,y] of [[-39,32],[-17,56],[12,49],[29,23]]){
  const spark=node('span','','member-spark')
  spark.setAttribute('aria-hidden','true')
  spark.innerHTML=theme.art
  button.append(spark)
  const flight=spark.animate([
   {transform:'scale(.2)',opacity:0},
   {opacity:1,offset:.22},
   {transform:'translate('+x+'px,'+up*y+'px) rotate('+x+'deg)',opacity:0}
  ],{duration:900,fill:'both',easing:'ease-out'})
  flight.onfinish=flight.oncancel=()=>spark.remove()
 }
}
const apply=safe(async j=>{
 const id=epoch,entry=tracker[j.url]
 brain.event('draft',j.company+' · '+j.title)
 await openApplication({spelling,language:engine,job:j,profile:profile||{},answers,draft:entry?.draft,status:sent(entry?.status)?'applied':'draft',onSave:async({answers,draft,status})=>{
  if(id!==epoch)throw Error('Account changed')
  const prev=tracker[j.url]?.status
  await record(j,{draft,status:sent(prev)&&status==='applied'?prev:status},answers)
 }})
})
function card(j,shared=[],role='',tracking=false){
 const entry=tracker[j.url],box=node('article','','card'),top=node('div','','jobtop'),co=node('div',j.company,'company')
 co.prepend(node('span',j.company.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase(),'logo'))
 const save=btn('',safe(async()=>{
  if(entry&&entry.status!=='saved'&&!tracking){location.hash='tracker';return}
  if(tracking)return confirmAction('Remove this application?','This also deletes its saved draft and interview details.',safe(()=>record(j,null)))
  await record(j,entry?null:{status:'saved'})
  // Saving re-renders the results and replaces the clicked bookmark.
  if(!entry&&page()==='jobs')burst([...$('results').querySelectorAll('.saved')].find(b=>b.dataset.job===j.url))
  message(entry?'Removed from saved jobs':'Saved to Applications')
 }),'iconbtn'+(entry?' saved':''),tracking?'trash-2':entry?'bookmark-check':'bookmark')
 if(!tracking)save.dataset.job=j.url
 save.title=tracking?'Remove from tracker':!entry?'Save job':entry.status==='saved'?'Unsave job':'Show in Applications'
 save.setAttribute('aria-label',save.title+' · '+j.company);top.append(co,save)
 const city=node('p',j.location,'meta');city.prepend(icon('map-pin'))
 const tags=node('div','','tags'),exp=j.months==null?'Experience unstated':j.months===0?'0 years':(j.months%12?j.months+'+ months':j.months/12+'+ years')
 for(const t of new Set([exp,partTime(j)?'Part-time':'',intern(j)?'Internship':starter(j)?'Entry level':j.level,j.training?'Training or mentoring':trainee(j)?'Trainee role':'',...(j.years||[]).map(y=>y+' batch')].filter(Boolean)))tags.append(node('span',t,'tag'))
 for(const t of shared.slice(0,5))tags.append(node('span',label(t),'tag hit'))
 if(role&&!shared.length)tags.append(node('span','Role match · '+role,'tag hit'))
 box.append(top,node('h3',j.title),city,tags)
 if(j.lastChecked)box.append(node('p','Cached · last checked '+j.lastChecked.slice(0,10),'note'))
 if(j.note)box.append(node('p',j.note,'note'))
 box.append(node('span',[j.date?'Posted '+j.date:'Posting date unavailable',entry&&statuses[entry.status]].filter(Boolean).join(' · '),'mini'))
 if(tracking){
  const sel=node('select','');sel.setAttribute('aria-label','Status at '+j.company)
  for(const [value,name] of Object.entries(statuses))sel.add(new Option(name,value))
  sel.value=entry.status;sel.onchange=safe(()=>record(j,{status:sel.value}));box.append(sel)
  if(entry.status==='interview'){
   const lab=node('label','Interview time (local)'),time=node('input','');time.type='datetime-local';time.value=entry.time||''
   time.onchange=safe(()=>record(j,{time:time.value}));lab.append(time);box.append(lab)
  }
 }
 const foot=node('div','','jobfoot'),view=link('View job',j.url,'textbtn')
 view.append(icon('arrow-up-right'))
 foot.append(view,btn(entry?.draft?'Review draft':'Prepare application',()=>apply(j)))
 box.append(foot);return box
}
function filterJobs(){
 clearTimeout(filterTimer)
 const count=render()
 if(count!==undefined)brain.event('match',count.toLocaleString()+' results after filtering.')
}
function filterSummary(){
 const box=$('summary')
 box.replaceChildren()
 for(const [id,title] of [['search','Search'],['city','Location'],['years','Years'],['world','Overseas included'],['fresh','Last 7 days'],['unsent','Unsent only']]){
  const field=$(id),check=field.type==='checkbox'
  if(check?!field.checked:!field.value.trim())continue
  const text=check?title:title+' · '+field.value.trim()
  const clear=btn(text+'  ×',()=>{
   if(check)field.checked=false
   else field.value=''
   shown=batch();filterJobs();$('filters').focus()
  },'filter-pill')
  clear.setAttribute('aria-label','Remove '+text)
  box.append(clear)
 }
 box.hidden=!box.childElementCount&&!type
 if(!box.hidden)box.append(btn('Clear all',()=>{reset();filterJobs();$('search').focus()},'filter-clear'))
 for(const b of $('types').children)b.setAttribute('aria-pressed',String(b.dataset.type===type))
}
function render(){
 if(!engine)return
 const f=Object.fromEntries(fields.map(k=>[k,$(k).value]))
 f.world=$('world').checked;f.type=type
 const source=pro()?extend(jobs,pool):jobs
 const query=f.query=engine.interpret(source,f)
 if(query.directed)$('market').value=''
 const destination=query.city||($('market').value?marketLabel($('market').value).split(' ').slice(1).join(' '):'')
 const meaning=$('meaning')
 meaning.hidden=!f.search.trim()&&!f.city.trim()
 meaning.textContent=[query.description&&'Searching for '+query.description,...query.corrections,query.directed&&!f.world&&'Your location overrides the India default'].filter(Boolean).join('   ·   ')
 const visibleJobs=p=>engine.filter(source,p,f).filter(({j})=>(!$('fresh').checked||Date.parse(j.date)>=Date.now()-604800000)&&(!$('unsent').checked||!sent(tracker[j.url]?.status)))
 let matches=visibleJobs(all?null:profile)
 if(pro()){
  const market=$('market')
  market.hidden=!f.world||query.directed
  if(f.world){
   const selected=market.value
   const regionCodes=new Set()
   for(const job of source)for(const code of countries(job))regionCodes.add(code)
   const opts=[...regionCodes].sort().map(code=>new Option(marketLabel(code),code))
   market.replaceChildren(new Option('All countries',''),...opts)
   if(regionCodes.has(selected)){
    market.value=selected
    matches=matches.filter(({j})=>countries(j).has(selected))
   }
  }else market.value=''
  const extra=matches.filter(row=>row.j.extraBoard)
  $('clubCount').textContent=clubState||extra.length.toLocaleString()+' additional matches from '+new Set(extra.map(r=>r.j.board)).size+' extra employers · '+(market.value?marketLabel(market.value):query.city||(f.world?'Worldwide':'India'))
  $('onlyPro').textContent=extrasOnly?'Show all matches':passes[accounts.user.theme][1]
  $('onlyPro').title='Show only additional employers'
  $('onlyPro').setAttribute('aria-pressed',String(extrasOnly))
  $('onlyPro').disabled=!extrasOnly&&!extra.length
  if(extrasOnly)matches=extra
  reportRows=matches
  updateComparison()
 }
 const mixed=(!profile||all)&&!f.search.trim()&&!f.city.trim()&&f.years===''&&!type&&$('order').value==='rank'&&!$('fresh').checked&&!$('unsent').checked
 if(mixed)matches=explore(matches,browseSeed)
 $('shuffle').hidden=!mixed
 $('order').options[0].textContent=mixed?'Mixed fields':'Best match'
 if($('order').value==='recent')matches.sort((a,b)=>(b.j.date||'').localeCompare(a.j.date||''))
 if($('order').value==='experience')matches.sort((a,b)=>(a.j.months??Infinity)-(b.j.months??Infinity))
 filterSummary()
 $('heading').textContent=profile&&!all&&query.years!==''&&Number(query.years)===0&&!type?'Fresher matches':query.explicitRole?'Search results':profile&&!all?'Your matches':'Explore jobs'
 $('browse').hidden=!profile;$('browse').textContent=all?'Show my matches':'Browse all'
 $('count').textContent=matches.length.toLocaleString()+(destination?' · '+destination:f.world?' worldwide':' in India')
 $('results').replaceChildren(...matches.slice(0,shown).map(({j,shared,role,related})=>{
  const item=card(j,shared,role)
  if(pro()){
   if(j.extraBoard)item.querySelector('.tags').prepend(node('span','✦ Pro board','tag hit'))
   item.querySelector('.jobfoot').before(comparisonButton(j))
  }
  if(query.years!==''&&Number(query.years)===0&&j.months==null)item.querySelector('.tags').append(node('span','Verify eligibility','tag'))
  if(related)item.querySelector('.tags').append(node('span','Related role','tag hit'))
  return item
 }))
 if(!matches.length){
  const empty=node('div','','blank')
  const other=profile&&!all&&!extrasOnly&&!$('market').value?visibleJobs(null).length:0
  empty.append(node('p',other?'No résumé matches. More jobs fit your search and filters.':'No jobs match these filters. Try another role or city.'))
  if($('market').value)empty.append(btn('All countries',()=>{$('market').value='';filterJobs()}))
  if(extrasOnly)empty.append(btn('Include standard boards',()=>$('onlyPro').click()))
  else if(other)empty.append(btn('See '+other+' outside my résumé matches',()=>$('browse').click()))
  if(!destination||other||extrasOnly||$('market').value)$('results').append(empty)
 }
 $('more').hidden=matches.length<=shown
 $('more').textContent='Show '+Math.min(batch(),Math.max(0,matches.length-shown))+' more · '+Math.min(shown,matches.length)+' of '+matches.length
 const role=query.role||(!query.partTime&&!type&&(profile?.roles[0]||profile?.found[0]))||''
 const zero=query.years!==''&&Number(query.years)===0
 const focus=type==='intern'?'internship':type==='train'?'trainee':type==='zero'||type==='starter'?'entry level':''
 const phrase=[role,focus].filter(Boolean).join(' ')
 const code=query.country||$('market').value||(!f.world&&!query.directed?'IN':'')
 $('external').hidden=!phrase&&!destination&&!query.partTime
 $('links').replaceChildren()
 if(!$('external').hidden){
  const q=encodeURIComponent(phrase)
  if(/\b(art|artist|illustrator|design|designer|animation|animator)\b/i.test(role)){
   $('links').append(link('Behance','https://www.behance.net/joblist?search='+q,'soft'),link('ArtStation','https://www.artstation.com/jobs?query='+q,'soft'))
  }
  for(const [name,url] of publicLinks(phrase,destination||(!f.world?'India':''),code,zero,query.partTime))$('links').append(link(name,url,'soft'))
 }
 const nearby=$('nearby')
 nearby.replaceChildren()
 nearby.hidden=true
 if(destination&&matches.length<6&&!extrasOnly){
  const text=!matches.length?'No exact matches in the current listings.':matches.every(r=>r.related)?'Related roles only. No exact match for these filters.':'Few matches in this location.'
  const picks=node('div','','actions')
  picks.style.flexWrap='wrap'
  const options=[['Part-time','part'],['Internships','intern'],['Entry level','starter']]
  if(/cloud|devops|aws|azure/i.test(role))options.unshift(['IT & software internships','intern','software or IT or infrastructure or devops'])
  const places={...f,city:f.city||query.city,years:query.years,query:null,world:f.world||query.directed}
  for(const [title,kind,term=''] of options){
   if(!term&&!role&&type===kind)continue
   const count=engine.filter(source,null,{...places,type:kind,search:term}).filter(({j})=>(!$('market').value||countries(j).has($('market').value))&&(!$('fresh').checked||Date.parse(j.date)>=Date.now()-604800000)&&(!$('unsent').checked||!sent(tracker[j.url]?.status))).length
   if(!count)continue
   picks.append(btn(title+' · '+count,()=>{
    $('city').value=f.city||query.city
    $('search').value=term
    $('years').value=query.years
    $('types').querySelector('[data-type="'+kind+'"]').click()
   }))
  }
  nearby.hidden=false
  nearby.append(node('strong',text))
  if(picks.childElementCount)nearby.append(node('p','Other searches in '+destination+' with the same experience limit. These replace the role and job type.'),picks)
  nearby.append(btn('Check other job boards',()=>$('external').scrollIntoView({block:'center'}),'textbtn'))
 }
 return matches.length
}
$('shuffle').onclick=()=>{browseSeed=Math.floor(Math.random()*2**32);shown=batch();render();burst($('shuffle'))}
$('order').onchange=()=>{shown=batch();render()}
let filterTimer
for(const k of [...fields,'world','fresh','unsent'])$(k).oninput=()=>{shown=batch();clearTimeout(filterTimer);filterTimer=setTimeout(filterJobs,180)}
$('filters').onclick=()=>{$('extra').hidden=!$('extra').hidden;$('filters').setAttribute('aria-expanded',String(!$('extra').hidden))}
$('types').onclick=e=>{if(!e.target.matches('button'))return;type=e.target.dataset.type;shown=batch();for(const b of $('types').children)b.classList.toggle('selected',b.dataset.type===type);filterJobs()}
$('reset').onclick=()=>{reset();filterJobs()}
$('browse').onclick=()=>{all=!all;shown=batch();filterJobs()}
$('more').onclick=()=>{shown+=batch();render()}
function download(name,text,mime='text/plain'){
 const url=URL.createObjectURL(new Blob([text],{type:mime})),a=node('a','');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function drawTracker(){
 const list=Object.values(tracker).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
 $('storage').textContent=accounts?.user?'Your account keeps your tracker and drafts in sync.':'Guest mode saves changes only in this tab. Export your tracker before closing.'
 const total=list.filter(e=>sent(e.status)).length
 $('stats').replaceChildren(...[['Unsent',list.length-total],['Sent',total],['Interviews',list.filter(e=>e.status==='interview').length],['Offers',list.filter(e=>e.status==='offer').length]].map(([name,count])=>{const item=node('div','','metric');item.append(node('span',name),node('strong',count));return item}))
 $('statusTabs').replaceChildren(...Object.entries({'':'All',...statuses}).map(([v,name])=>btn(name,()=>{tab=v;drawTracker()},tab===v?'selected':'')))
 const visible=list.filter(e=>!tab||e.status===tab)
 $('tracked').replaceChildren(...visible.map(e=>card(e.job,[],'',true)))
 if(!visible.length)$('tracked').append(node('p','No applications here yet. Save a job or prepare a draft in Find jobs.','blank'))
 for(const [id,label] of [['calendar','Interview calendar'],['companies','Company directory']])$(id).replaceChildren()
 const meetings=list.filter(e=>e.status==='interview'&&e.time).sort((a,b)=>a.time.localeCompare(b.time))
 for(const e of meetings)$('calendar').append(node('div',e.job.company+' · '+new Date(e.time).toLocaleString(),'line'))
 if(!meetings.length)$('calendar').append(node('p','Change a job’s status to Interview to add a date.'))
 for(const name of new Set(list.map(e=>e.job.company))){
  const row=btn(name+' · '+list.filter(x=>x.job.company===name).length,()=>{$('search').value=name;all=true;location.hash='jobs'},'textbtn')
  $('companies').append(row)
 }
 if(!list.length)$('companies').append(node('p','Your tracked employers will appear here.'))
 $('export').disabled=!list.length
}
$('export').onclick=()=>{
 const rows=[['Company','Title','Status','Application URL','Interview time','Last updated'],...Object.values(tracker).map(e=>[e.job.company,e.job.title,e.status,e.job.url,e.time||'',e.updatedAt])]
 download('careerpilot.csv',rows.map(r=>r.map(v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
}
function spelling(field){
 let box=document.createElement('div')
 box.className='word-help'
 field.after(box)
 let timer
 function update(){
  box.replaceChildren()
  if(!engine)return
  for(const [word,fix] of engine.suggestions(field.value)){
   box.append(btn(word+' → '+fix,()=>{
    field.value=field.value.replace(new RegExp('\\b'+word+'\\b','i'),()=>fix)
    field.dispatchEvent(new Event('input',{bubbles:true}))
    update()
   },'filter-pill'))
  }
  if(box.childElementCount)box.prepend(node('span','Review spelling · Select to replace one occurrence.'))
 }
 field.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(update,350)})
 return update
}
const updateMaster=spelling($('master')),updatePaste=spelling($('text'))
function studio(){
 $('master').value=profile?.text||'';$('grad').value=profile?.year||'';$('work').value=profile?.years??''
 updateMaster()
 $('traits').replaceChildren(...(profile?.found||[]).map(s=>node('span',label(s),'tag hit')))
 $('answerCount').textContent=(Object.keys(answers.fields||{}).length+(answers.custom?.length||0))+' approved answers. Clearing these keeps existing drafts.'
 $('target').replaceChildren(new Option('Select a tracked role',''),...Object.values(tracker).map(({job:j})=>new Option(j.company+' · '+j.title,j.url)))
 $('compare').replaceChildren()
}
$('target').onchange=()=>{
 const j=tracker[$('target').value]?.job,out=$('compare');out.replaceChildren()
 if(!j)return
 if(!profile)return out.append(node('p','Add your master résumé first.'))
 const shared=profile.found.filter(s=>j.skills.includes(s)),missing=j.skills.filter(s=>!shared.includes(s))
 const lines=profile.text.split('\n')
 const bullets=lines.map((x,i)=>/^[•*-]\s+/.test(x)?i:-1).filter(i=>i>=0)
 const weight=x=>shared.filter(s=>x.toLowerCase().includes(s)).length
 for(let start=0;start<bullets.length;){
  let end=start+1
  while(bullets[end]===bullets[end-1]+1)end++
  const block=bullets.slice(start,end),sorted=block.map(i=>lines[i]).sort((a,b)=>weight(b)-weight(a))
  block.forEach((n,i)=>lines[n]=sorted[i]);start=end
 }
 const tailored=lines.join('\n')
 const area=node('textarea','');area.rows=12;area.value=tailored;area.readOnly=true;area.setAttribute('aria-label','Tailored résumé')
 out.append(node('p','Shared skills · '+(shared.map(label).join(', ')||'None identified')),node('p','Check against the listing · '+(missing.map(label).join(', ')||'No additional keywords detected')),node('p',tailored===profile.text?'No adjacent bullets benefit from reordering. Your wording is unchanged.':'Relevant bullet points moved up within their groups. Your wording is unchanged.'),area,btn('Download résumé',()=>download(j.company+'-resume.txt',tailored),'primary','download'))
}
$('updateYears').onclick=safe(async()=>{
 if(!profile)return message('Add a résumé first.')
 if(!$('grad').reportValidity()||!$('work').reportValidity())return
 await change(()=>({profile:{...profile,experienceSource:'manual',year:Number($('grad').value)||null,years:$('work').value===''?'':Number($('work').value)}}));showProfile();message('Profile updated.')
})
$('forget').onclick=()=>confirmAction('Clear reusable answers?','Existing job-specific drafts will remain.',safe(async()=>{await change(()=>({answers:{}}));studio()}))
$('clear').onclick=$('erase').onclick=()=>confirmAction('Clear your résumé?','Your tracked jobs, saved answers and drafts will remain.',safe(async()=>{
 await change(()=>({profile:null}));reset();brain.event('idle');route()
}))
const tips=['Lead with what you built and the difference it made.','A clear project example can show how you use a skill.','Choose a specific result you can explain in an interview.','Read the eligibility section before spending time on a cover letter.']
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function analyze(file,input){
 if(file?.size>10485760)return message('Choose a résumé under 10 MB.')
 await session
 if(locked)return message('Your workspace is still loading. Please try again.')
 const token=++serial
 const active=()=>token===serial
 $('stage').textContent='Reading your résumé'
 let i=Math.floor(Math.random()*tips.length)
 $('quote').textContent=tips[i];$('progress').showModal()
 const interval=setInterval(()=>{$('quote').textContent=tips[++i%tips.length]},3500)
 brain.event('read','Reading résumé text on your device.')
 try{
  const [text]=await Promise.all([file?readResume(file):input,ready,wait(motion.matches?0:340)])
  if(!active())return
  if(!engine)throw Error('Cannot load the matcher. Please reload.')
  if(!text.trim()||!/[a-z]{2}/i.test(text))throw Error('No readable text. For scanned PDFs, use Paste text.')
  if(text.length>120000)throw Error('Please reduce your résumé to 120,000 characters.')
  const result=engine.analyze(text)
  if(!result.found.length&&!result.roles.length&&engine.suggestions(text).length){
   $('text').value=text;updatePaste();$('progress').close();$('editor').showModal()
   brain.event('error','Review spelling before matching.');return
  }
  if(!result.found.length&&!result.roles.length)throw Error('No familiar skills found. Paste text with a role or specific skills.')
  $('stage').textContent='Matching your skills'
  brain.event('skills',result.found.length+' skills identified.')
  if(!motion.matches)await wait(430)
  if(!active())return
  await change(()=>({profile:{...result,text}}))
  if(!active())return
  reset();all=false;showProfile();$('text').value=''
  if(page()!=='jobs')location.hash='jobs'
  route();window.scrollTo(0,0)
  brain.event('match',$('count').textContent+' under your current filters.')
 }catch(e){
  if(active()){brain.event('error','Résumé processing paused.');message(/^(No |Choose|Cannot|Please|Workspace|Another|Browser|Account)/.test(e.message)?e.message:'Unable to read or save the résumé. Try a text-based PDF or paste your text.')}
 }finally{clearInterval(interval);if(active())$('progress').close()}
}
$('choose').onclick=$('replace').onclick=()=>$('file').click()
$('file').onchange=()=>{const file=$('file').files[0];$('file').value='';if(file)analyze(file)}
$('paste').onclick=()=>{updatePaste();$('editor').showModal()}
$('match').onclick=()=>{const text=$('text').value;$('editor').close();analyze(null,text)}
$('update').onclick=()=>analyze(null,$('master').value)
$('cancel').onclick=$('progress').oncancel=()=>{serial++;$('progress').close();brain.event('idle')}
for(const type of ['dragover','dragleave','drop'])window.addEventListener(type,e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault();$('dropping').hidden=type!=='dragover'
 if(type==='drop'&&!document.querySelector('dialog[open]')&&e.dataTransfer.files[0])analyze(e.dataTransfer.files[0])
})
$('privacy').onclick=()=>modal('Privacy & data',node('p','Guest résumés, answers and applications stay in this tab’s session storage. Closing the tab normally clears them. Signed-in workspaces save extracted text, answers and drafts in the account database. The original file is read locally.'),node('p','Account administrators can see member emails and activity totals. Job boards receive network requests for public postings. Applying or using external search links shares information with the destination you choose.'),node('p','Verify requirements and answers before submitting. Never pay a recruiting fee.'),btn('Clear workspace',()=>confirmAction('Clear workspace?','Delete your résumé, answers and all application records in this workspace.',safe(async()=>{await change(()=>({profile:null,tracker:{},answers:{}}));if(!accounts.user)try{sessionStorage.removeItem('cp.guest.hello')}catch{};await restore();message('Workspace cleared.')}))))
const ready=Promise.all(['rules','feeds','catalog','spotlight'].map(n=>json('./'+n+'.json?v=flow1'))).then(([rules,sources,catalog,extra])=>{
 engine=matcher(rules);feeds=sources
 asof=catalog.asof.slice(0,10)
 const age=(Date.now()-Date.parse(catalog.asof))/86400000
 jobs=age<21?[...extra.filter(j=>j.date&&Date.now()-Date.parse(j.date)<21*86400000),...catalog.jobs].flatMap(j=>listing(j)):[]
 $('sync').textContent=jobs.length?'Employer listings checked '+asof+'. Refresh to check live boards.':'Fetching current listings…'
 if($('opening').hidden)render()
 if(age>=1)refresh(age>=21)
}).catch(()=>{$('sync').textContent='Could not load the catalogue. Check your connection and reload.'})
Promise.all([ready,session]).then(()=>{
 const params=new URLSearchParams(location.search)
 if(!engine||page()!=='jobs'||!params.has('where'))return
 $('city').value=params.get('where').slice(0,120)
 $('search').value=(params.get('role')||'').slice(0,220)
 const years=params.get('years')
 if(years!==null&&/^\d{1,2}(?:\.5)?$/.test(years)&&Number(years)<=60)$('years').value=years
 const filter=[...$('types').children].find(b=>b.dataset.type===params.get('type'))
 if(filter)filter.click()
 else filterJobs()
 $('opps').scrollIntoView({block:'start'})
})
async function refresh(full=true){
 if(refreshing||!engine)return
 refreshing=true;$('refresh').disabled=$('run').disabled=true;brain.event('search','Checking public job boards.')
 const boards=Object.keys(feeds).filter(b=>full||/^(s_|l_(cred|fampay|ion|meesho|zeta)|g_(groww|druva|hackerrank|inmobi|slice))/.test(b))
 let ok=0,done=0,total=boards.length
 brain.progress(0,0,total)
 $('watch').textContent='Watch refresh ↗'
 document.body.classList.add('checking')
 const byUrl=new Map(jobs.map(j=>[j.url,j]))
 async function worker(){
  while(boards.length){
   const board=boards.shift()
   const employer=board.slice(2).replace(/[-_]/g,' ').replace(/^./,s=>s.toUpperCase())
   let count=null
   try{
    const items=engine.normalize(board,await json(feeds[board])).flatMap(j=>listing(j))
    const active=new Set(items.map(j=>j.url))
    for(const [url,j] of byUrl)if(j.board===board&&!active.has(url))byUrl.delete(url)
    for(const job of items){
     const old=byUrl.get(job.url)
     if(!old||old.title!==job.title)byUrl.set(job.url,job)
     else byUrl.set(job.url,{...old,lastChecked:null,location:job.location,india:job.india,date:job.date||old.date})
    }
    count=items.length;ok++
   }catch{/* Keep the dated catalogue when a board is unreachable. */}
   done++
   brain.progress(done,ok,total)
   brain.event(count===null?'miss':'board',employer+' · '+(count===null?'Could not update':count.toLocaleString()+' listings returned'))
   $('sync').textContent='Checking employer boards… '+done+' of '+total
  }
 }
 await Promise.all([worker(),worker(),worker()])
 jobs=[...byUrl.values()]
 $('sync').textContent=ok?ok+' of '+done+' boards updated. Other listings checked '+asof+'.':'Live feeds unavailable. '+(jobs.length?'Showing listings checked '+asof+'.':'Try refreshing again later.')
 $('watch').textContent='View live activity ↗'
 document.body.classList.remove('checking')
 $('refresh').disabled=$('run').disabled=false;refreshing=false
 const results=render()
 brain.event(ok?'match':'error',ok?results.toLocaleString()+' results with current filters · '+ok+' of '+done+' boards updated.':$('sync').textContent)
}
$('refresh').onclick=()=>refresh(true)
$('run').onclick=()=>refresh(true)
route()
