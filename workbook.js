import {zip} from './kit.js'

const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const MB=1024*1024
const decode=new TextDecoder('utf-8',{fatal:true})
const damaged='Cannot read this workbook. Save a fresh, unencrypted .xlsx copy and retry.'
const unsafe='Choose a plain .xlsx template without macros, external links, embedded objects or connections.'
function check(ok,reason=damaged){if(!ok)throw Error(reason)}

const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0)
 return i
})
async function unpack(data,method,size,crc){
 let bytes=data
 if(method===8){
  bytes=new Uint8Array(size)
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  let offset=0
  try{
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    check(offset+value.length<=size)
    bytes.set(value,offset);offset+=value.length
   }
   check(offset===size)
  }finally{await reader.cancel().catch(()=>{})}
 }
 check(bytes.length===size)
 let hash=0xffffffff
 for(let i=0;i<size;i++)hash=(hash>>>8)^crcTable[(hash^bytes[i])&255]
 check((~hash>>>0)===crc)
 return bytes
}

// Deliberately accept only small ZIP32 archives. Verify both directory and
// local records; never trust the advertised size of a compressed entry.
async function archive(file){
 const limit='Use a smaller template (10 MB file, 24 MB expanded, 8 MB per part, 256 parts).'
 check(file.size>=22&&file.size<=10*MB,limit)
 const buf=await file.arrayBuffer(),dv=new DataView(buf)
 const u16=p=>dv.getUint16(p,true),u32=p=>dv.getUint32(p,true)
 const nameAt=(p,n)=>decode.decode(new Uint8Array(buf,p,n))
 let end=buf.byteLength-22
 while(end>=0&&end>=buf.byteLength-65557&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==buf.byteLength))end--
 check(end>=0&&end>=buf.byteLength-65557&&u32(end+4)===0)
 const count=u16(end+10),base=u32(end+16)
 check(count>0&&count===u16(end+8)&&base+u32(end+12)===end)
 check(count<=256,limit)
 const parts=new Map(),seen=new Set(),ranges=[]
 let p=base,total=0
 for(let i=0;i<count;i++){
  check(p+46<=end&&u32(p)===0x02014b50)
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),length=u32(p+20),size=u32(p+24)
  const n=u16(p+28),local=u32(p+42)
  check(!(flags&~0x80e)&&(method===0||method===8)&&u16(p+34)===0)
  check(n&&n<512&&p+46+n<=end)
  const name=nameAt(p+46,n)
  p+=46+n+u16(p+30)+u16(p+32)
  check(!seen.has(name.toLowerCase())&&/^[a-zA-Z0-9_\[\].\-/ ]+$/.test(name)&&!/(^|\/)\.{1,2}(\/|$)|^\/|\/\//.test(name),unsafe)
  seen.add(name.toLowerCase())
  check(local+30<=base&&u32(local)===0x04034b50&&u16(local+6)===flags&&u16(local+8)===method)
  check(u16(local+26)===n&&nameAt(local+30,n)===name)
  const start=local+30+n+u16(local+28),stop=start+length
  check(stop<=base&&!ranges.some(([a,b])=>local<b&&stop>a))
  ranges.push([local,stop])
  total+=size
  check(total<=24*MB&&size<=8*MB,limit)
  if(name.endsWith('/')){check(size===0);continue}
  check(/\.(xml|rels|png|jpe?g|gif)$/i.test(name)&&!/(vbaproject|macrosheet|externalLinks|embeddings|activeX|connections|queryTables|_xmlsignatures|customUI)/i.test(name),unsafe)
  const b=await unpack(new Uint8Array(buf,start,length),method,size,crc)
  parts.set(name,new Blob([b]))
 }
 check(p===end)
 return parts
}

function parse(text){
 check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text)&&!text.includes('\0'),unsafe)
 check((text.match(/</g)||[]).length<260000,'Too many cells. Use a smaller category template.')
 const doc=new DOMParser().parseFromString(text,'application/xml')
 check(!doc.doctype&&!doc.getElementsByTagName('parsererror').length)
 return doc
}
const nodes=(el,tag)=>el.getElementsByTagNameNS(sheetNS,tag)
const textOf=el=>Array.from(nodes(el,'t'),t=>t.textContent).join('')
const child=(el,tag)=>Array.from(el.children).find(n=>n.namespaceURI===sheetNS&&n.localName===tag)
function columns(label){
 let n=0
 for(const c of label)n=n*26+c.charCodeAt(0)-64
 return n-1
}
function letters(i){
 let s=''
 for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s
 return s
}
function ref(value){
 const match=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(value)
 check(match&&columns(match[1])<16384&&+match[2]<=1048576)
 return [columns(match[1]),+match[2]]
}
function bounds(range){
 const [a,b=a]=range.split(':')
 return [...ref(a),...ref(b)]
}
function inspect(doc,shared){
 check(doc.documentElement.namespaceURI===sheetNS&&doc.documentElement.localName==='worksheet')
 const data=child(doc.documentElement,'sheetData')
 check(data)
 const rows=Array.from({length:64},()=>[])
 let last=0,nextRow=1
 for(const row of data.children){
  const n=Number(row.getAttribute('r'))
  check(row.localName==='row'&&Number.isInteger(n)&&n>last&&n<=1048576)
  last=n
  let prev=-1
  for(const c of row.children){
   if(c.localName!=='c')continue
   const [col,num]=ref(c.getAttribute('r'))
   check(num===n&&col>prev);prev=col
   if(!c.children.length)continue
   nextRow=n+1
   if(n>rows.length)continue
   const t=c.getAttribute('t'),v=child(c,'v')?.textContent??''
   const value=t==='s'?shared[Number(v)]:t==='inlineStr'?textOf(c):v
   check(typeof value==='string')
   const line=rows[n-1]
   while(line.length<col)line.push('')
   line[col]=value
  }
 }
 return {rows,nextRow}
}

function write(doc,n,values){
 check(Number.isInteger(n)&&n>=1&&n<=1048576,'Choose a whole row number between 1 and 1048576.')
 check(Array.isArray(values)&&values.length<=16384,'Use a valid set of worksheet columns.')
 const root=doc.documentElement,data=child(root,'sheetData')
 check(!nodes(doc,'sheetProtection').length,'This sheet is protected. Choose an editable data sheet.')
 const create=tag=>doc.createElementNS(sheetNS,root.prefix?root.prefix+':'+tag:tag)
 const at=Array.from(data.children).find(row=>Number(row.getAttribute('r'))>=n)
 let row=at
 if(!row||Number(row.getAttribute('r'))!==n){
  row=create('row');row.setAttribute('r',n);data.insertBefore(row,at||null)
 }
 check(!['true','1'].includes(row.getAttribute('hidden')),'Choose a visible data row.')
 const occupied='Choose a completely empty row. Existing cells, formulas and merged ranges are protected.'
 const cells=new Map()
 for(const c of row.children){
  check(c.localName==='c'&&!c.children.length&&!c.textContent.trim(),occupied)
  cells.set(ref(c.getAttribute('r'))[0],c)
 }
 for(const tag of ['mergeCell','f'])for(const el of nodes(doc,tag)){
  if(!el.hasAttribute('ref'))continue
  const [,top,,bottom]=bounds(el.getAttribute('ref'))
  check(n<top||n>bottom,occupied)
 }
 const dim=child(root,'dimension')
 let [left,top,right,bottom]=dim?bounds(dim.getAttribute('ref')):[16384,n,-1,n]
 let added=0
 values.forEach((value,i)=>{
  if(value==null||value==='')return
  check(typeof value==='string'&&value.length<=32767&&!/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/.test(value),'Use plain text up to 32,767 characters per cell.')
  let cell=cells.get(i)
  if(!cell){
   cell=create('c');cell.setAttribute('r',letters(i)+n);cells.set(i,cell)
  }
  cell.setAttribute('t','inlineStr')
  const inline=create('is'),t=create('t')
  t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')
  t.textContent=value.replace(/_x[0-9A-Fa-f]{4}_/g,m=>'_x005F'+m)
  inline.append(t);cell.append(inline)
  left=Math.min(left,i);right=Math.max(right,i);added++
 })
 check(added,'Map at least one non-empty product field.')
 row.removeAttribute('spans')
 for(const [,c] of [...cells].sort((a,b)=>a[0]-b[0]))row.append(c)
 if(dim)dim.setAttribute('ref',letters(left)+Math.min(n,top)+':'+letters(right)+Math.max(n,bottom))
 return new XMLSerializer().serializeToString(doc)
}

export async function openWorkbook(file){
 if(file?.name)check(/\.xlsx$/i.test(file.name),'Choose an .xlsx file. Save older or macro-enabled workbooks as plain .xlsx first.')
 check(typeof DecompressionStream!=='undefined','Open this template in a recent Chrome, Edge or Safari browser.')
 try{
  const parts=await archive(file)
  const read=async path=>decode.decode(await parts.get(path).arrayBuffer())
  check(parts.has('[Content_Types].xml')&&parts.has('xl/workbook.xml')&&parts.has('xl/_rels/workbook.xml.rels'))
  const links=new Map()
  let shared=[],book
  for(const path of parts.keys()){
   if(!/\.(rels|xml)$/i.test(path))continue
   const doc=parse(await read(path))
   if(path==='[Content_Types].xml'){
    for(const el of doc.documentElement.children)check(!/macro|vba|activex|oleobject|binary|externalLink/i.test(el.getAttribute('ContentType')),unsafe)
   }
   if(path.endsWith('.rels')){
    for(const rel of doc.documentElement.children){
     const target=rel.getAttribute('Target'),type=rel.getAttribute('Type')||''
     check(target&&(!rel.hasAttribute('TargetMode')||rel.getAttribute('TargetMode')==='Internal')&&!/[:\\%?#]|^\/\//.test(target)&&!/macro|vba|oleObject|externalLink|attachedTemplate|hyperlink|activeX/i.test(type),unsafe)
     if(path==='xl/_rels/workbook.xml.rels'&&type===relNS+'/worksheet'){
      const name=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'')
      check(/^xl\/worksheets\/[^/]+\.xml$/.test(name)&&parts.has(name))
      links.set(rel.getAttribute('Id'),name)
     }
    }
   }
   if(path==='xl/workbook.xml')book=doc
   if(path==='xl/sharedStrings.xml')shared=Array.from(nodes(doc,'si'),textOf)
   for(const tag of ['f','definedName','formula','formula1','formula2'])for(const el of nodes(doc,tag)){
    check(!/(?:WEBSERVICE|HYPERLINK|RTD|DDE|CALL|EXEC|REGISTER(?:\.ID)?|FILTERXML|IMAGE)\s*\(|\||:\/\/|\[\d+\]/i.test(el.textContent),unsafe)
   }
  }
  const sheets=[]
  for(const sheet of nodes(book,'sheet')){
   if(sheet.hasAttribute('state')&&sheet.getAttribute('state')!=='visible')continue
   const path=links.get(sheet.getAttributeNS(relNS,'id'))
   if(!path)continue
   const name=sheet.getAttribute('name')
   check(name&&!sheets.some(s=>s.name===name))
   const {rows,nextRow}=inspect(parse(await read(path)),shared)
   async function fill(rowNumber,values){
    const xml=write(parse(await read(path)),rowNumber,values)
    const packed=await zip(Array.from(parts,([key,blob])=>[key,key===path?xml:blob]))
    return new Blob([packed],{type:mime})
   }
   sheets.push({name,rows,nextRow,fill})
  }
  check(sheets.length,'No visible worksheet found. Choose a plain Excel template with a visible listing sheet.')
  return {sheets}
 }catch(error){
  if(error.constructor===Error)throw error
  throw Error(damaged)
 }
}
