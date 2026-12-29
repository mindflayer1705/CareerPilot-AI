import {codes} from './markets.mjs'
const normalize=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const names=new Map(Object.entries(codes).map(([k,v])=>[normalize(k),v]))
const intl=Intl.DisplayNames&&new Intl.DisplayNames(['en'],{type:'region'})
for(const code of new Set([...Object.values(codes),'GE','JE','GN','TD'])){
 if(intl)names.set(normalize(intl.of(code)),code)
}
const cities=new Map()
for(const [code,locations] of Object.entries({
 MY:'kuala lumpur|kl|selangor|penang|cyberjaya|kuching|putrajaya|petaling jaya|malacca|melaka|johor|johor bahru|perak|pahang|ipoh|shah alam|subang jaya|bayan lepas|kota kinabalu|damansara|kedah|sarawak|sabah|malaysia|kualalumpur|george town',
 GB:'london|manchester|edinburgh|birmingham|leeds',JP:'tokyo|osaka',AU:'melbourne|sydney|brisbane|perth',CA:'toronto|montreal|vancouver|ottawa',US:'new york|nyc|san francisco|sanfrancisco|los angeles|chicago|seattle|boston|austin',TH:'bangkok',IE:'dublin',FR:'paris',NL:'amsterdam',ES:'madrid|barcelona',ID:'jakarta',VN:'hanoi|ho chi minh city',AE:'dubai|abu dhabi',PH:'manila|cebu',DE:'berlin|munich|hamburg|frankfurt',NZ:'auckland',SG:'singapore',IN:'chennai|mumbai|bengaluru|bangalore|delhi|hyderabad|pune|gurugram'
}))for(const city of locations.split('|'))cities.set(city,code)
export const nation=s=>names.get(normalize(s))
export const region=s=>nation(s)||cities.get(normalize(s))
export const countryWords=[...names.keys(),...cities.keys()].flatMap(s=>s.split(' '))
const cache=new WeakMap()
export function markets(j){
 if(cache.has(j))return cache.get(j)
 const found=new Set()
 if(j.india)found.add('IN')
 if(j.country)found.add(j.country)
 for(const chunk of j.location.split(/[;|/]/)){
  const parts=chunk.replace(/\b(remote|hybrid|onsite)\b/gi,'').split(/[,():·]|\s+[-–—]\s+/).map(normalize).filter(Boolean)
  const explicit=parts.map(x=>names.get(x)).filter(Boolean)
  for(const code of explicit)found.add(code)
  if(!explicit.length&&!j.country&&!j.india){
   const code=parts.map(x=>cities.get(x)).find(Boolean)
   if(code)found.add(code)
  }
 }
 cache.set(j,found)
 return found
}
export function publicLinks(role,city,code,zero,part){
 const query=[role,part?'part time':''].filter(Boolean).join(' ')
 const q=encodeURIComponent(query),l=encodeURIComponent(city)
 const links=[['LinkedIn','https://www.linkedin.com/jobs/search/?keywords='+q+'&location='+l+(zero?'&f_E=1%2C2':'')+(part?'&f_JT=P':'')]]
 const host=({MY:'my',IN:'in',SG:'sg',GB:'uk',DE:'de',AU:'au',CA:'ca',FR:'fr',JP:'jp',NZ:'nz',AE:'ae',PH:'ph'})[code]||'www'
 links.push(['Indeed','https://'+host+'.indeed.com/jobs?q='+q+'&l='+l,'soft'])
 const street=({MY:'my',SG:'sg',PH:'ph',ID:'id'})[code]
 const slug=s=>encodeURIComponent(s.trim().replace(/\s+/g,'-'))
 if(street)links.unshift(['JobStreet','https://'+street+'.jobstreet.com/'+(query?slug(query)+'-jobs':'jobs')+(city&&nation(city)!==code?'/in-'+slug(city):'')])
 if(code==='MY')links.push(['Hiredly','https://my.hiredly.com/jobs?query='+q],['MYFutureJobs','https://www.myfuturejobs.gov.my/'])
 if(code==='IN'&&query)links.push(['Naukri','https://www.naukri.com/'+slug(query.toLowerCase())+'-jobs'])
 return links
}
