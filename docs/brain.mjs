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
const colors=['#bbc5c1','#c8d1cb','#d3dad6','#dde6dc','#d5e8d2','#c8e3c0']
const time = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
function network(canvas) {
 const ctx=canvas.getContext('2d'), base=document.createElement('canvas')
 if(!ctx)return {pulse(){},select(){},play(){}}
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
  // Route neighboring signals together in ribbons through the six layers.
  // Shared tangents at every layer keep the lines continuous.
  const bands=[
   [0,0,0,0,0,0],
   [0,.24,.39,-.19,-.32,0],
   [0,-.24,-.39,.19,.32,0],
   [0,.11,-.24,-.36,.14,0],
   [0,-.11,.24,.36,-.14,0]
  ]
  bands.forEach((offsets,group)=>{
   const path=new Path2D()
   for(let k=0;k<counts[2];k++){
    const u=k/(counts[2]-1)
    let prev
    columns.forEach((col,i)=>{
     const v=u+offsets[i]*Math.sin(Math.PI*u)
     const node=col[Math.round(Math.max(0,Math.min(1,v))*(col.length-1))]
     if(!prev)path.moveTo(node.x,node.y)
     else{
      const mid=(prev.x+node.x)/2
      path.bezierCurveTo(mid,prev.y,mid,node.y,node.x,node.y)
     }
     prev=node
    })
   }
   g.lineWidth=.9;g.strokeStyle='rgba(220,228,217,.18)';g.stroke(path)
   signals.push({path,phase:group/bands.length,speed:.14})
  })
  paint()
 }
 function paint(){
  if(!width)return
  ctx.clearRect(0,0,width,height)
  ctx.drawImage(base,0,0,width,height)
  // Broad feathered light along the entire route, with no particle sprites.
  for(const {path,phase,speed} of signals){
   const x=((t*speed+phase)%1*2-.5)*width
   const light=ctx.createLinearGradient(x-.5*width,0,x+.5*width,0)
   light.addColorStop(0,'#c9d9c900')
   light.addColorStop(.36,'#f3f7ed34')
   light.addColorStop(.58,'#dbfbb7c9')
   light.addColorStop(.76,'#daefbd38')
   light.addColorStop(1,'#c9d9c900')
   ctx.strokeStyle=light;ctx.lineWidth=1.1;ctx.stroke(path)
  }
  columns.forEach((col,i)=>{
   const hot=i===active?boost:0
   const radius=Math.min(width<550?2.5:3.6,height/columns[2].length*.29)
   ctx.beginPath()
   for(const {x,y} of col){
    ctx.moveTo(x+radius,y)
    ctx.arc(x,y,radius,0,Math.PI*2)
   }
   ctx.fillStyle=i===selected?'#dae8d6':'#171c1a'
   ctx.fill()
   ctx.globalAlpha=Math.min(1,.63+.12*Math.sin(t-i)+hot)
   ctx.strokeStyle=colors[i];ctx.lineWidth=1+hot;ctx.stroke()
   ctx.globalAlpha=1
  })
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
