import {APP_ID,connect,disconnect,publish} from './meta-client.js'

const $=id=>document.getElementById(id)
const channels=['instagram','facebook']
const key=id=>id[0].toUpperCase()+id.slice(1)
const choice=id=>$('post'+key(id))
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
const localTime=at=>new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+' ('+zone+')'
const stamp=(file,rev,posts,at,ai)=>JSON.stringify([file.name,file.size,rev,posts,at,ai])

export function socialTools(project){
 let accounts=[],review=null,busy=false
 const dialog=$('postReview')
 const page=()=>accounts.find(x=>String(x.id)===$('pageId').value)
 const attempted=new WeakMap()
 const attemptedKey=p=>p.channel+'-'+p.destinationId
 const scheduled=()=>$('timing').value==='later'

 function closeReview(){
  review=null
  if(dialog.open)dialog.close()
  $('finalMedia').pause()
  $('finalMedia').removeAttribute('src')
  $('finalMedia').load()
  $('finalText').replaceChildren()
 }
 function manual(){
  const {file,url,drafts}=project()
  const save=$('manualDownload')
  save.hidden=!file
  $('chooseSocial').hidden=!!file
  $('selectedSocial').textContent=file?.name||''
  $('sendStatus').textContent=''
  $('sendMedia').hidden=true
  try{if(file&&navigator.share&&navigator.canShare?.({files:[file]}))$('sendMedia').hidden=false}catch{}
  if(file){save.href=url;save.download=file.name}
  else save.removeAttribute('href')
  for(const id of channels)$('copy'+key(id)).hidden=!drafts[id]?.trim()
  $('copyStatus').textContent=''
 }
 for(const id of channels)$('copy'+key(id)).onclick=async()=>{
  const text=project().drafts[id]
  if(!text?.trim())return
  try{
   await navigator.clipboard.writeText(text)
   if(project().drafts[id]===text)$('copyStatus').textContent=key(id)+' caption copied.'
  }catch{
   const field=document.querySelector('[data-channel="'+id+'"] textarea')
   field?.focus()
   field?.select()
   $('copyStatus').textContent='Copy the selected draft text manually.'
  }
 }
 function destinations(){
  const {drafts}=project(),account=page()
  const ig=account?.instagram
  $('igName').textContent=scheduled()?'Instagram · schedule in Business Suite':ig?'Instagram @'+ig.username:'No linked Instagram account'
  $('fbName').textContent=account?'Facebook · '+account.name:'No Facebook Page available'
  $('draftHint').textContent=channels.some(id=>id in drafts)?'Only destinations with previewed drafts are available.':'Select Instagram or Facebook in Product details and preview your drafts first.'
  $('dateLabel').hidden=!scheduled()
  $('zone').textContent=scheduled()?'Choose 15 minutes to 7 days from now. Time zone · '+zone:''
  for(const id of channels){
   const el=choice(id)
   el.disabled=!account||!(id in drafts)||(id==='instagram'&&(!ig||scheduled()))
   if(el.disabled)el.checked=false
  }
  $('aiGenerated').disabled=!choice('facebook').checked
  if($('aiGenerated').disabled)$('aiGenerated').checked=false
 }
 function edited(){
  if(review)closeReview()
  manual()
 }
 function changed(){
  edited()
  for(const id of channels)choice(id).checked=false
  $('aiGenerated').checked=false
  $('postAt').value=''
  $('timing').value='now'
  if(!busy)$('postStatus').textContent=''
  destinations()
 }
 $('pageId').onchange=changed
 for(const el of [...channels.map(choice),$('timing'),$('postAt'),$('aiGenerated')]){
  el.oninput=()=>{if(review)closeReview();destinations();$('postStatus').textContent=''}
 }
 function accountView(connected){
  $('connect').hidden=connected||!APP_ID
  $('connectionNote').hidden=connected||!APP_ID
  $('disconnect').hidden=$('connected').hidden=!connected
  $('pageId').replaceChildren(...accounts.map(x=>new Option(x.name+' · '+x.id,x.id)))
  changed()
 }
 if(APP_ID){
  $('connect').hidden=$('connectionNote').hidden=false
  $('socialStatus').textContent='No accounts connected. You can still post manually below.'
 }
 window.addEventListener('pageshow',e=>{
  if(e.persisted&&accounts.length){
   accounts=[]
   accountView(false)
   $('socialStatus').textContent='Your local connection was cleared. Connect again to see available accounts.'
  }
 })
 $('connect').onclick=async()=>{
  if(!APP_ID||busy)return
  busy=true
  $('connect').disabled=true
  $('socialStatus').textContent='Waiting for your choice in Meta…'
  try{
   const response=await connect()
   accounts=response.accounts
   if(!accounts.length)throw Error('No eligible Facebook Pages were returned. Check your permissions.')
   accountView(true)
   $('socialStatus').textContent='Connected for this tab. Select each destination and review before posting.'
  }catch(error){
   accounts=[]
   accountView(false)
   $('socialStatus').textContent=(error.message||'Connection failed.')+' Reconnect or use Business Suite.'
  }finally{busy=false;$('connect').disabled=false}
 }
 $('disconnect').onclick=async()=>{
  if(busy)return
  busy=true
  try{
   await disconnect()
   accounts=[]
   $('deliveries').replaceChildren()
   $('postStatus').textContent=''
   accountView(false)
   $('socialStatus').textContent='Disconnected. Existing posts and scheduled items remain in Meta.'
  }catch(error){$('socialStatus').textContent=error.message||'Could not disconnect. Close this tab to clear the local session.'}
  finally{busy=false}
 }
 function prepare(){
  const {file,rev,drafts}=project(),account=page(),film=$('film')
  if(!account)throw Error('Reconnect and select a Facebook Page.')
  if(!file||file.type.split(';')[0]!=='video/mp4')throw Error('Add an MP4 above. For photos or other formats, use Business Suite.')
  if(!(film.videoHeight>film.videoWidth&&film.duration>=3&&film.duration<=60))throw Error('Use a portrait MP4 lasting 3 to 60 seconds.')
  const at=scheduled()?new Date($('postAt').value).getTime():0
  if(scheduled()&&(!Number.isFinite(at)||at-Date.now()<900000||at-Date.now()>7*86400000))
   throw Error('Choose a Facebook time between 15 minutes and 7 days from now.')
  const posts=[]
  for(const channel of channels){
   if(!choice(channel).checked)continue
   const ig=channel==='instagram',caption=drafts[channel]
   if(ig&&(at||!account.instagram))throw Error('Use Business Suite for Instagram scheduling or check your linked account.')
   if(!caption?.trim()||Array.from(caption).length>2200)throw Error('Edit the '+key(channel)+' draft to contain 1–2,200 characters.')
   const post={pageId:account.id,channel,caption,destinationId:ig?account.instagram.id:account.id,
    label:ig?'Instagram @'+account.instagram.username:'Facebook · '+account.name}
   if(attempted.get(file)?.has(attemptedKey(post)))throw Error('Already submitted or attempted for '+post.label+'. Check Meta before posting this file again.')
   posts.push(post)
  }
  if(!posts.length)throw Error('Select a destination with a previewed draft.')
  const ai=choice('facebook').checked&&$('aiGenerated').checked
  return {file,posts,at,ai,stamp:stamp(file,rev,posts,at,ai)}
 }
 $('reviewPost').onclick=()=>{
  if(busy)return
  $('postStatus').textContent=''
  try{
   review=prepare()
   const {file,posts,at,ai}=review
   $('film').pause()
   $('finalFile').textContent=file.name+' · '+$('size').textContent+' · '+$('film').duration.toFixed(1)+' seconds'
   $('finalMedia').src=project().url
   $('finalText').replaceChildren()
   for(const p of posts){
    $('finalText').append(make('h3',p.label+' · '+p.destinationId),make('p',p.caption))
    if(p.channel==='facebook')$('finalText').append(make('small','AI disclosure · '+(ai?'Yes':'No')))
   }
   $('finalTime').textContent=at?'Schedule on Facebook · '+localTime(at):'Send now · '+localTime(Date.now())
   $('reviewError').textContent=''
   $('confirmPost').textContent=at?'Confirm and schedule':'Confirm and send'
   dialog.showModal()
   dialog.scrollTop=0
  }catch(error){$('postStatus').textContent=error.message}
 }
 $('editPost').onclick=closeReview
 dialog.addEventListener('cancel',closeReview)
 $('confirmPost').onclick=async()=>{
  if(!review||busy||!dialog.open)return
  const order=review
  try{
   const current=prepare()
   if(current.file!==order.file||current.stamp!==order.stamp)throw Error('The draft changed. Go back and review it again.')
  }catch(error){$('reviewError').textContent=error.message;return}
  busy=true
  closeReview()
  const lock=document.querySelectorAll('.workspace,#results,.social-grid,#disconnect')
  for(const el of lock)el.inert=true
  const {file,posts,ai,at}=order
  if(!attempted.has(file))attempted.set(file,new Set())
  $('postStatus').textContent='Sending to Meta. Keep the tab open and wait for a result.'
  $('deliveries').replaceChildren()
  try{
   for(const p of posts){
    const {pageId,channel,caption}=p
    attempted.get(file).add(attemptedKey(p))
    const line=make('li',p.label+' · Sending…')
    $('deliveries').append(line)
    try{
     const result=await publish({video:file,pageId,channel,caption,at,aiGenerated:channel==='facebook'&&ai})
     const label={scheduled:'Scheduled on Facebook for '+localTime(at),published:'Published',submitted:'Submitted to Meta. Publication unconfirmed.'}[result.status]
     line.textContent=p.label+' · '+(label||'Check Meta to confirm the result.')+(result.postId?' · '+result.postId:'')
    }catch(error){
     line.textContent=p.label+' · '+(error.message||'Could not confirm delivery.')+' Check Meta before trying again.'
     if(!error.uncertain)attempted.get(file).delete(attemptedKey(p))
     if(/access expired|connect your page again|session ended/i.test(error.message)){
      $('socialStatus').textContent='Connection expired. Disconnect, then connect again before reviewing a new submission.'
      break
     }
    }
   }
   for(const id of channels)choice(id).checked=false
   destinations()
   $('postStatus').textContent='Check each result below. Showra never retries automatically.'
  }finally{
   busy=false
   for(const el of lock)el.inert=false
  }
 }
 return {changed,edited}
}
