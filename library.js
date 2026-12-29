// List metadata and product media live in separate stores to keep searches
// light. A single transaction updates both or neither.
const $=id=>document.getElementById(id)
const key=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
function openDatabase(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('showra-products',1)
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('index',{keyPath:'id'})
   req.result.createObjectStore('products',{keyPath:'id'})
  }
  req.onsuccess=()=>{
   req.result.onversionchange=()=>req.result.close()
   resolve(req.result)
  }
  req.onerror=()=>reject(req.error)
  req.onblocked=()=>reject(Error('blocked'))
 })
}
function read(db,store,id){
 return new Promise((resolve,reject)=>{
  const records=db.transaction(store).objectStore(store)
  const req=id?records.get(id):records.getAll()
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
}
function write(db,previous,data){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['index','products'],'readwrite')
  const index=tx.objectStore('index'),products=tx.objectStore('products')
  const id=previous?.id||key()
  let next,conflict=false
  const req=index.get(id)
  req.onsuccess=()=>{
   if(req.result?.version!==previous?.version){conflict=true;tx.abort();return}
   if(!data){index.delete(id);products.delete(id);return}
   next={id,version:key(),updated:Date.now(),name:data.fields.name.trim(),sku:data.fields.sku,brand:data.fields.brand}
   try{
    index.put(next)
    products.put({...data,...next})
   }catch(e){tx.abort();reject(e)}
  }
  tx.oncomplete=()=>resolve(next)
  tx.onabort=()=>reject(conflict?Error('conflict'):tx.error)
 })
}
function text(tag,value){
 const el=document.createElement(tag)
 el.textContent=value
 return el
}

export function initLibrary({snapshot,restore,clear}){
 const save=$('saveProduct'),auto=$('autosave'),list=$('productList'),search=$('librarySearch')
 let db,items=[],current=null,dirty=false,busy=false,timer,revision=0,failed=false,project=0
 function note(value,error=false){
  $('libraryStatus').textContent=value
  $('libraryStatus').classList.toggle('error',error)
 }
 function update(){
  $('libraryName').textContent=$('name').value.trim()||'New product'
  save.textContent=current?'Update product':'Save product'
  save.disabled=auto.disabled=busy||!db
  $('newProduct').disabled=busy
  list.inert=busy
 }
 function listProducts(){
  $('libraryShelf').hidden=!items.length
  const q=search.value.trim().toLowerCase()
  list.replaceChildren()
  for(const item of items){
   if(![item.name,item.sku,item.brand].some(value=>value.toLowerCase().includes(q)))continue
   const row=document.createElement('div'),info=document.createElement('div')
   info.append(text('b',item.name),text('small',[item.sku,item.brand,new Date(item.updated).toLocaleString()].filter(Boolean).join(' · ')))
   const open=text('button','Open'),remove=text('button','Delete')
   open.dataset.open=remove.dataset.delete=item.id
   open.setAttribute('aria-label','Open '+item.name)
   remove.setAttribute('aria-label','Delete '+item.name)
   open.onclick=()=>load(item)
   remove.onclick=()=>erase(item)
   row.append(info,open,remove)
   list.append(row)
  }
  if(!list.childElementCount)list.append(text('p','No matching products. Try another name, brand or SKU.'))
 }
 async function refresh(){
  items=(await read(db,'index')).sort((a,b)=>b.updated-a.updated)
  listProducts()
 }
 function error(e){
  failed=true
  auto.checked=false
  note(e?.message==='conflict'?'Saved copy changed in another tab. Your edits are still here. Download a kit before reopening.':
   e?.name==='QuotaExceededError'?'Storage is full. Your changes were not saved. Download a kit or free up space.':
   'Browser storage unavailable. Keep this tab open and download a kit to keep your work.',true)
 }
 function plan(){
  clearTimeout(timer)
  if(!busy&&dirty&&auto.checked&&db)timer=setTimeout(store,650)
 }
 function changed(){
  revision++
  dirty=true
  if(db&&!failed)note(auto.checked?'Autosave pending…':'Unsaved changes')
  update()
  plan()
 }
 async function store(){
  if(!db||busy)return
  clearTimeout(timer)
  if(!$('name').value.trim()){note('Add a product name to save.',true);return}
  let data
  try{data=snapshot()}catch(e){note(e.message,true);return}
  const start=revision,session=project
  busy=true
  update()
  note('Saving…')
  try{
   const next=await write(db,current,data)
   if(project===session){
    current=next
    failed=false
    dirty=start!==revision
    note(dirty?'Unsaved changes':'Saved on this device · '+new Date(next.updated).toLocaleTimeString())
   }
   search.value=''
   await refresh()
  }catch(e){error(e)}
  finally{busy=false;update();if(start!==revision)plan()}
 }
 function confirmLeave(){
  return !busy&&(!dirty||confirm('Discard unsaved changes to the current product?'))
 }
 function reset(){
  project++
  clearTimeout(timer)
  revision++
  current=null
  auto.checked=false
  dirty=false
  failed=false
  if(db)note('New product. Saved copies are unchanged.')
  update()
 }
 async function load(item){
  if(!confirmLeave())return
  clearTimeout(timer)
  const start=revision
  busy=true
  update()
  try{
   const data=await read(db,'products',item.id)
   if(start!==revision){note('Work changed while opening. Choose the product again.');return}
   if(!data){note('Product no longer available.');await refresh();return}
   reset()
   restore(data)
   current={id:data.id,version:data.version}
   note('Opened saved product · '+new Date(data.updated).toLocaleString())
   $('name').focus({preventScroll:true})
   $('setup').scrollIntoView({block:'start'})
  }catch(e){error(e)}
  finally{busy=false;update();plan()}
 }
 async function erase(item){
  if(busy||!confirm('Delete “'+item.name+'” and its saved media from this browser? This cannot be undone.'))return
  busy=true
  update()
  try{
   await write(db,item,null)
   if(current?.id===item.id){
    reset()
    dirty=true
    note('Saved copy deleted. Current work remains open and unsaved.')
   }else note('Saved copy deleted.'+(dirty?' Current edits are unsaved.':''))
   await refresh()
  }catch(e){error(e)}
  finally{busy=false;update();plan()}
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&dirty&&auto.checked)store()
 })
 save.onclick=store
 search.oninput=listProducts
 $('newProduct').onclick=()=>{
  if(!confirmLeave())return
  clear()
  $('name').focus()
 }
 auto.onchange=()=>{
  if(auto.checked){if(dirty||!current)store();else note('Autosave on for this product.')}
  else{clearTimeout(timer);note(dirty?'Autosave off. Unsaved changes.':'Autosave off.')}
 }
 update()
 openDatabase().then(async database=>{
  db=database
  await refresh()
  update()
  if(dirty)note('Unsaved changes')
 }).catch(error)
 return {changed,reset,update,confirmLeave,dirty:()=>dirty,busy:()=>busy}
}
