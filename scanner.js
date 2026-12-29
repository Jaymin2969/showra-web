// Estimate visible colour independently of CLIP. Reduce the weight of
// colours common at the edges of the crop, where backgrounds are likely.
function palette(data){
 const groups=new Map()
 for(let p=0;p<data.length;p+=16){
  const [r,g,b]=data.subarray(p,p+3)
  const high=Math.max(r,g,b),low=Math.min(r,g,b),delta=high-low
  const h=(360+60*(high===r?(g-b)/delta:high===g?2+(b-r)/delta:4+(r-g)/delta))%360
  let name
  if(high<57)name='Black'
  else if(delta<22||delta/high<.15)name=low>209?'White':'Grey'
  else if(h<14||h>=344)name=high>205&&low>92?'Pink':'Red'
  else if(h<45)name=high<165?'Brown':low>125?'Beige':'Orange'
  else if(h<67)name='Yellow'
  else if(h<160)name='Green'
  else if(h<189)name='Teal'
  else if(h<255)name='Blue'
  else if(h<300)name='Purple'
  else name='Pink'
  const x=(p/4)%224,y=Math.floor(p/896)
  const group=groups.get(name)||{name,total:0,edge:0}
  if(x<12||x>=212||y<12||y>=212)group.edge++
  group.total++
  groups.set(name,group)
 }
 // A near-monochrome scene may share the same hue throughout. For
 // mixed scenes, discount hues seen along the border of the image.
 const points=g=>g.total>data.length/16*.85?g.total:g.total/(1+g.edge/40)
 const sorted=[...groups.values()].filter(g=>g.total>220).sort((a,b)=>points(b)-points(a))
 return {names:sorted.slice(0,3).map(g=>g.name),clear:sorted.length===1||sorted.length>1&&points(sorted[0])>points(sorted[1])*1.2}
}
const $=id=>document.getElementById(id)
export function initScanner({getMedia}){
 const host=$('scanner')
 host.setAttribute('aria-labelledby','scanHeading')
 host.innerHTML=`
  <div class="row"><h3 id="scanHeading">AI product scan</h3><button type="button" id="scanProduct">Scan product</button></div>
  <p id="scanStatus" role="status"></p>
  <div id="scanResults" hidden>
   <label>Possible match<select id="scanChoice"></select></label>
   <label>Visible colour<select id="scanColor"></select></label>
   <p>Check the match and colour. The camera or background can affect both. Only empty fields will change.</p>
   <button type="button" id="applyScan">Use suggestions</button>
  </div>
  <small>English suggestions · On this device · About 100 MB on first scan</small>`
 const button=$('scanProduct'),status=$('scanStatus'),panel=$('scanResults'),choice=$('scanChoice'),colour=$('scanColor')
 let worker,timer,source,matches=[],revision=0
 function stop(){
  clearTimeout(timer)
  worker?.terminate()
  worker=null
  button.textContent='Scan product'
  host.removeAttribute('data-loading')
 }
 function refresh(){
  revision++
  stop()
  panel.hidden=true
  source=null
  matches=[]
  choice.replaceChildren()
  colour.replaceChildren()
  const {file,element,ready}=getMedia()
  status.textContent=!file?'Choose a product photo or video above to get suggestions.':!ready?'Wait for the preview to load.':element instanceof HTMLVideoElement?'Scan pauses your video on the current frame.':'Centre one product in the photo for a better match.'
 }
 function options(list,empty,items){
  list.replaceChildren(new Option(empty,''))
  items.forEach((text,i)=>list.add(new Option(text,i)))
 }
 function review(ranked,colours){
  matches=ranked.filter(m=>m.category!=='Other').slice(0,3)
  options(choice,'Skip name and category',matches.map(m=>m.name+' · '+m.category))
  options(colour,'Skip colour',colours.names)
  const unsure=ranked[0].category==='Other'||ranked[0].score<.22||ranked[0].score-ranked[1].score<.007
  if(!unsure)choice.selectedIndex=1
  if(colours.clear&&!unsure)colour.selectedIndex=1
  status.textContent=unsure?'No clear match. Check the options or enter details manually.':'Possible match found. Review before applying.'
  panel.hidden=false
  $('applyScan').disabled=false
 }
 button.onclick=()=>{
  if(worker){refresh();status.textContent='Scan canceled.';return}
  refresh()
  const {file,element,ready}=getMedia()
  if(!file){$('file').click();return}
  if(!ready)return
  const id=revision
  source=file
  try{
   const video=element instanceof HTMLVideoElement
   if(video){
    element.pause()
    if(element.seeking||element.readyState<2){status.textContent='Wait for a visible frame, then try again.';return}
   }
   const w=video?element.videoWidth:element.naturalWidth,h=video?element.videoHeight:element.naturalHeight
   const s=Math.min(w,h)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=224
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,224,224)
   ctx.drawImage(element,(w-s)/2,(h-s)/2,s,s,0,0,224,224)
   const pixels=ctx.getImageData(0,0,224,224).data
   const colours=palette(pixels)
   button.textContent='Cancel scan'
   host.dataset.loading='true'
   status.textContent='Loading the visual model. Keep this tab open…'
   const job=worker=new Worker(new URL('./scan-assets/worker.js',import.meta.url),{type:'module'})
   function finish({status:progress,ranked,error}){
    if(id!==revision||job!==worker)return
    if(getMedia().file!==file||!getMedia().ready){refresh();return}
    if(progress){status.textContent=progress;return}
    stop()
    if(error)status.textContent=error
    else review(ranked,colours)
   }
   timer=setTimeout(()=>finish({error:'Scan timed out. Retry on Wi-Fi or enter details manually.'}),240000)
   job.onerror=()=>finish({error:'Could not start the scanner. Check your connection or use a recent browser.'})
   job.onmessage=({data})=>finish(data)
   job.postMessage(pixels,[pixels.buffer])
  }catch{stop();status.textContent='This frame could not be scanned. Try another image or type the details.'}
 }
 $('applyScan').onclick=()=>{
  if(!source||getMedia().file!==source||!getMedia().ready)return refresh()
  const picked=matches[choice.value]
  const values={name:picked?.name,category:picked?.category,variant:colour.value?colour.selectedOptions[0].textContent:''}
  const filled=[]
  for(const [key,value] of Object.entries(values)){
   const field=$(key)
   if(!value||field.value.trim())continue
   field.value=value
   field.dispatchEvent(new Event('input',{bubbles:true}))
   filled.push(key)
  }
  status.textContent=filled.length?'Added '+filled.join(', ')+'. Review your product details.':'No changes. Select a suggestion for an empty field.'
 }
 refresh()
 return refresh
}
