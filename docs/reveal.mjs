const themes=['bat','cat','red','sketch','ronin']
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
// Animation assets are public; the signed-in account supplies its own private copy.
export function themeFor(presentation){
 if(!presentation||typeof presentation!=='object')return -1
 const i=themes.indexOf(presentation.theme)
 return i>=0&&['alias','old_name','copy'].every(k=>typeof presentation[k]==='string'&&presentation[k].trim()&&presentation[k].length<=240)?i:-1
}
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
// Anchor each decoration to actual glyphs so the position follows the font.
// Original letter ornaments. All geometry scales with the name.
const hat=`
<path fill="#ffcd71" d="M23 42Q25 6 55 6Q85 6 88 42Z"/>
<path fill="#ffe2a1" d="M29 30Q34 7 59 9Q39 11 36 31Z"/>
<path stroke="#ab562a" stroke-width="2" stroke-linecap="round" fill="none" d="M46 18l-1 5m10-8v5m10-2 1 5M74 23l1 4"/>
<path fill="#ea4731" d="M24 30Q54 36 86 30L88 42Q54 47 22 42Z"/>
<path fill="#b25a24" d="M2 46Q5 58 55 58Q105 57 108 46Z"/>
<path fill="#ffce74" d="M2 46Q4 42 24 40Q56 46 87 40Q107 42 108 46C105 57 4 57 2 46Z"/>
<path stroke="#fff1c2" stroke-width="2" fill="none" d="M7 46Q15 51 40 51"/>`
const blade=`
<path fill="#fff9e7" d="M64 36Q161 38 237 7Q218 35 65 45Z"/>
<path fill="#bc9c77" d="M65 36Q160 38 236 7Q168 36 65 41Z"/>
<path fill="#f4be70" d="M54 24Q60 18 63 24L68 55Q64 61 60 56Z"/>
<path stroke="#ffdc98" stroke-width="3" fill="#391f1a" d="M6 41L55 35L57 47L8 53Z"/>
<path stroke="#ffc678" stroke-width="4" fill="none" d="M11 41l8 10 6-12 8 10 6-12 9 10 5-10"/>
<path fill="#ed6340" d="M13 47C5 64 28 57 39 72C32 55 16 61 13 47M14 48Q10 63 4 65Q17 64 14 48"/>
<path fill="#ffe9b5" d="M182 3L185 17L195 20L185 22L182 36L179 22L169 20L179 17Z"/>`
function lettering(i,name){
 if(i<2)return escapeText(name)+(i===0?svg(bat,'0 0 100 60'):svg(sitting))
 if(i>=3){
  const anchor=i===3?0:Math.max(0,name.indexOf('S'))
  return escapeText(name.slice(0,anchor))+'<span class="perch">'+escapeText(name[anchor])+'<span id="crest" aria-hidden="true">'+(i===3?svg(hat,'0 0 110 60'):svg(blade,'0 0 240 76'))+'</span></span>'+escapeText(name.slice(anchor+1))
 }
 const pivot=Math.min(4,name.length-1), suffix=name.endsWith('.')?'.':''
 return escapeText(name.slice(0,pivot))+'<span class="perch">'+escapeText(name.slice(pivot,suffix?-1:undefined))+'<span id="crest" aria-hidden="true">'+svg(creature,'0 50 600 375')+'</span></span>'+suffix
}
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

export function signature(i,presentation){
 if(!themes[i])return null
 const art=[svg(bat,'0 0 100 60'),svg(sitting),svg(creature,'0 50 600 375'),svg(hat,'0 0 110 60'),svg(blade,'0 0 240 76')]
 return {id:themes[i],alias:themeFor(presentation)===i?presentation.alias:'',art:art[i],
   hint:['Gotham has a new lead.','A quiet moment before the chase.','A signal from the Upside Down.','A new island on the horizon.','A moment of stillness before the strike.'][i]}
}
export function profileReveal(){
 const host=document.createElement('div')
 const root=host.attachShadow({mode:'open'})
 root.innerHTML=`<link rel="stylesheet" href="reveal.css?v=club1"><dialog aria-label="Your profile"><div class="stage"><section id="profilePage">
<div class="row"><h2>Your profile</h2><button class="repeat">↻ Replay</button></div>
<section id="intro" hidden><div class="art"><div class="land"></div><div class="shade"></div><div class="stars"></div><div id="portrait"></div><svg id="scene" viewBox="0 0 600 500"></svg></div>
<div id="copy"><div id="old">Welcome, <span id="wrong"></span></div><div id="alias"></div></div>
<div id="swarm"></div></section>
<div id="after"><p></p><button class="primary" id="continue"></button></div></section>
</div></dialog>`
 const $=s=>root.querySelector(s)
 const card=$('dialog')
 document.body.append(host)
 $('button.repeat').onclick=()=>play(mode,true)
 card.onclose=()=>{if(!card.open)cancelAnimationFrame(frame)}
let mode=0,frame,actors=[],seed=1,presentation=null
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function prepare(i){
 const theme=themes[i], {alias:name,copy}=presentation
 $('.stage').className='stage '+theme
 $('#alias').setAttribute('aria-label',name)
 $('#alias').innerHTML=lettering(i,name)
 $('#portrait').innerHTML=i>=3?'<span></span>':''
 const invitations=[
  'A special invitation to the rooftop. Sweep the city for openings on extra boards.',
  'We saved this seat just for you. Take a quiet look through extra listings.',
  'A private frequency, just for you. Tune in to more employers.',
  'A chart drawn just for you. Sail beyond the usual job boards.',
  'A personal invitation to the summit. Compare the roles worth pursuing.'
 ]
 $('#after p').textContent=card.classList.contains('club')?invitations[i]:copy
 $('#scene').innerHTML=i===3?voyage:i===4?autumn:illustration(i)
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
 const t=sec-.1,i=mode,old=presentation.old_name,opacity=ease((t-.65)/1.9)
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
 if(i>=2){
  const f=ease((t-3.06)/.75)
  $('#crest').style.opacity=f
  $('#crest').style.transform=i===4
   ? 'translateX('+((f-1)*65)+'%)'
   : 'translateY('+((f-1)*18)+'px) rotate('+((1-f)*(i===3?-36:0))+'deg) scale('+(f+.1*Math.sin(f*Math.PI))+')'
 }
 if(i>=3){
  const sail=i===3, reveal=ease((t-(sail?.62:1.26))/1.28)
  $('.art').style.clipPath='none'
  $('#portrait').style.clipPath=sail?'circle('+(reveal*72)+'%)':'inset(0 '+(100-reveal*100)+'% 0 0)'
  $('#portrait span').style.transform='scale('+(1+.18*(1-reveal))+')'
  $('#scene').style.transform='translate(-50%,-50%)'
  $('#trace').style.strokeDashoffset=1-clamp((t-.7)/1.8)
  if(sail){
   $('#alias').style.clipPath='inset(-150% '+(100-175*clamp((t-2.42)/.84))+'% -40% -20%)'
   const travel=clamp((t-.65)/2.35)
   $('#ship').setAttribute('transform','translate('+(30+540*travel)+' '+(430+12*Math.sin(15*travel))+') rotate('+(10*Math.cos(15*travel))+')')
   $('#ship').style.opacity=clamp((1-travel)*6)
  }else{
   $('#swarm').style.setProperty('--slash',clamp((t-1.63)/.53))
   $('#wisps').style.transform='translateY('+(-85*ease((t-1.75)/2.4))+'px)'
   $('#wisps').style.opacity=clamp((t-1.75)*2)*clamp((4.7-t)*.8)
  }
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
function play(i,explicit=false){
 cancelAnimationFrame(frame);mode=i;prepare(i)
 const start=performance.now()
 function tick(now){
  const t=(now-start)/1000
  draw(t)
  if(t<5.3)frame=requestAnimationFrame(tick)
 }
 if(!explicit&&matchMedia('(prefers-reduced-motion: reduce)').matches)draw(6)
 else frame=requestAnimationFrame(tick)
}

 return {
  close(){card.close()},
  reset(){cancelAnimationFrame(frame);card.close();presentation=null;$('#alias').replaceChildren();$('#alias').removeAttribute('aria-label');$('#wrong').textContent='';$('#after p').textContent='';$('#continue').onclick=null},
  show(i,label,next,explicit=false,pro=false,personal=null){
   if(i<0||themeFor(personal)!==i)return
   presentation=personal
   $('#profilePage h2').textContent=pro?'✦  Pro access granted':'Your profile'
   card.classList.toggle('club',pro)
   $('#continue').textContent=label+' →'
   $('#continue').onclick=()=>{card.close();next?.()}
   if(!card.open)card.showModal()
   play(i,explicit)
  }
 }
}

const voyage=`
<g fill="none" stroke="#ffc27e" stroke-linecap="round">
 <path id="trace" pathLength="1" stroke-dasharray="1" stroke-width="4"
 d="M-155 320Q40 389 100 277C150 190 4 193 39 283C102 425 125 110 224 65C500 -71 617 357 355 441C92 526 -18 39 324 45C536 48 452 358 641 232Q712 192 761 219"/>
 <circle cx="300" cy="250" r="229" stroke-dasharray="3 14" stroke-width="3"/>
 <path d="M-75 159L-29 192M-33 151L-69 198M580 319L632 355M628 314L589 358" stroke-width="7"/>
</g>
<g id="ship" fill="#ffc989" stroke="#411415" stroke-width="3">
 <path d="M-44 -2Q0 8 44 -10L25 17H-25ZM1 -8V-76L39 -60L4 -52M-4 -53L-37 -12H-4ZM7 -48Q35 -40 34 -14H7Z"/>
</g>`
const autumn=`
<g fill="none" stroke="#f6bf81">
 <circle id="trace" cx="300" cy="250" r="211" stroke-width="4" pathLength="1" stroke-dasharray="1"/>
 <circle cx="300" cy="250" r="226" stroke-width="2" stroke-dasharray="66 18 9 16"/>
 <path d="M-131 463Q104 439 173 396M430 92Q600 48 700 -24" stroke-width="4"/>
</g>
<g id="wisps" fill="#f3a061">${Array.from({length:16},(_,j)=>
 '<path transform="translate('+((j%2?525:-155)+(j*53)%230)+' '+(180+j*21)+') scale('+(j%4+1)*.45+')" d="M0 0Q-10 -16 12 -25Q15 -7 0 0Z"/>').join('')}</g>`
