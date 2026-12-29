// Isolate WASM and free its heap before the presenter runs.
export async function speak(script,progress=()=>{}){
 const line=String(script??'').trim()
 if(!/[a-z]/i.test(line)||line.length>240)throw Error('Enter a short English line, up to 240 characters.')
 progress('Loading the English voice on this device…')
 const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
 let timer
 try{
  return await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('The voice download or generation took too long. Check your connection and retry.')),180000)
   worker.onerror=e=>reject(Error(e.message||'Could not start the voice engine. Try an updated browser.'))
   worker.onmessage=({data})=>{
    if(data.status)progress(data.status)
    else if(data.error)reject(Error(data.error))
    else resolve(new Blob([data.wav],{type:'audio/wav'}))
   }
   worker.postMessage(line)
  })
 }finally{clearTimeout(timer);worker.terminate()}
}
