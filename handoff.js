// A single export lives in the originating tab. No inputs, permissions or
// source files are persisted or sent to the server.
export function handoff(tool,enabled=true){
 const button=document.querySelector('[data-publish="'+tool+'"]')
 const panel=button.parentElement,status=panel.querySelector('[role="status"]')
 let revision=0,payload,channel,timer
 function disconnect(){
  clearTimeout(timer)
  channel?.close()
  channel=null
 }
 function clear(){
  revision++
  disconnect()
  payload=null
  panel.hidden=true
  status.textContent=''
 }
 function fallback(){
  disconnect()
  status.textContent='Save your file, then choose it in Publish. If no tab opened, allow a new tab or '
  const link=document.createElement('a')
  link.href='publish.html'
  link.target='_blank'
  link.rel='noopener'
  link.textContent='open Publish manually'
  status.append(link,'.')
 }
 function begin({name='',price='',feature=''}={}){
  clear()
  const version=revision
  return (blob,filename)=>{
   if(!enabled||!blob?.size||version!==revision)return
   payload={file:new File([blob],filename,{type:blob.type.split(';')[0]}),name:name.trim(),price:price.trim(),feature:feature.trim()}
   panel.hidden=false
   status.textContent='Review your export in a new tab. Nothing posts automatically.'
  }
 }
 button.onclick=()=>{
  if(!payload)return
  disconnect()
  if(!window.BroadcastChannel||!window.crypto?.randomUUID){
   window.open('publish.html','_blank','noopener')
   return fallback()
  }
  try{
   const id=crypto.randomUUID()
   const sender=new BroadcastChannel('showra-'+id)
   channel=sender
   let sent=false
   sender.onmessage=({data})=>{
    if(sender!==channel)return
    if(data==='ready'&&!sent){
     sent=true
     try{sender.postMessage(payload)}catch{fallback()}
    }else if(data==='received'&&sent){
     disconnect()
     status.textContent='Export opened in Publish. Review it there before sharing.'
    }
   }
   sender.onmessageerror=fallback
   timer=setTimeout(fallback,15000)
   status.textContent='Opening Publish…'
   window.open('publish.html#receive='+id,'_blank','noopener')
  }catch{fallback()}
 }
 window.addEventListener('pagehide',disconnect)
 return {clear,begin}
}
