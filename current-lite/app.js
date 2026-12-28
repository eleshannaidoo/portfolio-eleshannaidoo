const $=id=>document.getElementById(id),app=$('app'),modal=$('modal')
const paths={overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',plug:'M8 3v6m8-6v6M5 9h14v3a7 7 0 0 1-14 0zM12 19v3',compare:'M5 20V9M12 20V3M19 20v-7',settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',home:'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',battery:'M2 6h17v12H2zM22 10v4M6 10v4m4-4v4m4-4v4',grid:'M4 21L12 2l8 19M4 9h16M2 14h20M7 14l11 6M17 14L6 20M12 2v-1',bolt:'M14 2L4 14h7l-1 8 10-12h-7z',play:'M7 4v16l13-8z',pause:'M8 5v14m8-14v14',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6L6 18',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',wallet:'M3 7h18v13H3zM3 7V5l15-2v4m3 5h-6v4h6'}
const ic=(k,n=19)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fmt=n=>n.toFixed(2),money=n=>'R'+fmt(n),time=h=>String(h).padStart(2,'0')+':00'
function btn(label,fn,icon='',cls=''){return '<button class="'+cls+'" onclick="'+fn+'">'+(icon?ic(icon):'')+label+'</button>'}
function field(label,k,v,min=0,max=99999,step=.01){
return '<label>'+label+'<input required name="'+k+'" value="'+safe(v)+'" '+(min===null?'maxlength="38" pattern=".*[^ ].*"':'type="number" min="'+min+'" max="'+max+'" step="'+step+'"')+'></label>'}
function form(html,cb,extra=''){
modal.insertAdjacentHTML('beforeend','<form><div class="fields">'+html+'</div><div class="actions">'+extra+'<button class="primary">Save changes</button></div></form>')
modal.querySelector('form').onsubmit=e=>{e.preventDefault();let data={};for(let x of e.target.elements)if(x.name)data[x.name]=x.type=='number'?+x.value:x.value.trim();cb(data);save();modal.close();render()}
}
const selectField=(t,n,opts,v)=>'<label>'+t+'<select name="'+n+'">'+opts.map(([k,l])=>'<option value="'+safe(k)+'" '+(k==v?'selected':'')+'>'+safe(l)+'</option>').join('')+'</select></label>'
const sourceDurban='https://www.durban.gov.za/uploads/0000/17/2026/10/06/tariffs-and-charges-2026-2027.pdf'
const sourceCape='https://www.capetown.gov.za/work-and-business/commercial-utility-services/commercial-electricity-services/the-cost-of-electricity/'
let s,tab,filter='',hour=12,notice
try{s=JSON.parse(localStorage.getItem('lite.v1'))}catch{}
s??=sample()
function save(){try{localStorage.setItem('lite.v1',JSON.stringify(s))}catch{$('toast').textContent='Storage unavailable · changes are temporary'}}
function box(title,html){modal.innerHTML='<div class="row"><h2>'+title+'</h2><button class="icon" onclick="modal.close()" aria-label="Close">'+ic('x')+'</button></div>'+html;if(!modal.open)modal.showModal()}
function line(a,b){return '<div class="row datum"><span>'+a+'</span><b>'+b+'</b></div>'}
function panel(name,body){return '<section class="panel"><h2>'+name+'</h2>'+body+'</section>'}
function settings(){
 box('Household settings','<p>Choose a rate or enter your own. Municipal presets include VAT and override custom charges.</p>')
 form(field('Home name','name',s.name,null)+selectField('Electricity rate','plan',Object.entries(tariffs).map(([k,v])=>[k,v[0]]),s.plan)+field('Custom R/kWh','tariff',s.tariff,.0001,999,.0001)+field('Monthly fee (R)','fixed',s.fixed),v=>Object.assign(s,v),'<button type="button" onclick="empty()">Start fresh</button>')
 const pick=modal.querySelector('select')
 pick.onchange=()=>modal.querySelectorAll('[name=tariff],[name=fixed]').forEach(x=>x.disabled=pick.value!=='flat')
 pick.onchange()
}
function empty(){box('Start fresh?','<p>This clears rooms, appliances and power settings in Current Lite. Your electricity rate stays the same.</p>'+btn('Clear household','clearAll()','','primary'))}
function clearAll(){s.items=[];s.floor=[];delete s.power;s.solar=0;s.name='My home';filter='';modal.close();save();render()}
$('prefs').innerHTML=ic('settings');$('prefs').onclick=settings
const tabs=[['overview','Overview','overview'],['appliances','Appliances','plug'],['builder','3D Builder','home'],['backup','Backup','battery'],['costs','Costs','wallet']]
function render(){
 tab=tabs.find(t=>location.hash==='#'+t[0])?.[0]||'overview'
 $('nav').innerHTML=tabs.map(([k,n,i])=>'<a class="'+(tab===k?'active':'')+'" href="#'+k+'">'+ic(i,17)+n+'</a>').join('')
 const x=calc(s)
 app.innerHTML='<div class="row heading"><h1>'+({overview:'Energy overview',appliances:'Appliances',builder:'3D home builder',backup:'Battery & inverter',costs:'Electricity costs'})[tab]+'</h1><div class="actions">'+btn(safe(s.name),'settings()','home','chooser')+btn('Add appliance','edit(-1)','plus','primary')+'</div></div><div id="view"></div>'
 if(tab==='builder')builder()
 if(tab==='backup')backup()
 if(tab==='overview')overview(x)
 if(tab==='appliances')list()
 if(tab==='costs')costs(x)
}
function overview(x){
 const rooms=Array.from(new Set(s.items.map(a=>a.room)))
 $('view').innerHTML='<div class="layout"><section class="panel flow"><div class="row"><h2>Daily usage</h2><span class="tag">Estimate</span></div><div class="scene"><div class="house"></div><div class="node pos0"><div>'+ic('bolt')+'Consumption</div><strong>'+fmt(x.daily)+' <small>kWh</small></strong></div><button class="node pos3" onclick="solarEdit()"><div>'+ic('sun')+'Solar '+ic('edit',14)+'</div><strong>'+(s.solar?fmt(x.generated)+' <small>kWh</small>':'Add solar')+'</strong></button></div><div class="row caption"><span>'+rooms.length+' rooms · '+s.items.filter(i=>i.on).length+' appliances on</span>'+btn('Manage','manage(-1)','','bare')+'</div></section>'+panel('Estimated bill','<div class="total"><span>30 days</span><strong>'+money(x.month)+'</strong><small>'+tariffs[s.plan][0]+'</small></div>'+line('Daily average',money(x.month/30))+line('Annual estimate',money(x.year))+line('Solar savings · 30 days',money(x.saved))+'<div class="choices">'+btn('View costs','location.hash=\'costs\'','wallet')+'</div>')+'</div><div class="layout lower">'+panel('Hourly usage','<div class="row reading" id="reading"></div><div id="graph"></div>')+panel('Usage by room','<div id="breakdown"></div>')+'</div>'
 const top=Math.max(1,...x.demand)
 $('graph').innerHTML='<div class="chart">'+x.demand.map((v,h)=>'<button aria-label="'+time(h)+' '+fmt(v)+' kWh" class="column" onclick="pick('+h+')" title="'+time(h)+' · '+fmt(v)+' kWh"><i style="height:'+Math.max(1,100*v/top)+'%"></i><small>'+(h%4?'':time(h))+'</small></button>').join('')+'</div>'
 const ranked=rooms.map((n,i)=>({n,i,v:s.items.reduce((v,a)=>v+(a.room===n&&a.on?a.w*a.hours/1000:0),0)})).sort((a,b)=>b.v-a.v)
 $('breakdown').innerHTML=ranked.map(({n,i,v})=>'<button class="room" onclick="manage('+i+')"><span class="row"><span>'+safe(n)+'</span><small>'+fmt(v)+' kWh</small></span><span class="meter"><i style="width:'+(x.daily?v/x.daily*100:0)+'%"></i></span></button>').join('')||'<p>Add an appliance to create your first room.</p>'
 pick(hour)
}
function pick(h){hour=h;const x=calc(s);$('reading').innerHTML='<span>'+time(h)+'</span><b>'+fmt(x.demand[h])+' kWh</b>';document.querySelectorAll('.column').forEach((b,i)=>b.classList.toggle('selected',i===h))}
function manage(i){filter=Array.from(new Set(s.items.map(a=>a.room)))[i]||'';location.hash='appliances'}
function solarEdit(){
 box('Basic solar','<p>Estimate daily production from system size and equivalent full-sun hours. Current Lite assumes 80% output after losses. Enter 0 kW to switch solar off.</p>')
 form(field('Solar size (kW)','solar',s.solar,0,500)+field('Peak sun hours','sun',s.sun,0,12),v=>Object.assign(s,v))
}
function costs(x){
 const [a,b,f]=rate(s)
 $('view').innerHTML='<div class="layout">'+panel('Cost breakdown','<div class="total"><span>Estimated monthly bill</span><strong>'+money(x.month)+'</strong><small>30 days at your current schedule</small></div>'+line('Household use',fmt(x.daily*30)+' kWh')+line('Solar used at home',fmt(x.used*30)+' kWh')+line('Energy charges',money(x.month-f))+line('Monthly fee',money(f))+line('Annual estimate',money(x.year))+'<p>Annual totals use a 365-day year. Solar savings only count production that overlaps hourly demand. Surplus gets no credit.</p>'+btn('Edit solar','solarEdit()','sun'))+panel('Prepaid estimate','<p>'+tariffs[s.plan][0]+'</p><div class="inputs">'+field('Purchase amount (R)','cash',500)+field('Units bought this month (kWh)','prior',0)+(s.plan==='ct'?field('Days since purchase','days',30,0,365,1):'')+'</div><div id="units"></div><p>'+(s.plan==='ct'?'R2.46 per day deducted at purchase. ':'Monthly fees excluded from the purchase. ')+'Excludes rebates and arrears.</p>')+'</div><div class="lower">'+panel('Electricity rate',line(tariffs[s.plan][0],'R'+a.toFixed(4)+' / kWh')+(b!==a?line('Above 600 kWh','R'+b.toFixed(4)+' / kWh'):'')+'<p>Municipal presets cover 2026/27 and include VAT. Check your bill for the applicable tariff. <a href="'+sourceDurban+'" target="_blank" rel="noopener">eThekwini</a> · <a href="'+sourceCape+'" target="_blank" rel="noopener">Cape Town</a></p>'+btn('Change rate','settings()','settings'))+'</div>'
 function update(){
 const val=n=>+document.querySelector('[name='+n+']')?.value||0
 const u=prepaid(s,val('cash'),val('prior'),val('days'))
 $('units').innerHTML=[...document.querySelectorAll('.inputs input')].every(el=>el.validity.valid)?line('Estimated units',fmt(u)+' kWh')+line('Estimated coverage',x.paid>.0001?fmt(u/x.paid)+' days':'No purchases needed'):'<p>Check the amounts above.</p>'
 }
 document.querySelectorAll('.inputs input').forEach(el=>el.oninput=update);update()
}
window.onhashchange=()=>{window.scrollTo?.(0,0);if(tab==="appliances"){filter="";query="";mode="all"};render()}
render()
