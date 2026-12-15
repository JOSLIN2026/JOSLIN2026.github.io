#pragma once
// Served from program flash. No separate filesystem upload or internet connection required.
const char MONITOR_HTML[] PROGMEM = R"SKIDO(<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SKIDO Home · Canopy monitor</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f1f4ee;color:#173f36;font:15px/1.5 system-ui,sans-serif}
header{background:#113f35;color:white}header>div,main{width:min(780px,92%);margin:auto}
header>div,.bar,nav,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}
header>div{height:65px}header strong{display:flex;align-items:center;gap:10px;letter-spacing:.09em}
header span{color:#c7e9b1;font-size:13px}main{padding:22px 0 32px}h1,h2,p{margin:0}h1{font-size:clamp(25px,5vw,32px);letter-spacing:-.045em}h2{font-size:17px;letter-spacing:-.02em}
p,small,footer,summary{color:#4b665e;font-size:13px}#status{margin-top:4px}#status.warn{color:#943611;font-weight:600}
#live{color:#27634c;background:#deecd9;padding:5px 12px;border-radius:20px;font-weight:600;font-size:13px}
#live.warn{color:#874016;background:#ffead3}
.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:18px 0 12px}
article,section{background:white;border-radius:14px;border:1px solid #d8e4dc;padding:16px 20px}
article{color:#49665d;font-size:14px;font-weight:550}article:first-child{border-top:3px solid #168265}
article:nth-child(2){border-top:3px solid #377ba5}article small{display:block;font-weight:400}
output{display:block;color:#153f34;font-size:clamp(27px,5.4vw,39px);font-variant-numeric:tabular-nums;font-weight:650;letter-spacing:-.05em}
article:nth-child(n+3) output{font-size:27px}
output.off{color:#627b71;font-size:21px!important;padding:4px 0}
nav{margin:14px 0}button{cursor:pointer;padding:13px;background:#175644;color:white;border:1px solid #175644;border-radius:11px;font:600 15px system-ui;flex:1}
button+button{color:#175644;background:white}button:disabled{opacity:.5;cursor:default}button:focus-visible,select:focus-visible{outline:3px solid #cf892e}
select{font:inherit;font-size:14px;max-width:52%;border-radius:9px;padding:8px;color:inherit;background:#f5f7f2;border:1px solid #dae4da}
canvas{width:100%;height:178px;margin:10px 0 0;display:block}#totals{font-size:13px}
details{background:#e3ecdc;padding:13px 16px;border-radius:12px}details p{margin:9px 0}summary{color:#1d4d3b;font-weight:650;cursor:pointer}
footer{margin-top:15px;font-size:12px;flex-wrap:wrap}#saveNote{margin-bottom:13px}
@media(max-width:500px){article,section{padding:12px}.metrics{gap:9px}header span{font-size:12px}nav{gap:8px}button{padding:12px 6px;font-size:14px}h2{font-size:15px}small{font-size:12px}select{font-size:13px}footer{gap:3px}}
</style></head><body>
<header><div><strong><svg aria-hidden="true" width="27" height="30" viewBox="0 0 28 30" fill="none" stroke="#c0e795" stroke-width="2.1" stroke-linecap="round"><path d="M4 27Q8 17 21 9M7 22C2 5 18 7 25 3Q25 23 10 23"/></svg>SKIDO-TRAP</strong><span>Home 02 &nbsp; / &nbsp; ESP32</span></div></header>
<main><div class="row"><h1>Canopy monitor</h1><span id="live">Connecting</span></div>
<p id="status" role="status">Waiting for the first reading…</p>
<div class="metrics">
<article>Air temperature<output id="air">—</output><small>DHT20 · I²C</small></article>
<article>Relative humidity<output id="rh">—</output><small id="dew">Dew point unavailable</small></article>
<article><span id="probeLabel">Temperature probe</span><output id="probe">—</output><small id="probeHint">DS18B20 · GPIO4</small></article>
<article>Rain plate<output id="plate">—</output><small id="plateHint">ADC1 · GPIO34</small></article>
</div>
<section><div class="bar"><h2>Last 24 hours</h2>
<select aria-label="Chart measurement" id="metric">
<option value="air">Air temperature</option><option value="humidity">Humidity</option>
<option value="dew">Dew point</option><option value="probe">Probe temperature</option>
<option value="adc">Plate ADC</option><option value="index">Plate index</option>
</select></div>
<canvas id="chart" aria-label="Recent readings. Download CSV for individual values."></canvas>
<p id="totals">One reading per minute</p></section>
<nav><button id="json" disabled>Save for SKIDO (.json)</button><button id="csv" disabled>Download CSV</button></nav>
<p id="saveNote">Save before unplugging. A reset clears up to 48 hours of readings.</p>
<details><summary>Sensor settings and downloads</summary>
<p>Edit include/sensors.h and upload again to enable the probe or plate. Read WIRING.md first. Leave disconnected inputs off.</p>
<p id="fields">The CSV includes all attempts. SKIDO imports valid air readings only.</p>
<p>Open SKIDO-TRAP, choose Field log → Import sensor data and select the JSON file. Save files at least daily. Older readings roll off after 2,880 samples.</p>
</details>
<footer><span>Time from this browser · files use UTC</span><span>DHT20 · SDA 21 / SCL 22</span></footer>
</main><script>
'use strict';
const el = id=>document.getElementById(id);
let rows=[],good=[],boot,zero,pending=false,cfg={};
function stamp(id,seconds,wall){
  if(boot===id)return;
  const key='skido-start-v2',estimate=Math.round(wall/1000)-seconds;
  let old;
  try{old=JSON.parse(localStorage.getItem(key));}catch{}
  boot=id;
  zero=old&&old.boot===id&&Number.isFinite(old.zero)&&Math.abs(old.zero-estimate)<45?old.zero:estimate;
  try{localStorage.setItem(key,JSON.stringify({boot,zero}));}catch{}
}
function dewPoint(t,rh){
  if(t===null||!rh||t<0||t>60)return null;
  const g=Math.log(rh/100)+17.62*t/(243.12+t);
  return Math.round(10*243.12*g/(17.62-g))/10;
}
function chart(){
  const c=el('chart'),ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight;
  const d=Math.min(window.devicePixelRatio||1,2);c.width=w*d;c.height=h*d;ctx.scale(d,d);
  const key=el('metric').value,unit=key==='humidity'?'%':key==='adc'||key==='index'?'':'°';
  const last=rows.length?rows[rows.length-1].t:0;
  const data=rows.filter(r=>last-r.t<=86400000),values=data.map(r=>r[key]).filter(Number.isFinite);
  ctx.fillStyle='#51695e';ctx.font='12px system-ui';
  if(!values.length){ctx.fillText('Waiting for a valid reading',5,80);return;}
  const low=Math.min(...values),high=Math.max(...values),extra=Math.max(unit?0.5:1,(high-low)*.12);
  const bottom=low-extra,top=high+extra,first=data[0].t,start=Math.min(last-60000,first);
  const X=t=>48+(w-59)*(t-start)/(last-start),Y=v=>12+(h-44)*(top-v)/(top-bottom);
  ctx.strokeStyle='#dde5df';ctx.lineWidth=1;
  for(let i=0;i<=2;i++){
    const v=bottom+(top-bottom)*i/2,y=Y(v);
    ctx.fillText(v.toFixed(unit?1:0)+unit,0,y+4);ctx.beginPath();ctx.moveTo(48,y);ctx.lineTo(w-8,y);ctx.stroke();
  }
  const spansDays=new Date(first).toDateString()!==new Date(last).toDateString();
  const fmt=t=>(spansDays?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' · ':'')+
    new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false});
  if(last>first)ctx.fillText(fmt(first),46,h-7);
  ctx.textAlign='right';ctx.fillText(fmt(last),w-8,h-7);
  ctx.strokeStyle=ctx.fillStyle=key==='humidity'?'#216e9e':'#187356';ctx.lineWidth=2;ctx.lineJoin='round';
  let prev=null;ctx.beginPath();
  for(const r of data){
    if(!Number.isFinite(r[key])){prev=null;continue;}
    const x=X(r.t),y=Y(r[key]);
    if(prev&&r.t-prev.t<=90000)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    if(!prev||data.length<=45)ctx.fillRect(x-2,y-2,4,4);
    prev=r;
  }
  ctx.stroke();
}
function show(data,wall){
  stamp(data.boot,data.now,wall);
  cfg={probe:data.probe,plate:data.plate,leaf:!!data.leaf,threshold:data.threshold};
  const tenth=n=>n===null?null:n/10;
  rows=data.rows.map(([s,a,h,p,adc,index,mins])=>({
    t:(zero+s)*1000,air:tenth(a),humidity:tenth(h),dew:dewPoint(tenth(a),tenth(h)),
    probe:tenth(p),adc,index,mins
  }));
  good=rows.filter(r=>r.air!==null&&r.humidity!==null);
  const last=rows[rows.length-1],failed=last&&last.air===null,probeOn=cfg.probe!=='off';
  const badProbe=last&&probeOn&&last.probe===null;
  el('live').textContent=failed||badProbe?'Check sensor':last?'Connected':'Starting';
  el('live').className=el('status').className=failed||badProbe?'warn':'';
  el('status').textContent=!last?'Waiting for the first reading…':failed?
    'DHT20 read failed. Check 3V3, GND, SDA 21 and SCL 22. Retrying next minute.':
    'Last reading · '+new Date(last.t).toLocaleString();
  const unit=(v,u)=>Number.isFinite(v)?v.toFixed(1)+' '+u:'—';
  el('air').textContent=unit(last?.air,'°C');el('rh').textContent=unit(last?.humidity,'%');
  el('dew').textContent=last?.dew==null?'Dew point unavailable':'Dew point ≈ '+unit(last.dew,'°C');
  el('probeLabel').textContent=probeOn?(cfg.probe==='water'?'Water':'Soil')+' temperature':'Temperature probe';
  el('probe').className=probeOn?'':'off';
  el('probe').textContent=probeOn?unit(last?.probe,'°C'):'Off';
  el('probeHint').textContent=badProbe?'Check GPIO4 and pull-up':'DS18B20 · GPIO4';
  el('plate').className=cfg.plate?'':'off';
  el('plate').textContent=!cfg.plate?'Off':last?.adc==null?'—':last.adc+' ADC';
  el('plateHint').textContent=!cfg.plate?'Optional · GPIO34':cfg.plate===1?'Raw only · calibrate first':
    last?.index==null?'No plate reading':(last.index>=cfg.threshold?'Wet':'Dry')+' · '+last.index+'/100 · '+
    (last.mins==null?'Waiting for 24 h':(last.mins/60).toFixed(2)+' h wet in 24 h');
  const options=el('metric').options;
  options[3].disabled=!probeOn;options[4].disabled=!cfg.plate;options[5].disabled=cfg.plate!==2;
  if(options[el('metric').selectedIndex].disabled)el('metric').value='air';
  el('totals').textContent='DHT20 · '+good.length+' valid · '+(rows.length-good.length)+' failed · 1 min interval';
  el('fields').textContent='CSV includes all attempts. SKIDO JSON includes valid air readings. '+
    (cfg.probe==='soil'?'Valid soil temperatures are included. ':'Soil stays blank. ')+
    (cfg.leaf?'Wet hours need 24 hours of continuous calibrated readings.':'Leaf wetness stays blank. Plate readings are experimental.');
  el('json').disabled=!good.length;el('csv').disabled=!rows.length;chart();
}
async function refresh(){
  if(pending)return;
  pending=true;
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000);
  try{
    const response=await fetch('/samples',{cache:'no-store',signal:ctrl.signal});
    if(!response.ok)throw Error('no data');
    const wall=Date.now();show(await response.json(),wall);
  }catch{
    el('live').textContent='Offline';el('live').className=el('status').className='warn';
    el('status').textContent='Disconnected. Showing the last download. Retrying automatically.';
  }finally{clearTimeout(timeout);pending=false;setTimeout(refresh,rows.length?30000:4000);}
}
function exportLog(asJSON){
  const iso=r=>new Date(r.t).toISOString();
  const hours=r=>r.mins===null?null:+(r.mins/60).toFixed(2);
  const items=good.map(r=>({time:iso(r),air:r.air,humidity:r.humidity,
    wet:cfg.leaf?hours(r):null,soil:cfg.probe==='soil'&&r.probe!==null&&r.probe>=-10&&r.probe<=65?r.probe:null}));
  const csv=['time_utc,air_c,humidity_pct,dew_point_est_c,probe_mode,probe_c,plate_adc,plate_index,plate_wet,plate_wet_hours_24h,dht20_status,probe_status,plate_status',
    ...rows.map(r=>[iso(r),r.air,r.humidity,r.dew,cfg.probe,r.probe,r.adc,r.index,
    r.index===null?null:Number(r.index>=cfg.threshold),hours(r),r.air===null?'read_failed':'ok',
    cfg.probe==='off'?'off':r.probe===null?'read_failed':'ok',!cfg.plate?'off':cfg.plate===1?'raw':'calibrated'].join(','))];
  const content=asJSON?JSON.stringify(items):csv.join('\r\n')+'\r\n';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([content],{type:asJSON?'application/json':'text/csv'}));
  link.download='skido-home-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'Z.'+(asJSON?'json':'csv');
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
el('metric').onchange=chart;el('json').onclick=()=>exportLog(true);el('csv').onclick=()=>exportLog(false);
window.addEventListener('resize',chart);refresh();
</script></body></html>)SKIDO";
