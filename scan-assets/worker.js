import * as ort from '../speech/ort.wasm.min.js'
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths={
 mjs:new URL('../speech/ort-wasm-simd-threaded.js',import.meta.url).href,
 wasm:new URL('../speech/ort-wasm-simd-threaded.wasm',import.meta.url).href
}

async function read(path){
 const response=await fetch(new URL(path+'?v=583fd111',import.meta.url),{cache:'force-cache'})
 if(!response.ok)throw Error('Asset unavailable')
 return response
}
self.onmessage=async({data})=>{
 try{
  const [weights,labels,bytes]=await Promise.all([
   read('vision.onnx').then(r=>r.arrayBuffer()),
   read('labels.json').then(r=>r.json()),
   read('prompts.bin').then(r=>r.arrayBuffer())
  ])
  const prompts=new Float32Array(bytes)
  postMessage({status:'Comparing this frame with '+labels.length+' visual labels…'})
  const session=await ort.InferenceSession.create(new Uint8Array(weights),{executionProviders:['wasm']})
  const size=224*224,pixels=new Float32Array(size*3)
  const mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711]
  for(let i=0;i<size;i++)for(let c=0;c<3;c++)pixels[i+c*size]=(data[4*i+c]/255-mean[c])/std[c]
  const result=await session.run({pixel_values:new ort.Tensor('float32',pixels,[1,3,224,224])})
  const image=result.image_embeds.data
  const norm=Math.hypot(...image)
  if(!norm||image.length!==512||prompts.length!==512*labels.length)throw Error('Invalid embedding')
  const ranked=labels.map(([name,category],j)=>{
   let match=0
   for(let i=0;i<512;i++)match+=image[i]*prompts[j*512+i]
   return {name,category,score:match/norm}
  }).sort((a,b)=>b.score-a.score)
  postMessage({ranked:ranked.slice(0,5)})
 }catch{postMessage({error:'Scan failed. Check the download or try a recent browser. You can still enter details by hand.'})}
}
