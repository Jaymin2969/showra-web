const $=selector=>document.querySelector(selector)
const samples=[
 ['AI presenter','presenter','0:05','Generated on a Mac · Product details may vary'],
 ['Crimson sneaker','crimson','0:15','Photo reel · Independent concept'],
 ['Lagoon mug','lagoon','0:15','3D product reel · AI lifestyle shot']
]
let current=0,startX=0
const dialog=$('dialog'),video=$('video'),stack=$('.stack')
function select(i){
 current=(i+samples.length)%samples.length
 const [title,file,duration,note]=samples[current]
 document.querySelectorAll('.poster').forEach((el,k)=>{
  const slot=['center','right','left'][(k-current+3)%3]
  el.className='poster '+slot
  el.setAttribute('aria-label',(slot==='center'?'Play ':'Select ')+samples[k][0])
 })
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
$('[data-demo]').onclick=()=>play(0)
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
