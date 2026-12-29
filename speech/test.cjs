// Run with Node and Playwright installed. Serves only this folder on loopback.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const types = {'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
const server=http.createServer((req,res)=>{
 if(req.url==='/favicon.ico')return res.writeHead(204).end()
 const file=path.basename(req.url)
 if(req.url==='/Showra/actor/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<meta name="viewport" content="width=device-width">')
 if(!file || file.startsWith('.') || req.method!=='GET')return res.writeHead(404).end()
 fs.readFile(path.join(__dirname,file),(err,b)=>{
  if(err)return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(b)
 })
})
server.listen(0,'127.0.0.1',async()=>{
 const host='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']})
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const outside=[]
  p.on('request',r=>{if(!r.url().startsWith(host+'/')||r.method()!=='GET')outside.push(r.url())})
  p.on('console',msg=>console.log(msg.text().slice(0,350)))
  await p.goto(host+'/Showra/actor/')
  const start=Date.now()
  const wav=await p.evaluate(async line=>{
   const {speak}=await import('../speech/index.js')
   const blob=await speak(line,msg=>console.log(msg))
   if(blob.type!=='audio/wav')throw Error('Wrong MIME')
   return await new Promise(ok=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.readAsDataURL(blob)})
  },process.argv[2]||'Meet our new headphones. Soft cushions for everyday listening.')
  const bytes=Buffer.from(wav,'base64')
  assert.equal(bytes.toString('ascii',0,4),'RIFF')
  assert.equal(bytes.toString('ascii',8,12),'WAVE')
  assert.equal(bytes.readUInt16LE(20),1)
  assert.equal(bytes.readUInt16LE(22),1)
  assert.equal(bytes.readUInt32LE(24),24000)
  assert.equal(bytes.readUInt16LE(34),16)
  assert.equal(bytes.readUInt32LE(40),bytes.length-44)
  const pcm=new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2)
  assert(pcm.length>12000&&pcm.some(x=>x>2000)&&pcm.some(x=>x< -2000))
  assert.deepEqual(outside,[])
  if(process.env.WAV)fs.writeFileSync(process.env.WAV,bytes)
  console.log('Mobile Chrome passed',pcm.length/24000,'seconds generated in',Date.now()-start,'ms.')
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})
