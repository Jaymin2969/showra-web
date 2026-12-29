// Store already compressed media without re-encoding it. UTF-8 file names, ZIP32.
const encoder=new TextEncoder()
const table=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++) i=(i>>>1)^((i&1)?0xedb88320:0)
 return i
})
async function checksum(blob){
 let crc=0xffffffff
 for(let start=0;start<blob.size;start+=1048576){
  const bytes=new Uint8Array(await blob.slice(start,start+1048576).arrayBuffer())
  for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^table[(crc^bytes[i])&255]
 }
 return ~crc
}
function header(...fields){
 const a=new DataView(new ArrayBuffer(fields.reduce((n,f)=>n+(Array.isArray(f)?4:2),0)))
 let offset=0
 for(const field of fields){
  if(Array.isArray(field)){a.setUint32(offset,field[0],true);offset+=4}
  else{a.setUint16(offset,field,true);offset+=2}
 }
 return a
}
export async function zip(files){
 const body=[],directory=[]
 let size=0,offset=0
 for(const [path,data] of files){
  const name=encoder.encode(path),file=data instanceof Blob?data:new Blob([data])
  const meta=[20,2048,0,0,33,[await checksum(file)],[file.size],[file.size],name.length,0]
  const local=header([0x04034b50],...meta)
  const record=header([0x02014b50],20,...meta,0,0,0,[0],[offset])
  body.push(local,name,file);directory.push(record,name)
  offset+=local.byteLength+name.length+file.size
  size+=record.byteLength+name.length
 }
 const end=header([0x06054b50],0,0,files.length,files.length,[size],[offset],0)
 return new Blob([...body,...directory,end],{type:'application/zip'})
}
