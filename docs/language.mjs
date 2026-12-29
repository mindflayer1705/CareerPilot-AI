import {nation,region,markets,countryWords} from './geo.mjs'
import {fields,fieldTerms} from './fields.mjs'
// Local search interpretation. Never write corrections into a person's documents.
const groups = [
 'bengaluru bangalore bangaluru bengalor blr','gurugram gurgaon','mumbai bombay',
 'chennai madras','kolkata calcutta','kochi cochin','mysuru mysore',
 'mangaluru mangalore','thiruvananthapuram trivandrum','puducherry pondicherry',
 'visakhapatnam vizag','vadodara baroda','pune poona','nashik nasik',
 'varanasi banaras benares','prayagraj allahabad','hubballi hubli',
 'hyderabad hyd','ahmedabad amdavad','kozhikode calicut','coimbatore kovai',
 'bhubaneswar bubaneswar','noida','delhi','remote wfh','hybrid','onsite',
 'munich munchen','london','singapore','dubai','nyc','sanfrancisco'
]
const cities=new Map()
for(const group of groups){
 const names=group.split(' ')
 for(const name of names)cities.set(name,names[0])
}
const clean=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
 .replace(/\bwork (?:from home|remotely)\b/g,'remote').replace(/\bon[- ]site\b/g,'onsite')
 .replace(/\b(?:kl|kualalumpur)\b/g,'kuala lumpur')
 .replace(/\bnew york(?: city)?\b/g,'nyc').replace(/\bsan francisco\b/g,'sanfrancisco')
 .replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
const tokens=s=>clean(s).split(' ').filter(Boolean)
export const locationKey=s=>tokens(s).map(w=>cities.get(w)||w).join(' ')
const literal=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const common={
 'cloud computing':'cloud','data science':'data scientist','front end':'frontend','back end':'backend','full stack':'fullstack',
 'dev ops':'devops','site reliability engineer':'sre','business intelligence':'bi',
 'quality assurance':'qa','natural language processing':'nlp','user interface':'ui',
 'user experience':'ux','software development engineer':'software engineer',
 'software developer':'software engineer','sde':'software engineer','swe':'software engineer',
 'google cloud platform':'gcp','amazon web services':'aws','enginer':'engineer','ai':'artificial intelligence',
 'ml':'machine learning','data analytics':'data analyst','data analysis':'data analyst',
 'analysts':'analyst','engineers':'engineer','engineering':'engineer','developers':'developer',
 'enginner':'engineer','lerning':'learning','dev':'developer','engg':'engineer','eng':'engineer',
 'internships':'internship','interns':'intern','freshers':'fresher','trainees':'trainee'
}
// Optimal string alignment distance counts swapping neighboring letters as one typo.
function distance(a,b,limit){
 if(Math.abs(a.length-b.length)>limit)return limit+1
 let prev=Array.from({length:b.length+1},(_,i)=>i),older
 for(let i=1;i<=a.length;i++){
  const row=[i]
  let best=i
  for(let j=1;j<=b.length;j++){
   let d=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]))
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d=Math.min(d,older[j-2]+1)
   row.push(d);best=Math.min(best,d)
  }
  if(best>limit)return limit+1
  older=prev;prev=row
 }
 return prev[b.length]
}
function closest(word,dict){
 if(dict.has(word)||!/^\p{L}{4,30}$/u.test(word))return word
 let best=word,limit=word.length>=7?2:1,tie=false
 for(const candidate of dict){
  if(candidate.length<4||Math.abs(candidate.length-word.length)>limit)continue
  const d=distance(word,candidate,limit)
  if(d<limit||d===limit&&best===word){best=candidate;limit=d;tie=false}
  else if(d===limit)tie=true
 }
 return tie?word:best
}
const noise=new Set(tokens('i am im a an the me my for want need please find show give get looking search are there any as at with jobs job roles role position positions openings vacancies opportunities hiring in near around based location city and of to'))
const mapPlace=w=>cities.get(w)||w
const titleCase=s=>s.replace(/\b\w/g,c=>c.toUpperCase()).replace(/Nyc/g,'New York').replace(/Sanfrancisco/g,'San Francisco')
export function language(rules){
 const places=new Set([...cities.keys(),...countryWords,...rules.cities.flatMap(tokens),'india'])
 const aliases=new Map(Object.entries({...rules.aliases,...common}).map(([a,b])=>[clean(a),clean(b)]))
 const rx=new RegExp('(?<![a-z0-9+#])(?:'+[...aliases.keys()].sort((a,b)=>b.length-a.length).map(literal).join('|')+')(?![a-z0-9+#])','g')
 function canonical(s){
  let value=clean(s)
  for(let pass=0;pass<3;pass++){
   const next=value.replace(rx,m=>aliases.get(m))
   if(next===value)break
   value=next
  }
  return value
 }
 const domain=new Set([...fieldTerms,...fields.keys(),...Object.keys(rules.skills),...Object.values(rules.skills).flat(),...aliases.keys(),
  'cloud platform infrastructure developer engineer analyst fresher internship data science security systems specialist technology programming testing designer trainee graduate entry level junior senior software support marketing sales azure aws kubernetes docker python javascript developer database analytics engineer'].flatMap(tokens))
 const terms=new Set([...domain,...places])
 const trusted=new Set([...domain,...places].filter(w=>!['enginer','enginner','lerning'].includes(w)))
 const cache=new WeakMap()
 let current
 function index(jobs){
  if(jobs===current)return
  current=jobs
  for(const j of jobs){
   if(cache.has(j))continue
   for(const w of tokens(j.title+' '+j.company))terms.add(w)
   for(const w of tokens(j.location))if(w.length>=4&&!noise.has(w))places.add(w)
   const title=canonical(j.title),company=canonical(j.company),skills=canonical(j.skills.join(' '))
   cache.set(j,{title,company,location:locationKey(j.location),text:' '+[title,company,skills].join(' ')+' '})
  }
 }
 function cityName(value){
  return titleCase(tokens(value).map(w=>mapPlace(closest(w,places))).join(' '))
 }
 function interpret(jobs,f){
  index(jobs)
  const corrections=new Set(),locations=[],flags=new Set()
  const fix=(w,dict)=>{
   const known=dict===terms?closest(w,trusted):w
   const result=known!==w?known:closest(w,dict)
   if(result!==w)corrections.add(w+' → '+result)
   return result
  }
  const addPlace=w=>{
   const name=mapPlace(w)
   if(name!==w)corrections.add(titleCase(w)+' → '+titleCase(name))
   return name
  }
  const cityGroups=value=>{
   value=value.trim().slice(0,120)
   if(nation(value))return [clean(value)]
   const parts=value.split(',').map(s=>s.trim())
   if(parts.length===2&&nation(parts[1])&&!nation(parts[0]))value=parts[0]
   return value.replace(/\bnew delhi\b/gi,'delhi').split(/[,;|/]|\b(?:or|and)\b/i).map(part=>region(part)?locationKey(part):tokens(part).filter(w=>!noise.has(w)).map(w=>addPlace(fix(w,places))).join(' ')).filter(Boolean)
  }
  const explicit=cityGroups(f.city)
  let query=f.search.trim().slice(0,220)
   .replace(/\b(?:i['’]m|i would like|can you|could you|i have|i know|experience with|positions for|opportunities for)\b/gi,' ')
   .replace(/\bai\s*\/\s*ml\b/gi,'ai or ml')
   .replace(/\b(?:work from home|work remotely)\b/gi,'remote')
   .replace(/\bnew delhi\b/gi,'delhi')
  query=query.replace(/\bzero\s+(?:years?|yrs?)\b/gi,'0 years').replace(/\bwith\s+(?=\d+\s*(?:years?|yrs?)\b)/gi,'')
  const partTime=/\bpart[ -]?time\b/i.test(query)||f.type==='part'
  query=query.replace(/\bpart[ -]?time\b/gi,' ')
  const exp=query.match(/\b(\d{1,2}(?:\.\d+)?)\s*(?:years?|yrs?)\b(?: of)?(?: experience)?/i)
  if(exp)query=query.replace(exp[0],' ')
  const suffix=query.match(/\s+(?:in|near|around|based in)\s+(.+)$/i)
  if(suffix){
   const place=suffix[1].replace(/\b(?:jobs?|roles?|openings?|please)\b/gi,'').trim()
   if(place&&(region(place)||tokens(place).every(w=>places.has(w)||['or','and','new'].includes(w)||places.has(closest(w,places))))){
    locations.push(...cityGroups(place))
    query=query.slice(0,suffix.index)
   }
  }
  const years=exp?Number(exp[1]):f.years
  query=query.replace(/\b(?:entry[- ]level|new grad(?:uate)?|no experience)\b/gi,' fresher ')
  if(nation(query)){locations.push(clean(query));query=''}
  const alternatives=[]
  for(const part of query.split(/[,;|]|\bor\b/i)){
   const kept=[]
   for(const raw of tokens(part)){
    if(noise.has(raw))continue
    const singular=raw.endsWith('s')&&fieldTerms.includes(raw.slice(0,-1))?raw.slice(0,-1):raw
    const word=places.has(singular)||terms.has(singular)?singular:fix(singular,terms)
    if(common[word]&&['enginer','enginner','lerning'].includes(word))corrections.add(raw+' → '+common[word])
    if(cities.has(word)||rules.cities.includes(word)||word==='india'||(word.length>3&&nation(word))){
     locations.push(addPlace(word));continue
    }
    const flag=({fresher:'fresher',freshers:'fresher',intern:'intern',internship:'intern',internships:'intern',trainee:'train',training:'train'})[word]
    if(typeof flag==='string'){flags.add(flag);continue}
    kept.push(word)
   }
   if(kept.length)alternatives.push(canonical(kept.join(' ')))
  }
  const inline=[...new Set(locations)]
  const relatedCloud=title=>/\b(?:devops|sre|infrastructure|platform|solutions architect)\b/.test(title)
  const city=explicit.length?explicit:inline
  const role=alternatives.join(' or ')
  const intent=[...flags].map(x=>({intern:'internship',train:'trainee',fresher:'fresher'})[x]).join(' or ')
  const country=city.length===1?region(city[0]):undefined
  const qualified=f.city.split(',').length===2&&!nation(f.city.split(',')[0])?nation(f.city.split(',')[1]):null
  const directed=city.some(c=>!['remote','hybrid','onsite'].includes(c)&&region(c)!=='IN')
  const description=[role,partTime&&'Part-time',intent,city.map(titleCase).join(' or '),exp&&years+' years'].filter(Boolean).join(' · ')
  function match(j){
   const {title,location,text,company}=cache.get(j)
   if(qualified&&!markets(j).has(qualified))return -1
   if(city.length&&!city.some(c=>{
    const code=nation(c)
    return code?markets(j).has(code):(' '+location+' ').includes(' '+c+' ')
   }))return -1
   if(!role)return 0
   let best=-1
   for(const q of alternatives){
    if(company===q)return 60
    if(q==='cloud engineer'&&/\b(?:sales|marketing)\b/.test(title))continue
    if(title===q)return 60
    if((' '+title+' ').includes(' '+q+' ')){best=Math.max(best,48);continue}
    if(fields.has(q)){
     if(fields.get(q).test(title))best=Math.max(best,15)
     continue
    }
    const words=q.split(' ')
    const has=w=>text.includes(' '+w+' ')||w.length>=3&&!terms.has(w)&&text.includes(' '+w)
    if(words.every(has)){
     best=Math.max(best,words.every(w=>title.split(' ').includes(w))?40:25)
     continue
    }
    const platform=/\b(?:cloud|aws|azure|gcp)\b/
    if((q==='cloud engineer'||q==='cloud')&&
       (platform.test(title)||relatedCloud(title)&&platform.test(text))&&
       /\b(?:engineer|devops|sre|infrastructure|developer|architect)\b/.test(title))best=Math.max(best,10)
    else if(['frontend developer','backend developer','fullstack developer'].includes(q)&&title.split(' ').includes(words[0]))best=Math.max(best,10)
    else if(words.includes('engineer')||words.includes('developer')){
     if(words.every(w=>has(w)||w==='engineer'&&has('developer')||w==='developer'&&has('engineer')))best=Math.max(best,15)
    }
   }
   return best
  }
  return {match,years,flags,description,partTime,directed,country:qualified||country,explicitRole:!!role,role:[role,intent].filter(Boolean).join(' '),city:city.map(titleCase).join(' or '),corrections:[...corrections]}
 }
 function suggestions(text){
  const result=new Map()
  for(const w of [...new Set(tokens(text.slice(0,12000)))].slice(0,500)){
   if(['enginer','enginner','lerning'].includes(w)){result.set(w,common[w]);continue}
   if(w.length<5||domain.has(w)||noise.has(w)||terms.has(w))continue
   const correction=closest(w,domain)
   if(w!==correction&&distance(w,correction,1)===1)result.set(w,correction)
   if(result.size>=5)break
  }
  return [...result]
 }
 return {interpret,cityName,suggestions}
}
