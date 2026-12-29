// Members see public openings from additional boards, with the same eligibility checks.
export function extend(base,extra){
 const seen=new Set(base.map(j=>j.url))
 return base.concat(extra.filter(j=>{
  if(seen.has(j.url))return false
  seen.add(j.url)
  return true
 }))
}
export function skillsReport(rows,known=[]){
 const counts=new Map()
 for(const {j} of rows)for(const skill of new Set(j.skills||[]))counts.set(skill,(counts.get(skill)||0)+1)
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([skill,count])=>({skill,count,known:known.includes(skill)}))
}
export const passes=[
 ['Midnight patrol','Sweep the skyline',`<g class="radar"><circle cx="100" cy="55" r="48"/><circle cx="100" cy="55" r="32"/><circle cx="100" cy="55" r="16"/><path d="M100 1V109M46 55H154"/><path class="sweep" fill="currentColor" opacity=".65" d="M100 55L100 7A48 48 0 0 1 136 23Z"/></g><circle cx="76" cy="31" r="3" fill="currentColor"/><circle cx="129" cy="62" r="3" fill="currentColor"/>`],
 ['The moon room','Open the moon room',`<defs><mask id="moonCut"><circle cx="102" cy="57" r="38" fill="white"/><circle class="eclipse" cx="121" cy="42" r="34" fill="black"/></mask></defs><circle cx="102" cy="57" r="39" fill="currentColor" mask="url(#moonCut)"/><path d="M59 8V28M49 18H69M145 67V93M132 80H158M140 24V36M134 30H146"/>`],
 ['Beyond the static','Tune the signal',Array.from({length:31},(_,i)=>`<path class="wave" style="animation-delay:-${i*.06}s" d="M${22+i*5} 55v${3+Math.sin(i*.85)**2*38}M${22+i*5} 55v-${3+Math.sin(i*.85)**2*38}"/>`).join('')],
 ['Uncharted waters','Follow the map',`<path stroke-dasharray="4 5" d="M17 83Q60 11 87 61T159 30"/><path d="M150 21L168 39M168 21L150 39"/><g class="course"><circle cx="69" cy="51" r="30"/><path fill="currentColor" d="M88 21L74 56L50 81L63 46Z"/><path d="M48 38L90 64"/></g>`],
 ['The quiet summit','Part the mist',`<circle class="sunrise" cx="115" cy="42" r="27" fill="currentColor"/><path fill="#161518" d="M10 96L64 40L93 69L123 54L175 95"/><path d="M47 58L61 51L65 59L72 50M14 80H100M91 88H179M125 73H171"/>`]
]

import {codes} from './markets.mjs'
const countryCache=new WeakMap()
export function countries(job){
 if(countryCache.has(job))return countryCache.get(job)
 const found=new Set(job.india?['IN']:[])
 for(const part of job.location.toLowerCase().split(/[,;:/|()·]|\s+[-–—]\s+/)){
  const name=part.replace(/\b(remote|hybrid|onsite)\b/g,'').trim()
  if(Object.hasOwn(codes,name))found.add(codes[name])
 }
 countryCache.set(job,found)
 return found
}
const regions=Intl.DisplayNames&&new Intl.DisplayNames(['en'],{type:'region'})
export function marketLabel(code){
 const flag=String.fromCodePoint(...Array.from(code,c=>127397+c.charCodeAt(0)))
 return flag+' '+(regions?.of(code)||code)
}

// Local content-based recommendations. Only rank jobs already through every active filter.
// Binary term frequency and smoothed inverse document frequency weight uncommon terms.
export function similarJobs(selected,rows){
 const terms=j=>new Set([
  ...j.title.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(x=>x.length>2&&!/^(the|and|for|senior|junior|intern|entry|fresher|graduate|remote|hybrid|india|level|new|job|full|time|part|trainee|associate|assistant|manager|engineer|specialist|analyst|developer|lead|\d+)$/.test(x)),
  ...(j.skills||[]).map(x=>'skill · '+x)
 ])
 const skip=new Set(selected.map(j=>j.url))
 const refs=selected.map(terms)
 const docs=rows.map(({j})=>({j,t:terms(j)}))
 const df=new Map()
 for(const {t} of docs)for(const x of t)df.set(x,(df.get(x)||0)+1)
 const weight=x=>(1+Math.log((1+docs.length)/(1+(df.get(x)||0))))**2
 const norm=t=>Math.sqrt([...t].reduce((sum,x)=>sum+weight(x),0))||1
 const best=[]
 for(const {j,t} of docs){
  if(skip.has(j.url))continue
  let score=0,shared=[]
  for(const ref of refs){
   const common=[...ref].filter(x=>t.has(x))
   if(!common.length||common.length===1&&common[0].startsWith('skill · '))continue
   const cosine=common.reduce((sum,x)=>sum+weight(x),0)/(norm(t)*norm(ref))
   if(cosine>score){score=cosine;shared=common}
  }
  if(score>=.18)best.push({j,score,shared})
 }
 return best.sort((a,b)=>b.score-a.score).slice(0,5)
}
