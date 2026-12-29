const $=selector=>document.querySelector(selector)
const samples=[
 ['AI presenter','presenter','0:05','Mac demo · Hand motion requires local models'],
 ['Crimson sneaker','crimson','0:15','Photo reel · Independent concept'],
 ['Lagoon mug','lagoon','0:15','3D product reel · AI lifestyle shot']
]
let current=0,startX=0
const dialog=$('dialog'),video=$('video'),stack=$('.stack')
const picks=document.querySelectorAll('.picks button')
picks.forEach((button,i)=>button.onclick=()=>select(i))
function select(i){
 current=(i+samples.length)%samples.length
 const [title,file,duration,note]=samples[current]
 document.querySelectorAll('.poster').forEach((el,k)=>{
  const slot=['center','right','left'][(k-current+3)%3]
  el.className='poster '+slot
  el.setAttribute('aria-label',(slot==='center'?'Play ':'Select ')+samples[k][0])
 })
 $('.showcase').dataset.reel=current
 picks.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===current)))
 $('#title').textContent=title
 $('#mac').hidden=current!==0
 $('#time').textContent=duration
 $('#num').textContent='0'+(current+1)
 $('.track').style.setProperty('--pos',current*100+'%')
 if(dialog.open){
  $('#filmname').textContent=title
  $('#note').textContent=note
  video.replaceChildren()
  if(!current){
   const captions=document.createElement('track')
   Object.assign(captions,{kind:'captions',srclang:'en',label:'English',src:'media/presenter.vtt',default:true})
   video.append(captions)
  }
  video.src='media/'+file+'.mp4'
  video.play().catch(()=>{})
 }
}
function play(i=current){
 dialog.showModal()
 select(i)
}
$('.bigplay').onclick=()=>play()
$('.watch').onclick=()=>play()

document.querySelectorAll('.poster').forEach((el,k)=>el.onclick=()=>k===current?play():select(k))
document.querySelectorAll('.prev,.next').forEach(b=>b.onclick=()=>select(current+(b.classList.contains('next')?1:-1)))
$('.close').onclick=()=>dialog.close()
dialog.onclose=()=>{video.pause();video.removeAttribute('src');video.load()}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
stack.ontouchstart=e=>{startX=e.touches[0].clientX}
stack.ontouchend=e=>{
 const dx=e.changedTouches[0].clientX-startX
 if(Math.abs(dx)>50){if(e.cancelable)e.preventDefault();select(current+(dx>0?-1:1))}
}
$('.showcase').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();select(current+(e.key==='ArrowLeft'?-1:1))
 }
}
const menu=$('.menu')
function toggle(open){
 menu.setAttribute('aria-expanded',String(open))
 $('#nav').classList.toggle('open',open)
}
menu.onclick=()=>toggle(!$('#nav').classList.contains('open'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav').classList.contains('open')){toggle(false);menu.focus()}})
select(0)

// Enhance the static layout only when the visitor allows motion.
const motion=matchMedia('(prefers-reduced-motion:no-preference)')
const pointer=matchMedia('(hover:hover) and (pointer:fine)')
function resetTilt(){
 for(const prop of ['--tilt-x','--tilt-y','--shift-x','--shift-y'])stack.style.removeProperty(prop)
}
stack.addEventListener('pointermove',e=>{
 if(!motion.matches||!pointer.matches||e.pointerType==='touch')return
 const rect=stack.getBoundingClientRect()
 const x=(e.clientX-rect.left)/rect.width-.5
 const y=(e.clientY-rect.top)/rect.height-.5
 stack.style.setProperty('--tilt-x',-6*y+'deg')
 stack.style.setProperty('--tilt-y',8*x+'deg')
 stack.style.setProperty('--shift-x',-16*x+'px')
 stack.style.setProperty('--shift-y',-12*y+'px')
})
for(const event of ['pointerleave','pointercancel','focusin'])stack.addEventListener(event,resetTilt)
pointer.addEventListener('change',resetTilt)
window.addEventListener('blur',resetTilt)

if('IntersectionObserver' in window && Element.prototype.animate){
 const headings=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue
   headings.unobserve(target)
   if(!motion.matches)continue
   Array.from(target.children).filter(el=>el.tagName!=='BR').forEach((word,i)=>{
    word.animate([{opacity:.32,transform:'translateY(.25em)'},{opacity:1,transform:'none'}],
     {duration:550,delay:i*68,easing:'cubic-bezier(.18,.7,.23,1)',fill:'backwards',id:'headline-in'})
   })
  }
 })
 document.querySelectorAll('h1,h2').forEach(h=>headings.observe(h))
}
const art=[...document.querySelectorAll('.art')]
let frame
function updateArt(){
 frame=0
 const offsets=art.map((box,i)=>{
  const {height,top}=box.getBoundingClientRect()
  const progress=1-2*(top+height)/(innerHeight+height)
  return Math.min(1,Math.max(-1,progress))*[3,-2,3.5][i]
 })
 art.forEach((box,i)=>box.style.setProperty('--offset',offsets[i]+'%'))
}
function queueArt(){
 if(!frame&&motion.matches)frame=requestAnimationFrame(updateArt)
}
window.addEventListener('scroll',queueArt,{passive:true})
window.addEventListener('resize',queueArt)
motion.addEventListener('change',()=>{
 resetTilt()
 if(motion.matches)return queueArt()
 cancelAnimationFrame(frame)
 frame=0
 art.forEach(box=>box.style.removeProperty('--offset'))
 document.getAnimations().filter(a=>a.id==='headline-in').forEach(a=>a.cancel())
})
queueArt()

$('#playStory').onclick=()=>play(2)
const compare=$('#compare')
function showSplit(value){
 compare.value=value
 $('.reveal').style.setProperty('--split',compare.value+'%')
 compare.setAttribute('aria-valuetext',compare.value+'% AI lifestyle, '+(100-compare.value)+'% 3D render')
}
let introFrame,handled=false
function takeControl(){
 handled=true
 cancelAnimationFrame(introFrame)
}
for(const event of ['pointerdown','keydown','focus'])compare.addEventListener(event,takeControl)
compare.oninput=()=>{takeControl();showSplit(compare.value)}
document.querySelectorAll('[data-split]').forEach(btn=>btn.onclick=()=>{
 takeControl()
 showSplit(btn.dataset.split)
})
showSplit(compare.value)
if(motion.matches && 'IntersectionObserver' in window){
 const preview=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  preview.disconnect()
  if(handled||!motion.matches)return
  const start=performance.now(),initial=Number(compare.value)
  function sweep(now){
   if(handled)return
   const t=motion.matches?Math.min(1,Math.max(0,now-start)/1400):1
   showSplit(Math.round(initial-25*Math.sin(Math.PI*t)**2))
   if(t<1)introFrame=requestAnimationFrame(sweep)
  }
  introFrame=requestAnimationFrame(sweep)
 },{threshold:.42})
 preview.observe($('.reveal'))
}
