import {mixMusic} from './music.js'
// Only the video track is taken from the clip. Mix voice and optional music locally.
const fps=25, width=540, height=960, sampleRate=48000
function waitFor(player,event,action){
 return new Promise((resolve,reject)=>{
  function done(error){
   clearTimeout(timer)
   player.removeEventListener(event,ok)
   player.removeEventListener('error',fail)
   error?reject(error):resolve()
  }
  const ok=()=>done(),fail=()=>done(Error('Could not read the clip. Try an H.264 MP4.'))
  const timer=setTimeout(fail,15000)
  player.addEventListener(event,ok)
  player.addEventListener('error',fail)
  try{action()}catch{fail()}
 })
}

export async function openClip(file){
 if(file.size>80*1024**2)throw Error('Choose a clip under 80 MB.')
 if(!file.size||!(/\.(mp4|mov|m4v|webm)$/i.test(file.name)||/^video\/(mp4|webm|quicktime)$/.test(file.type)))
  throw Error('Choose an MP4, MOV or WebM video.')
 const player=document.createElement('video')
 player.muted=player.defaultMuted=player.playsInline=true
 player.preload='auto'
 player.setAttribute('aria-label','Your demonstration, muted')
 const url=URL.createObjectURL(file)
 function close(){
  player.pause()
  player.removeAttribute('src')
  player.load()
  player.remove()
  URL.revokeObjectURL(url)
 }
 try{
  await waitFor(player,'loadedmetadata',()=>{player.src=url})
  if(!player.videoWidth||!player.videoHeight)throw Error('Choose a file with a video track.')
  if(!Number.isFinite(player.duration)||player.duration<.1||player.duration>15.1)
   throw Error('Choose a clip up to 15 seconds with a readable duration.')
  if(player.readyState<2)await waitFor(player,'loadeddata',()=>{})
  return {player,file,close,duration:player.duration}
 }catch(error){close();throw error}
}

// KittenTTS writes 24 kHz mono PCM16 WAV. Only plan the face motion needed
// before the cut. The finished film always uses the unsliced narration.
export async function introAudio(audio){
 const bytes=await audio.slice(0,44+36*1920).arrayBuffer()
 const view=new DataView(bytes)
 view.setUint32(4,bytes.byteLength-8,true)
 view.setUint32(40,bytes.byteLength-44,true)
 return new Blob([bytes],{type:'audio/wav'})
}

async function* frames(clip,count){
 // Sequential decoding avoids hundreds of mobile keyframe seeks. The
 // browser's native player remains a fallback for device-specific codecs.
 let i=0,input,stream
 if(window.VideoDecoder){
  try{
   const {Input,BlobSource,MP4,WEBM,QTFF,CanvasSink}=await import('https://cdn.jsdelivr.net/npm/mediabunny@1.25.0/dist/bundles/mediabunny.min.mjs')
   input=new Input({source:new BlobSource(clip.file),formats:[MP4,WEBM,QTFF]})
   const track=await input.getPrimaryVideoTrack()
   if(track&&await track.canDecode()){
    const scale=Math.min(width/track.displayWidth,height/track.displayHeight,1)
    const sink=new CanvasSink(track,{width:Math.max(1,Math.round(track.displayWidth*scale)),poolSize:2})
    const first=await track.getFirstTimestamp()
    stream=sink.canvasesAtTimestamps(Array.from({length:count},(_,n)=>first+n/fps+.0001))
    for(;i<count;i++){
     const {value}=await stream.next()
     if(!value)break
     yield value.canvas
    }
   }
  }catch{
   // Continue from the same point without replaying the first frames.
  }finally{
   stream?.return().catch(()=>{})
   input?.dispose()
  }
 }
 const v=clip.player
 for(;i<count;i++){
  const time=i/fps
  if(v.seeking||Math.abs(v.currentTime-time)>.00001)
   await waitFor(v,'seeked',()=>{v.currentTime=time})
  if(v.readyState<2)await waitFor(v,'loadeddata',()=>{})
  yield v
 }
}

export async function renderDemo({clip,product,audio,score,intro,report}){
 const {ArrayBufferTarget,Muxer}=await import('https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/+esm')
 const voice=await new OfflineAudioContext(1,1,sampleRate).decodeAudioData(await audio.arrayBuffer())
 const pre=intro?Math.min(36,Math.ceil(voice.duration*fps)):0
 const shots=Math.ceil(clip.duration*fps)
 const total=Math.max(pre+shots+fps,Math.ceil(voice.duration*fps))
 const vcfg={codec:'avc1.42001f',width,height,bitrate:6000000,framerate:fps,avc:{format:'avc'}}
 const acfg={codec:'mp4a.40.2',sampleRate,bitrate:128000,numberOfChannels:1}
 if(!(await AudioEncoder.isConfigSupported(acfg)).supported)acfg.codec='opus'
 const target=new ArrayBufferTarget()
 const mux=new Muxer({target,fastStart:'in-memory',firstTimestampBehavior:'offset',
  video:{codec:'avc',width,height,frameRate:fps},
  audio:{codec:acfg.codec==='opus'?'opus':'aac',numberOfChannels:1,sampleRate}})
 let failure
 const fail=e=>{failure=e}
 const v=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:fail})
 const a=new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error:fail})
 const surface=document.createElement('canvas')
 surface.width=width;surface.height=height
 const ctx=surface.getContext('2d',{alpha:false})
 ctx.imageSmoothingQuality='high'
 let index=0,opening
 async function write(source){
  const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height
  const scale=Math.min(width/w,height/h)
  ctx.fillStyle='#faf9f5'
  ctx.fillRect(0,0,width,height)
  ctx.drawImage(source,(width-w*scale)/2,(height-h*scale)/2,w*scale,h*scale)
  const frame=new VideoFrame(surface,{timestamp:index*40000,duration:40000})
  try{v.encode(frame,{keyFrame:index%50===0||index===pre||index===pre+shots})}finally{frame.close()}
  index++
  if(index%4===0)report(Math.floor(100*index/total))
  while(v.encodeQueueSize>6&&!failure)await new Promise(r=>setTimeout(r,4))
  if(failure)throw failure
 }
 try{
  v.configure(vcfg);a.configure(acfg)
  if(pre){
   opening=await openClip(intro)
   for await(const frame of frames(opening,pre))await write(frame)
  }
  for await(const frame of frames(clip,shots))await write(frame)
  while(index<total)await write(product)
  await v.flush()
  const length=total*sampleRate/fps
  const pcm=(score?mixMusic(voice,score,length):voice).getChannelData(0)
  for(let offset=0;offset<length;offset+=4096){
   const data=new Float32Array(Math.min(4096,length-offset))
   data.set(pcm.subarray(offset,offset+data.length))
   const chunk=new AudioData({data,format:'f32-planar',timestamp:Math.round(offset*1e6/sampleRate),sampleRate,numberOfChannels:1,numberOfFrames:data.length})
   try{a.encode(chunk)}finally{chunk.close()}
  }
  await a.flush()
  if(failure)throw failure
  mux.finalize()
  return new Blob([target.buffer],{type:'video/mp4'})
 }finally{
  opening?.close()
  if(v.state!=='closed')v.close()
  if(a.state!=='closed')a.close()
 }
}
