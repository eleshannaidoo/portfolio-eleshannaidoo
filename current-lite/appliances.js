let query='',mode='all',order='room'
const roomsForDevices=()=>[...new Set([...s.items.map(i=>i.room),...(s.floor||[]).map(r=>r.name)])]
const energy=a=>a.on?a.w*a.hours/1000:0
const minutesToClock=n=>[Math.floor(n/60)%24,n%60].map(v=>String(v).padStart(2,'0')).join(':')
const duration=h=>{const n=Math.round(h*60);return n===1440?'All day':[Math.floor(n/60)?Math.floor(n/60)+'h':'',n%60?n%60+'m':''].filter(Boolean).join(' ')}
function deviceIcon(n){
 const symbols=[
 [/fridge|freezer/i,'M6 2h12a1 1 0 0 1 1 1v18H5V3a1 1 0 0 1 1-1M5 10h14M8 6v1m0 6v3'],
 [/wash|dryer/i,'M4 2h16v20H4zM4 7h16M7 4.5h1m9 10a5 5 0 1 1-10 0 5 5 0 1 1 10 0M8 15q2-2 4 0t4 0'],
 [/oven|stove|microwave/i,'M3 3h18v18H3zM3 8h18M6 5.5h1m4 0h1m4 0h1M6 11h12v7H6z'],
 [/light|lamp/i,'M9 18c0-5-4-4-4-9a7 7 0 0 1 14 0c0 5-4 4-4 9zM10 21h4'],
 [/air con|fan/i,'M2 8h12a3 3 0 1 0-3-3M2 12h17a2 2 0 1 0-2-2M2 16h11a3 3 0 1 1-3 3'],
 [/geyser|water|kettle/i,'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M9 15q0 3 3 3'],
 [/tv|television|laptop|pc|computer/i,'M2 4h20v13H2zM12 17v4m-5 0h10'],
 [/router|wifi/i,'M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-4 8 0M12 20v-.5']]
 let path=symbols.find(([re])=>re.test(n))?.[1]
 return '<span class="glyph">'+(path?ic('plug',21).replace(paths.plug,path):ic('plug',21))+'</span>'
}
function list(){
 if(!roomsForDevices().includes(filter))filter=''
 $('view').innerHTML='<div class="inventory"><aside class="panel roomNav"><h2>Rooms</h2><div id="roomButtons"></div></aside><section class="panel inventoryPanel"><div class="filters"><label class="searchBox">'+ic('plug').replace(paths.plug,'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6')+'<input id="findDevice" type="search" aria-label="Search appliances" placeholder="Search appliances" value="'+safe(query)+'"></label>'+selectField('','status',[['all','All states'],['on','On only'],['off','Off only']],mode)+selectField('','ordering',[['room','By room'],['usage','Highest usage'],['name','Name A–Z']],order)+'</div><div id="statsLine" aria-live="polite"></div><div id="list"></div></section></div>'
 $('findDevice').oninput=e=>{query=e.target.value;drawDevices()}
 for(let [key,title] of [['status','Filter by power state'],['ordering','Sort appliances']]){
 let node=document.querySelector('[name='+key+']');node.setAttribute('aria-label',title);node.onchange=e=>{if(key==='status')mode=e.target.value;else order=e.target.value;drawDevices()}}
 drawDevices()
}
function roomFilter(j){filter=roomsForDevices()[j]||'';drawDevices();$('roomButtons').children[j+1].focus({preventScroll:true})}
function drawDevices(){
 const rooms=roomsForDevices(),total=a=>a.reduce((v,x)=>v+energy(x),0)
 $('roomButtons').innerHTML=['',...rooms].map((room,i)=>{
 const members=s.items.filter(a=>!room||a.room===room)
 return '<button aria-pressed="'+(room===filter)+'" onclick="roomFilter('+(i-1)+')"><span>'+safe(room||'All rooms')+'</span><small>'+members.length+'</small></button>'}).join('')
 let items=s.items.map((a,i)=>({...a,i})).filter(a=>(!filter||a.room===filter)&&(mode==='all'||a.on===(mode==='on'))&&(a.name+' '+a.room).toLowerCase().includes(query.trim().toLowerCase()))
 items.sort((a,b)=>order==='usage'?energy(b)-energy(a):order==='name'?a.name.localeCompare(b.name):rooms.indexOf(a.room)-rooms.indexOf(b.room))
 $('statsLine').innerHTML='<span>'+items.length+' appliance'+(items.length===1?'':'s')+' · '+items.filter(a=>a.on).length+' on</span><b>'+fmt(total(items))+' kWh/day</b>'
 let html='<div class="apRow apLabels"><span>Appliance</span><span>Power</span><span>Daily schedule</span><span>Daily use</span><span>On / off</span><span></span></div>'
 for(let a of items){
 const name=safe(a.name),end=Math.round((a.start+a.hours)*60)
 html+='<div class="apRow '+(a.on?'':'disabledRow')+'"><button class="apName" onclick="edit('+a.i+')">'+deviceIcon(a.name)+'<span>'+name+'<small>'+safe(a.room)+'</small></span></button><span class="apW">'+a.w.toLocaleString()+' W</span><span class="apTime">'+(a.hours===24?'All day':time(a.start)+' – '+minutesToClock(end))+'<small>'+(a.hours===24?'24 hours':duration(a.hours)+(end>1440?' · overnight':''))+'</small></span><b class="apUse">'+fmt(energy(a))+' <small>kWh</small></b><button id="ap'+a.i+'" class="switch" role="switch" aria-label="Toggle '+name+'" aria-checked="'+a.on+'" onclick="toggle('+a.i+')"></button><button class="icon" aria-label="Edit '+name+'" onclick="edit('+a.i+')">'+ic('edit',16)+'</button></div>'
 }
 $('list').innerHTML=items.length?html:'<div class="noMatches"><h2>'+(s.items.length?'No matching appliances':'Add your first appliance')+'</h2><p>'+(s.items.length?'Choose another room or clear your filters.':'Choose a template or create a custom appliance.')+'</p>'+(s.items.length?btn('Clear filters','resetList()'):btn('Add appliance','edit(-1)','plus','primary'))+'</div>'
}
function resetList(){query=filter='';mode='all';list()}
function toggle(i){s.items[i].on=!s.items[i].on;save();drawDevices();$('ap'+i)?.focus?.({preventScroll:true})}
function edit(i,p=0){
 const [name,room,w,start,hours]=catalog[p]||['','',100,8,1]
 const a=s.items[i]||{name,room:tab==='builder'&&pickedRoom||tab==='appliances'&&filter||room,w,start,hours,on:true}
 const rooms=roomsForDevices()
 box(i<0?'Add appliance':'Edit appliance','<form id="deviceForm">'+(i<0?selectField('Start with a template','template',[[-1,'Custom appliance'],...catalog.map(([n],j)=>[j,n])],p):'')+'<div class="fields">'+field('Appliance name','name',a.name,null)+field('Room','room',a.room,null).replace('<input','<input list="roomOptions" placeholder="Choose or type a room"')+field('Running power (W)','w',a.w,0,100000)+selectField('Start time','start',Array.from({length:24},(_,h)=>[h,time(h)]),a.start)+field('Hours per day','hours',Math.floor(Math.round(a.hours*60)/60),0,24,1)+field('Extra minutes','mins',Math.round(a.hours*60)%60,0,59,1)+'</div><datalist id="roomOptions">'+rooms.map(r=>'<option value="'+safe(r)+'"></option>').join('')+'</datalist><details '+(a.surge!=null&&a.surge!==a.w?'open':'')+'><summary>Inverter settings</summary>'+field('Starting power (W)','surge',a.surge===a.w?'':a.surge??'',0,100000).replace('required','placeholder="Same as running power"')+'</details><div id="estimate" aria-live="polite"></div><div class="actions">'+(i>=0?'<button class="deleteDevice" type="button" onclick="removeAsk('+i+')">Delete</button>':'')+'<button type="button" onclick="modal.close()">Cancel</button><button class="primary" id="commitDevice">'+(i<0?'Add appliance':'Save changes')+'</button></div></form>')
 const f=$('deviceForm'),v=k=>f.querySelector('[name='+k+']')
 if(i<0)v('template').onchange=e=>edit(-1,+e.target.value)
 const preview=()=>{
 let minutes=+v('hours').value*60+(+v('mins').value)
 const valid=minutes>0&&minutes<=1440
 $('estimate').textContent=valid?duration(minutes/60)+' daily · '+fmt(minutes/60*v('w').value/1000)+' kWh when on':'Enter a duration between 1 minute and 24 hours.'
 $('commitDevice').disabled=!valid
 }
 f.oninput=preview;preview()
 f.onsubmit=e=>{
 e.preventDefault()
 let roomName=v('room').value.trim(),h=+v('hours').value+v('mins').value/60
 const obj={...a,name:v('name').value.trim(),room:rooms.find(n=>n.toLowerCase()===roomName.toLowerCase())||roomName,w:+v('w').value,start:+v('start').value,hours:h,surge:+(v('surge').value||v('w').value)}
 if(!obj.name||!obj.room||h<=0||h>24)return
 if(i<0)s.items.push(obj);else s.items[i]=obj
 if(filter&&filter!==obj.room)filter=''
 if(query&&!(obj.name+' '+obj.room).toLowerCase().includes(query.trim().toLowerCase()))query=''
 if(i<0&&mode==='off')mode='all'
 save();modal.close();render()
 }
}
function removeAsk(i){box('Delete '+safe(s.items[i].name)+'?','<p>This removes the appliance from its room and backup schedule.</p><div class="actions">'+btn('Cancel','edit('+i+')')+btn('Delete appliance','s.items.splice('+i+',1);save();modal.close();render()','','primary')+'</div>')}
