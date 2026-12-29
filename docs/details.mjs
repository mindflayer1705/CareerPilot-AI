// Static artwork and copy only. Account data never enters the SVG markup.
const landscapes={
 bat:'M0 90V42H24V22H30V6L33 22H41V58H55V34H77V64H97V44H114V71H131V29H146V17H152V29H160V62H178V40H200V90Z',
 ronin:'M0 90V66L19 52L35 64L64 35L88 57L110 40L144 66V54H132Q151 50 159 40H139Q153 37 159 29H146Q157 27 163 19L165 4L167 19Q173 27 184 29H171Q177 37 191 40H171Q179 50 198 54H185V70L200 58V90Z',
 cat:'M0 90V61L30 36L58 61H71V50L77 55Q84 53 88 55L94 50V64Q108 78 119 63Q116 80 94 73H57L96 83H120L157 48V35H166V44L177 37L200 55V90Z',
 sketch:'M0 90V52Q18 76 37 52T74 52L96 57V12L117 20L99 25V57L131 50L120 67Q145 39 162 56T200 46V90ZM93 25V51L69 46ZM102 27Q122 33 124 48L102 51Z',
 red:'M0 90V67L13 63L20 30L26 63L43 65L49 45L54 66L74 58L88 69L89 38H82L78 23L91 16L104 23L100 38H94L98 68L129 62L147 67L157 29L164 67L181 53L200 66V90Z'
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
  tag.append(document.createTextNode(words[n]))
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
// Four photo postcards for all visitors, including guests.
const cards=[
 [1,'My five-year plan?','A payslip by Friday.','Our job is to get you employed. Ideally before the family group chat asks again.','A starry sky over snowy peaks'],
 [6,'Please find attached','my last nerve.','A rejection is one company’s answer. There are other fish with hiring budgets.','Rolling ocean waves'],
 [10,'Open to work.','Also open to naps.','Rest counts. Save the role, close the tabs and come back with fresh eyes.','Sunlit layers of distant hills'],
 [7,'Our dream is for you','to stop using us.','The day you get hired and forget this website exists, we’ll call that a win.','Green mountains in soft sunlight']
]
const dialog=$('postcard')
let current=-1
function nextCard(){
 current=(current+1)%cards.length
 const [photo,lead,punch,body,alt]=cards[current]
 $('postPhoto').src='media/'+photo+'.webp'
 $('postPhoto').alt=alt
 $('postNo').textContent='FIELD NOTES   /   0'+(current+1)+' OF 04'
 $('postLead').textContent=lead
 $('postPunch').textContent=punch
 $('postBody').textContent=body
 if(!motion.matches)$('postCopy').animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:320})
}
$('made').onclick=()=>{nextCard();dialog.showModal()}
$('postNext').onclick=nextCard
$('postClose').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
