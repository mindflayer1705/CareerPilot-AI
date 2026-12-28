// Broad field requests expand only against titles. Specific phrases stay specific.
const groups=[
 ['nurse|nursing',/\b(nurses?|nursing|midwife)\b/i],
 ['photography|photographer',/\b(photography|photographer|photo editor|retoucher|videographer)\b/i],
 ['art|arts|artist|artists|creative arts|visual arts',/\b(arts?|artists?|illustrat(or|ion)|graphic(s)? design(er)?|visual designer|animator|animation|storyboard|concept design|painter|motion graphics|compositor|vfx|sculptor|matte painting|retoucher|character design)\b/i],
 ['accounting',/\b(accounting|accountants?|accounts payable|accounts receivable|bookkeeper|payroll)\b/i],
 ['finance|financial|commerce',/\b(finance|financial|accounting|accountants?|accounts payable|accounts receivable|banking|tax|audit(or)?|treasury|investment|equity research|fp a|bookkeeper|payroll|credit analyst|controller|actuary)\b/i],
 ['healthcare|medical|health care',/\b(clinical|doctor|medical|nurse|nursing|pharmacy|pharmacist|healthcare|physician|dentist|patient|therapist|radiolog\w*|hospital)\b/i],
 ['teacher|teaching',/\b(teacher|teaching|tutor|instructor|lecturer|professor|educator|faculty)\b/i],
 ['education',/\b(teacher|teaching|tutor|instructor|lecturer|professor|educator|education|curriculum|academic|faculty|school)\b/i],
 ['hospitality|hotel|hotels',/\b(chef|housekeeping|hotel|hospitality|barista|bartender|waiter|banquet|front office|guest relations|food and beverage|restaurant|concierge|steward|commis|sous chef)\b/i],
 ['design|designer',/\b(design|designer|ux|ui|typography|interior architect)\b/i],
 ['marketing|advertising',/\b(marketing|social media|brand|seo|advertising|campaign|media planner|media buyer|public relations|copywriter)\b/i],
 ['writing|writer|journalism',/\b(writer|writing|copywriter|editorial|journalist|reporter|proofreader|editor|publishing)\b/i],
 ['law|legal',/\b(legal|lawyer|paralegal|counsel|attorney|litigation|law)\b/i],
 ['hr|human resources|recruitment',/\b(hr|hrbp|human resources|talent acquisition|recruiter|recruitment|people operations)\b/i],
 ['logistics|supply chain',/\b(logistics|supply chain|warehouse|procurement|freight|sourcing|inventory|shipping)\b/i],
 ['manufacturing|production',/\b(manufacturing|machinist|plant|assembly|production operator|factory|welder|cnc)\b/i],
 ['agriculture|farming',/\b(agronom\w*|agriculture|farming|crop|seeds?|agricultural|horticulture)\b/i],
 ['pharma|pharmaceutical',/\b(pharma\w*|drug safety|formulation|medical representative|clinical research|pharmacovigilance)\b/i],
 ['retail',/\b(retail|store manager|store associate|merchandiser|cashier|store assistant|shop assistant)\b/i],
 ['sales',/\b(sales|business development|retail|store manager|merchandiser|cashier|account executive)\b/i],
 ['technology|software|it',/\b(software|developer|devops|cloud|it|cybersecurity|machine learning|data scientist|programmer|full stack|backend|frontend)\b/i]
]
export const fields=new Map(groups.flatMap(([labels,pattern])=>labels.split('|').map(label=>[label,pattern])))
export const fieldTerms=['artist','illustrator','photographer','editor','designer','chef','accountant','auditor','nurse','pharmacist','teacher','electrician','mechanic','carpenter','barista','driver','animator','copywriter','lawyer','journalist','receptionist','architect','doctor','dentist','scientist','technician','cashier','plumber','painter','aviation','pilot','music','musician','dancer','graphic','fashion','hospitality','banker','hospital','cooking','cook','biology','chemist','marketing','retail','consultant']
export const fieldSkills={
 Artist:['illustration','digital painting','concept art','procreate','character design','fine arts','sketching','sculpting'],
 Animator:['animation','storyboarding','maya','blender','after effects','rigging'],
 Photographer:['photography','lightroom','photo editing'],
 Teacher:['teaching','lesson planning','curriculum design','classroom management'],
 Nurse:['nursing','patient care','triage','clinical care'],
 Chef:['culinary arts','food safety','food preparation','menu planning'],
 Lawyer:['legal research','litigation','contract drafting'],
 'Supply Chain Analyst':['inventory management','logistics','procurement','supply chain']
}
// Keep pagination stable across renders. A new page load gets a new seed.
export function explore(rows,seed){
 let n=seed>>>0
 function random(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
 function shuffle(items){
  for(let i=items.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1))
   ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
 }
 const buckets=new Map()
 for(const row of shuffle([...rows])){
  const index=groups.findIndex(([,rx])=>rx.test(row.j.title))
  if(!buckets.has(index))buckets.set(index,[])
  buckets.get(index).push(row)
 }
 const out=[],queue=shuffle([...buckets.values()])
 while(queue.length){
  for(let i=queue.length-1;i>=0;i--){
   out.push(queue[i].pop())
   if(!queue[i].length)queue.splice(i,1)
  }
 }
 return out
}
