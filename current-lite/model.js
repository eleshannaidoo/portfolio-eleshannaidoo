const catalog=[
['Fridge','Kitchen',75,0,24],['Geyser','Bathroom',3000,5,2],['Television','Living room',120,17,6],['Wi-Fi router','Living room',15,0,24],['Air conditioner','Bedroom',1250,11,6],['Washing machine','Laundry',550,12,1],['Lights','Living room',75,17,6],['Gaming PC','Study',420,15,7],['Oven','Kitchen',2200,18,1],['Laptop','Study',60,8,8],['Kettle','Kitchen',2000,7,.1],['Dishwasher','Kitchen',1000,20,1.5],['Fan','Bedroom',60,19,8],['Pool pump','Garden',750,9,4],['Microwave','Kitchen',1300,12,.15]]
const sample=()=>({name:'Sample home',tariff:3,solar:0,sun:5,plan:"flat",fixed:0,items:catalog.slice(0,10).map(([name,room,w,start,hours])=>({name,room,w,start,hours,on:true}))})
function usage(i,h){return i.on?i.w/1000*Math.min(1,Math.max(0,i.hours-(h-i.start+24)%24)):0}
const tariffs={
 flat:['Custom flat rate'],eth:['eThekwini · 3/4/8/9/13',4.1109],
 ct:['Cape Town · Domestic',4.1379,4.939,74.77],user:['Cape Town · Home User',3.5595,4.6906,424.30]}
function rate(s){let [,a,b,f]=tariffs[s.plan]||tariffs.flat;return [a??s.tariff,b??a??s.tariff,f??s.fixed??0]}
function bill(s,k,days=0){const [a,b,f]=rate(s);return a*Math.min(k,600)+b*Math.max(0,k-600)+f*days/30}
function prepaid(s,r,k,days){let [a,b]=rate(s),cash=Math.max(0,r-(s.plan==='ct'?2.46*days:0)),low=Math.max(600-k,0)
 return a>0?Math.min(low,cash/a)+Math.max(0,cash-low*a)/b:null}
function calc(s){
 const sunWeights=Array.from({length:24},(_,h)=>Math.max(0,Math.cos((h-11.5)*Math.PI/12)))
 const sum=a=>a.reduce((n,x)=>n+x,0)
 const generated=s.solar*s.sun*.8
 const demand=sunWeights.map((_,h)=>sum(s.items.map(i=>usage(i,h))))
 const solar=sunWeights.map(w=>generated*w/sum(sunWeights))
 const daily=sum(demand),used=sum(demand.map((v,i)=>Math.min(v,solar[i]))),paid=Math.max(0,daily-used)
 const month=bill(s,paid*30,30),year=sum([31,28,31,30,31,30,31,31,30,31,30,31].map(n=>bill(s,paid*n,30)))
 return {daily,demand,solar,generated,used,paid,month,year,saved:bill(s,daily*30,30)-month}
}
