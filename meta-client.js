// Public identifiers only. See META-SETUP.md before enabling.
export const APP_ID=''
export const CONFIG_ID=''
const version='v27.0'
const graph='https://graph.facebook.com/'+version+'/'
const scope='pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish'
const numeric=id=>typeof id==='string' && /^\d+$/.test(id)
let sdk, session, connecting=false, busy=false
function loadSDK(){
 if(!sdk) sdk=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://connect.facebook.net/en_US/sdk.js'
  script.referrerPolicy='origin'
  script.onload=()=>{
   try{
    window.FB.init({appId:APP_ID,version,cookie:false,xfbml:false,autoLogAppEvents:false})
    resolve(window.FB)
   }catch{reject(Error('Check the Meta app configuration.'))}
  }
  script.onerror=()=>reject(Error('Meta login is unavailable. Check your connection or content blocker.'))
  document.head.append(script)
 }).catch(e=>{sdk=null;throw e})
 return sdk
}
async function request(ctx,url,token,fields,file){
 if(session!==ctx) throw Error('Session ended. Connect again.')
 const headers={Authorization:(file?'OAuth ':'Bearer ')+token}
 if(file) Object.assign(headers,{'Content-Type':'application/octet-stream',offset:'0',file_size:String(file.size)})
 const body=file || (fields ? new URLSearchParams(fields) : undefined)
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),file?180000:30000)
 let response,data
 try{
  response=await fetch(url,{method:body?'POST':'GET',headers,body,signal:controller.signal,
   credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  data=await response.json()
 }catch{throw Error('Could not reach Meta. Check your connection and browser upload support.')}
 finally{clearTimeout(timer)}
 if(session!==ctx) throw Error('Session ended. Check Business Suite.')
 if(data?.error?.code===190){
  session=null
  throw Error('Meta access expired. Disconnect and reconnect.')
 }
 if(!response.ok || !data || data.error) throw Error('Meta rejected this request. Check account permissions, video format and publishing limits.')
 return data
}
export async function connect(){
 if(!numeric(APP_ID)) throw Error('Set up a Meta app first.')
 if(connecting||busy) throw Error('Wait for the current request.')
 connecting=true
 const ctx=session={pages:new Map()}
 try{
  const fb=await loadSDK()
  if(navigator.userActivation && !navigator.userActivation.isActive) throw Error('Meta is ready. Tap Connect again to open login.')
  ctx.token=await new Promise((resolve,reject)=>{
   fb.login(result=>{
    const token=result?.authResponse?.accessToken
    if(token) resolve(token)
    else reject(Error('Login canceled or blocked. Allow the login popup and grant Page access.'))
   },CONFIG_ID?{config_id:CONFIG_ID,response_type:'token'}:{scope})
  })
  const params=new URLSearchParams({fields:'id,name,tasks,access_token,instagram_business_account{id,username}',limit:'100'})
  const seen=new Set()
  do{
   const result=await request(ctx,graph+'me/accounts?'+params,ctx.token)
   for(const page of result.data||[]){
    if(!numeric(page.id)||!page.access_token||!page.tasks?.some(t=>['CREATE_CONTENT','MANAGE','PROFILE_PLUS_CREATE_CONTENT','PROFILE_PLUS_FULL_CONTROL'].includes(t))) continue
    const ig=page.instagram_business_account
    const instagram=numeric(ig?.id)?{id:ig.id,username:ig.username||ig.id}:null
    ctx.pages.set(page.id,{token:page.access_token,account:{id:page.id,name:page.name,instagram}})
   }
   const after=result.paging?.cursors?.after
   if(!result.paging?.next||!after||seen.has(after))break
   seen.add(after)
   params.set('after',after)
  }while(true)
  if(!ctx.pages.size) throw Error('Grant access to a Facebook Page where you can create content.')
  return {accounts:Array.from(ctx.pages.values(),p=>structuredClone(p.account))}
 }catch(e){if(session===ctx)session=null;throw e}
 finally{connecting=false}
}
export async function disconnect(){session=null}
window.addEventListener('pagehide',disconnect)

async function upload(ctx,uri,token,file){
 const url=new URL(uri)
 if(url.origin!=='https://rupload.facebook.com'||url.username||url.password) throw Error('Unexpected Meta upload destination.')
 const result=await request(ctx,url,token,null,file)
 if(result.success!==true) throw Error('Meta did not confirm receipt of this file.')
}
async function finalize(ctx,path,token,fields,key){
 try{
  const result=await request(ctx,graph+path,token,fields)
  if(!result[key])throw Error()
  return result
 }catch{throw Object.assign(Error('Submission unconfirmed. Check Business Suite before retrying to avoid a duplicate.'),{uncertain:true})}
}
export async function publish({video,pageId,channel,caption,at=0,aiGenerated=false}){
 const ctx=session,page=ctx?.pages.get(pageId)
 if(!page||connecting)throw Error('Connect your Page again.')
 if(busy)throw Error('A submission is in progress.')
 if(!(video instanceof Blob)||video.type.split(';')[0]!=='video/mp4'||!video.size||video.size>100*1024*1024)throw Error('Choose an MP4 up to 100 MB.')
 if(typeof caption!=='string'||Array.from(caption).length>2200)throw Error('Use up to 2,200 characters.')
 if(!['instagram','facebook'].includes(channel))throw Error('Choose a destination.')
 if(channel==='instagram'&&at!==0)throw Error('Schedule Instagram in Business Suite.')
 const delay=at-Date.now()
 if(at!==0&&(!Number.isSafeInteger(at)||delay<900000||delay>604800000))throw Error('Choose 15 minutes to 7 days from now.')
 busy=true
 try{
  if(channel==='facebook'){
   const path=pageId+'/video_reels'
   const start=await request(ctx,graph+path,page.token,{upload_phase:'start'})
   if(!numeric(start.video_id))throw Error('Meta could not start this Reel.')
   await upload(ctx,start.upload_url,page.token,video)
   const fields={upload_phase:'finish',video_id:start.video_id,description:caption,
    video_state:at?'SCHEDULED':'PUBLISHED',is_ai_generated:String(!!aiGenerated)}
   if(at){
    if(at-Date.now()<600000)throw Error('Upload took too long. Choose a later time.')
    fields.scheduled_publish_time=String(Math.floor(at/1000))
   }
   await finalize(ctx,path,page.token,fields,'success')
   return {status:at?'scheduled':'submitted',postId:start.video_id}
  }
  const ig=page.account.instagram
  if(!ig)throw Error('Link a professional Instagram account to this Page.')
  const start=await request(ctx,graph+ig.id+'/media',ctx.token,{media_type:'REELS',upload_type:'resumable',caption})
  if(!numeric(start.id))throw Error('Meta could not create a Reel.')
  await upload(ctx,start.uri||'https://rupload.facebook.com/ig-api-upload/'+version+'/'+start.id,ctx.token,video)
  for(let i=0;i<6;i++){
   if(i)await new Promise(resolve=>setTimeout(resolve,60000))
   const {status_code}=await request(ctx,graph+start.id+'?fields=status_code',ctx.token)
   if(status_code==='FINISHED'){
    const result=await finalize(ctx,ig.id+'/media_publish',ctx.token,{creation_id:start.id},'id')
    return {status:'published',postId:result.id}
   }
   if(status_code!=='IN_PROGRESS')throw Error('Instagram processing stopped. Check your video in Business Suite.')
  }
  throw Error('Instagram took too long. No publish request was sent. Try Business Suite.')
 }finally{busy=false}
}
