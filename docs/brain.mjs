// These layers illustrate browser operations. They are not model weights.
const layers = ['Sources','Résumé','Skills','Matches','Drafts','Tracker']
const descriptions = [
 'Checks public employer boards and keeps cached listings when a source is unavailable.',
 'Reads the text of a PDF, DOCX or TXT file in this browser.',
 'Looks for known skills, target roles and experience in the extracted text.',
 'Ranks roles using skill overlap, location, experience and your filters.',
 'Opens a job-specific workspace for writing and reviewing answers.',
 'Records jobs and application status changes that you choose to save.'
]
const events = {
 search:[0,'Checking sources'], board:[0,'Board updated'], miss:[0,'Board unavailable'],
 read:[1,'Reading résumé'], skills:[2,'Skills found'], match:[3,'Results updated'],
 draft:[4,'Application opened'], saved:[5,'Tracker updated'], applied:[5,'Application recorded'],
 error:[-1,'Needs attention']
}
const colors=['#849bff','#b69bff','#a6acff','#68dfff','#6cf1e2','#c2fa82']
const time = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
function network(canvas) {
 const ctx=canvas.getContext('2d'), base=document.createElement('canvas')
 if(!ctx)return {pulse(){},select(){},play(){}}
 const sprites=colors.map(color=>{
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d'), glow=g.createRadialGradient(32,32,0,32,32,32)
  glow.addColorStop(0,color);glow.addColorStop(.3,color+'66');glow.addColorStop(1,color+'00')
  g.fillStyle=glow;g.fillRect(0,0,64,64)
  return c
 })
 let width=0,height=0,columns=[],signals=[],selected=-1,active=-1,boost=0
 let playing=false,visible=false,frame=0,last=0,t=0
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  width=w;height=h
  const ratio=Math.min(2,devicePixelRatio||1)
  canvas.width=base.width=Math.round(w*ratio)
  canvas.height=base.height=Math.round(h*ratio)
  const g=base.getContext('2d')
  g.scale(ratio,ratio);ctx.setTransform(ratio,0,0,ratio,0,0)
  const counts=w<550?[8,14,19,19,14,8]:[11,21,28,28,21,11]
  columns=counts.map((n,i)=>Array.from({length:n},(_,k)=>({
   x:(i+.5)*w/6,y:h/2+(k/(n-1)-.5)*(h-42)*(.45+.55*n/counts[2])
  })))
  signals=[]
  let seed=408
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<5;i++){
   const gradient=g.createLinearGradient(columns[i][0].x,0,columns[i+1][0].x,0)
   gradient.addColorStop(0,colors[i]);gradient.addColorStop(1,colors[i+1])
   g.strokeStyle=gradient;g.lineWidth=.75
   for(const a of columns[i])for(const b of columns[i+1]){
    g.globalAlpha=(.045+random()*.15)*(1-.65*Math.abs(a.y-b.y)/h)
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()
    if(random()<(w<550 ? .18 : .12))signals.push({a,b,i,phase:random(),speed:.16+random()*.32})
   }
  }
  paint()
 }
 function paint(){
  if(!width)return
  ctx.clearRect(0,0,width,height)
  ctx.drawImage(base,0,0,width,height)
  ctx.globalCompositeOperation='lighter'
  for(const {a,b,i,phase,speed} of signals){
   const u=(t*speed+phase)%1,x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u
   const focus=i===selected||i+1===selected
   const hot=(i===active||i+1===active)?boost:0
   ctx.globalAlpha=Math.min(1,Math.sin(u*Math.PI)*(.55+hot+(focus ? .32 : 0)))
   ctx.strokeStyle=colors[i];ctx.lineWidth=1
   ctx.beginPath();ctx.moveTo(x-(b.x-a.x)*.045,y-(b.y-a.y)*.045);ctx.lineTo(x,y);ctx.stroke()
   ctx.drawImage(sprites[i],x-5,y-5,10,10)
   ctx.fillStyle='#fff';ctx.fillRect(x-.85,y-.85,1.7,1.7)
  }
  columns.forEach((col,i)=>{
   const hot=i===active?boost:0
   const radius=Math.min(width<550?3.1:4.4,height/columns[2].length*.32)
   col.forEach(({x,y},k)=>{
    const wave=.5+.5*Math.sin(t*1.7-i*1.2+k*.57)
    const light=radius*(3+wave*2+hot*4+(i===selected?2:0))
    ctx.globalAlpha=.46+wave*.38
    ctx.drawImage(sprites[i],x-light,y-light,light*2,light*2)
    ctx.globalAlpha=1;ctx.strokeStyle=colors[i];ctx.lineWidth=1.15
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle=colors[i];ctx.globalAlpha=Math.min(1,.26+wave*.52+hot)
    ctx.beginPath();ctx.arc(x,y,radius*.57,0,Math.PI*2);ctx.fill()
   })
  })
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 function tick(now){
  const dt=last?Math.min(.05,(now-last)/1000):0
  last=now;t+=dt;boost=Math.max(0,boost-dt*.65)
  paint();frame=requestAnimationFrame(tick)
 }
 function sync(){
  cancelAnimationFrame(frame);last=0
  if(visible&&playing&&!document.hidden)frame=requestAnimationFrame(tick)
 }
 new ResizeObserver(resize).observe(canvas)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas)
 document.addEventListener('visibilitychange',sync)
 return {
  play(value){playing=value;sync()},
  pulse(i){active=i;boost=1},
  select(i){selected=i;if(!playing)paint()}
 }
}
export function createBrain(root){
 root.innerHTML=`
 <div class="net-panel">
  <div class="net-toolbar"><div><span class="net-dot"></span><strong data-state>Ready</strong></div>
   <div><time data-clock></time><button data-pause class="soft"></button></div></div>
  <canvas aria-label="Six layers illustrating activity from job sources to the application tracker"></canvas>
  <div class="net-layers" aria-label="Inspect a workflow stage"></div>
  <div class="net-info"><strong data-title>Workflow</strong><span data-info>Select a layer to see what it does. Idle motion is decorative.</span></div>
 </div>
 <div class="net-report">
  <section><div class="net-heading"><h3>Board refresh</h3><span data-progress>Waiting</span></div>
   <progress max="1" value="0" aria-label="Boards checked"></progress>
   <div class="net-counts"><div><b data-ok>0</b>Updated</div><div><b data-fail>0</b>Unavailable</div><div><b data-left>0</b>Remaining</div></div>
   <a href="#jobs">View jobs ↗</a>
  </section>
  <section><div class="net-heading"><h3>Activity</h3><span>Local time</span></div>
   <ol></ol></section>
 </div>`
 const get=s=>root.querySelector(s), drawing=network(get('canvas'))
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let paused=reduced.matches,pin=-1,latest=-1,busy=false,summary='',timer
 const history=Array(6).fill(''),buttons=[]
 function show(){
  const i=pin<0?latest:pin
  buttons.forEach((b,n)=>{
   b.setAttribute('aria-pressed',String(pin===n))
   b.classList.toggle('net-current',n===latest)
  })
  get('[data-title]').textContent=pin>=0?layers[pin]:latest>=0?layers[latest]:'Workflow'
  get('[data-info]').textContent=pin>=0?descriptions[i]+(history[i]?' Latest · '+history[i]:''):summary||'Select a layer to inspect it. Idle motion is decorative.'
 }
 layers.forEach((name,i)=>{
  const b=document.createElement('button')
  b.style.setProperty('--tint',colors[i]);b.textContent=name
  b.onclick=()=>{pin=pin===i?-1:i;drawing.select(pin);show()}
  buttons.push(b);get('.net-layers').append(b)
 })
 function toggle(){
  get('[data-pause]').textContent=paused?'Play':'Pause'
  get('[data-pause]').setAttribute('aria-label',paused?'Play animation':'Pause animation')
  drawing.play(!paused)
 }
 get('[data-pause]').onclick=()=>{paused=!paused;toggle()}
 reduced.onchange=()=>{paused=reduced.matches;toggle()}
 toggle()
 function clock(){if(!root.closest('[hidden]')&&!document.hidden)get('[data-clock]').textContent=time.format(new Date())}
 setInterval(clock,1000);window.addEventListener('hashchange',clock);clock()
 function progress(done,ok,total){
  busy=done<total
  get('progress').max=total||1;get('progress').value=done
  get('[data-progress]').textContent=total?done+' / '+total:'Waiting'
  get('[data-ok]').textContent=ok;get('[data-fail]').textContent=done-ok;get('[data-left]').textContent=total-done
  root.classList.toggle('net-busy',busy)
 }
 function event(kind,detail=''){
  const log=get('ol'),state=get('[data-state]')
  clearTimeout(timer)
  if(kind==='idle'){
   log.replaceChildren();history.fill('');summary='';pin=latest=-1;drawing.select(-1)
   if(!busy)progress(0,0,0)
   state.textContent=busy?'Checking sources':'Ready';show();return
  }
  const [i,label]=events[kind]
  latest=i;summary=detail
  if(i>=0)history[i]=detail
  state.textContent=busy?'Checking sources':label
  if(!busy)timer=setTimeout(()=>{state.textContent='Ready'},3400)
  const row=document.createElement('li')
  const stamp=document.createElement('time'),name=document.createElement('b'),info=document.createElement('span')
  stamp.textContent=time.format(new Date());name.textContent=label;info.textContent=detail
  name.style.color=kind==='miss'?'#f4bd81':colors[i]||'#ff9e97'
  row.append(stamp,name,info);log.prepend(row)
  if(log.children.length>120)log.lastChild.remove()
  drawing.pulse(i);show()
 }
 show()
 return {event,progress}
}
