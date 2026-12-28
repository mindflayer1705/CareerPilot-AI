// A conservative search preference, never a new claim added to a résumé.
export function experience(text, now=new Date()){
 const explicit=text.match(/\b(\d{1,2}(?:\.\d+)?)\+?\s*(years?|yrs?|months?)\s+(?:of\s+)?(?:(?:professional|work|relevant|industry|full.time|total)\s+)*experience\b/i)
 if(explicit){
  const years=Number(explicit[1])/(explicit[2].toLowerCase().startsWith('m')?12:1)
  if(years<=60)return {years:Math.floor(years*2)/2,experienceSource:'stated'}
 }
 const monthNames='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
 const month=value=>{
  if(/present|current|now/i.test(value))return now.getFullYear()*12+now.getMonth()
  const y=Number(value.match(/\d{4}/)[0])
  const m=monthNames.indexOf(value.slice(0,3).toLowerCase())
  return y*12+Math.max(0,m)
 }
 const date='(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+)?(?:19|20)\\d{2}'
 const ranges=new RegExp('('+date+')\\s*(?:[-–—]|to)\\s*('+date+'|present|current|now)','ig')
 const worked=new Set()
 let section=false, previous=''
 for(const line of text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean)){
  if(/^(?:(?:work|professional|employment|relevant|industry|career)\s+)?(?:experience|employment|history)\b/i.test(line))section=true
  if(/^(education|academic|projects?|certifications?|skills|internships?|volunteering|awards|training|achievements|personal details)\b/i.test(line))section=false
  if(section&&!/\b(intern(ship)?s?|volunteer|apprentice)\b/i.test(previous+' '+line)){
   for(const r of line.matchAll(ranges)){
    const start=month(r[1]),end=Math.min(month(r[2]),month('now'))
    for(let n=start;n<end;n++)worked.add(n)
   }
  }
  previous=line
 }
 if(worked.size)return {years:Math.min(60,Math.floor(worked.size/6)/2),experienceSource:'dates'}
 return {years:0,experienceSource:'default'}
}
