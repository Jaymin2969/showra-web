import {handoff} from './handoff.js'
import {musicControls,mixMusic} from './music.js'
import {speak} from './speech/index.js'
import {openClip,introAudio,renderDemo} from './demo.js'
const $=s=>document.querySelector(s)
const form=$('form'), fields=$('fieldset'), status=$('#status'), progress=$('progress'), video=$('video')
const publish=handoff('presenter',location.protocol!=='file:')
const photos={}, defaults={portrait:'media/presenter.jpg',product:'media/headphones.jpg'}
const preview=k=>$(k==='portrait'?'#facePreview':'#itemPreview')
let engine, runtime, supported=false, busy=false
const generation={product:0,portrait:0}
const message=(text,error=false)=>{status.textContent=text; status.classList.toggle('error',error)}
let demo=location.hash==='#demo',clip,clipVersion=0,loadingClip=false,portraitSupport=''
const intro=()=>demo&&$('#demoIntro').checked
const original={description:$('#description').textContent,consent:$('#consent').textContent}
const music=musicControls({
 changed(trackChanged){clearMovie();if(trackChanged)$('#permission').checked=false},
 beforePreview(){video.pause()}
})
video.addEventListener('play',music.stop)
window.addEventListener('pagehide',music.stop)
function stopClip(){
 clip?.player.pause()
 $('#playClip').textContent='Play muted clip'
}
function discardClip(){
 stopClip()
 clip?.close()
 clip=null
 loadingClip=false
 $('#clipField').removeAttribute('data-ready')
 $('#clipAction').textContent='Choose video'
 $('#clipState').textContent=''
 $('#clipState').className=''
}
function scriptCount(){
 const field=$('#script')
 $('#count').textContent=field.value.length+' / '+field.maxLength
 $('#count').classList.toggle('error',field.value.length>field.maxLength)
}
function setMode(active){
 if(busy)return
 music.stop()
 demo=active
 if((location.hash==='#demo')!==demo)history.replaceState(null,'',demo?'#demo':location.pathname+location.search)
 stopClip()
 clearMovie()
 $('#photoMode').setAttribute('aria-pressed',String(!demo))
 $('#demoMode').setAttribute('aria-pressed',String(demo))
 $('#demoSetup').hidden=$('#clipField').hidden=!demo
 $('#sample').hidden=demo
 $('#portraitGuide').hidden=$('#portraitField').hidden=demo&&!intro()
 $('#permission').checked=false
 $('#script').maxLength=demo?180:80
 $('#speechLimit').textContent=demo?'15s max':'8s max'
 scriptCount()
 if($('#script').value.length>$('#script').maxLength)message('Your script is saved here. Shorten it to 80 characters for a talking portrait.',true)
 $('#description').textContent=demo?'Narrate your real clip, then finish with the full product photo. Hands and product use come from your video.':original.description
 $('#assetTitle').textContent=demo?'01  Your files':'01  Your photos'
 $('#consent').textContent=demo?'I have permission to use these files and publish this narration.'+(intro()?' The person agreed to be animated saying these words.':''):original.consent
 $('#ready p').textContent=demo?'Check the cut and narration before sharing. Disclose the AI voice and any animated portrait.':'Check speech and facial details before sharing. Disclose the AI presenter.'
 if(supported)$('#support').textContent=demo&&!intro()?'Files stay on this device. The voice downloads once (about 40 MB). Keep this tab open.':portraitSupport
 $('#generate').disabled=demo&&loadingClip
 updatePreview()
}
window.addEventListener('hashchange',()=>setMode(location.hash==='#demo'))
$('#photoMode').onclick=()=>{if(demo)setMode(false)}
$('#demoMode').onclick=()=>{if(!demo)setMode(true)}
$('#demoIntro').onchange=()=>setMode(true)
$('#playClip').onclick=async()=>{
 if(!clip)return
 if(!clip.player.paused)return stopClip()
 try{
  clip.player.muted=true
  if(clip.player.ended)clip.player.currentTime=0
  await clip.player.play()
  $('#playClip').textContent='Pause clip'
 }catch{message('Could not play this clip. Try an H.264 MP4.',true)}
}
$('#demoClip').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 const id=++clipVersion
 clearMovie()
 discardClip()
 $('#permission').checked=false
 loadingClip=true
 $('#generate').disabled=true
 $('#clipState').textContent='Checking your clip…'
 updatePreview()
 try{
  const next=await openClip(file)
  if(id!==clipVersion){next.close();return}
  clip=next
  clip.player.id='demoPreview'
  clip.player.onended=stopClip
  $('#demoSlot').append(clip.player)
  $('#clipField').dataset.ready='true'
  $('#clipAction').textContent='Replace video'
  $('#clipState').textContent=file.name+' · '+clip.duration.toFixed(1)+'s · Muted'
 }catch(e){
  if(id!==clipVersion)return
  $('#clipState').textContent=e.message
  $('#clipState').className='error'
  message(e.message,true)
 }finally{
  if(id===clipVersion){
   loadingClip=false
   $('#generate').disabled=false
   updatePreview()
  }
 }
}
function clearMovie(){
 publish.clear()
 video.pause()
 if(video.hasAttribute('src')){
  URL.revokeObjectURL(video.src)
  video.removeAttribute('src')
  video.load()
 }
 video.hidden=$('#ready').hidden=true
 $('#save').removeAttribute('href')
 $('#mock').hidden=demo
 $('#demoSlot').hidden=!demo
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
 $('#playClip').hidden=!demo||!clip
 if(demo){
  caption=loadingClip?'Checking clip…':!clip?'Add a demo clip':!product?'Add a product photo':intro()&&!portrait?'Add a model photo':product.sample?'Using example product':intro()&&portrait.sample?'Using example portrait':'Demo ready'
 }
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
 $('#permission').checked=false
 scriptCount()
}
$('#sample').onclick=async()=>{
 fields.disabled=true
 $('#modes').inert=true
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
 finally{fields.disabled=false;$('#modes').inert=false}
}
form.onreset=()=>{
 if(busy)return
 music.reset()
 clipVersion++
 discardClip()
 $('#demoIntro').checked=false
 $('#script').value=''
 setMode(false)
 for(const k in defaults){generation[k]++;remove(k)}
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
 const width=540,height=960,split=item?576:height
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
 if(item){
  backdrop(face,0,split)
  backdrop(item,split,height-split)
  fit(item,split,height-split)
 }else{
  ctx.fillStyle='#faf9f5'
  ctx.fillRect(0,0,width,height)
 }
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
 if(demo&&!clip)return message('Choose a demonstration video first.',true)
 if(!photos.product)return message('Choose the product photo first.',true)
 if((!demo||intro())&&!photos.portrait)return message('Choose a model photo first.',true)
 if($('#script').value.length>$('#script').maxLength)return message('Shorten your script to '+$('#script').maxLength+' characters.',true)
 if(!/[a-z]/i.test(line)||/[^\x20-\x7E\s‘’“”–—…]/.test(line))return message('Enter a short English line using Latin letters.',true)
 stopClip()
 music.stop()
 busy=true
 $('#modes').inert=true
 $('#playClip').disabled=true
 $('.mast').inert=true
 fields.disabled=true
 $('#reset').hidden=true
 $('#stop').hidden=progress.hidden=false
 progress.removeAttribute('value')
 status.scrollIntoView({block:'center'})
 let wake
 try{
  try{wake=await navigator.wakeLock?.request('screen')}catch{}
  const score=await music.selection()
  const audio=await speak(line,s=>message(s))
  const seconds=demo?15:8
  if((audio.size-44)/48000>seconds)throw Error('Please shorten the script to '+seconds+' seconds or less.')
  let movie
  if(!demo||intro()){
   const actor=await startEngine()
   await actor.register(await portrait(photos.portrait.img))
   actor.layout=layout(photos.portrait.img,demo?null:photos.product.img)
   movie=await actor.speak(demo?await introAudio(audio):audio,{
    headMotion:.75,
    mixOutput:!demo&&score?voice=>mixMusic(voice,score):null
   })
  }
  if(demo){
   message('Preparing your demo…')
   progress.value=0
   movie=await renderDemo({clip,product:photos.product.img,audio,score,intro:movie,report(percent){
    progress.value=percent
    message('Rendering demo · '+percent+'%')
   }})
   $('#demoSlot').hidden=true
  }
  $('#save').download=demo?'Showra-demo.mp4':'Showra-presenter.mp4'
  video.src=$('#save').href=URL.createObjectURL(movie)
  publish.begin()(movie,$('#save').download)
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
  if(demo&&clip)clip.player.currentTime=0
  if(engine){engine.layout=null;engine.debug=null}
  try{await wake?.release()}catch{}
  busy=false
  $('#modes').inert=false
  $('#playClip').disabled=false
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
  portraitSupport='Your photos and script stay on this device. Allow about 300 MB for the first download. '+(gpu?'Use Wi-Fi and keep this tab open for several minutes.':'CPU mode can take several minutes. Keep this tab open.')
  setMode(demo)
  fields.disabled=false
 }catch{
  $('#support').className='error'
  $('#support').textContent='This browser lacks the video or audio tools needed to create a presenter. Try the latest Chrome or Edge on a more capable device.'
 }
}
check()
