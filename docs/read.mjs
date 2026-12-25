export async function readResume(file){
 if(file.size>10*1024*1024)throw Error('Choose a file under 10 MB, or paste your résumé text.')
 const ext=file.name.split('.').pop().toLowerCase()
 if(ext==='txt')return file.text()
 if(ext==='docx'){
  const {unzipSync,strFromU8}=await import('./vendor/zip.mjs')
  let size=0
  const xml=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
   if(!/^word\/(document|header\d+|footer\d+)\.xml$/.test(entry.name))return false
   size+=entry.originalSize
   if(size>12*1024*1024)throw Error('Document too large. Paste your résumé instead.')
   return true
  }})
  return Object.values(xml).map(value=>{
   const text=strFromU8(value)
   if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Unsupported document.')
   const doc=new DOMParser().parseFromString(text,'application/xml')
   return [...doc.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).join('\n')
  }).join('\n')
 }
 if(ext==='pdf'){
  const pdf=await import('./vendor/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href
  const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,stopAtErrors:false})
  try{
   const doc=await task.promise, pages=[]
   if(doc.numPages>40)throw Error('Choose a PDF with 40 pages or fewer.')
   for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i), content=await page.getTextContent()
    pages.push(content.items.map(t=>(t.str||'')+(t.hasEOL?'\n':' ')).join(''))
    page.cleanup()
   }
   return pages.join('\n')
  }finally{await task.destroy()}
 }
 throw Error('Choose a PDF, DOCX or TXT file, or paste the text.')
}
