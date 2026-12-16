'use strict';
const $ = id => document.getElementById(id);
const icons = {
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
 table:'M3 4h18v16H3z M3 9h18M3 14h18M10 9v11',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0 M15 10a3 3 0 11-6 0 3 3 0 116 0',
 down:'M6 9l6 6 6-6', info:'M22 12a10 10 0 11-20 0 10 10 0 1120 0 M12 11v5m0-9v.2',
 refresh:'M20 5v5h-5M4 19v-5h5M20 10A8.3 8.3 0 005 7m-1 7a8.3 8.3 0 0015 3',
 wind:'M3 8h9a3 3 0 10-3-3M2 12h17a3 3 0 10-3-3M5 16h8a3 3 0 11-3 3',
 drop:'M12 2C9 7 5 10 5 15a7 7 0 0014 0c0-5-4-8-7-13Z M9 15q0 2 2 3',
 rain:'M6 15a5 5 0 110-10 7 7 0 0113 2 4 4 0 010 8M9 14l-1 4m5-2-1 5m5-7-1 4',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 spark:'M10 3l2.5 7L20 13l-7.5 2.5L10 23l-2.5-7.5L1 13l6.5-3z M19 2v6m-3-3h6'
};
const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
const scales = {
 india: [[50,'Good'],[100,'Satisfactory'],[200,'Moderate'],[300,'Poor'],[400,'Very poor'],[500,'Severe']],
 us: [[50,'Good'],[100,'Moderate'],[150,'Unhealthy for sensitive groups'],[200,'Unhealthy'],[300,'Very unhealthy'],[500,'Hazardous']]
};
const colors = ['#259761','#8cc747','#f4be36','#f38a40','#e35a55','#a63851','#8958b7'];
const tones = ['#07552f','#385b0c','#704700','#803201','#8a1917','#78182e','#592480'];
const pollutants = {
 pm2_5:['PM₂.₅','Fine particles','#07846b'],pm10:['PM₁₀','Coarse + fine','#5183cb'],
 nitrogen_dioxide:['NO₂','Nitrogen dioxide','#9461cc'],ozone:['O₃','Ozone','#d88a19'],
 sulphur_dioxide:['SO₂','Sulphur dioxide','#2998ae'],carbon_monoxide:['CO','Carbon monoxide','#d56967']
};
let scale='india', horizon=24, data, district, map, pins, cursor, pending;
let locationKey = new URLSearchParams(location.search).get('place') || 'shivajinagar';
if(!/^[a-z-]+$/.test(locationKey)) locationKey='shivajinagar';
let page='overview';
const fmt = (t,options) => new Date(t*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',...options});
const day = t => fmt(t,{day:'numeric',month:'short'});
const clock = t => fmt(t,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const full = t => day(t)+' · '+clock(t);
const num=(v,d=0)=>Number.isFinite(v)?v.toFixed(d):'—';
const aqi=v=>scale==='india'&&v===401?'401+':num(v);
const ink=i=>scale==='india'?i:[0,2,3,4,6,5][i];
function category(v){
 if(v==null)return {name:'Unavailable',style:'background:#edf2ef'};
 let i=scales[scale].findIndex(([max])=>max>=v);
 if(i<0)i=5;
 const j=ink(i);
 return {name:scales[scale][i][1],style:'background:'+colors[j]+'45;color:'+tones[j]};
}
const nowIndex=()=>data.series.findIndex(r=>r.time===data.hour);
function sky(r){
 const code=r.weather_code, night=r.is_day===0;
 const desc=code==null?'Unavailable':code===0?'Clear sky':code<=2?'Partly cloudy':code===3?'Overcast':code<50?'Fog':code<60?'Drizzle':code<70?'Rain':code<80?'Snow':code<95?'Showers':'Thunderstorm';
 const sun='<circle cx="32" cy="32" r="17" fill="#ffc44f" stroke="#ffad24" stroke-width="2"/>'+Array.from({length:12},(_,i)=>'<path d="M32 3v6" transform="rotate('+i*30+' 32 32)" stroke="#ffb12b" stroke-width="3" stroke-linecap="round"/>').join('');
 const moon='<path d="M45 6a26 26 0 1 0 12 42A29 29 0 0 1 45 6" fill="#829bcc"/>';
 const cloud='<path d="M16 50a12 12 0 0 1 1-24 17 17 0 0 1 32 3 11 11 0 110 21Z" fill="#dbeaf2" stroke="#95b6c8" stroke-width="2"/>';
 $('sky').innerHTML=code==null?'':'<svg viewBox="0 0 64 64" aria-hidden="true">'+(code<3?(night?moon:sun):'')+(code?cloud:'')+(code>=50?'<path stroke="#479fc5" stroke-width="3" d="M22 54l-3 8m14-8-3 8m14-8-3 8"/>':'')+'</svg>';
 $('condition').textContent=desc;
 $('temp').textContent=num(r.temperature_2m)+'°C';
 $('wind').innerHTML=num(r.wind_speed_10m,1)+' <small>km/h</small>';
 $('rain').textContent=num(r.precipitation_probability)+'%';
 $('humidity').textContent=num(r.relative_humidity_2m)+'%';
}
function path(series,x,y){
 return series.map((v,i)=>v==null?'':((!i||series[i-1]==null)?'M':'L')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join('');
}
function overview(){
 const index=nowIndex(),r=data.series[index],v=r[scale],cat=category(v);
 $('aqi').textContent=aqi(v);
 $('category').textContent=cat.name;
 $('category').style.cssText=cat.style;
 $('driver').textContent=scale==='india'&&r.driver?'Main pollutant · '+pollutants[r.driver][0]:'Regional estimate · '+clock(r.time)+' IST';
 const limits=[0,...scales[scale].map(([max])=>max)];
 let pos=limits.findIndex(n=>n>=v);
 const percent=pos<0?100:pos===0?0:(pos-1+(v-limits[pos-1])/(limits[pos]-limits[pos-1]))*100/6;
 $('strip').innerHTML=scales[scale].map(([,name],i)=>'<span title="'+name+'" style="background:'+colors[ink(i)]+'"></span>').join('')+(v==null?'':'<b style="left:'+percent+'%"></b>');
 $('ticks').innerHTML=limits.map(n=>'<span>'+n+'</span>').join('');
 sky(r);
 $('chem').innerHTML=Object.entries(pollutants).map(([k,[label,desc,color]])=>{
   const values=data.series.slice(0,index+1).map(v=>v[k]),valid=values.filter(Number.isFinite);
   const lo=Math.min(...valid),hi=Math.max(...valid),delta=hi-lo;
   const line=path(values,i=>i*96/index,v=>delta?26-(v-lo)*21/delta:15);
   const co=k==='carbon_monoxide';
   return '<div class="chemical"><div><b>'+label+'</b><small>'+desc+'</small></div>'+
   '<svg viewBox="0 0 96 32" aria-hidden="true"><defs><linearGradient id="'+k+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".18"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+
   (valid.length===values.length?'<path d="'+line+' L96 32H0Z" fill="url(#'+k+')"/>':'')+
   '<path d="'+line+'" stroke="'+color+'" fill="none" stroke-width="2" stroke-linejoin="round"/></svg>'+
   '<div><b>'+num(r[k],co?2:1)+'</b><small>'+(co?'mg':'µg')+'/m³</small><small>'+(co||k==='ozone'?8:24)+'h avg</small></div></div>';
 }).join('');
 draw();
}
function draw(){
 const el=$('plot'),w=el.clientWidth,h=el.clientHeight;
 if(!data||!w||!h)return;
 const mid=nowIndex(),points=data.series.slice(0,mid+horizon+1),end=points.length-1;
 const metric=$('metric').value, isAQI=metric==='aqi';
 const model=isAQI?data.models[scale]:null,vals=points.map(r=>r[isAQI?scale:metric]??null);
 $('metric-title').textContent=$('metric').selectedOptions[0].text;
 $('mlkey').hidden=!model;
 $('metrics').hidden=!isAQI;
 const ml=points.map((r,i)=>i<mid?null:i===mid?vals[mid]:model?.values[i-mid-1]??null);
 const all=vals.concat(ml).filter(Number.isFinite);
 const range=Math.max(10,Math.max(...all)-Math.min(...all));
 const step=[2,5,10,15,20,25,30,40,50,75,100,125,150].find(n=>range/n<=4)||200;
 const base=Math.max(metric==="temperature_2m"?-100:0,Math.floor((Math.min(...all,500)-.08*range)/step)*step);
 const top=Math.max(base+step*3,Math.ceil((Math.max(...all,0)+.08*range)/step)*step);
 const x=i=>33+i*(w-53)/end, y=v=>h-43-(h-76)*(v-base)/(top-base);
 const text=(xx,yy,s,anchor='middle',c='#677c79')=>'<text x="'+xx+'" y="'+yy+'" text-anchor="'+anchor+'" fill="'+c+'">'+s+'</text>';
 let svg='<svg width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#12ad85" stop-opacity=".24"/><stop offset="1" stop-color="#12ad85" stop-opacity=".015"/></linearGradient></defs>';
 for(let i=base;i<=top;i+=step)svg+=text(25,y(i)+4,i,'end')+'<path d="M33 '+y(i)+'H'+x(end)+'" stroke="#dce6e3" stroke-dasharray="4 4"/>';
 const ticks=w>550?8:4;
 for(let j=0;j<=ticks;j++){
   const i=Math.round(end*j/ticks);
   svg+=text(x(i),h-19,clock(points[i].time));
   if(!j||day(points[i].time)!==day(points[Math.round(end*(j-1)/ticks)].time))
     svg+=text(x(i),h-4,day(points[i].time));
 }
 const history=vals.slice(0,mid+1),line=path(history,x,y);
 if(history.every(Number.isFinite))svg+='<path d="'+line+' L'+x(mid)+' '+y(base)+'H33Z" fill="url(#area)"/>';
 const stroke=(d,c,dash='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>';
 svg+=stroke(line,'#07846b')+stroke(path(vals.map((v,i)=>i<mid?null:v),x,y),'#07846b','5 5')+stroke(path(ml,x,y),'#7858d2');
 svg+='<path stroke="#638e83" stroke-dasharray="3 4" d="M'+x(mid)+' 28V'+y(base)+'"/><rect x="'+(x(mid)-22)+'" y="3" width="44" height="21" fill="#e4f4ed" rx="7"/>'+text(x(mid),18,'Now','middle','#08755f');
 if(vals[mid]!=null)svg+='<circle cx="'+x(mid)+'" cy="'+y(vals[mid])+'" r="5.5" fill="#07846b" stroke="white" stroke-width="2.5"/>';
 el.innerHTML=svg+'<g id="pointer"></g></svg><div hidden class="tip" id="tip" aria-live="polite"></div>';
 cursor=mid;
 const clear=()=>{$('tip').hidden=true;$('pointer').innerHTML=''};
 function show(i){
   cursor=Math.max(0,Math.min(i,end));
   const px=x(cursor),tip=$('tip');
   $('pointer').innerHTML='<path stroke="#739089" d="M'+px+' 28V'+y(base)+'"/>'+[vals[cursor],ml[cursor]].map((v,j)=>v==null?'':'<circle cx="'+px+'" cy="'+y(v)+'" r="4" fill="'+(j?'#7858d2':'#07846b')+'" stroke="white" stroke-width="1.5"/>').join('');
   tip.innerHTML='<strong>'+full(points[cursor].time)+' IST</strong><br>'+(isAQI?'Regional AQI &nbsp; '+aqi(vals[cursor]):$('metric-title').textContent+' &nbsp; '+num(vals[cursor],1))+(cursor>mid&&ml[cursor]!=null?'<br>ML forecast &nbsp; '+num(ml[cursor],1):'');
   tip.hidden=false;
   tip.style.left=Math.max(0,px+tip.offsetWidth+15>w?px-tip.offsetWidth-12:px+12)+'px';
 }
 el.onpointermove=e=>show(Math.round((e.clientX-el.getBoundingClientRect().left-33)*end/(w-53)));
 el.onpointerdown=el.onpointermove;
 el.onpointerleave=el.onblur=clear;
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(cursor+(e.key==='ArrowRight'?1:-1))}else if(e.key==='Escape')clear()};
 if(!all.length){
   el.onpointermove=el.onpointerdown=el.onpointerleave=el.onkeydown=el.onblur=null;
   el.innerHTML='No data available for this metric.';
 }
 const scores=model?.evaluation;
 $('metrics').innerHTML='<button id="explain">'+icon('spark')+' ML forecast '+icon('info')+'</button>'+(scores?' <span>6h mean error <b>'+scores.mae+'</b> AQI &nbsp;·&nbsp; Unchanged baseline <b>'+scores.baseline+'</b> &nbsp;·&nbsp; '+scores.count+' tests</span>':model?'Next 24 hours':'Insufficient history');
 $('explain').onclick=details;
}
function hourly(){
 const titles=['Time (IST)',scale==='us'?'US AQI':'India AQI','ML AQI','PM₂.₅ (µg/m³)','PM₁₀ (µg/m³)','Temp (°C)','Humidity (%)','Wind (km/h)','Rain (%)'];
 const index=nowIndex();
 const rows=data.series.map((r,i)=>[fmt(r.time,{year:'numeric',month:'short',day:'numeric'})+' '+clock(r.time),aqi(r[scale]),num(data.models[scale]?.values[i-index-1],1),num(r.pm2_5,1),num(r.pm10,1),num(r.temperature_2m,1),num(r.relative_humidity_2m),num(r.wind_speed_10m,1),num(r.precipitation_probability)]);
 $('columns').innerHTML='<tr>'+titles.map(s=>'<th>'+s+'</th>').join('')+'</tr>';
 $('rows').innerHTML=rows.map((row,i)=>'<tr class="'+(i===index?'now':'')+'">'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 $('download').onclick=()=>{
   const csv=[titles,...rows].map(row=>row.map(s=>s==='—'?'':'"'+s+'"').join(',')).join('\r\n');
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8;'}));
   link.download='pune-'+data.location+'-'+scale+'-'+data.hour+'.csv';
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 };
}
let leaflet, tileFailure=false;
function loadMap(){
 if(leaflet)return leaflet;
 leaflet=new Promise((resolve,reject)=>{
   const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.append(css);
   const js=document.createElement('script');js.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
   js.onload=resolve;js.onerror=reject;document.head.append(js);
 });
 return leaflet;
}
async function regions(){
 if(!district||page!=='locations')return;
 const sorting=$('sorting').value;
 const areas=Object.entries(district.places).map(([key,[name,lat,lon]])=>({key,name,lat,lon,v:district.regions[key]?.[scale]}));
 areas.sort((a,b)=>sorting==='name'?a.name.localeCompare(b.name):a.v==null?1:b.v==null?-1:(a.v-b.v)*(sorting==='lowest'?1:-1));
 $('list').innerHTML=areas.map(r=>'<button data-id="'+r.key+'">'+r.name+'<span style="'+category(r.v).style+'">'+aqi(r.v)+' · '+category(r.v).name+'</span></button>').join('');
 $('list').onclick=e=>{const btn=e.target.closest('button');if(btn)choose(btn.dataset.id)};
 try{
   if(tileFailure)throw Error('Map tiles unavailable');
   await loadMap();
   $('map').hidden=false;
   $('comparison').hidden=true;
   if(page!=='locations')return;
   if(!map){
     $('map').textContent='';
     map=L.map('map',{scrollWheelZoom:false}).setView([18.56,73.85],11);
     const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
     let loaded=false;
     tiles.on('tileload',()=>{loaded=true});
     tiles.on('load',()=>{if(!loaded&&!tileFailure){tileFailure=true;regions()}});
     pins=L.layerGroup().addTo(map);
   }
   map.invalidateSize();
   pins.clearLayers();
   for(const r of areas){
     const icon=L.divIcon({className:'',html:'<span class="marker" style="background:white;width:44px;height:28px"><b style="display:grid;place-items:center;border-radius:20px;width:100%;height:100%;'+category(r.v).style+'">'+aqi(r.v)+'</b></span>',iconSize:[44,28]});
     L.marker([r.lat,r.lon],{icon,title:r.name}).bindTooltip(r.name).on('click',()=>choose(r.key)).addTo(pins);
   }
   const [,lat,lon]=district.places[locationKey]||district.places.shivajinagar;
   map.setView([lat,lon],11);
 }catch{
   leaflet=null;
   $('map').hidden=true;
   $('comparison').hidden=false;
   const max=Math.max(1,...areas.map(a=>a.v||0));
   $('comparison').innerHTML='<h3>Regional AQI comparison</h3><p>Map unavailable. Bars show relative AQI.</p>'+areas.map(a=>
    '<button data-id="'+a.key+'">'+a.name+'<span><b style="width:'+100*(a.v||0)/max+'%"></b></span>'+aqi(a.v)+'</button>').join('');
   $('comparison').onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.id)};
 }
}
function details(){
 $('bands').innerHTML=scales[scale].map(([limit,label],i)=>'<span style="--color:'+colors[ink(i)]+'">'+(i?scales[scale][i-1][0]+1:0)+'–'+limit+' '+label+'</span>').join('');
 const current=page==='locations'?district:data;
 $('timeinfo').textContent=current?'Retrieved '+full(current.retrieved)+' IST. Estimate for '+full(current.hour)+' IST.':'';
 $('details').showModal();
}
function choose(key){
 locationKey=key;
 const url=new URL(location.href);
 url.searchParams.set('place',key);
 url.hash='overview';
 window.scrollTo(0,0);
 history.pushState(null,'',url);
 route();
}
function render(){
 const all=page==='locations',current=all?district:data;
 const ready=!!current&&(all||current.location===locationKey);
 ['overview','locations','hourly'].forEach(id=>$(id).hidden=id!==page||!ready);
 $('loading').hidden=ready;
 const names=(data||district)?.places;
 $('city').textContent=all?'Pune district':names?.[locationKey]?.[0]||locationKey.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
 if(names){
   $('place').innerHTML=(all?'<option value="">All locations</option>':'')+Object.entries(names).sort((a,b)=>a[1][0].localeCompare(b[1][0])).map(([k,[name]])=>'<option value="'+k+'">'+name+'</option>').join('');
   $('place').value=all?'':locationKey;
 }
 $('stamp').textContent=ready?'Updated '+full(current.retrieved)+' IST':'Fetching estimates…';
 if(!ready)return;
 if(all)regions(); else if(page==='hourly')hourly();else overview();
}
async function refresh(force=false){
 pending?.abort();
 const controller=new AbortController();pending=controller;
 const all=page==='locations',key=all?'all':locationKey,old=all?district:data;
 const age=old?Date.now()/1000-old.retrieved:Infinity;
 const same=old&&(all||old.location===key);
 $('notice').hidden=true;
 render();
 if(!force&&same&&age<900&&old.hour===Math.floor(Date.now()/3600000)*3600){
   $('refresh').classList.remove('busy');return;
 }
 $('refresh').classList.add('busy');
 const timer=setTimeout(()=>controller.abort(),26000);
 try{
   const res=await fetch('/api/air?place='+encodeURIComponent(key),{signal:controller.signal,cache:'no-store'});
   if(res.status===400&&key!=='shivajinagar'){locationKey='shivajinagar';choose(locationKey);return}
   if(!res.ok)throw Error('Provider unavailable');
   const payload=await res.json();
   if(controller!==pending)return;
   if(all)district=payload;else data=payload;
   render();
   if(Date.now()/1000-payload.hour>3600){
     $('notice').textContent='Showing a previous estimate for '+full(payload.hour)+' IST. Refresh for the latest hour.';
     $('notice').hidden=false;
   }
 }catch{
   if(controller!==pending)return;
   $('loading').hidden=true;
   $('notice').hidden=false;
   if(same&&age<7200){
     $('notice').textContent='Refresh failed. Showing cached estimates for '+full(old.hour)+' IST.';
   }else{
     if(all)district=null;else data=null;
     $(page).hidden=true;
     $('stamp').textContent='Update unavailable';
     $('notice').textContent='The air quality feed is unavailable. Use the refresh button to try again.';
   }
 }finally{
   clearTimeout(timer);
   if(controller===pending)$('refresh').classList.remove('busy');
 }
}
function route(){
 const key=new URLSearchParams(location.search).get('place')||'shivajinagar';
 locationKey=/^[a-z-]+$/.test(key)&&key!=='all'?key:'shivajinagar';
 page=['#locations','#hourly'].includes(location.hash)?location.hash.slice(1):'overview';
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page));
 refresh();
}
function segment(id,fn){
 $(id).onclick=e=>{
   const chosen=e.target.closest('button');if(!chosen)return;
   $(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===chosen)));
   fn(chosen.dataset.v);
 };
}
segment('indices',v=>{scale=v;if((page==='locations'?district:data))render()});
segment('ranges',v=>{horizon=+v;draw()});
$('place').onchange=e=>{if(e.target.value)choose(e.target.value)};
$('refresh').onclick=()=>refresh(true);
$('sorting').onchange=regions;
$('metric').onchange=draw;
$('close').onclick=()=>$('details').close();
document.querySelectorAll('#info,[data-info]').forEach(el=>el.onclick=details);
new ResizeObserver(draw).observe($('plot'));
window.addEventListener('popstate',route);
setInterval(()=>{if(!document.hidden)refresh(true)},900000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
route();
