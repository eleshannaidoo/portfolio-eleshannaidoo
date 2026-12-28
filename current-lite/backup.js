const powerDefaults={capacity:5,start:100,reserve:15,age:0,loss:2,charge:2.5,discharge:4,round:90,inverter:5,eff:93,surge:8,idle:20,from:17,duration:6}
function simulateBackup(house,p){
 const cap=p.capacity*(1-p.loss/100)**p.age, floor=cap*p.reserve/100,eff=p.eff/100,eta=Math.sqrt(p.round/100)
 let remaining=cap*p.start/100
 const solar=calc(house).solar
 const rows=[],minutes=p.duration*60
 let demand=0,lost=0,first=null,peak=0,clipped=0,starts=0,totalSolar=0
 for(let j=0;j<minutes;j++){
  const t=(p.from*60+j)%1440,h=Math.floor(t/60)
  let load=0,spike=0
  for(const i of house.items){
   const elapsed=(t+1440-i.start*60)%1440
   if(!i.on||elapsed>=Math.round(i.hours*60)||i.backup===false)continue
   load+=i.w/1000
   if(!elapsed||!j)spike+=Math.max(0,(i.surge??i.w)-i.w)/1000
  }
  let sun=solar[h],need=Math.min(load,p.inverter)/eff+p.idle/1000
  const draw=Math.min(Math.max(0,need-sun),p.discharge,Math.max(0,remaining-floor)*60*eta)
  const add=Math.min(Math.max(0,sun-need),p.charge,Math.max(0,cap-remaining)*60/eta)
  remaining=Math.max(0,Math.min(cap,remaining+(add*eta-draw/eta)/60))
  const served=Math.min(load,p.inverter,Math.max(0,(sun+draw-p.idle/1000)*eff)),gap=load-served
  if(first===null&&gap>1e-7)first=j
  peak=Math.max(peak,load+spike)
  if(load+spike>p.surge+1e-8&&spike>0)starts++
  if(load>p.inverter+1e-8)clipped++
  demand+=load/60;lost+=gap/60;totalSolar+=sun/60
  if(j%60===0)rows.push({h,load:0,lost:0,net:0,pct:0})
  let row=rows.at(-1);row.load+=load/60;row.lost+=gap/60;row.net+=(draw-add)/60;row.pct=remaining/cap*100
 }
 return {cap,rows,demand,lost,first,peak,clipped,starts,totalSolar}
}
function backup(){
 const p={...powerDefaults,...s.power}
 const config=[['from','Start hour',0,23,1],['duration','Outage (h)',1,24,1],['capacity','Battery (kWh)',.1,1000],['start','Initial charge (%)',0,100],['reserve','Reserve (%)',0,100],['inverter','Inverter (kW)',.01,1000],['surge','Surge rating (kW)',0,2000],['eff','Inverter efficiency (%)',1,100],['idle','Idle draw (W)',0,1000],['charge','Charge limit (kW)',0,1000],['discharge','Discharge limit (kW)',0,1000],['round','Round trip (%)',1,100],['age','Age (years)',0,50],['loss','Capacity loss (%/yr)',0,20]]
 const fields=config.map(([k,l,min,max,step])=>field(l,k,p[k],min,max,step))
 $('view').innerHTML='<div class="workspace"><section class="panel settings"><h2>Outage settings</h2><form id="powerform"><div class="fields">'+fields.slice(0,6).join('')+'</div><details><summary>Advanced settings</summary><div class="fields">'+fields.slice(6).join('')+'</div></details></form><small id="validation" role="status"></small><div class="row">'+btn('Solar · '+s.solar+' kW','solarEdit()','sun')+btn('Reset settings','delete s.power;backup();save()','','bare')+'</div></section><section class="panel" id="report"></section></div><div class="lower">'+panel('Backup loads','<p>Select which scheduled appliances run during the outage. This only affects the backup test.</p><div class="loads">'+s.items.map((a,i)=>'<label><input type="checkbox" '+(a.backup!==false?'checked':'')+(a.on?'':' disabled')+' onchange="s.items['+i+'].backup=this.checked;save();updateBackup()"><span>'+safe(a.name)+'<small>'+safe(a.room)+' · '+(a.on?a.w+' W':'Switched off')+'</small></span></label>').join('')+'</div>')+'</div>'
 $('powerform').oninput=updateBackup;updateBackup()
}
function updateBackup(){
 const form=$('powerform'),p=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,+v]))
 const error=!form.checkValidity()?'Enter valid values to refresh results.':p.surge<p.inverter?'Set the surge rating at or above the inverter rating.':''
 $('validation').textContent=error
 if(error)return
 s.power=p;save()
 const x=simulateBackup(s,p),end=x.rows.at(-1),dur=m=>Math.floor(m/60)+'h '+m%60+'m'
 $('report').innerHTML='<div class="row"><h2>Backup coverage</h2><span class="tag">'+time(p.from)+' – '+time((p.from+p.duration)%24)+'</span></div><div class="total"><strong>'+dur(x.first??p.duration*60)+'</strong><small>'+(x.first===null?'Full test window covered':'Until first unmet demand')+' · '+Math.round(end.pct)+'% charge remaining</small></div><div class="profile">'+x.rows.map((r,i)=>'<button onclick="inspectHour('+i+')" aria-label="Inspect '+time(r.h)+'"><i class="'+(r.lost>1e-7?'warn':'')+'" style="height:'+Math.max(2,r.pct)+'%"></i><small>'+(i%Math.ceil(p.duration/8)?'':String(r.h).padStart(2,'0'))+'</small></button>').join('')+'</div><div id="point"></div>'+line('Demand / unmet',fmt(x.demand)+' / '+fmt(x.lost)+' kWh')+line('Aged capacity',fmt(x.cap)+' kWh')+line('Peak including starts',fmt(x.peak)+' kW')+(x.starts||x.clipped?'<p class="warning">'+x.clipped+' min over continuous rating · '+x.starts+' start events above surge rating.</p>':'')+'<details><summary>How this test works</summary><p>One-minute simulation using daily schedules rounded to minutes. Solar feeds the inverter first. Excess charges the battery. Charge and discharge losses split equally. Reserve limits discharge. The bars show end-of-hour charge. Red bars indicate unmet demand.</p><p>All active appliances restart at the outage start. Surge warnings are separate from coverage and do not simulate trips. Estimates exclude temperature and voltage limits. Backup tests do not change your bill.</p></details>'
 window.inspectHour=i=>{let r=x.rows[i];$('point').innerHTML=line(time(r.h)+' · '+fmt(r.load)+' kWh load',fmt(r.pct)+'% at end')+line(r.net>=0?'Battery output':'Battery input',fmt(Math.abs(r.net))+' kWh');document.querySelectorAll('.profile button').forEach((b,j)=>b.classList.toggle('lit',j===i))}
 window.inspectHour(x.first===null?p.duration-1:Math.floor(x.first/60))
}
