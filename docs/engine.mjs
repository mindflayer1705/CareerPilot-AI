import {experience} from './experience.mjs'
import {fieldSkills} from './fields.mjs'
const escapeRE=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
import {language,locationKey} from './language.mjs?v=world2'
const early=/\b(intern(ship)?|trainee|apprentice(ship)?|entry.level|junior|jr|early career|freshers?|new grad|graduate|campus|202[6-9] leadership)\b/i
const senior=/\b(staff (?:engineer|scientist|designer)|principal|sr|senior|director|lead|vp|manager|head|ii|iii|iv|architect|executive director|experienced|mid.level)\b/i
export const isSenior=j=>senior.test(j.title)||/mid.senior|director|executive|experienced/i.test(j.level||'')
export const partTime=j=>/\bpart[ -]?time\b/i.test([j.employment,j.level,j.title].join(' '))
export const intern=j=>/\bintern(ship)?\b/i.test(j.title+' '+(j.level||'')+' '+(j.employment||''))
export const trainee=j=>j.training||/\b(trainee|apprentice(ship)?)\b/i.test(j.title)
export const starter=j=>!isSenior(j)&&!j.months&&(j.months===0||/^entry$/i.test(j.level||"")||early.test(j.title+' '+(j.level||''))||intern(j))
// Some feeds put the minimum only in the title. Do not mistake a contract duration for experience.
export function listing(j,now=Date.now()){
 const title=j.title.replaceAll('_',' ')
 const day=/\bwalk[ -]?in\b/i.test(title)&&title.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})(?:,?\s+(20\d\d))?\b/i)
 if(day){
  const posted=new Date(j.date)
  let year=Number(day[3])||posted.getUTCFullYear()
  const event=()=>Date.parse(day[1]+' '+day[2]+' '+year+' UTC')
  // A December announcement can invite applicants to a January drive.
  if(!day[3]&&posted.getUTCMonth()===11&&/^jan/i.test(day[2]))year++
  if(event()+86400000<now)return []
 }
 const requirement=title.match(/\b(\d{1,2})\s*(?:\+|to\s*\d+|[-–]\s*\d+)?\s*(?:yrs?|years?)\b/i)
 if(requirement&&!/\b(contract|duration|term|bond|commitment|age|old)\b/i.test(title)){
  j.months=Math.max(j.months||0,Number(requirement[1])*12)
 }
 return [j]
}
export function matcher(rules){
 const {skills,aliases,titles,cities}=rules
 Object.assign(skills,fieldSkills,{'Cloud Engineer':['aws','azure','gcp','cloud computing','kubernetes','terraform'],'Business Analyst':['business analysis','business intelligence','excel','sql','power bi','dashboards','sap'],'Product Analyst':['product analytics','data analysis','sql','a/b testing','excel'],'AI Engineer':['artificial intelligence','machine learning','deep learning','generative ai','nlp'],'Research Analyst':['research','financial analysis','statistics','data analysis']})
 Object.assign(aliases,{'ms excel':'excel','powerbi':'power bi','data analytics':'data analysis','dashboard':'dashboards','ml':'machine learning','ai':'artificial intelligence','js':'javascript','springboot':'spring boot','sklearn':'scikit-learn','react.js':'react'})
 const reader=language(rules)
 const patterns=Object.entries(skills).map(([role,terms])=>[role,terms,new RegExp('(?:^|[^a-z])(?:'+(titles[role]||escapeRE(role))+'|'+escapeRE(role)+')(?![a-z])','i')])
 const vocab=[...new Set([...Object.values(skills).flat(),...Object.keys(aliases)])].sort((a,b)=>b.length-a.length)
 const lexicon=new RegExp('(?<![a-z0-9+#])('+vocab.map(escapeRE).join('|')+')(?![a-z0-9+#])','gi')
 const india=new RegExp('\\b(?:india|bengaluru|gurugram|'+cities.map(escapeRE).join('|')+')\\b','i')
 const detect=text=>[...new Set(Array.from(text.toLowerCase().matchAll(lexicon),m=>aliases[m[0]]||m[0]))]
 function analyze(text){
  const found=detect(text),roles=[]
  for(const [name,terms,regex] of patterns){
   const n=terms.filter(x=>found.includes(x)).length
   if(regex.test(text)||n>=2)roles.push([name,n+(regex.test(text)?4:0)])
  }
  const year=Number(text.match(/(?:graduat\w*|class of|expected|batch|b\.?\s?tech|b\.e\b|bachelor)[^\n]{0,60}?\b(20[2-3]\d)\b/i)?.[1])
  return {found,roles:roles.sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,5),year,...experience(text)}
 }
 function score(j,profile){
  const titleSkills=detect(j.title)
  const shared=profile.found.filter(x=>j.skills.includes(x)||titleSkills.includes(x))
  const role=patterns.find(([name,,rx])=>profile.roles.includes(name)&&rx.test(j.title))
  const strong=shared.filter(x=>!['git','excel','research','html','css','sql'].includes(x))
  let points=(role?10:0)+shared.length*2+titleSkills.filter(x=>shared.includes(x)).length*3
  if(!role&&!titleSkills.some(x=>shared.includes(x))&&shared.length<2&&!strong.length)points=0
  return {points,shared,role:role?.[0]}
 }
 function filter(jobs,p,f){
  const query=f.query||reader.interpret(jobs,f)
  const {years,flags}=query
  const fresher=years!==''&&Number(years)===0
  const rows=[]
  for(const j of jobs){
   if(!f.world&&!query.directed&&!j.india)continue
   if(query.partTime&&!partTime(j))continue
   if(years!==''&&(j.months>Number(years)*12||Number(years)===0&&isSenior(j)))continue
   if(flags.size&&!(flags.has('fresher')&&starter(j)||flags.has('intern')&&intern(j)||flags.has('train')&&trainee(j)))continue
   const relevance=query.match(j)
   if(relevance<0)continue
   if(p?.year&&j.years?.length&&!j.years.includes(p.year))continue
   if(f.type==='zero'&&(j.months!==0||isSenior(j))||f.type==='starter'&&!starter(j)||f.type==='intern'&&!intern(j)||f.type==='train'&&!trainee(j)||f.type==='unknown'&&j.months!=null)continue
   const result=p?score(j,p):{points:0,shared:[]}
   if(p&&!result.points&&!query.explicitRole&&!query.partTime&&!flags.size&&!f.type)continue
   rows.push({j,...result,related:relevance===10||relevance===15,rank:relevance*10+result.points+(starter(j)&&(p?.years===0||!p)?12:0)+(j.months===0?2:0)})
  }
  // Keep unsupported experience requirements behind confirmed beginner roles.
  const cutoff=new Date(Date.now()-365*86400000).toISOString().slice(0,10)
  const old=j=>j.date&&j.date<cutoff?1:0
  const tier=j=>starter(j)?2:(!isSenior(j)&&trainee(j)&&!j.months?1:0)
  return rows.sort((a,b)=>(fresher?tier(b.j)-tier(a.j):0)||old(a.j)-old(b.j)||b.rank-a.rank||(b.j.date||'').localeCompare(a.j.date||''))
 }
 function normalize(board,data){
  const source=board[0],name=board.slice(2)
  if(source==='w')return data.jobs.flatMap(x=>{
   if(!x.country||!x.title||!x.url?.startsWith('https://apply.workable.com/'))return []
   return [{board,title:x.title,company:data.name,url:x.url,location:[x.city,x.state,x.country].filter(Boolean).join(', '),
    date:(x.published_on||'').slice(0,10),india:x.country==='India',skills:detect(x.title),level:x.experience||''}]
  })
  return (data.content||data.jobs||data).flatMap(x=>{
   const smart=source==='s',lever=source==='l',green=source==='g'
   const title=x.name||x.text||x.title
   const location=smart?[x.location.city,'India'].filter(Boolean).join(', '):lever?(x.categories?.allLocations||[x.categories?.location]).join(' / '):green?x.location.name:x.location
   const url=smart?'https://jobs.smartrecruiters.com/'+name+'/'+x.id:x.hostedUrl||x.absolute_url||x.jobUrl
   if(!title||!location||!/^https:\/\//.test(url)||x.isListed===false||smart&&x.location.country!=='in')return []
   const body=(lever?[x.descriptionPlain,...(x.lists||[]).map(l=>l.content)].join(' '):x.descriptionPlain||x.content||'').replace(/&lt;.*?&gt;|<[^>]+>|&nbsp;/g,' ')
   const exp=[...body.matchAll(/\b(\d{1,2})\+?\s*(?:[-–]\s*\d+)?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:professional |relevant |work )?experience/gi)].map(m=>Number(m[1])*12)
   const months=exp.length?Math.max(...exp):/\b(no (?:prior )?experience required|freshers? welcome)\b/i.test(body)?0:null
   const date=x.releasedDate||x.first_published||x.publishedAt||x.createdAt
   return [{board,title,location,url,employment:x.typeOfEmployment?.label||x.categories?.commitment||x.employmentType||'',company:x.company?.name||name[0].toUpperCase()+name.slice(1),india:smart||india.test(location)||india.test(locationKey(location)),date:date?new Date(date).toISOString().slice(0,10):'',skills:detect(title+' '+body),months,level:x.experienceLevel?.label,training:/structured training|training provided|on.the.job training/i.test(body)}]
  })
 }
 return {analyze,filter,normalize,...reader}
}
