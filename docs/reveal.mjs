const profiles=[
 ['bat','Bruce Wayne','nth.che','Nitheesh','The night is yours. Let’s find a role worth staying up for.'],
 ['cat','Karishuu','K.','Karishma','Take it slow. The right role is worth a second look.'],
 ['red','Dhaneshvar','MindFlayer.','MindFlayer.','Welcome back. Your next opportunity is waiting.'],
 ['sketch','Derin','DEIHRIN','Derin','Welcome aboard, DEIHRIN. What will you sketch into your next chapter?'],
 ['ronin','Tarun','ZAMSOLO','Tarun','Welcome back, ZAMSOLO. Take a breath, pick your next challenge and make your move.']
]
const bat=`<path d="M1 6Q17 6 24 18Q30 14 40 22L39 12L46 17Q50 15 54 17L61 12L60 22Q71 14 76 18Q85 5 99 6Q87 14 88 30Q75 25 73 39Q62 32 57 42L50 52L43 42Q38 32 27 39Q25 25 12 30Q13 14 1 6"/>`
const vamp=`<path d="M9 63Q31 34 9 18L39 28L38 11L49 4L62 10L61 29L91 18Q68 32 93 63L60 48L50 59L40 48Z"/><path fill="#e1ddfc" d="M41 16L50 23L59 16L57 30L50 36L43 30M45 38L50 49L55 38"/><path stroke="#e73961" stroke-width="3" d="M42 23l5 2m6 0l5-2"/>`
const sitting=`<path d="M28 35L26 9L42 21Q50 18 56 21L72 8L70 36Q68 44 61 47Q80 84 66 91L33 91Q20 68 38 47Q30 43 28 35"/><path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M59 87Q91 95 88 67T98 43"/>`
const creature=`<g fill="currentColor">
<path d="M269 181C251 170 226 171 187 149S116 112 82 134C38 161 10 201 7 248Q1 322 35 363C2 278 48 200 83 172C118 144 152 166 202 197L268 230Z"/>
<path d="M298 196C365 192 428 106 477 113C521 116 575 175 586 218C604 279 574 350 553 379C577 279 561 215 510 168C470 129 441 176 379 212L315 248Z"/>
<path d="M285 209C247 192 209 189 178 208L128 236Q109 249 91 301Q67 337 81 397C84 331 121 319 140 270Q215 207 277 250Z"/>
<path d="M307 213Q335 200 393 233L457 264C474 277 469 307 500 351Q515 376 502 420Q500 381 484 367C444 334 461 291 416 283Q347 245 300 258Z"/>
<path d="M290 59Q287 104 301 140Q310 167 310 185Q330 193 333 217L316 251Q314 295 338 350Q307 306 296 275Q266 254 258 211C263 152 278 140 290 59Z"/>
<path d="M281 227C227 232 245 288 204 317Q166 342 178 389Q180 348 218 332C260 313 244 267 293 258ZM312 234Q339 227 365 278C381 313 441 314 406 402Q415 346 376 331C339 310 357 278 298 261Z"/>
<path d="M102 148Q50 198 67 247Q64 204 128 148ZM534 174Q545 231 522 264Q561 217 547 181ZM131 267Q118 323 149 347Q128 306 150 257ZM455 275Q465 323 440 338Q455 307 434 274Z"/>
</g>`
const sigil='<g transform="translate(0 10) scale(.1667 .19)">'+creature+'</g>'
const svg=(body,view='0 0 100 100')=>'<svg aria-hidden="true" viewBox="'+view+'">'+body+'</svg>'
const wing=`<path d="M300 258Q254 187 196 198Q133 121 5 135Q80 154 65 266Q134 232 144 312Q218 254 234 329Q267 307 300 373" fill="#090b17" stroke="#a6beff" stroke-width="1.4"/>
<g fill="none" stroke="#53618b" stroke-width="1.6"><path d="M297 269Q233 183 195 204Q93 121 14 137Q116 145 144 312M195 204Q119 186 65 266M195 204Q204 265 144 312M195 204Q247 248 234 329M201 207Q269 249 282 321"/></g>
<path fill="#222944" d="M184 204Q121 166 75 246Q107 169 184 204M148 295Q184 251 191 210Q200 258 148 295M237 295Q238 239 203 214Q248 233 237 295"/>`
const bigBat=`<g transform="rotate(-11 300 260)"><g class="flap">${wing}<g transform="translate(600 0) scale(-1 1)">${wing}</g></g>
<path fill="#070912" stroke="#99aff1" d="M270 184L291 213L310 211L332 182L322 239Q344 287 301 357Q252 286 278 239Z"/><path d="M280 228L298 235L290 237ZM320 228L302 235L310 237Z" fill="#e8faff"/></g>`
const walking=`<g fill="currentColor">
<path d="M36 40Q59 27 84 36L102 30L108 14L115 23L128 17L127 33L136 40L128 46L111 47Q92 63 66 55L37 61Z"/>
<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="7" d="M47 44C13 68 30 2 3 19"/>
<g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path class="leg" d="M94 45L107 62L128 66"/><path class="leg" d="M91 47L87 67L76 73"/><path class="leg" d="M46 48L32 61L11 67"/><path class="leg" d="M50 50L58 64L49 73"/></g><path d="M118 32l5-2-2 4Z" fill="#fff"/></g>`
const defs=`<defs><radialGradient id="moon" cx=".36" cy=".28"><stop stop-color="#fff"/><stop offset="1" stop-color="#a7c0f9"/></radialGradient>
<radialGradient id="aura"><stop stop-color="var(--a)" stop-opacity=".92"/><stop offset=".6" stop-color="var(--a)" stop-opacity=".27"/><stop offset="1" stop-color="var(--a)" stop-opacity="0"/></radialGradient></defs>`
function illustration(i){
 let art=defs+'<circle cx="300" cy="232" r="314" fill="url(#aura)"/>'
 if(i===0){
  art+='<circle cx="300" cy="226" r="157" fill="url(#moon)"/>'
  for(let j=0;j<76;j++)art+='<circle fill="#788ab8" opacity=".1" cx="'+(300+123*Math.cos(j*37)*Math.sin(j))+'" cy="'+(226+115*Math.sin(j*37))+'" r="'+(1+j%14)+'"/>'
  return art+bigBat
 }
 if(i===1)return art+`<circle cx="300" cy="235" r="157" fill="#f1eee5"/><path fill="#0b0b0c" d="M0 418Q110 388 224 389Q326 375 405 381Q504 371 600 399L505 404L432 407L344 417L245 412L141 420Z"/>
 <g transform="translate(164 108) scale(3)" color="#0b0b0c" fill="currentColor">${sitting}
 <path d="M33 32Q37 37 44 35Q41 40 33 32M64 32Q60 37 53 35Q56 40 64 32" fill="#fff"/>
 <path d="M35 40L17 37M36 42L19 44M62 40L82 37M62 42L79 45" stroke="#111" stroke-width=".65"/></g>
 <path d="M64 445H369M158 460H304M393 437H522" stroke="#ddd7" stroke-width="1.1"/>`
 return `<defs>
 <filter id="haze" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".009 .014" numOctaves="6" seed="24"/><feColorMatrix values="0 0 0 0 .07 0 0 0 0 .001 0 0 0 0 .005 4 0 0 0 -1.42"/></filter>
 <radialGradient id="sky"><stop stop-color="#ffb487"/><stop offset=".27" stop-color="#fb401a"/><stop offset=".61" stop-color="#970705"/><stop offset="1" stop-color="#200207"/></radialGradient>
 <linearGradient id="veil" x2="0" y2="1"><stop stop-color="#100001" stop-opacity="0"/><stop offset=".56" stop-color="#6a0906" stop-opacity=".32"/><stop offset="1" stop-color="#110406"/></linearGradient>
 <filter id="bloom"><feGaussianBlur stdDeviation="5"/></filter>
 <path id="bolt" d="M269 214L255 238L251 250L216 281L214 292L203 295L177 326L151 337L141 356L111 369L104 394L72 428M179 325L168 358L177 377L174 387M247 253L238 286L242 298M108 388L78 399L55 397L42 410M443 143L484 110L495 81L504 89L532 51L551 45L578 5M495 81L486 53L491 38"/>
 </defs>
 <ellipse cx="300" cy="221" rx="427" ry="350" fill="url(#sky)"/>
 <rect x="-150" y="-160" width="900" height="810" filter="url(#haze)"/>
 <g id="stormlight" fill="none" stroke="#ffdfcb"><use href="#bolt" stroke-width="8" filter="url(#bloom)"/><use href="#bolt" stroke-width="2"/></g>
 <g id="shadow" color="#120105">${creature}</g>
 <rect x="-150" width="900" height="475" fill="url(#veil)"/>`

}

// Cosmetic only. Database policies independently control member access.
export async function themeFor(name,email=''){
 if(email && globalThis.crypto?.subtle){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase()))
  if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')==='533d3ffb5a26bcc89a6f3e2cf43529776fe21c94ab2a9df3f8454726f66d4724')return 2
 }
 const first=name.trim().toLowerCase().split(/\s+/)[0]
 if(!email && ['mindflayer','mindflayer.','dhaneshvar'].includes(first))return 2
 return profiles.findIndex((p,i)=>i!==2 && p[3].toLowerCase()===first)
}

export function profileReveal(){
 const host=document.createElement('div')
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<link rel="stylesheet" href="reveal.css?v=ink"><dialog aria-label="Your profile"><div class="stage"><section id="profilePage">
<div class="row"><h2>Your profile</h2><button class="repeat">↻ Replay</button></div>
<section id="intro" hidden><div class="art"><div class="land"></div><div class="shade"></div><div class="stars"></div><svg id="scene" viewBox="0 0 600 500"></svg></div>
<div id="copy"><div id="old">Welcome, <span id="wrong"></span></div><div id="alias"></div></div>
<div id="swarm"></div></section>
<div id="after"><p></p><button class="primary" id="continue"></button></div></section>
</div></dialog>`
 const $=s=>root.querySelector(s)
 const card=$('dialog')
 document.body.append(host)
 $('button.repeat').onclick=()=>play(mode)
 card.onclose=()=>{if(!card.open)cancelAnimationFrame(frame)}
let mode=0,frame,actors=[],seed=1
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function prepare(i){
 const [theme,old,name,display,copy]=profiles[i]
 $('.stage').className='stage '+theme
 $('#alias').innerHTML=name+(i===0?svg(bat,'0 0 100 60'):svg([null,sitting,sigil,pencil,blade][i]))
 $('#after p').textContent=copy
 $('#scene').innerHTML=i===3?sketch:i===4?ronin:illustration(i)
 $('#scene').style.filter=''
 $('#alias').style.clipPath=''
 $('#intro').hidden=false
 seed=29
 $('.stars').innerHTML=Array.from({length:104},()=>'<b style="top:'+rand()*98+'%;left:'+rand()*100+'%;opacity:'+rand()*.68+'"></b>').join('')
 actors=[];$('#swarm').replaceChildren()
 if(i>=3)return
 for(let j=0;j<[53,12,76][i];j++){
  const vampire=i===0&&j%7===0
  const el=document.createElement('div')
  el.innerHTML=svg(i===0?vampire?vamp:bat:i===1?walking:'<path d="M5 90Q60 50 58 0L70 42Z" fill="#ff7549"/>',i===1?'0 0 140 86':i===2?'0 0 100 100':'0 0 100 65')
  const actor=el.firstChild
  $('#swarm').append(actor)
  const size=i===1?Math.min($('#intro').clientWidth*.28,145)*(rand()*.6+.62):i===0?(vampire?67:18+rand()**2*85):4+rand()*22
  actor.style.width=size+'px';actor.style.color=actor.style.fill=i===1&&j%3===1?'#e6e3de':i===0&&j%4===1?'#7783ac':'#080910'
  actors.push({actor,size,x:rand(),y:i===1?(.82-j*.061):rand(),start:i===1?j*.145:rand()*1.65,duration:1.15+rand()*1.48,vampire})
 }
}
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-clamp(x))**3
function draw(sec){
 const w=$('#intro').clientWidth,h=$('#intro').clientHeight
 const t=sec-.1,i=mode,old=profiles[i][1],opacity=ease((t-.65)/1.9)
 $('#intro').style.opacity=1
 $('.stage').classList.toggle('reveal',t>1.12)
 const progress=ease((t-.82)/2.05)
 $('.art').style.clipPath=i===1?'inset(0 '+(100-progress*100)+'% 0 0)':'inset('+(100-progress*100)+'% 0 0 0)'
 
 $('.art').style.opacity=opacity
 $('#scene').style.transform='translate(-50%,-50%) scale('+(.82+.18*ease((t-.8)/2.2))+')'
 if(i===2){
  const lightning=Math.exp(-Math.pow((t-1.74)*7,2))+.62*Math.exp(-Math.pow((t-2.85)*6,2))
  $('#stormlight').style.opacity=.5+lightning*.5
  $('#shadow').setAttribute('transform','translate(0 '+(16*(1-ease((t-1.05)/2.15)))+')')
  $('#shadow').style.opacity=ease((t-.9)/1.5)
  $('#scene').style.filter='brightness('+(1+lightning*.49)+')'
 }
 $('#old').style.opacity=clamp(t/.28)
 $('#wrong').textContent=old.slice(0,Math.round(old.length*clamp((t-.22)/1.08)))
 $('#wrong').style.setProperty('--cut',ease((t-1.82)/.54))
 for(const [el,delay] of [[$('#alias'),2.45]]){
  const f=ease((t-delay)/1.04)
  el.style.opacity=f;el.style.transform='translateY('+((1-f)*27)+'px)'
 }
 if(i===3){
  $('#ink').style.strokeDashoffset=1-clamp((t-.9)/1.65)
  $('#alias').style.clipPath='inset(0 '+(100-100*clamp((t-2.42)/.9))+'% 0 0)'
  $('.art').style.clipPath='polygon(0 0,100% 0,100% '+(progress*115-12)+'%,75% '+progress*115+'%,50% '+(progress*115-10)+'%,25% '+progress*115+'%,0 '+(progress*115-8)+'%)'
 }
 if(i===4){
  const cut=clamp((t-1.68)/.44)
  $('#swarm').style.setProperty('--slash',cut)
  $('.art').style.clipPath='inset(0 0 0 '+(100-100*ease((t-1.68)/.68))+'%)'
 }
 for(const {actor,size,x,y,start,duration,vampire} of actors){
  const f=(t-start-.22)/duration
  actor.style.display=f<=0||f>=1?'none':'block'
  if(f<=0||f>=1)continue
  const phase=t*16+x*9
  let left=w*x+Math.sin(t*4+y*6)*44-size/2,top=h-(h+size)*f
  if(i===1){
   left=-size+(w+2*size)*f;top=h*y-size*.45+Math.sin(phase*2)*3
   actor.querySelectorAll('.leg').forEach((e,n)=>e.setAttribute('transform','rotate('+(Math.sin(phase+n%2*Math.PI)*41)+' '+(n<2?91:48)+' 48)'))
  }
  actor.style.transform='translate3d('+left+'px,'+top+'px,0) rotate('+(i===1?0:20*Math.sin(phase/5))+'deg) scaleY('+(i===0&&!vampire?.33+Math.abs(Math.sin(phase))*.75:1)+')'
  actor.style.opacity=clamp((1-f)*4)*clamp(f*6)
 }
}
function play(i){
 cancelAnimationFrame(frame);mode=i;prepare(i)
 const start=performance.now()
 function tick(now){
  const t=(now-start)/1000
  draw(t)
  if(t<5.3)frame=requestAnimationFrame(tick)
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw(6)
 else frame=requestAnimationFrame(tick)
}

 return {
  close(){card.close()},
  show(i,label,next){
   $('#continue').textContent=label+' →'
   $('#continue').onclick=()=>{card.close();next?.()}
   if(!card.open)card.showModal()
   play(i)
  }
 }
}

// Original hand-drawn profile emblems, in a 600 by 500 view box.
const pencil='<path d="M10 91L17 66L72 11Q77 6 82 11L91 20Q95 25 90 30L35 85ZM20 68L16 84L32 80ZM28 64L35 71L76 30L69 23Z" fill-rule="evenodd"/>'
const blade='<path d="M10 91L30 64L17 51L23 46L37 56L84 7L96 4L91 21L45 64L55 78L50 83L36 70Z"/>'
const sketch=`
<circle cx="300" cy="253" r="202" fill="#f8d487"/>
<g stroke="#172632" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<path fill="#e75d42" d="M209 223Q91 178 38 310L130 275L94 342Q161 333 234 257Z"/>
<path fill="#213947" d="M98 185Q166 172 186 99Q203 13 300 29Q417 4 437 119Q451 169 511 171L465 240L313 302L132 242Z"/>
<path fill="none" stroke="#fbd999" d="M119 194Q242 126 300 183Q383 125 491 183M274 110L325 70M274 70L325 110"/>
<path fill="#ec6742" d="M151 236Q300 165 452 236L426 278L177 279Z"/>
<path fill="#fff2d1" d="M175 263Q299 219 424 263L410 331L364 364L371 401L331 413L300 402L270 415L229 401L237 364L188 334Z"/>
<path fill="#172632" d="M205 283Q256 256 279 303Q221 351 205 283M392 283Q347 255 320 303Q380 351 392 283M286 340L300 318L314 340Z"/>
<path fill="none" d="M239 359Q300 391 363 359M270 374V406M330 374V406M300 382V400M204 128L228 74M219 130L239 91M235 132L250 104"/>
<path fill="none" stroke="#e95932" stroke-width="10" d="M60 398Q285 466 544 388L122 448L504 425"/>
</g>
<path id="ink" stroke="#172632" fill="none" stroke-width="6" pathLength="1" stroke-dasharray="1" d="M100 350C-32 35 510 -130 536 241C558 547 89 524 73 279Q24 101 264 25"/>
`
const ronin=`
<circle cx="300" cy="240" r="206" fill="#ca442b"/>
<path fill="#f9a555" d="M71 165H248L47 174M379 117H566L395 122M392 294H588L400 302"/>
<path fill="#121219" d="M298 59L330 82L304 103Q388 112 449 181L528 213L350 240L374 290L329 335L352 361L472 409L541 480H72L129 421L220 379L239 326L206 290L204 236L62 218L166 174Q203 124 277 103L260 76Z"/>
<g fill="none" stroke="#ecac68" stroke-width="4">
<path d="M81 214Q296 178 506 214L322 222M130 200L291 111L178 193M203 190L291 111L234 187M258 185L292 111L288 185M312 186L300 111L348 186M375 190L312 111L414 190M440 198L319 111L475 202M221 256L267 269M320 270L350 250"/>
<path d="M219 345L302 398L367 362M134 427L226 401L318 464M273 391L222 368M374 389L471 433"/>
</g>
<path fill="#87291f" d="M205 280L282 304L380 272L358 329L285 366L224 334Z"/>
<path fill="#ffca82" d="M42 422Q279 354 569 75Q507 193 42 435ZM363 327L578 376L364 346Z"/>
<path fill="#0c0e14" d="M392 259L451 331L466 322L406 248Z"/>
`
