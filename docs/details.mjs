// Static artwork and copy only. Account data never enters the SVG markup.
const landscapes={
 bat:'M0 90V42H24V22H30V6L33 22H41V58H55V34H77V64H97V44H114V71H131V29H146V17H152V29H160V62H178V40H200V90Z',
 ronin:'M0 90V66L19 52L35 64L64 35L88 57L110 40L144 66V54H132Q151 50 159 40H139Q153 37 159 29H146Q157 27 163 19L165 4L167 19Q173 27 184 29H171Q177 37 191 40H171Q179 50 198 54H185V70L200 58V90Z',
 cat:'M0 90V61L30 36L58 61H71V50L77 55Q84 53 88 55L94 50V64Q108 78 119 63Q116 80 94 73H57L96 83H120L157 48V35H166V44L177 37L200 55V90Z',
 sketch:'M0 90V52Q18 76 37 52T74 52L96 57V12L117 20L99 25V57L131 50L120 67Q145 39 162 56T200 46V90ZM93 25V51L69 46ZM102 27Q122 33 124 48L102 51Z',
 red:'M0 90V67L13 63L20 30L26 63L43 65L49 45L54 66L74 58L88 69L89 38H82L78 23L91 16L104 23L100 38H94L98 68L129 62L147 67L157 29L164 67L181 53L200 66V90Z'
}
// Hand-drawn miniatures sit beside the application log and double as résumé loaders.
const prints={
 red:['Tune the frequency','<path d="M2 35H32L37 28L43 45L50 5L56 61L64 18L69 44L74 35H144M105 11V57M98 28L105 16L112 28M94 54L105 20L116 54M99 40H111"/><g class="moving"><path d="M95 7Q85 14 95 21M115 7Q125 14 115 21M88 3Q72 14 88 25M122 3Q138 14 122 25"/></g>'],
 cat:['Wake the windowsill','<path d="M7 53H145M32 53V43H98V53M40 43V36H102V43M50 35Q53 15 81 27L84 16L90 21H96L103 16L101 35ZM88 28h2m5 0h2M110 53V32H130V53M130 36Q146 40 130 47"/><g class="moving"><path d="M53 30C17 22 21 57 14 42M115 26Q109 20 116 13M124 26Q118 20 125 13"/></g>'],
 bat:['Light the rooftop','<g class="moving"><path fill="currentColor" opacity=".28" d="M52 46L95 5L121 19Z"/><ellipse cx="108" cy="12" rx="15" ry="6" transform="rotate(27 108 12)"/></g><path d="M3 57V34H19V49H25V22L33 14L41 22V48H66V35H83V55H101V28H119V48H130V37H146V57M33 14V4M30 29h5m-5 6h5m37 8h5m30-7h6m-6 7h6"/>'],
 sketch:['Catch a tailwind','<path d="M2 46Q14 38 26 46T50 46T74 46T98 46T122 46T146 46M16 56Q28 48 40 56T64 56T88 56T112 56M13 15h30m-16 7h15m68-11h25"/><g class="moving"><path d="M49 34H105L95 42H59ZM76 33V4L90 8L76 12M70 12L55 29H70ZM82 15Q96 19 98 29H82Z"/></g>'],
 ronin:['Let the leaves fall','<circle cx="89" cy="24" r="17" fill="currentColor" opacity=".35"/><path d="M6 52L44 25L65 44L79 32L118 55M94 39L116 25L144 51M18 60H136M17 57L25 4M29 53L35 8M18 30L25 31M30 22L36 23M23 14Q8 3 5 8Q12 18 23 14Z"/><g class="moving"><path d="M48 8Q52 18 61 13Q55 6 48 8ZM125 12Q130 16 137 6Q128 6 125 12Z"/></g>']
}
function miniature(id){
 return '<svg class="etch" viewBox="0 0 150 64" aria-hidden="true">'+prints[id][1]+'</svg>'
}
function addScene(tag,id){
 const trigger=document.createElement('button')
 trigger.type='button'
 trigger.className='miniature'
 trigger.title=prints[id][0]
 trigger.setAttribute('aria-label',trigger.title)
 trigger.innerHTML=miniature(id)
 trigger.onclick=()=>{
  const art=trigger.querySelector('.moving')
  if(motion.matches){art.classList.toggle('still');return}
  const moves={
   cat:['rotate(0)','rotate(-10deg)','rotate(5deg)','rotate(0)'],
   red:['scale(.6)','scale(1.35)','scale(.85)','scale(1)'],
   bat:['rotate(0)','rotate(-26deg)','rotate(14deg)','rotate(0)'],
   sketch:['translate(0)','translate(17px,-4px) rotate(7deg)','translate(-8px,0)','translate(0)'],
   ronin:['translate(0)','translate(-14px,18px)','translate(0,38px)','translate(0)']
  }
  art.getAnimations().forEach(a=>a.cancel())
  art.animate({transform:moves[id],opacity:[1,.85,id==='ronin'?0:1,1]},{duration:1450,easing:'ease-in-out'})
 }
 tag.append(trigger)
}
const copy={
 bat:['The city is listening.','Scan the skyline','Patrol radius','Gotham case files','Utility belt','Bat signal received'],
 cat:['A window seat, just for you.','Follow your curiosity','Favourite haunts','Your little collection','Nine lives, one résumé','A new scent'],
 red:['The gate remembers you.','Trace a signal','Signal origin','The hive archive','Your other side','Signal detected'],
 sketch:['The wind is on your side.','Chart your next voyage','Port of call','Ship’s log','Captain’s papers','Land in sight'],
 ronin:['Still water. Steady hands.','Seek your next challenge','Training grounds','Campaign scrolls','The art of preparation','A path appears']
}
const $=id=>document.getElementById(id)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let theme
const firstText=$('search').placeholder,firstCity=$('city').placeholder
export function dress(next){
 if(next?.id===theme?.id)return
 theme=next
 document.querySelectorAll('.season,.detail-fx').forEach(n=>n.remove())
 $('search').placeholder=firstText
 $('city').placeholder=firstCity
 if(!theme)return
 const reader=document.createElement('div')
 reader.className='season reader-print'
 reader.innerHTML=miniature(theme.id)
 $('progress').prepend(reader)
 const words=copy[theme.id]
 $('search').placeholder=words[1]+' · role or skill'
 $('city').placeholder=words[2]+' · city'
 const line=document.createElement('div')
 line.className='season horizon'
 line.setAttribute('aria-hidden','true')
 line.innerHTML='<svg viewBox="0 0 800 90" preserveAspectRatio="none">'+[0,200,400,600].map(x=>'<path transform="translate('+x+' 0)" d="'+landscapes[theme.id]+'"/>').join('')+'</svg>'
 $('member').prepend(line)
 for(const [id,n] of [['tracker',3],['resume',4],['agent',5]]){
  const tag=document.createElement('div')
  tag.className='season page-stamp'
  tag.innerHTML=theme.art
  const label=document.createElement('span')
  label.textContent=words[n]
  tag.append(label)
  if(id==='tracker')addScene(tag,theme.id)
  $(id).prepend(tag)
 }
 const badge=document.createElement('span')
 badge.className='season nav-mark'
 badge.setAttribute('aria-hidden','true')
 badge.innerHTML=theme.art
 document.querySelector('#nav a[aria-current]')?.append(badge)
}
export function followPage(){
 const badge=document.querySelector('.nav-mark')
 if(badge)document.querySelector('#nav a[aria-current]')?.append(badge)
}
function effect(el,kind){
 if(!theme||!el||motion.matches)return
 if(document.querySelectorAll(".detail-fx").length>=5)return
 const rect=el.getBoundingClientRect()
 if(!rect.width)return
 const fx=document.createElement('div')
 fx.className='detail-fx '+kind
 fx.setAttribute('aria-hidden','true')
 fx.style.left=rect.left+rect.width/2+'px'
 fx.style.top=rect.top+rect.height/2+'px'
 fx.style.setProperty('--span',Math.min(165,rect.width)+'px')
 fx.innerHTML=theme.art
 document.body.append(fx)
 setTimeout(()=>fx.remove(),1150)
}
$('member').addEventListener('pointermove',e=>{
 if(!theme||motion.matches)return
 const r=$('member').getBoundingClientRect()
 $('member').style.setProperty('--light',(e.clientX-r.left)+'px '+(e.clientY-r.top)+'px')
})
$('member').onpointerleave=()=>$('member').style.removeProperty('--light')
document.addEventListener('focusin',e=>{
 if(!theme)return
 const kind={search:'scan',city:'compass',years:'hour',master:'ink'}[e.target.id]
 if(kind)effect(e.target.closest('label')?.querySelector('i')||e.target,kind)
})
document.addEventListener('click',e=>{
 if(!theme)return
 const target=e.target.closest('button,a,.logo')
 if(!target)return
 if(target.matches('.brand'))effect(target.querySelector('img'),'launch')
 if(target.matches('#nav a'))effect(target,'rise')
 if(target.matches('#types button,#statusTabs button'))effect(target,'sweep')
 if(target.id==='filters')effect(target,'compass')
 if(target.matches('.logo'))effect(target,'stamp')
 if(target.matches('.net-layers button'))effect(target,'pulse')
 if(target.id==='reset')effect(target,'rewind')
 if(target.id==='more')effect(target,'rise')
 if(target.matches('#myResume,#replace'))effect(target,'ink')
},true)
document.addEventListener('change',e=>{
 if(e.target.matches('#world,#fresh,#unsent'))effect(e.target,e.target.id==='world'?'orbit':e.target.id==='fresh'?'pulse':'rewind')
})
// Only signal deliberate, major transitions. Unsupported browsers stay silent.
function touch(ms){
 if(motion.matches||!navigator.maxTouchPoints||!navigator.vibrate)return
 try{navigator.vibrate(ms)}catch{}
}
$('sigil').addEventListener('click',()=>touch(12))
export function milestone(status){
 if(!['applied','interview','offer'].includes(status))return
 touch(status==='offer'?[18,60,18]:14)
 if(!theme)return
 const stamp=$('tracker').querySelector('.page-stamp')
 if(!stamp||$('tracker').hidden)return
 const note={applied:'Application logged',interview:'Interview on the horizon',offer:'Offer recorded'}[status]
 stamp.querySelector('span').textContent=note
 if(!motion.matches)stamp.animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:450})
 clearTimeout(stamp.timer)
 const title=copy[theme.id][3]
 stamp.timer=setTimeout(()=>stamp.querySelector('span').textContent=title,3000)
}
// Each visit draws one complete photo and caption pair. Exhaust the deck before repeating.
const cards=[
 [1,'My five-year plan?','A payslip by Friday.','Our job is to get you employed. Ideally before the family group chat asks again.','Starlight over snow-covered peaks'],
 [6,'Please find attached','my last nerve.','A rejection is one company’s answer. There are other fish with hiring budgets.','Rolling ocean waves'],
 [10,'Open to work.','Also open to naps.','Save the role, close the tabs and come back with fresh eyes.','Layers of distant hills'],
 [7,'Our dream is for you','to stop using us.','The day you get hired and forget this website exists, we’ll call that a win.','Mountains in soft sunlight'],
 ['note1','A gap on your résumé.','A life in between.','You can explain a detour in one sentence. You don’t owe anyone an apology for it.','Sunlight through a forest'],
 ['note2','Where do you see yourself','in five years?','Somewhere with paid leave. Preferably here, with my phone switched off.','A wooden cabin beside a mountain lake'],
 ['note3','Even on a quiet day,','the river moves.','One sentence you rewrote today might be the line someone remembers tomorrow.','Pines reflected in a river'],
 ['note4','The stars can wait.','So can your inbox.','You sent the application. Let the night shift handle the worrying.','A sky scattered with stars'],
 ['note5','All those windows.','You only need one yes.','Somewhere in that skyline, a team is trying to find someone like you. Let’s introduce you.','Morning light between city towers'],
 ['note6','Your first job asks for','three years of experience.','We’re still looking for the time machine. Meanwhile, try the Freshers filter.','An open road between rocky hills'],
 ['note7','11:59 pm.','Still counts as today.','If you applied in your pyjamas, we’ll keep that between us.','An empty street lit by neon']
]
const dialog=$('postcard')
let deck=[],last=-1,closing=false
function drawNote(){
 if(!deck.length){
  deck=cards.map((_,i)=>i)
  for(let i=deck.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  if(deck.at(-1)===last)deck.reverse()
 }
 last=deck.pop()
 const [photo,lead,punch,body,alt]=cards[last]
 const img=$('postPhoto')
 img.onerror=()=>{img.onerror=null;img.src='media/7.webp';img.alt='Mountains in soft sunlight'}
 img.src='media/'+photo+'.webp'
 img.alt=alt
 $('postNo').textContent='AFTER HOURS   /   NO. '+String(last+1).padStart(2,'0')
 $('postLead').textContent=lead
 $('postPunch').textContent=punch
 $('postBody').textContent=body
}
$('made').onclick=()=>{
 if(dialog.open||closing)return
 drawNote()
 dialog.showModal()
 touch(10)
}
async function closeNote(){
 if(closing||!dialog.open)return
 closing=true
 if(!motion.matches){
  const exit=dialog.animate([{opacity:1},{opacity:0,transform:'translateY(12px) scale(.975)'}],{duration:190,easing:'ease-in'})
  await exit.finished.catch(()=>{})
 }
 dialog.close()
 closing=false
}
$('postClose').onclick=closeNote
dialog.oncancel=e=>{e.preventDefault();closeNote()}
dialog.onclick=e=>{if(e.target===dialog)closeNote()}
