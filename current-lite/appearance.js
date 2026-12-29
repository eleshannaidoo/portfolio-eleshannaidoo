(()=>{
 const presets={Mint:'#67ecc7',Sky:'#85c7ff',Lilac:'#bdabff',Rose:'#ffa6c1',Apricot:'#ffb176',Lemon:'#f2df80',Lime:'#bfed88',Pearl:'#eeeeef'}
 const el=id=>document.getElementById(id), key='current-accent'
 const custom=el('custom'),swatches=el('swatches')
 function set(hex,persist=true){
  if(!/^#[0-9a-f]{6}$/i.test(hex))hex=presets.Mint
  custom.value=hex
  const rgb=hex.slice(1).match(/../g).map(n=>parseInt(n,16))
  const light=()=>rgb.reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*(v<=10?v/3294.6:((v/255+.055)/1.055)**2.4),0)
  let adjusted=false
  while(light()<.39){
   adjusted=true
   rgb.forEach((x,i)=>rgb[i]=Math.ceil(x+(255-x)*.04))
  }
  const accent='#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join('')
  document.documentElement.style.setProperty('--accent',accent)
  for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.value===hex))
  el('shade').textContent=accent.toUpperCase()+(adjusted?' · Lightened for readability':'')
  if(persist)try{localStorage.setItem(key,hex)}catch{el('shade').textContent='Applied for this visit only'}
 }
 for(const [name,value] of Object.entries(presets)){
  const b=document.createElement('button')
  b.value=value;b.title=name;b.setAttribute('aria-label',name)
  b.style.backgroundColor=value;b.onclick=()=>set(value)
  swatches.append(b)
 }
 custom.oninput=()=>set(custom.value)
 el('defaultColour').onclick=()=>set(presets.Mint)
 let value
 try{value=localStorage.getItem(key)}catch{}
 set(value,false)
})()
