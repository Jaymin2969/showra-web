import * as ort from './ort.wasm.min.js'
import {EnglishG2P} from './english.js'

ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths={
 mjs:new URL('./ort-wasm-simd-threaded.js',import.meta.url).href,
 wasm:new URL('./ort-wasm-simd-threaded.wasm',import.meta.url).href
}
const status=text=>postMessage({status:text})
const alphabet='$;:,.!?¡¿—…"«»"" ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' +
 "ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ"
const g2p=new EnglishG2P()
const weak={a:'ə',an:'ən',the:'ðə',and:'ænd',of:'ʌv',for:'fɔːɹ',our:'aʊɚ',to:'tə',your:'jʊɹ',with:'wɪð',in:'ɪn',my:'maɪ',showra:'ʃˈoʊɹə'}
function tokens(line,dict){
 const normalized=g2p.preProcess(line.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/&/g,' and ').replace(/₹\s*([0-9,.]+)/g,'$1 rupees'))
 const parts=normalized.match(/[a-z]+(?:'[a-z]+)?|[.,!?;:]/gi)||[]
 const ipa=parts.map(w=>{
  if(!/[a-z]/i.test(w))return w
  const key=w.toLowerCase()
  if(Object.hasOwn(weak,key))return weak[key]
  if(Object.hasOwn(dict,key))return dict[key]
  return g2p.predict(w)?.replaceAll('ɫ','l')||''
 }).join(' ')
 const ids=Array.from(ipa,c=>alphabet.lastIndexOf(c)).filter(n=>n>0)
 if(!ids.length||ids.length>380)throw Error('Please shorten the English script and retry.')
 return BigInt64Array.from([0,...ids,10,0],BigInt)
}
async function resource(path){
 const r=await fetch(new URL(path,import.meta.url))
 if(!r.ok)throw Error('A voice file failed to load. Check the connection and retry.')
 return r
}
function wav(data){
 // Preserve quiet consonants and short handles on both ends.
 const signal=data.subarray(0,Math.max(0,data.length-5000))
 let peak=0
 for(const value of signal)peak=Math.max(peak,Math.abs(value))
 if(!Number.isFinite(peak)||peak<.001)throw Error('No speech was generated. Try a different sentence.')
 let start=0,end=signal.length
 while(start<end&&Math.abs(signal[start])<peak*.009)start++
 while(end>start&&Math.abs(signal[end-1])<peak*.009)end--
 const samples=signal.subarray(Math.max(0,start-3000),end+3600)
 const buf=new ArrayBuffer(44+2*samples.length),v=new DataView(buf)
 const label=(s,i)=>new Uint8Array(buf).set(new TextEncoder().encode(s),i)
 label('RIFF',0);label('WAVEfmt ',8);label('data',36)
 for(const [i,n] of [[4,buf.byteLength-8],[16,16],[24,24000],[28,48000],[40,buf.byteLength-44]])v.setUint32(i,n,true)
 for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true)
 for(let i=0;i<samples.length;i++)v.setInt16(44+2*i,Math.round(30000*samples[i]/peak),true)
 return buf
}
self.onmessage=async({data:line})=>{
 try{
  const [model,voice,dict]=await Promise.all([resource('kitten_tts_nano_v0_8.onnx').then(r=>r.arrayBuffer()),resource('bella.bin').then(r=>r.arrayBuffer()),resource('dictionary.json').then(r=>r.json())])
  const ids=tokens(line,dict)
  status('Starting the on-device voice engine…')
  const session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm']})
  status('Reading your script aloud…')
  const feeds={
   input_ids:new ort.Tensor('int64',ids,[1,ids.length]),
   speed:new ort.Tensor('float32',Float32Array.of(1.15),[1]),
   style:new ort.Tensor('float32',new Float32Array(voice,1024*line.length,256),[1,256])
  }
  const output=await session.run(feeds)
  const bytes=wav(output[session.outputNames[0]].data)
  postMessage({wav:bytes},[bytes])
 }catch(e){postMessage({error:e.message||'Voice generation failed. Please try a shorter sentence.'})}
}
