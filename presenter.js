import {speak} from './speech/index.js'
const $=s=>document.querySelector(s)
const form=$('form'), fields=$('fieldset'), status=$('#status'), progress=$('progress'), video=$('video')
const photos={}, defaults={portrait:'media/presenter.jpg',product:'media/headphones.jpg'}
const preview=k=>$(k==='portrait'?'#facePreview':'#itemPreview')
let engine, runtime, supported=false, busy=false
const generation={product:0,portrait:0}
const message=(text,error=false)=>{status.textContent=text; status.classList.toggle('error',error)}
function clearMovie(){
 video.pause()
 if(video.hasAttribute('src')){
  URL.revokeObjectURL(video.src)
  video.removeAttribute('src')
  video.load()
 }
 video.hidden=$('#ready').hidden=true
 $('#save').removeAttribute('href')
 $('#mock').hidden=false
 $('aside').classList.remove('complete')
 message('')
}
function updatePreview(){
 const {product,portrait}=photos
 let caption='Example layout'
 if(product && portrait){
  if(product.sample && portrait.sample)caption='Example photos ready'
  else if(product.sample)caption='Using example product'
  else if(portrait.sample)caption='Using example portrait'
  else caption='Both photos ready'
 }else if(product)caption='Add a model photo'
 else if(portrait)caption='Add a product photo'
 $('#tag').textContent=caption
 // Once a user adds a photo, leave the other slot empty until chosen.
 for(const k in defaults)preview(k).classList.toggle('vacant',!!(product||portrait)&&!photos[k])
}
function remove(k){
 if(photos[k])URL.revokeObjectURL(photos[k].url)
 delete photos[k]
 preview(k).src=defaults[k]
 const label=$('#'+k).parentElement,img=label.querySelector('img')
 img.hidden=true;img.removeAttribute('src')
 label.querySelector('small').textContent=k==='portrait'?'Choose portrait':'Choose image'
 preview(k).alt=k==='portrait'?'Example portrait':'Example product'
 updatePreview()
}
async function choose(k,file,sample=false){
 const id=++generation[k]
 clearMovie()
 remove(k)
 if(!file)return
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024**2)throw Error('Choose a JPG, PNG or WebP under 20 MB.')
  const url=URL.createObjectURL(file)
  const img=new Image()
  img.src=url
  try{await img.decode()}catch{URL.revokeObjectURL(url);throw Error('Cannot read this image. Try a JPG.')}
  if(id!==generation[k]){URL.revokeObjectURL(url);return}
  if(Math.min(img.width,img.height)<128){URL.revokeObjectURL(url);throw Error('Use a larger image, at least 128 pixels on both sides.')}
  photos[k]={img,url,sample}
  const label=$('#'+k).parentElement,thumb=label.querySelector('img')
  thumb.src=preview(k).src=url
  preview(k).alt=k==='portrait'?'Your chosen portrait':'Your product photo'
  thumb.hidden=false
  label.querySelector('small').textContent='Replace'
  updatePreview()
 }catch(e){message(e.message,true)}
}
for(const k in defaults)$('#'+k).onchange=e=>{
 $('#permission').checked=false
 choose(k,e.target.files[0])
}
$('#script').oninput=()=>{
 clearMovie()
 $('#count').textContent=$('#script').value.length+' / 80'
}
$('#sample').onclick=async()=>{
 fields.disabled=true
 try{
  HTMLFormElement.prototype.reset.call(form)
  for(const k of Object.keys(defaults)){
   const r=await fetch(defaults[k])
   if(!r.ok)throw Error()
   await choose(k,await r.blob(),true)
  }
  $('#script').value='Take a closer look at these black headphones.'
  $('#script').oninput()
  message('Showra example selected. You may use these samples for this demo.')
 }catch{message('Could not load the example. Try your own photos.',true)}
 finally{fields.disabled=false}
}
form.onreset=()=>{
 if(busy)return
 clearMovie()
 for(const k in defaults){generation[k]++;remove(k)}
 $('#count').textContent='0 / 80'
 if(engine?.avatar){engine.avatar.destroy();engine.avatar=null;engine.photo=null;engine.maps=null;engine.fS?.dispose();engine.fS=null}
}
function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
async function portrait(img){
 const s=Math.min(1,840/Math.max(img.width,img.height))
 const c=canvas(2*Math.round(img.width*s/2),2*Math.round(img.height*s/2))
 const ctx=c.getContext('2d')
 ctx.fillStyle='#faf9f5';ctx.fillRect(0,0,c.width,c.height)
 ctx.drawImage(img,0,0,c.width,c.height)
 return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Could not prepare portrait.')),'image/jpeg',.97))
}
// Render the source product independently of the generative network.
function layout(face,item){
 const width=540,height=960,split=576
 const output=canvas(width,height),ctx=output.getContext('2d',{alpha:false})
 function backdrop(img,y,h){
  const scale=Math.max(width/img.width,h/img.height)*1.18
  const w=img.width*scale,sh=img.height*scale
  ctx.save()
  ctx.beginPath();ctx.rect(0,y,width,h);ctx.clip()
  ctx.fillStyle='#f3f0e9';ctx.fillRect(0,y,width,h)
  ctx.filter='blur(22px) brightness(.78)'
  ctx.drawImage(img,(width-w)/2,y+(h-sh)/2,w,sh)
  ctx.restore()
 }
 function fit(img,y,h){
  const scale=Math.min(width/img.width,h/img.height)
  const w=img.width*scale,sh=img.height*scale
  ctx.drawImage(img,(width-w)/2,y+(h-sh)/2,w,sh)
 }
 backdrop(face,0,split)
 backdrop(item,split,height-split)
 fit(item,split,height-split)
 let source
 return {width,height,paint(frame,w,h){
  source??=canvas(w,h)
  source.getContext('2d').putImageData(new ImageData(frame,w,h),0,0)
  fit(source,0,split)
  return output
 }}
}
async function startEngine(){
 if(engine)return engine
 message('Preparing face animation. Keep this tab open.')
 if(!window.ort){
  await new Promise((ok,no)=>{
   const lib=document.createElement('script')
   lib.src='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.js'
   lib.onload=ok
   lib.onerror=()=>no(Error('Could not download the animation runtime. Check your connection.'))
   document.head.append(lib)
  })
 }
 const {Engine}=await import('./actor/engine.js')
 runtime=new Engine({
  onDownload(bytes){message('Loading the face models · '+Math.round(bytes/1e6)+' MB received')},
  onStatus(text){
   const m=text.match(/rendering frame (\d+) \/ (\d+)/)
   if(m){
    progress.value=100*Number(m[1])/Number(m[2])
    message('Animating the portrait · '+Math.round(progress.value)+'%')
   }else message(text[0].toUpperCase()+text.slice(1)+'…')
  }
 })
 await runtime.init()
 engine=runtime
 return engine
}
$('#stop').onclick=()=>{HTMLFormElement.prototype.reset.call(form);location.replace(new URL('presenter.html',location.href))}
form.onsubmit=async e=>{
 e.preventDefault()
 if(!supported||busy)return
 clearMovie()
 const line=$('#script').value.trim()
 if(!photos.portrait||!photos.product)return message('Choose both images first.',true)
 if(!/[a-z]/i.test(line)||/[^\x20-\x7E\s‘’“”–—…]/.test(line))return message('Enter a short English line using Latin letters.',true)
 busy=true
 $('.mast').inert=true
 fields.disabled=true
 $('#reset').hidden=true
 $('#stop').hidden=progress.hidden=false
 progress.removeAttribute('value')
 status.scrollIntoView({block:'center'})
 let wake
 try{
  try{wake=await navigator.wakeLock?.request('screen')}catch{}
  const audio=await speak(line,s=>message(s))
  if((audio.size-44)/48000>8)throw Error('Please shorten the script to eight seconds or less.')
  const actor=await startEngine()
  await actor.register(await portrait(photos.portrait.img))
  actor.layout=layout(photos.portrait.img,photos.product.img)
  const movie=await actor.speak(audio,{headMotion:.75})
  video.src=$('#save').href=URL.createObjectURL(movie)
  $('#mock').hidden=true
  video.hidden=$('#ready').hidden=false
  $('aside').classList.add('complete')
  message('Video ready. Press play to review it.')
  requestAnimationFrame(()=>$('aside').scrollIntoView({block:'start'}))
 }catch(e){
  console.error(e)
  let reason=e.message||'Could not finish on this device.'
  if(/no face|no usable frontal|face crop/i.test(reason))reason='Could not find a clear face. Choose a closer, front-facing portrait.'
  if(/fetch|HTTP|download|import/i.test(reason))reason='A model download failed. Check your connection and retry.'
  message(reason.slice(0,180),true)
 }finally{
  if(engine){engine.layout=null;engine.debug=null}
  try{await wake?.release()}catch{}
  busy=false
  $('.mast').inert=false
  $('#reset').hidden=false
  $('#stop').hidden=progress.hidden=true
  fields.disabled=false
 }
}
async function check(){
 try{
  if(!window.VideoEncoder||!window.AudioEncoder||!window.VideoFrame||!window.AudioData||!window.OffscreenCanvas||!window.WebAssembly||!window.Worker)throw Error()
  const h264=await VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:540,height:960,framerate:25,bitrate:8000000})
  let sound=false
  for(const codec of ['mp4a.40.2','opus']){
   if((await AudioEncoder.isConfigSupported({codec,sampleRate:48000,numberOfChannels:1,bitrate:128000})).supported)sound=true
  }
  if(!h264.supported||!sound)throw Error()
  const gpu=await navigator.gpu?.requestAdapter().catch(()=>null)
  supported=true
  $('#support').textContent='Your photos and script stay on this device. Allow about 300 MB for the first download. '+(gpu?'Use Wi-Fi and keep this tab open for several minutes.':'CPU mode can take several minutes. Keep this tab open.')
  fields.disabled=false
 }catch{
  $('#support').className='error'
  $('#support').textContent='This browser lacks the video or audio tools needed to create a presenter. Try the latest Chrome or Edge on a more capable device.'
 }
}
check()
