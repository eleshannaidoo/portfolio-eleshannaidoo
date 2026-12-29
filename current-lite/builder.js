let pickedRoom='',turn=.61,tilt=.68,observer
function builder(){
 s.floor??=[]
 for(let a of s.items)if(!s.floor.some(r=>r.name===a.room)){
  let n=0;while(s.floor.some(r=>r.x===n%3&&r.z===Math.floor(n/3)))n++
  s.floor.push({name:a.room,x:n%3,z:Math.floor(n/3)})
 }
 let room=s.floor.find(r=>r.name===pickedRoom)||s.floor[0]
 pickedRoom=room?.name||''
 const members=s.items.map((a,i)=>({...a,i})).filter(a=>a.room===pickedRoom)
 $('view').innerHTML='<div class="layout"><section class="panel studio"><div class="row"><h2>Floor plan</h2>'+btn('Add room','roomForm(true)','plus')+'</div><canvas id="scene" aria-label="3D model of your rooms"></canvas><small>Drag rooms to move or swap them. Drag the background to rotate.</small><div class="fields"><label>Rotation<input id="rotation" type="range" min="-180" max="180" value="'+turn*180/Math.PI+'"></label><label>Elevation<input id="tilt" type="range" min="20" max="85" value="'+tilt*180/Math.PI+'"></label></div></section>'+panel(safe(pickedRoom||'Empty plan'),room?'<div class="total"><strong>'+fmt(members.reduce((n,a)=>n+(a.on?a.w*a.hours/1000:0),0))+' kWh</strong><small>Per day · column '+(room.x+1)+', row '+(room.z+1)+'</small></div>'+members.map(a=>'<button class="bare item" onclick="edit('+a.i+')">'+safe(a.name)+' · '+(a.on?a.w+' W':'Off')+' '+ic('edit',15)+'</button>').join('')+'<div class="choices">'+btn('Add appliance','edit(-1)','plus','primary')+btn('Edit room','roomForm(false)','edit')+(members.length?'':btn('Remove empty room','dropRoom()'))+'</div>':'<p>Add a room to start building.</p>')+'</div><div class="roomtabs">'+s.floor.map((r,i)=>btn(safe(r.name),'chooseRoom('+i+')','home',r===room?'chosen':'')).join('')+'</div>'
 observer?.disconnect()
 let canvas=$('scene'),g=canvas.getContext('2d'),drag=null,hover=null,locate,hits=[]
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2)
  canvas.width=w*ratio;canvas.height=h*ratio;g.scale(ratio,ratio)
  const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),c=Math.cos(turn),d=Math.sin(turn),v=Math.sin(tilt),u=Math.cos(tilt)
  let cols=Math.max(3,...s.floor.map(r=>r.x+1)),rows=Math.max(3,...s.floor.map(r=>r.z+1))
  const scale=Math.min(w*.94/(Math.abs(c)*cols+Math.abs(d)*rows),h*.88/(v*(Math.abs(d)*cols+Math.abs(c)*rows)+.5))
  const point=(x,z,y=0)=>[w/2+scale*((x-cols/2)*c-(z-rows/2)*d),h*.53+scale*((x-cols/2)*d*v+(z-rows/2)*c*v-y*u)]
  locate=e=>{const b=canvas.getBoundingClientRect(),i=(e.clientX-b.left-w/2)/scale,j=(e.clientY-b.top-h*.53)/scale/v;return {x:Math.floor(cols/2+c*i+d*j),z:Math.floor(rows/2-d*i+c*j)}}
  function poly(pts,color,stroke='#ffffff18'){
   g.beginPath();for(let p of pts)g.lineTo(...p);g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=stroke;g.stroke()
  }
  function block(x,z,y,a,b,t,color){
   const corners=k=>[[x,z],[x+a,z],[x+a,z+b],[x,z+b]].map(([X,Z])=>point(X,Z,k))
   const top=corners(y+t),bottom=corners(y)
   for(let i of [c>0?2:0,d>0?1:3]){let j=(i+1)%4,p=[bottom[i],bottom[j],top[j],top[i]];poly(p,color);poly(p,i%2?'#0007':'#0004')}
   poly(top,color)
  }
  for(let x=0;x<cols;x++)for(let z=0;z<rows;z++)poly([[x,z],[x+1,z],[x+1,z+1],[x,z+1]].map(([X,Z])=>point(X,Z)),hover?.x===x&&hover.z===z?accent+'50':'#ffffff04')
  let order=s.floor.slice().sort((a,b)=>(a.x-b.x)*d+(a.z-b.z)*c)
  for(let r of order){
   const x=r.x,z=r.z,chosen=r===room,wall=chosen?accent:'#aaa9ad'
   block(x+.02,z+.02,-.08,.96,.96,.08,chosen?accent:'#77777d')
   block(x+.04,z+.04,0,.92,.92,.01,chosen?'#3e4946':'#3d3e43')
   block(x+.025,z+(c>0?.025:.94),0,.95,.035,.25,wall)
   block(x+(d>0?.025:.94),z+.025,0,.035,.95,.25,wall)
   let items=s.items.filter(a=>a.room===r.name)
   items.slice(0,6).forEach((a,i)=>{
    let X=x+.15+(i%3)*.26,Z=z+(c>0?.14:.68)+(c>0?1:-1)*Math.floor(i/3)*.22
    let ht=/fridge|geyser/i.test(a.name)?.32:/television|monitor/i.test(a.name)?.21:.115
    block(X,Z,.015,.2,.15,ht,a.on?'#cbcbd0':'#55565c')
    block(X+.025,Z+.025,ht+.016,.15,.10,.01,a.on?'#575960':'#333438')
   })
  }
  hits=[]
  for(let r of order){
   let [x,y]=point(r.x+.5,r.z+(c>0?.73:.27),.04),name=r.name
   g.font='600 '+Math.min(14,Math.max(10,scale*.11))+'px Arial';g.textAlign='center'
   while(name.length>2&&g.measureText(name).width>scale*.84)name=name.slice(0,-1)
   if(name!==r.name)name+='…'
   let width=g.measureText(name).width+16
   g.fillStyle=r===room?accent:'#111216ee';g.beginPath();g.roundRect(x-width/2,y-12,width,24,6);g.fill();g.fillStyle=r===room?'#101012':'#eee';g.fillText(name,x,y+4)
   hits.push({x,y,width,r})
  }
 }
 canvas.onpointerdown=e=>{
  let b=canvas.getBoundingClientRect(),hit=hits.find(t=>Math.abs(t.x-e.clientX+b.left)<t.width/2&&Math.abs(t.y-e.clientY+b.top)<12),p=locate(e)
  drag={r:hit?.r||s.floor.find(r=>r.x===p.x&&r.z===p.z),x:e.clientX,y:e.clientY,turn};canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{if(!drag)return
  if(drag.r)hover=locate(e)
  else{turn=drag.turn+(e.clientX-drag.x)*.01;turn=Math.atan2(Math.sin(turn),Math.cos(turn));$('rotation').value=turn*180/Math.PI}
  draw()}
 canvas.onpointercancel=()=>{drag=hover=null;draw()}
 canvas.onpointerup=e=>{if(!drag)return
  let {r,x,y}=drag;drag=hover=null
  if(!r)return
  pickedRoom=r.name
  let p=locate(e)
  if(Math.hypot(e.clientX-x,e.clientY-y)>10&&p.x>=0&&p.z>=0&&p.x<20&&p.z<20)moveRoom(r,p)
  save();builder()}
 $('rotation').oninput=e=>{turn=+e.target.value*Math.PI/180;draw()}
 $('tilt').oninput=e=>{tilt=+e.target.value*Math.PI/180;draw()}
 observer=new ResizeObserver(draw);observer.observe(canvas);draw()
}
function moveRoom(r,p){let other=s.floor.find(t=>t.x===p.x&&t.z===p.z);if(other)Object.assign(other,{x:r.x,z:r.z});Object.assign(r,p)}
function chooseRoom(i){pickedRoom=s.floor[i].name;builder()}
function dropRoom(){s.floor=s.floor.filter(r=>r.name!==pickedRoom);save();builder()}
function roomForm(add){
 let i=0;while(s.floor.some(t=>t.x===i%3&&t.z===Math.floor(i/3)))i++
 const r=add?{name:'',x:i%3,z:Math.floor(i/3)}:s.floor.find(t=>t.name===pickedRoom)
 box(add?'Add room':'Edit room','<p>Each room occupies one tile. Moving to an occupied tile swaps rooms.</p>')
 form(field('Room name','name',r.name,null)+field('Column','x',r.x+1,1,20,1)+field('Row','z',r.z+1,1,20,1),()=>{})
 const f=modal.querySelector('form');f.onsubmit=e=>{
  e.preventDefault();let a=new FormData(f),n=a.get('name').trim(),p={x:+a.get('x')-1,z:+a.get('z')-1}
  if(!n||s.floor.some(t=>t!==r&&t.name.toLowerCase()===n.toLowerCase())){alert('Enter a unique room name');return}
  if(add&&s.floor.some(t=>t.x===p.x&&t.z===p.z)){alert('Select an empty tile');return}
  if(add)s.floor.push(r)
  else for(let item of s.items)if(item.room===r.name)item.room=n
  moveRoom(r,p);r.name=pickedRoom=n;save();modal.close();builder()
 }
}
