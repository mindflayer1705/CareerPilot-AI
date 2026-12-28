// Optional local collection. Only discovered star numbers are saved.
const clues=[
 'Tap your profile name twice.',
 'Tap the CareerPilot logo three times.',
 'In Live agent, tap Sources, Résumé, then Skills.',
 'Open Applications from the navigation bar.',
 'Tap Show more or open Filters in the job list.'
]
const titles={
 red:['The gate opens','Red lightning','Hive mind','The other side','Beyond Hawkins'],
 cat:['Nine lives','Midnight paws','Whisker signal','A perfect perch','Curiosity wins'],
 bat:['Secret identity','Bat signal','Echo location','The night watch','Rooftop patrol'],
 sketch:['Captain’s mark','Wind in the sails','Treasure map','Captain’s log','New horizons'],
 ronin:['Silent blade','Twin strikes','Perfect timing','The archive','Beyond the gate']
}
const marks={
 red:'<path d="M31 0 5 27l15-2L9 48l27-30-15 3Z"/>',
 cat:'<ellipse cx="8" cy="20" rx="5" ry="7"/><ellipse cx="18" cy="11" rx="5" ry="7"/><ellipse cx="30" cy="11" rx="5" ry="7"/><ellipse cx="40" cy="20" rx="5" ry="7"/><path d="M10 36Q24 8 38 36Q42 47 24 41Q6 47 10 36Z"/>',
 sketch:'<path stroke="currentColor" stroke-width="3" fill="none" d="M0 21Q6 13 12 21T24 21T36 21T48 21M0 31Q6 23 12 31T24 31T36 31T48 31"/>',
 ronin:'<path d="M1 47Q23 20 47 1Q28 25 1 47M19 47Q32 27 47 19Z"/>'
}
export function createSecrets(notify){
 const button=document.querySelector('#starTrail')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let key='',theme,stars=[],last='',count=0,when=0,layer=0,scene
 function refresh(){
  button.hidden=!theme
  button.textContent=clues.map((_,i)=>stars.includes(i)?'★':'☆').join(' ')+'  ·  '+(stars.length===5?'Encore':'Clue')
  button.setAttribute('aria-label',stars.length+' of 5 stars. '+(stars.length===5?'Replay finale':'Get a clue'))
 }
 function connect(person,next){
  const id=next?'cp.stars.1.'+person.id+'.'+next.id:''
  if(key===id)return
  scene?.remove()
  key=id;theme=next;stars=[];count=layer=0
  if(key)try{
   const saved=JSON.parse(localStorage.getItem(key))
   if(Array.isArray(saved))stars=clues.map((_,i)=>i).filter(i=>saved.includes(i))
  }catch{}
  refresh()
 }
 function play(finale){
  scene?.remove()
  if(reduced.matches)return
  const stage=document.createElement('div')
  stage.className='secret-sky'
  stage.setAttribute('aria-hidden','true')
  scene=stage
  document.body.append(stage)
  const n=finale?24:10
  for(let i=0;i<n;i++){
   const spark=document.createElement('span')
   const mark=marks[theme.id]
   spark.innerHTML=mark&&i%3!==0?'<svg viewBox="0 0 48 48">'+mark+'</svg>':theme.art
   stage.append(spark)
   const x=(i+.5)*100/n,y=Math.sin(i*2.4)*10
   const up=theme.id==='bat'||theme.id==='sketch'
   const walk=theme.id==='cat'
   const slash=theme.id==='ronin'
   const path=walk?[[x,86+i%2*5],[x+3,82+i%2*5]]:slash?[[x+15,0],[x-25,75]]:up?[[x,103],[x+y,42+y]]:[[x,-5],[x+y,55+y]]
   const frames=path.map(([a,b],k)=>({transform:'translate('+a+'vw,'+b+'vh) rotate('+(walk?-75:y*(k?3:-1))+'deg) scale('+(k?1:.55)+')'}))
   spark.animate(frames,{duration:1500,delay:walk?i*65:(i*137)%600,fill:'both',easing:'ease-out'})
   spark.animate([{opacity:0},{opacity:.95,offset:.24},{opacity:0}],{duration:1500,delay:walk?i*65:(i*137)%600,fill:'both'})
  }
  if(finale){
   const emblem=document.createElement('div')
   emblem.innerHTML=theme.art
   stage.append(emblem)
   emblem.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,offset:.4},{opacity:0,transform:'scale(1.3)'}],{duration:2450,fill:'both'})
  }
  setTimeout(()=>stage.remove(),3200)
 }
 function earn(i){
  if(stars.includes(i))return
  stars.push(i)
  try{localStorage.setItem(key,JSON.stringify(stars))}catch{}
  refresh()
  notify(titles[theme.id][i]+'  ·  '+stars.length+'/5 stars'+(stars.length===5?' — Encore unlocked!':''))
  play(stars.length===5)
 }
 button.onclick=()=>{
  if(!theme)return
  if(stars.length===5){notify(theme.alias+'  ·  All five stars found!');play(true)}
  else notify(clues.find((_,i)=>!stars.includes(i)))
 }
 document.addEventListener('click',e=>{
  if(!theme)return
  const hit=e.target.closest('button,a')
  if(!hit)return
  const tap=hit.matches('.secret-name')?'name':hit.matches('.brand')?'brand':''
  const now=performance.now()
  count=tap===last&&now-when<1400?count+1:1
  last=tap;when=now
  if(tap==='name'&&count===2)earn(0)
  if(tap==='brand'&&count===3)earn(1)
  if(hit.matches('.net-layers button')){
   const index=[...hit.parentElement.children].indexOf(hit)
   layer=index===layer?layer+1:index===0?1:0
   if(layer===3){layer=0;earn(2)}
  }
  if(hit.matches('#nav a[href="#tracker"]'))earn(3)
  if(hit.id==='more'||hit.id==='filters'&&hit.getAttribute('aria-expanded')!=='true')earn(4)
 },true)
 return connect
}
