import {matcher,intern,starter,trainee,isSenior} from './engine.mjs'
import {readResume} from './read.mjs'
const $=id=>document.getElementById(id)
const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
const link=(text,url,cls)=>{const el=node('a',text,cls);el.href=url;el.target='_blank';el.rel='noopener noreferrer';return el}
const label=s=>['sql','ai','nlp','qa','api','llm','aws','html','css','sap','etl'].includes(s)?s.toUpperCase():s==='power bi'?'Power BI':s[0].toUpperCase()+s.slice(1)
const fields=['search','city','years','type']
let profile=null,engine,feeds,jobs=[],shown=10,all=false,serial=0,refreshing=false,asof=''
const json=async url=>{const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Cannot load listings');return r.json()}
function render(){
 if(!engine)return
 const filters=Object.fromEntries(fields.map(k=>[k,$(k).value]))
 filters.world=$('world').checked
 const matches=engine.filter(jobs,all?null:profile,filters)
 $('heading').textContent=profile&&!all?'Your matches':'Explore openings'
 $('browse').hidden=!profile
 $('browse').textContent=all?'Show my matches':'Browse all'
 $('count').textContent=matches.length.toLocaleString()+(matches.length===1?' opening':' openings')+(filters.world?' worldwide':' in India')
 $('jobs').replaceChildren()
 for(const {j,shared,role} of matches.slice(0,shown)){
  const article=node('article',''),body=node('div','')
  const meta=[j.company,j.location,j.date&&'Posted '+j.date].filter(Boolean).join(' · ')
  body.append(node('h3',j.title),node('p',meta))
  const exp=j.months==null?'Experience unstated':j.months===0?'0 years':(j.months%12?j.months+'+ months':j.months/12+'+ years')
  const tags=[exp,intern(j)?'Internship':starter(j)?'Entry level':j.level||'',j.training?'Training or mentoring':trainee(j)?'Trainee role':'',...(j.years||[]).map(y=>y+' batch')]
  for(const tag of new Set(tags.filter(Boolean)))body.append(node('span',tag,'tag'))
  for(const skill of shared.slice(0,6))body.append(node('span',label(skill),'tag hit'))
  if(role&&!shared.length)body.append(node('span','Role match · '+role,'tag hit'))
  if(j.note)body.append(node('p',j.note))
  article.append(body,link('View job',j.url,'apply'))
  $('jobs').append(article)
 }
 if(!matches.length)$('jobs').append(node('p','No matches with these filters. Try another city, reset filters or browse all openings.'))
 $('more').hidden=matches.length<=shown
 const role=profile?.roles[0]||filters.search.trim()||profile?.found[0]
 $('external').hidden=!role
 $('links').replaceChildren()
 if(role){
  const q=encodeURIComponent(role+(filters.years==='0'?' fresher':'')),l=encodeURIComponent(filters.city||(!filters.world?'India':''))
  $('links').append(link('LinkedIn','https://www.linkedin.com/jobs/search/?keywords='+q+'&location='+l,'link'),link('Indeed','https://in.indeed.com/jobs?q='+q+'&l='+l,'link'),link('Naukri','https://www.naukri.com/'+encodeURIComponent(role.toLowerCase().replace(/\s+/g,'-'))+'-jobs','link'))
 }
}
function reset(){fields.forEach(k=>$(k).value='');$('world').checked=false;shown=10}
function editor(paste){$('manual').hidden=!paste;$('drop').hidden=paste;$('notice').textContent='';if(paste)$('text').focus()}
function match(text){
 if(!text.trim()||!/[a-z]{2}/i.test(text))throw Error('No readable text. For a scan, paste your résumé text or list your skills.')
 const result=engine.analyze(text.slice(0,120000))
 if(!result.found.length&&!result.roles.length)throw Error('No familiar skills detected. Paste a job title and a few specific tools, such as SQL and Excel.')
 profile=result;all=false;reset()
 $('years').value=profile.years
 $('text').value='';editor(false)
 document.querySelector('.hero').hidden=true
 $('profile').hidden=false
 $('skills').replaceChildren(...(profile.found.length?profile.found:profile.roles).map(s=>node('span',label(s),'tag hit')))
 $('tip').textContent=(profile.years!==''?'Estimated experience: '+profile.years+' years. ':'')+'Adjust your years below. Listings with unstated requirements need a manual check.'
 render()
 window.scrollTo(0,0)
}
async function upload(file){
 if(!file)return
 const token=++serial
 $('choose').disabled=true;$('notice').textContent='Reading your résumé on this device…'
 try{
  const text=await readResume(file)
  if(serial===token){await ready;if(!engine)throw Error('Reload the page and try again.');match(text)}
 }catch(e){
  if(serial===token)$('notice').textContent=/^(Choose|No |Unsupported|Document|Reload)/.test(e.message)?e.message:'Unable to read this file. Try an unlocked, text-based PDF or paste your text.'
 }finally{if(token===serial)$('choose').disabled=false}
}
$('choose').onclick=()=>$('file').click()
$('file').onchange=()=>{upload($('file').files[0]);$('file').value=''}
$('paste').onclick=()=>{serial++;$('choose').disabled=false;editor(true)}
$('cancel').onclick=()=>{$('text').value='';editor(false)}
$('match').onclick=async()=>{await ready;try{if(engine)match($('text').value);else $('notice').textContent='Please reload to reconnect.'}catch(e){$('notice').textContent=e.message}}
$('clear').onclick=()=>{serial++;profile=null;all=false;reset();$('profile').hidden=true;$('skills').replaceChildren();$('tip').textContent='';document.querySelector('.hero').hidden=false;render();$('choose').focus()}
$('privacy').onclick=()=>$('policy').showModal()
$('close').onclick=()=>$('policy').close()
for(const type of ['dragover','dragleave','drop'])$('panel').addEventListener(type,e=>{e.preventDefault();$('panel').classList.toggle('active',type==='dragover');if(type==='drop'){editor(false);$('text').value='';upload(e.dataTransfer.files[0])}})
for(const k of [...fields,'world'])$(k).oninput=()=>{shown=10;render()}
$('reset').onclick=()=>{reset();render()}
$('browse').onclick=()=>{all=!all;shown=10;render()}
$('more').onclick=()=>{shown+=10;render()}
const ready=Promise.all(['rules','feeds','catalog','spotlight'].map(n=>json('./'+n+'.json'))).then(([rules,sources,catalog,extra])=>{
 engine=matcher(rules);feeds=sources
 asof=catalog.asof.slice(0,10)
 const age=(Date.now()-Date.parse(catalog.asof))/86400000
 jobs=age<21?[...(age<10?extra:[]),...catalog.jobs]:[]
 $('sync').textContent=jobs.length?'Employer listings checked '+asof+'. Refresh to check live boards.':'Fetching current listings…'
 render()
 if(age>=1)refresh(false)
}).catch(()=>{$('sync').textContent='Could not load the catalogue. Check your connection and reload.'})
async function refresh(full=true){
 if(refreshing||!engine)return
 refreshing=true;$('refresh').disabled=true
 const boards=Object.keys(feeds).filter(b=>full||/^(s_|l_(cred|fampay|ion|meesho|zeta)|g_(groww|druva|hackerrank|inmobi|slice))/.test(b))
 let ok=0,done=0
 const byUrl=new Map(jobs.map(j=>[j.url,j]))
 async function worker(){
  while(boards.length){
   const board=boards.shift()
   try{
    const items=engine.normalize(board,await json(feeds[board]))
    const active=new Set(items.map(j=>j.url))
    for(const [url,j] of byUrl)if(j.board===board&&!active.has(url))byUrl.delete(url)
    for(const job of items){
     const old=byUrl.get(job.url)
     if(!old||old.title!==job.title)byUrl.set(job.url,job)
    }
    ok++
   }catch{/* Keep the dated catalogue when a board is unreachable. */}
   $('sync').textContent='Checking employer boards… '+(++done)+' of '+(done+boards.length)
  }
 }
 await Promise.all([worker(),worker(),worker()])
 jobs=[...byUrl.values()]
 $('sync').textContent=ok?ok+' of '+done+' boards updated. Other listings checked '+asof+'.':'Live feeds unavailable. '+(jobs.length?'Showing listings checked '+asof+'.':'Try refreshing again later.')
 $('refresh').disabled=false;refreshing=false;render()
}
$('refresh').onclick=()=>refresh(true)
const canvas=$('wave'),ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)')
function paint(t){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||document.hidden)return
 const d=Math.min(devicePixelRatio||1,2)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d)}
 ctx.clearRect(0,0,w,h)
 for(const side of [0,1]){
  ctx.save()
  if(side){ctx.translate(w,0);ctx.scale(-1,1)}
  const grad=ctx.createLinearGradient(0,0,w*.48,0)
  grad.addColorStop(0,side?'#38dfcc88':'#6595ff99');grad.addColorStop(1,'#519ffe00')
  ctx.strokeStyle=grad;ctx.fillStyle=grad;ctx.lineWidth=.65
  for(let n=0;n<30;n++){
   ctx.beginPath()
   for(let i=0;i<=86;i++){
    const u=i/86,x=w*.48*u,v=n/30,a=4.8*u+side*2+t*.00021
    const y=h*(.58+.145*Math.sin(a+v*1.25)+.24*(v-.5)*Math.cos(7*u+side+t*.00025))
    ctx.lineTo(x,y)
    if((n*23+i*37)%83===0)ctx.fillRect(x-1,y-1,2.5,2.5)
   }
   ctx.stroke()
  }
  ctx.restore()
 }
}
let prev=0
function frame(t){if(t-prev>32){paint(t);prev=t}if(!motion.matches)requestAnimationFrame(frame)}
new ResizeObserver(()=>paint(0)).observe(canvas)
motion.onchange=()=>{if(!motion.matches)requestAnimationFrame(frame)}
if(!motion.matches)requestAnimationFrame(frame)
