// Local listing checks. The category changes the questions, never the answers.
const guides={
 apparel:['Clothing & footwear','Measurements with units','Fabric and lining','Cut, stretch or foot width','Pieces in the set','Show the size label, fabric texture and fit.'],
 electronics:['Electronics','Dimensions and weight','Housing or finish','Compatible models and ports','Cables, adapters or batteries','Show the ports, model number and included accessories.'],
 home:['Home & kitchen','Dimensions or capacity','Material and coating','Space or installation needs','Number of pieces and fittings','Show scale, finish and every piece included.'],
 beauty:['Beauty & care','Net weight or volume','Ingredients on the label','Shade or finish','Pack size and contents','Show the shade in daylight and a readable label.'],
 general:['General','Measurements with units','Material or finish','What it fits or works with','Quantity and accessories','Show scale, accurate colour and what is included.']
}
const labels={
 en:['Size or quantity','Material or ingredients','Fit or compatibility','Package contents'],
 hi:['आकार या मात्रा','सामग्री या घटक','फिट या अनुकूलता','पैक में शामिल'],
 gu:['કદ અથવા જથ્થો','સામગ્રી અથવા ઘટકો','ફિટ અથવા સુસંગતતા','પૅકમાં સામેલ']
}
const specific={
 apparel:[['Measurements','Fabric','Fit'],['माप','कपड़ा','फिट'],['માપ','કાપડ','ફિટ']],
 electronics:[['Dimensions and weight','Finish','Compatibility'],['आयाम और वज़न','बनावट','अनुकूलता'],['માપ અને વજન','બનાવટ','સુસંગતતા']],
 home:[['Size or capacity','Material','Installation'],['आकार या क्षमता','सामग्री','स्थापना'],['કદ અથવા ક્ષમતા','સામગ્રી','સ્થાપન']],
 beauty:[['Net quantity','Ingredients','Shade or finish'],['शुद्ध मात्रा','सामग्री','शेड या फिनिश'],['ચોખ્ખો જથ્થો','ઘટકો','શેડ અથવા ફિનિશ']]
}
function detect(text){
 if(/\b(shirts?|apparel|clothing|textiles?|fashion|dresses|dress|sarees?|shoes?|footwear|sneakers?|jeans|kurta|tees?)\b|कपड़|जूते|કપડ|જૂતા/i.test(text))return 'apparel'
 if(/\b(electronics?|tech|audio|headphones?|earbuds?|earphones?|phones?|smartphones?|chargers?|laptops?|speakers?|cables?|cameras?)\b|इलेक्ट्रॉनिक|हेडफोन|ઇલેક્ટ્રોનિક|હેડફોન/i.test(text))return 'electronics'
 if(/\b(beauty|care|cosmetics?|makeup|skin\s?care|lotions?|serums?|lipsticks?|shampoos?)\b|सौंदर्य|સૌંદર્ય/i.test(text))return 'beauty'
 if(/\b(kitchen|home|furniture|mugs?|bottles?|cups?|plates?|tables?|chairs?|ceramics?)\b|रसोई|રસોડ/i.test(text))return 'home'
 return ''
}

export function initReturns(){
 const $=id=>document.getElementById(id)
 const root=$('returns')
 root.setAttribute('aria-labelledby','returnTitle')
 root.innerHTML=`
 <h3 id="returnTitle">Returns assistant</h3>
 <p>Answer common questions before a sale. Fill in only facts you’ve verified. Skip anything that doesn’t apply.</p>
 <label>Product type<select id="returnKind"><option value="auto">Automatic</option></select></label>
 <p id="returnGaps"></p>
 <div class="returnGrid"></div>
 <label class="returnCheck"><input id="returnPhotos" type="checkbox"><span>I’ve checked the photos. <span id="returnPhotoGuide"></span></span></label>
 <label>Shopper preview<textarea readonly id="returnPreview" rows="3" placeholder="Verified details will appear here."></textarea></label>
 <div class="line"><button type="button" id="returnAdd">Add to product details</button><button type="button" id="returnCopy">Copy text</button></div>
 <p id="returnStatus" role="status"></p>`
 const kind=$('returnKind'),feature=$('feature'),preview=$('returnPreview'),status=$('returnStatus')
 for(const [id,[name]] of Object.entries(guides))kind.add(new Option(name,id))
 const inputs=['Size','Material','Fit','Package'].map(id=>{
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='text'
  input.id='return'+id
  input.maxLength=120
  label.append(document.createElement('span'),input)
  root.querySelector('.returnGrid').append(label)
  return input
 })
 function refreshReturns(){
  const auto=detect($('category').value)||detect($('name').value)||'general'
  kind.options[0].text='Automatic · '+guides[auto][0]
  const selected=guides[kind.value]?kind.value:auto
  const guide=guides[selected]
  const language=$('lang').value
  const headings=labels[language]||labels.en
  const custom=specific[selected]?.[['en','hi','gu'].indexOf(language)]
  const missing=[],lines=[]
  inputs.forEach((input,i)=>{
   const name=guide[i+1]
   input.previousElementSibling.textContent=name
   const value=input.value.trim()
   if(value)lines.push((custom?.[i]||headings[i])+' · '+value)
   else missing.push(name.toLowerCase())
  })
  $('returnPhotoGuide').textContent=guide[5]
  if(!$('returnPhotos').checked)missing.push('photo clarity')
  $('returnGaps').textContent=missing.length?'Still to review — '+missing.join(', ')+'.':'Checklist complete. Confirm the details before sharing.'
  preview.lang=language
  preview.value=lines.join('\n')
  $('returnAdd').disabled=$('returnCopy').disabled=!lines.length
  status.textContent=''
 }
 $('returnAdd').onclick=()=>{
  const existing=feature.value.split('\n').map(s=>s.trim())
  const added=preview.value.split('\n').filter(line=>line&&!existing.includes(line))
  if(!added.length){status.textContent='These details are already in the listing.';return}
  if(added.some(line=>existing.some(s=>s.startsWith(line.split(' · ')[0]+' · ')))){
   status.textContent='A previous answer is in Product details. Edit it there before adding a replacement.'
   return
  }
  const merged=[feature.value,...added].filter(Boolean).join('\n')
  if(merged.length>feature.maxLength){
   status.textContent='Shorten Product details or the preview by '+(merged.length-feature.maxLength)+' characters. Nothing was changed.'
   return
  }
  feature.value=merged
  feature.dispatchEvent(new Event('input',{bubbles:true}))
  status.textContent='Added to Product details. Review your drafts before sharing.'
 }
 $('returnCopy').onclick=async()=>{
  const text=preview.value
  try{
   await navigator.clipboard.writeText(text)
   if(preview.value===text)status.textContent='Shopper details copied.'
  }catch{
   preview.focus()
   preview.select()
   status.textContent='Select Copy on your device to copy this text.'
  }
 }
 $('setup').addEventListener('input',event=>{
  if(root.contains(event.target)||['category','name','lang','feature'].includes(event.target.id))refreshReturns()
 })
 $('setup').addEventListener('reset',()=>queueMicrotask(refreshReturns))
 refreshReturns()
 return refreshReturns
}
