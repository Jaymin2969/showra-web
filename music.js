// Use one local 48 kHz mono master for the preview and both MP4 paths.
// Only the first 20 seconds can be heard in a Showra presenter film.
const rate=48000

async function loadTrack(file){
 if(file){
  if(!file.size||file.size>20*1024**2)throw Error('Select a non-empty music file up to 20 MB.')
  if(!/^audio\//i.test(file.type)&&!/\.(mp3|m4a|wav|ogg|aac)$/i.test(file.name))
   throw Error('Choose an audio file such as MP3, M4A or WAV.')
 }else{
  const response=await fetch(new URL('./media/soft-focus.m4a',import.meta.url))
  if(!response.ok)throw Error('Soft Focus could not load. Try again or choose Off.')
  file=await response.blob()
 }
 const decoder=new OfflineAudioContext(1,1,rate)
 let audio
 try{audio=await decoder.decodeAudioData(await file.arrayBuffer())}
 catch{throw Error('Could not read the music. Try an MP3, M4A or WAV file.')}
 if(audio.duration<.25)throw Error('Choose a longer music file.')
 const mono=new AudioBuffer({length:Math.min(audio.length,20*rate),numberOfChannels:1,sampleRate:rate})
 const samples=mono.getChannelData(0)
 for(let ch=0;ch<audio.numberOfChannels;ch++){
  const channel=audio.getChannelData(ch)
  for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/audio.numberOfChannels
 }
 // Limit boosts on quiet masters and reserve headroom for narration.
 let energy=0,peak=0
 for(const s of samples){peak=Math.max(peak,Math.abs(s));energy+=s*s}
 if(!(peak>.0001))throw Error('The beginning of this track is silent. Try a different file.')
 const scale=Math.min(4,.82/peak,.16/Math.sqrt(energy/samples.length))
 for(let i=0;i<samples.length;i++)samples[i]*=scale
 return mono
}

export function mixMusic(voice,{track,level},length=voice.length){
 const output=new AudioBuffer({length,sampleRate:rate,numberOfChannels:1})
 const out=output.getChannelData(0),spoken=voice.getChannelData(0),bed=track.getChannelData(0)
 const overlap=Math.min(Math.floor(rate*.06),Math.floor(bed.length/5))
 const period=bed.length-overlap
 let duck=1,hold=0
 for(let i=0;i<length;i++){
  const signal=spoken[i]||0
  // Hold through syllable gaps. The instrumental rises again in quiet scenes.
  if(Math.abs(signal)>.018)hold=rate*.18
  if(hold>0){duck+=(.4-duck)/(rate*.012);hold--}
  else duck+=(1-duck)/(rate*.24)
  const k=i%period
  let music=bed[k]
  if(i>=period&&k<overlap)music=bed[period+k]*(1-k/overlap)+music*k/overlap
  const fade=Math.min(1,i/(rate*.12),(length-i-1)/(rate*.58))
  const sample=signal+music*level*duck*fade
  const magnitude=Math.abs(sample)
  out[i]=magnitude<.86?sample:Math.sign(sample)*(.86+.1*Math.tanh((magnitude-.86)/.1))
 }
 return output
}

export function musicControls({changed,beforePreview}){
 const get=id=>document.getElementById(id)
 const menu=get('music'),file=get('musicFile'),volume=get('musicVolume'),preview=get('musicPreview'),status=get('musicStatus')
 let source,gain,context,pending,revision=0
 function stop(){
  if(source){source.onended=null;source.stop();source=null}
  gain=null
  preview.textContent='Preview'
  preview.setAttribute('aria-pressed','false')
 }
 function displayLevel(){
  get('musicLevel').textContent=volume.value+'%'
  volume.setAttribute('aria-valuetext',volume.value+' percent')
  if(gain)gain.gain.setTargetAtTime(volume.value/100,context.currentTime,.02)
 }
 function refresh(){
  const id=++revision
  stop()
  const own=menu.value==='custom',off=menu.value==='off'
  get('musicSettings').hidden=off
  get('ownTrack').hidden=get('musicRights').hidden=!own
  preview.disabled=true
  status.textContent=''
  status.classList.remove('error')
  pending=null
  if(off||own&&!file.files.length)return
  status.textContent='Preparing music…'
  pending=loadTrack(own?file.files[0]:null).then(track=>{
   if(revision!==id)return null
   preview.disabled=false
   status.textContent='Music softens during speech and fades out at the end.'
   return track
  }).catch(error=>{
   if(revision!==id)return null
   status.classList.add('error')
   status.textContent=error.message
   if(own)file.value=''
   return null
  })
 }
 async function selection(){
  if(menu.value==='off')return null
  const track=await pending
  if(!track)throw Error(status.textContent||'Choose a music file or set music to Off.')
  return volume.valueAsNumber?{track,level:volume.value/100}:null
 }
 menu.onchange=file.onchange=()=>{changed(true);refresh()}
 volume.oninput=()=>{changed(false);displayLevel()}
 preview.onclick=async()=>{
  if(source)return stop()
  const id=revision
  beforePreview()
  try{
   context??=new AudioContext()
   await context.resume()
   const track=await pending
   if(!track||id!==revision||source||preview.matches(':disabled'))return
   source=context.createBufferSource()
   gain=context.createGain()
   gain.gain.value=volume.value/100
   source.buffer=track
   source.connect(gain).connect(context.destination)
   source.onended=stop
   source.start()
   preview.textContent='Stop music'
   preview.setAttribute('aria-pressed','true')
  }catch{stop();status.textContent='Preview unavailable. Check your browser audio settings.'}
 }
 function reset(){
  menu.value='off';file.value='';volume.value=volume.defaultValue
  displayLevel();refresh()
  context?.close().catch(()=>{})
  context=null
 }
 reset()
 return {stop,selection,reset}
}
