const $=id=>document.getElementById(id)
const sources={
 sku:['SKU','seller sku','seller sku id','seller sku code','item sku','sku id'],
 title:['Listing title','product name','product title','item name','title','catalog title','listing name'],
 description:['Description','product description','item description','long description','listing description','product details'],
 price:['Price INR','selling price','selling price inr','price'],
 was:['Original INR','original price','original price inr'],
 brand:['Brand','brand name'],category:['Category','product category','category name'],
 variant:['Variant','variant name'],stock:['Stock','quantity','stock quantity','inventory quantity'],
 language:['Language'],feature:['Product feature','feature','features']
}
const normalize=s=>String(s??'').trim().toLowerCase().replace(/[._\s-]+/g,' ')
const matches=new Map(Object.entries(sources).flatMap(([key,names])=>names.map(s=>[normalize(s),key])))
const match=s=>matches.get(normalize(s))||''
const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}

// Parse logical records, including line breaks and doubled quotes in fields.
// Keep only header candidates. The original bytes are never reserialized.
function records(text,delimiter){
 const rows=[]
 let row=[],field='',quoted=false,closed=false,eol='',count=0
 function push(){
  if(row.length>=512)throw Error('Use a template with up to 512 columns.')
  row.push(field)
  field=''
  closed=false
 }
 function finish(){
  push()
  if(rows.length<100)rows.push(row)
  row=[]
  count++
 }
 for(let i=0;i<text.length;i++){
  const ch=text[i]
  if(quoted){
   if(ch!=='"')field+=ch
   else if(text[i+1]==='"'){field+='"';i++}
   else{quoted=false;closed=true}
  }else if(ch===delimiter)push()
  else if(ch==='\r'||ch==='\n'){
   const end=ch==='\r'&&text[i+1]==='\n'?'\r\n':ch
   eol||=end
   i+=end.length-1
   finish()
  }else if(closed){
   if(!/\s/.test(ch))throw Error('Unexpected text after a quoted field. Check your CSV or TSV.')
  }else if(ch==='"'&&!field)quoted=true
  else field+=ch
 }
 if(quoted)throw Error('An unclosed quote was found. Check your CSV or TSV.')
 if(field||closed||row.length)finish()
 return {rows,eol:eol||'\r\n',count}
}
function score(row){
 return 1024*row.filter(s=>match(s)).length+row.filter(s=>String(s).trim()).length
}
async function delimited(file,cell){
 if(!/\.(csv|tsv|txt)$/i.test(file.name))throw Error('Unsupported file. Choose UTF-8 CSV, TSV or XLSX.')
 if(!file.size||file.size>5*1024**2)throw Error('Choose a non-empty text template up to 5 MB.')
 let text
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
 catch{throw Error('Use a UTF-8 text template. Binary workbooks need an XLSX file.')}
 if(!text.trim()||/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(text)||/^\s*<(?:html|!doctype|\?xml)/i.test(text))throw Error('This is not a readable UTF-8 CSV or TSV file.')
 let best,error
 for(const delimiter of /\.tsv$/i.test(file.name)?['\t']:[',','\t',';']){
  if(!text.includes(delimiter))continue
  try{
   const data=records(text,delimiter)
   const quality=Math.max(0,...data.rows.filter(row=>row.length>1).map(score))
   if(quality&&(!best||quality>best.quality))best={...data,delimiter,quality}
  }catch(e){error=e}
 }
 if(!best)throw error||Error('No columns found. Use comma, tab or semicolon separators.')
 const {rows,count,eol,delimiter}=best
 return {sheets:[{name:file.name,rows,nextRow:count+1,fill:async(_,values)=>{
  const addition=(/[\r\n]$/.test(text)?'':eol)+values.map(cell).join(delimiter)+eol
  return new Blob([file,addition],{type:delimiter==='\t'?'text/tab-separated-values;charset=utf-8':'text/csv;charset=utf-8'})
 }}]}
}

export function sellerTemplates(save,cell){
 const dialog=$('templateDialog'),sheetSelect=$('templateSheet'),header=$('headerRow'),target=$('targetRow'),download=$('templateDownload')
 const memory=new Map()
 let state,current,read,revision=0,writing=false
 function lock(active){
  writing=active
  $('templateFile').disabled=active
  $('templateFields').inert=active
 }
 function note(text,error=false){
  $('templateStatus').textContent=text
  $('templateStatus').classList.toggle('error',error)
 }
 function cleanup(){
  revision++
  lock(false)
  state=current=read=null
  $('templateFile').value=''
  $('templateFields').hidden=true
  for(const id of ['mapping','templatePreview','templateWarning','templateResult','templateSheet','headerRow'])$(id).replaceChildren()
  note('')
 }
 function close(){if(dialog.open)dialog.close();cleanup()}
 function clear(){close();memory.clear()}
 dialog.addEventListener('cancel',close)
 $('templateClose').onclick=close
 function open(id,title,source){
  close()
  current=id
  read=source
  $('templateMarket').textContent=title
  dialog.showModal()
  dialog.scrollTop=0
  if(memory.has(id))display(memory.get(id))
 }
 function preview(){
  const source=read()
  const values=[]
  let skipped=0,empty=0
  const list=$('templatePreview')
  list.replaceChildren()
  for(const [i,key] of state.keys.entries()){
   const value=key?String(source[key]??''):''
   if(!key)skipped++
   else if(!value.trim())empty++
   values.push(value.trim()?value:'')
   list.append(element('dt',state.names[i]),element('dd',!key?'Skipped':value.trim()?value:'Empty'))
  }
  const filled=values.length-skipped-empty
  $('templateWarning').textContent=filled+' filled · '+skipped+' unmapped · '+empty+' empty. '+(filled?'Finish any missing required fields in the copy.':'Map a column to a non-empty value before downloading.')
  $('templateResult').textContent=''
  $('templateResult').classList.remove('error')
  download.disabled=writing||!filled
  return values
 }
 function columns(restore=false){
  const row=state.sheets[state.index].rows[state.header-1]
  state.names=Array.from(row,(s,i)=>String(s??'').trim()||'Column '+(i+1))
  if(!restore){
   const guesses=Array.from(row,match)
   const counts=new Map()
   for(const key of guesses)counts.set(key,(counts.get(key)||0)+1)
   // A repeated destination is ambiguous, even if its labels differ.
   state.keys=guesses.map(key=>counts.get(key)===1?key:'')
  }
  const mapping=$('mapping')
  mapping.replaceChildren()
  state.names.forEach((name,i)=>{
   const label=element('label',(i+1)+'. '+name)
   const select=document.createElement('select')
   select.dataset.column=i
   select.add(new Option('Skip',''))
   for(const [id,[title]] of Object.entries(sources))select.add(new Option(title,id))
   select.value=state.keys[i]
   select.onchange=()=>{state.keys[i]=select.value;preview()}
   label.append(select)
   mapping.append(label)
  })
  preview()
 }
 function chooseSheet(restore=false){
  const sheet=state.sheets[state.index]
  header.replaceChildren()
  let best=-1,tooWide=false
  sheet.rows.slice(0,100).forEach((row,i)=>{
   if(row?.length>512){tooWide=true;return}
   if(!row?.some(s=>String(s??'').trim()))return
   const value=score(row)
   if(!restore&&value>best){state.header=i+1;best=value}
   header.add(new Option('Row '+(i+1)+' · '+row.join(' / ').slice(0,100),i+1))
  })
  const valid=!!header.options.length
  note(state.name+' · '+(state.xlsx?'Choose a blank product row.':'One row will be added at the end.')+(tooWide?' Rows wider than 512 columns cannot be used as headers.':''),tooWide)
  header.disabled=target.disabled=!valid
  if(!valid){
   state.keys=state.header=state.names=state.target=null
   target.value=''
   $('mapping').replaceChildren();$('templatePreview').replaceChildren()
   $('templateWarning').textContent=tooWide?'Select a worksheet with headers up to 512 columns wide.':'No headers found on this sheet. Choose another worksheet.'
   $('templateResult').textContent=''
   download.disabled=true
   return
  }
  header.value=state.header
  if(!restore)state.target=sheet.nextRow
  target.value=state.target
  columns(restore&&!!state.keys)
 }
 function display(next){
  state=next
  $('templateFields').hidden=false
  $('sheetField').hidden=$('targetField').hidden=!state.xlsx
  sheetSelect.replaceChildren(...state.sheets.map((s,i)=>new Option(s.name,i)))
  sheetSelect.value=state.index
  chooseSheet(!!state.header)
 }
 sheetSelect.onchange=()=>{state.index=Number(sheetSelect.value);state.keys=null;chooseSheet()}
 header.onchange=()=>{state.header=Number(header.value);columns()}
 target.oninput=()=>{state.target=target.valueAsNumber;$('templateResult').textContent=''}
 $('templateFile').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  const id=++revision
  memory.delete(current)
  state=null
  $('templateFields').hidden=true
  note('Reading your template on this device…')
  try{
   const xlsx=/\.xlsx$/i.test(file.name)
   const book=xlsx?await (await import('./workbook.js')).openWorkbook(file):await delimited(file,cell)
   if(id!==revision)return
   if(!book.sheets?.length)throw Error('No readable sheets found.')
   const next={name:file.name,sheets:book.sheets,xlsx,index:0}
   display(next)
   memory.set(current,next)
  }catch(error){if(id===revision){$('templateFields').hidden=true;note(error.message,true)}}
 }
 download.onclick=async()=>{
  if(writing||!state?.keys||download.disabled)return
  const id=revision,output=$('templateResult')
  try{
   const values=preview()
   if(download.disabled)return
   const row=state.target
   if(state.xlsx&&(!Number.isInteger(row)||row<=state.header||row>1048576))throw Error('Choose a whole, empty row after the header.')
   lock(true)
   download.disabled=true
   output.textContent='Preparing your copy…'
   const sheet=state.sheets[state.index]
   const copy=await sheet.fill(row,values)
   if(id!==revision)return
   if(sheet!==state.sheets[state.index]||state.target!==row||JSON.stringify(values)!==JSON.stringify(preview()))throw Error('The mapping changed. Review the new row and download again.')
   save(copy,state.name.replace(/(\.[^.]+)$/,'-filled$1'))
   output.textContent='Download requested. Review the copy in your seller account before submitting.'
  }catch(error){
   if(id===revision){output.textContent=error.message;output.classList.add('error')}
  }finally{
   if(id===revision&&state){
    lock(false)
    download.disabled=!state.keys?.some(key=>key&&String(read()[key]??'').trim())
   }
  }
 }
 return {open,close,clear}
}
