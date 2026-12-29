import {initLibrary} from './library.js'
import {initScanner} from './scanner.js'
import {initReturns} from './returns.js'
import {sellerTemplates} from './template.js'
import {socialTools} from './social.js'
import {zip} from './kit.js'
const $=id=>document.getElementById(id)
const channels={
 instagram:['Instagram','Copy the caption, then share the media to Instagram.'],
 facebook:['Facebook Page','Choose your Page before posting.'],
 ads:['Meta Ads','Three creative directions. Review these in Ads Manager before setting any budget.'],
 marketplace:['Facebook Marketplace','Use these details when creating your listing. Check the item condition and location.'],
 flipkart:['Flipkart','Review the category, product identifiers and stock in your Flipkart seller account.'],
 amazon:['Amazon India','Editable listing worksheet. Match the category and required fields in Seller Central.'],
 meesho:['Meesho','Editable catalogue worksheet. Check variants and taxes in your supplier panel.'],
 whatsapp:['WhatsApp','Copy the message, then choose a chat from the share sheet.']
}
const markets={
 flipkart:['https://seller.flipkart.com/','Flipkart Seller Hub'],
 amazon:['https://sellercentral.amazon.in/','Amazon Seller Central'],
 meesho:['https://supplier.meesho.com/','Meesho Supplier Panel']
}
const extraFields=['brand','category','variant','stock']
const labels={
 en:['Take a closer look','Product details','Price','Was','Message us for details','See it in action','Ask about availability','Save','A closer look at'],
 hi:['करीब से देखें','उत्पाद की जानकारी','कीमत','पहले','जानकारी के लिए मैसेज करें','इस्तेमाल करके देखें','उपलब्धता पूछें','बचत','देखिए'],
 gu:['નજીકથી જુઓ','ઉત્પાદનની વિગતો','કિંમત','પહેલાં','વિગતો માટે મેસેજ કરો','વપરાશ જુઓ','ઉપલબ્ધતા વિશે પૂછો','બચત','જુઓ']
}
const drafts=new Map()
const formats={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}
let sample=false,asset,url,rev=0,ready=false,mediaError=false
const node=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el}
for(const [id,[title]] of Object.entries(channels)){
 const label=node('label'),box=node('input')
 box.type='checkbox';box.value=id;box.defaultChecked=['instagram','facebook'].includes(id)
 label.append(box,title);$('channels').append(label)
}
function marketStatus(){
 const all=Object.keys(markets).every(id=>selected().includes(id))
 $('marketStatus').textContent=all?'All three marketplaces selected. Details below are optional.':'Optional details for your worksheets'
}
$('selectMarkets').onclick=()=>{
 for(const box of $('channels').querySelectorAll('input'))if(markets[box.value])box.checked=true
 invalidate()
 marketStatus()
 library.changed()
}
$('channels').addEventListener('input',marketStatus)
function facts(){
 const price=$('price').value,was=$('was').value
 return {...Object.fromEntries(extraFields.map(id=>[id,$(id).value.trim()])),name:$('name').value.trim(),price,was,feature:$('feature').value.trim(),sku:$('sku').value.trim(),language:$('lang').value}
}
const rupees=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
function create(id,f){
 const [look,details,price,was,msg,action,ask,save,show]=labels[f.language]
 const cost=f.price?price+' · '+rupees(f.price):''
 const offer=f.was?was+' '+rupees(f.was)+' · '+save+' '+rupees(f.was-f.price):''
 const tag=f.name.replace(/[^\p{L}\p{N}\p{M}]/gu,'').slice(0,45)
 const join=(...parts)=>parts.filter(Boolean).join('\n')
 const post=(...lines)=>join(...lines,cost,offer)
 if(id==='ads')return [
  ['Lifestyle',join(show+' '+f.name,f.feature,msg)],
  ['Features',join(f.name,f.feature||look,cost,action)],
  ['Price & offer',join(post(f.name),ask)]
 ]
 if(id==='instagram')return [['Caption',join(post(f.name,f.feature),msg,tag?'\n#'+tag:'')]]
 if(id==='facebook')return [['Page post',join(post(look+' · '+f.name,f.feature),ask)]]
 if(id==='whatsapp')return [['Message',join(post(f.name,f.feature),msg)]]
 const title=join(f.brand,f.name,f.variant).replaceAll('\n',' ')
 return [['Listing title',title],['Description',join(details,f.feature||f.name,f.variant)]]
}
// Only expose drafts that have been previewed against the current project.
const social=socialTools(()=>({
 file:ready&&!sample?asset:null, url,rev,
 drafts:$('results').hidden?{}:Object.fromEntries(
  [...$('drafts').children].filter(card=>['instagram','facebook'].includes(card.dataset.channel))
   .map(card=>[card.dataset.channel,card.querySelector('textarea').value]))
}))
const templates=sellerTemplates(save,cell)
const refreshScanner=initScanner({getMedia:()=>({file:asset,element:asset?.type.startsWith('video/')?$('film'):$('still'),ready})})
const refreshReturns=initReturns()
const savedControls=()=>[...$('setup').querySelectorAll('input[id],textarea[id],select[id]')].filter(el=>!el.readOnly&&el.type!=='file')
const library=initLibrary({
 snapshot(){
  if(mediaError||asset&&!ready)throw Error('Wait for a working preview or choose a supported file before saving.')
  const fields=Object.fromEntries(savedControls().map(el=>[el.id,el.type==='checkbox'?el.checked:el.value]))
  return {fields,media:asset,channels:selected(),drafts:[...drafts],sample,cover:$('cover').checked,when:$('when').value,preview:!$('results').hidden}
 },
 restore(data){
  clearProject()
  if(data.media)choose(data.media,true)
  sample=data.sample
  for(const el of savedControls()){
   if(!Object.hasOwn(data.fields,el.id))continue
   if(el.type==='checkbox')el.checked=!!data.fields[el.id]
   else el.value=data.fields[el.id]
  }
  for(const box of $('channels').querySelectorAll('input'))box.checked=data.channels.includes(box.value)
  for(const [key,value] of data.drafts)drafts.set(key,value)
  $('cover').checked=data.cover
  $('when').value=data.when||''
  marketStatus()
  refreshReturns()
  if(data.preview&&data.channels.length)render(false)
 },
 clear:clearProject
})
// Guard only the user's reset button. New/open flows already confirm before
// resetting the form programmatically.
$('setup').querySelector('[type=reset]').onclick=e=>{
 if(!library.confirmLeave())e.preventDefault()
}
function clearProject(){ $('setup').reset() }

function invalidate(){
 templates.close()
 rev++
 $('changes').textContent=$('results').hidden?'':'Preview again to update the kit. Your edited text is preserved.'
 $('results').hidden=true
 social.changed()
 $('report').textContent=''
}
$('setup').addEventListener('input',()=>{invalidate();library.changed()})
function clearMedia(){
 if(url)URL.revokeObjectURL(url)
 asset=url=null;ready=mediaError=false
 refreshScanner()
 for(const id of ['film','still']){
  $(id).onloadedmetadata=$(id).onload=$(id).onerror=null
  $(id).removeAttribute('src');$(id).hidden=true
 }
 $('film').load()
 $('empty').hidden=false
 $('filename').textContent='JPG, PNG, WebP, MP4 or WebM · 100 MB max'
 $('pickText').textContent='Choose media'
 $('size').textContent='No file'
 $('posters').hidden=$('coverHint').hidden=$('mediaActions').hidden=$('help').hidden=true
 $('cover').checked=false
 $('save').removeAttribute('href')
 $('notice').textContent=''
 social.changed()
}
function choose(file,restoring=false){
 const type=file.type.split(';')[0].toLowerCase()
 if(!formats[type]||!file.size||file.size>100*1024*1024){
  $('notice').textContent='Choose a supported photo or video up to 100 MB.';return
 }
 if(sample){
  clearProject()
 }
 invalidate();clearMedia()
 asset=file;url=URL.createObjectURL(file)
 refreshScanner()
 if(!restoring)library.changed()
 const film=type.startsWith('video'),el=$(film?'film':'still')
 $('empty').hidden=true;el.hidden=false
 el.onerror=()=>{if(asset!==file)return;invalidate();clearMedia();mediaError=true;$('notice').textContent='Unable to display that file. Try a JPEG or H.264 MP4.'}
 el[film?'onloadedmetadata':'onload']=()=>{
  if(asset!==file)return
  const w=el.videoWidth||el.naturalWidth,h=el.videoHeight||el.naturalHeight
  if(!w||!h){el.onerror();return}
  ready=true
  refreshScanner()
  if(!restoring)library.changed()
  social.changed()
  $('size').textContent=w+' × '+h
  $('posters').hidden=$('mediaActions').hidden=false
  $('coverHint').hidden=!film
  $('save').href=url;$('save').download=file.name
  let can=false
  try{can=!!navigator.share&&!!navigator.canShare?.({files:[file]})}catch{}
  $('share').hidden=!can
  $('help').hidden=false
  $('help').textContent=can?'Copy the caption separately. Your device chooses the available apps.':'File sharing is unavailable here. Save the original and copy your caption.'
 }
 $('filename').textContent=file.name
 $('pickText').textContent='Replace media'
 el.src=url
}
$('file').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(file)choose(file)
}
$('share').onclick=()=>shareFile($('notice'))
$('sendMedia').onclick=()=>shareFile($('sendStatus'))
async function shareFile(status){
 if(!asset||!ready)return
 try{
  const file=asset
  await navigator.share({files:[file]})
  if(file!==asset)return
  status.textContent='Share sheet opened. Check the destination app to confirm.'
 }catch(e){status.textContent=e.name==='AbortError'?'Sharing canceled. Your draft is still here.':'Could not share. Download the original and attach it in the app.'}
}
$('example').onclick=async()=>{
 if(library.busy())return
 if((asset||facts().name||drafts.size||library.dirty())&&!confirm('Replace this project with the sample?'))return
 $('setup').reset()
 const start=rev
 try{
  const res=await fetch('media/headphones.jpg')
  if(!res.ok)throw Error()
  const blob=await res.blob()
  if(start!==rev)return
  choose(new File([blob],'sample-headphones.jpg',{type:'image/jpeg'}))
  sample=true
  $('name').value='Studio headphones';$('price').value='1499'
  $('feature').value='Black over-ear headphones'
  refreshReturns()
  library.changed()
  $('notice').textContent='Sample only. Replace these details before sharing.'
 }catch{$('notice').textContent='Sample unavailable. Choose a file from your device.'}
}
$('setup').onreset=()=>{
 templates.clear()
 sample=false
 invalidate()
 clearMedia()
 drafts.clear()
 $('drafts').replaceChildren()
 $('changes').textContent=''
 $('when').value=''
 $('schedule').hidden=true
 library.reset()
 queueMicrotask(()=>{marketStatus();refreshReturns();library.update()})
}
function selected(){return [...$('channels').querySelectorAll(':checked')].map(el=>el.value)}
function render(scroll=true){
 const f=facts()
 const root=$('drafts')
 root.replaceChildren()
 for(const id of selected()){
  const card=node('article')
  card.dataset.channel=id
  card.append(node('h3',channels[id][0]),node('p',channels[id][1]))
  for(const [label,generated] of create(id,f)){
   const key=[f.language,id,label].join('/')
   const box=node('textarea'),title=node('label',label)
   box.lang=f.language
   box.value=drafts.get(key)??generated
   title.append(box)
   const row=node('div');row.className='row'
   const copy=node('button','Copy text'),revert=node('button','Use latest details')
   revert.hidden=!drafts.has(key)
   box.oninput=()=>{rev++;drafts.set(key,box.value);revert.hidden=false;copy.textContent='Copy text';social.edited();library.changed()}
   revert.onclick=()=>{rev++;box.value=generated;drafts.delete(key);revert.hidden=true;copy.textContent='Copy text';social.edited();library.changed()}
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(box.value);copy.textContent='Copied'}
    catch{box.focus();box.select();copy.textContent='Text selected · copy manually'}
   }
   row.append(copy,revert)
   card.append(title,row)
  }
  if(markets[id]){
   const [url,portal]=markets[id]
   const notice=node('p','CSV for preparation only. Direct publishing is unavailable. Sign in and submit your listing on '+portal+'.')
   notice.id=id+'-warning'
   const actions=node('div'),csv=node('button','Download worksheet CSV ↓'),link=node('a','Open '+portal+' ↗')
   actions.className='market-actions'
   csv.dataset.worksheet=id
   csv.setAttribute('aria-describedby',notice.id)
   csv.setAttribute('aria-label','Download worksheet CSV for '+channels[id][0])
   csv.onclick=()=>{
    if($('results').hidden)return
    save(new Blob([worksheet(card,f)],{type:'text/csv;charset=utf-8'}),id+'.csv')
   }
   link.dataset.portal=id
   link.href=url
   link.target='_blank'
   link.rel='noopener noreferrer'
   const fill=node('button','Fill my seller template')
   fill.dataset.template=id
   fill.setAttribute('aria-haspopup','dialog')
   fill.onclick=()=>templates.open(id,channels[id][0],()=>{
    if($('results').hidden||!card.isConnected)throw Error('Preview your drafts again before filling this file.')
    const [title,description]=card.querySelectorAll('textarea')
    return {...facts(),title:title.value,description:description.value}
   })
   actions.append(fill,csv,link)
   card.append(notice,actions)
  }
  root.append(card)
 }
 $('changes').textContent=''
 $('sheetNotice').hidden=!selected().some(id=>markets[id]||id==='marketplace')
 $('results').hidden=false
 social.changed()
 if(scroll){$('review').focus({preventScroll:true});$('review').scrollIntoView({block:'start'})}
}
$('setup').onsubmit=e=>{
 e.preventDefault()
 const f=facts()
 if(!f.name){$('name').focus();return}
 if(f.was&&(!f.price||Number(f.was)<=Number(f.price))){
  $('changes').textContent='Original price must be higher than the selling price.';$('was').focus();return
 }
 if(!selected().length){$('changes').textContent='Choose at least one destination.';return}
 render()
}
function save(blob,name){
 const a=node('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function cell(s){
 const value=String(s).replaceAll('\0','')
 return '"'+(/^[\s]*[=+@-]/.test(value)?"'":'')+value.replaceAll('"','""')+'"'
}
function worksheet(card,f){
 const [title,description]=card.querySelectorAll('textarea')
 const rows=[
  ['SKU','Title','Description','Price INR','Original INR','Language','Brand','Category','Variant','Stock'],
  [f.sku,title.value,description.value,f.price,f.was,f.language,...extraFields.map(id=>f[id])]
 ]
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')
}
$('cover').oninput=()=>{rev++;library.changed()}
$('when').oninput=library.changed
async function covers(files){
 const src=$('film').hidden?$('still'):$('film')
 if(src=== $('film')){
  src.pause()
  if(src.readyState<2||src.seeking)throw Error('frame')
 }
 const w=src.videoWidth||src.naturalWidth,h=src.videoHeight||src.naturalHeight
 const canvases=[1080,1920].map(height=>{
  const c=document.createElement('canvas')
  c.width=1080;c.height=height
  const ctx=c.getContext('2d'),s=Math.min(c.width/w,c.height/h)
  ctx.fillStyle='#faf9f5';ctx.fillRect(0,0,c.width,c.height)
  ctx.drawImage(src,(c.width-w*s)/2,(c.height-h*s)/2,w*s,h*s)
  return c
 })
 for(const c of canvases){
  const image=await new Promise(r=>c.toBlob(r,'image/jpeg',.94))
  if(!image)throw Error('frame')
  files.push(['media/cover-1080x'+c.height+'.jpg',image])
 }
}
$('kit').onclick=async()=>{
 if(asset&&!ready){$('report').textContent='Wait for your preview to load.';return}
 const f=facts(),files=[],snapshot=rev
 const exact={}
 for(const card of $('drafts').children){
  const id=card.dataset.channel
  const entries=[...card.querySelectorAll('textarea')].map(t=>[t.parentNode.firstChild.nodeValue,t.value])
  exact[id]=Object.fromEntries(entries)
  files.push([id+'.txt',entries.map(([k,v])=>k+'\n'+v).join('\n\n')])
  if(markets[id]||id==='marketplace')files.push([id+'.csv',worksheet(card,f)])
 }
 files.push(['review.json',JSON.stringify({product:f,drafts:exact},null,2)])
 files.push(['README.txt','Review every claim and price before posting. CSVs are editable worksheets, not official upload templates. Copy the fields into your seller panel. Your original media is included once, unchanged, if selected. No account has been contacted.'])
 if(asset)files.push(['media/product.'+formats[asset.type.split(';')[0].toLowerCase()],asset])
 $('kit').disabled=true
 $('report').textContent='Preparing files…'
 try{
  if(asset&&$('cover').checked)await covers(files)
  const result=await zip(files)
  if(snapshot===rev){save(result,'Showra-'+f.language+'.zip');$('report').textContent='Download requested. Review the files before posting.'}
  else if(!$('results').hidden)$('report').textContent='Your drafts changed. Download again to include your edits.'
 }catch(e){$('report').textContent=e.message==='frame'?'Pause on a visible frame or turn off covers and retry.':'Could not create the ZIP. Download the original and copy your text separately.'}
 finally{$('kit').disabled=false}
}
$('remind').onclick=()=>{$('schedule').hidden=!$('schedule').hidden}
$('calendar').onclick=()=>{
 const time=new Date($('when').value)
 if(!Number.isFinite(+time)||time<=new Date()){$('report').textContent='Choose a future review time.';return}
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
 const title=facts().name.replace(/[\\;,]/g,s=>'\\'+s)
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Showra//Publish//EN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@showra','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(time),'DURATION:PT15M','SUMMARY:Review Showra drafts for '+title,'END:VEVENT','END:VCALENDAR','']
 save(new Blob([lines.join('\r\n')],{type:'text/calendar'}),'Showra-review.ics')
}
const incoming=location.hash.match(/^#receive=([a-f0-9-]{36})$/i)
if(incoming&&window.BroadcastChannel){
 history.replaceState(null,'',location.pathname)
 const link=new BroadcastChannel('showra-'+incoming[1])
 $('notice').textContent='Waiting for your export…'
 const timer=setTimeout(()=>{link.close();$('notice').textContent='Choose your saved export to continue.'},14000)
 link.onmessage=({data})=>{
  if(!(data?.file instanceof File))return
  clearTimeout(timer)
  if((library.dirty()||asset||facts().name)&&!confirm('Replace this product with the incoming export?')){link.close();return}
  link.postMessage('received');link.close()
  clearProject()
  choose(data.file)
  for(const key of ['name','price','feature'])$(key).value=data[key]||''
  refreshReturns();library.changed()
 }
 link.postMessage('ready')
}
