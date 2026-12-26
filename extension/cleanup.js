chrome.alarms.onAlarm.addListener(async alarm=>{
  if(alarm.name!=='forget')return
  const {packet}=await chrome.storage.session.get('packet')
  if(packet&&Date.now()>=packet.expires)await chrome.storage.session.remove('packet')
})
