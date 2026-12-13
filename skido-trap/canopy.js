let wantHistory=false;
'use strict';
const $ = id => document.getElementById(id);
let ml = localStorage.lang === 'ml', state, range = 24, busy = false;
const tr = (en,mal) => ml ? mal : en;
const time = ts => new Date(ts*1000).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'});
const icons={
 scan:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M6 12h12M9 8h6v8H9z',
 air:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9m-1-1h2',
 rh:'M12 2Q4 12 4 15a8 7 0 1 0 16 0Q20 12 12 2M8 15q0 3 3 3',
 vpd:'M2 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-2 5M4 16h6a3 3 0 1 1-3 3',
 wet:'M5 18C0 7 14 6 21 3Q22 24 6 19M3 22L15 10',
 water:'M2 8q2 -3 5 0t5 0t5 0t5 0M2 13q2 -3 5 0t5 0t5 0t5 0M2 18q2 -3 5 0t5 0t5 0t5 0',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 4 4 0M12 2v1',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'
};
function icon(name){return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const hours = m => Math.floor(m/60)+'h '+m%60+'m';
const titles = code => code==='bph'?tr('Brown planthopper','തവിട്ടുനിറമുള്ള മുഞ്ഞ'):tr('Brown spot','തവിട്ടുപുള്ളി');
const label = s => ({waiting:tr('Waiting','കാത്തിരിക്കുന്നു'),monitor:tr('Tracking','നിരീക്ഷണം'),inspect:tr('Check field','പരിശോധിക്കുക')})[s];
function metrics(){
 const soil = state?.latest?.probe === 'soil';
 return [
 ['air',tr('Air temperature','അന്തരീക്ഷ താപം'),'°C',1,'#a05524','#fff0dd','DHT20'],
 ['rh',tr('Humidity','ആർദ്രത'),'%',2,'#256990','#e7f4fc','DHT20 · RH'],
 ['vpd',tr('Canopy VPD','ബാഷ്പമർദ്ദ വ്യത്യാസം'),'kPa',3,'#6a5597','#f1edff',tr('From air + RH','താപവും ആർദ്രതയും')],
 [soil?'soil':'water',soil?tr('Soil temperature','മണ്ണിലെ താപം'):tr('Water temperature','ജല താപം'),'°C',soil?6:4,'#187a77','#def4ef','DS18B20'],
 ['wet_index',tr('Wetness index','നനവ് സൂചിക'),'/100',5,'#4c7529','#edf5df',tr('Calibrated plate','നനവ് സെൻസർ')]];
}
function translate(){
 document.documentElement.lang=ml?'ml':'en-IN';
 document.querySelectorAll('[data-ml]').forEach(el=>{el.dataset.en ??= el.textContent;el.textContent=ml?el.dataset.ml:el.dataset.en;});
 $('language').textContent=ml?'English':'മലയാളം';
 render();
}
function render(){
 const last=state?.latest,cfg=state?.config,age=last?state.now-last.ts:Infinity;
 const connected=cfg?.node,active=!state?.historical&&age>=0&&age<=180&&!cfg?.error;
 document.querySelector('.hero').classList.toggle('live',active && last?.vpd!=null);
 $('status').textContent=!state?tr('Server offline','സർവർ ലഭ്യമല്ല'):!connected?tr('Saved readings','ട്രാപ്പ് ബന്ധിപ്പിച്ചിട്ടില്ല'):cfg.error?tr('Sync failed','ഡാറ്റ കിട്ടുന്നില്ല'):!last?tr('Waiting for samples','അളവുകൾക്കായി കാത്തിരിക്കുന്നു'):!active?tr('Stale readings','പഴയ അളവുകൾ'):last.vpd==null?tr('Check DHT20','DHT20 പരിശോധിക്കുക'):tr('Live','തത്സമയം')+' · ESP32';
 $('summary').textContent=cfg?.error||(!state?tr('Start the Python server on your laptop.','സർവർ ഓണാക്കുക.'):last?tr('Last sample','അവസാന അളവ്')+' · '+time(last.ts)+' IST   /   '+state.total.toLocaleString('en-IN')+tr(' readings saved',' അളവുകൾ'):tr('Connect your ESP32 over Wi-Fi to start recording the canopy climate.','അളവുകൾ ശേഖരിക്കാൻ ESP32 വൈഫൈ വഴി ബന്ധിപ്പിക്കുക.'));
 $('setup').textContent=connected?tr('Trap settings','ക്രമീകരണം'):tr('Connect trap','ബന്ധിപ്പിക്കുക');

 $('sync').textContent=connected?connected+' · '+tr('Automatic sync every minute','ഓരോ മിനിറ്റിലും')+' · '+time(cfg.checked)+' IST':tr('SKIDO-TRAP   /   Local sensor dashboard','SKIDO-TRAP   /   സെൻസർ ഡാറ്റ');
 renderSource();
 const current = $('metric').value;
 $('metric').replaceChildren();
 $('cards').innerHTML=metrics().map(([key,name,unit,index,color,tint,hint])=>{
   const value=last?.[key];
   $('metric').add(new Option(name+' ('+unit+')',index));
   if(index===4&&value==null)hint=last?.probe==='water'?tr('Check probe','പ്രോബ് പരിശോധിക്കുക'):tr('Optional probe','ഓപ്ഷണൽ പ്രോബ്');
   if(index===5)hint=!last?.plate?tr('Optional plate','ഓപ്ഷണൽ സെൻസർ'):last.plate===1?'ADC '+(last.adc??'—')+' · '+tr('Calibrate','ക്രമീകരിക്കുക'):!last.validated?tr('Plate only','സെൻസർ മാത്രം'):last.wet==null?tr('No reading','ഡാറ്റയില്ല'):last.wet?tr('Wet','നനവ്'):tr('Dry','വരണ്ടത്');
   return '<section class="card"><div class="label"><i style="--color:'+color+';--tint:'+tint+'">'+icon(index===5?'wet':index===6?'water':key)+'</i>'+name+'</div><div class="value">'+(value==null?'—':value.toFixed(index===3?2:index===5?0:1))+' <span class="unit">'+unit+'</span></div><small>'+hint+'</small></section>';
 }).join('');
 if([...$('metric').options].some(o=>o.value===current))$('metric').value=current;
 chart();
 const advice=state?.advice||[];
 $('rules').innerHTML=advice.map(a=>'<div class="rule"><div class="metrichead"><b>'+titles(a.rule)+'</b><span class="pill '+a.state+'">'+label(a.state)+'</span></div><p>'+(ml?a.ml:a.message)+'</p><small>'+(a.state!=='waiting'?hours(a.minutes)+' / '+(a.goal/60)+'h · ':'')+(a.rule==='bph'?tr('Low VPD','കുറഞ്ഞ VPD'):tr('Wet interval','നനവ്'))+'</small>'+(a.note?'<small>'+a.note+'</small>':'')+'<button class="explain" data-guide="'+a.rule+'">'+tr('How to check','എന്തുകൊണ്ട്?')+' →</button></div>').join('')||tr('Waiting for sensor service.','കാത്തിരിക്കുന്നു.');
}
function chart(){
 const n=Number($('metric').value),metric=metrics().find(m=>m[3]===n),end=state?.now||0;
 let start=end-range*3600;
 if(state?.historical && state.points.length>1)start=Math.max(start,Math.min(end-180,state.points[0][0]));
 const points=(state?.points||[]).filter(p=>p[0]>=start&&p[n]!=null);
 $('stats').textContent='';
 if(points.length<2){
  $('chart').innerHTML='<div class="empty"><strong>'+tr('Waiting for readings','അളവുകൾക്കായി കാത്തിരിക്കുന്നു')+'</strong>'+tr('Choose a SKIDO-Home JSON or CSV export with at least two readings.','രണ്ട് അളവുകൾ ലഭിക്കുമ്പോൾ ഗ്രാഫ് കാണാം.')+'</div>';
  return;
 }
 const values=points.map(p=>p[n]),lo=Math.min(...values),hi=Math.max(...values);
 const pad=Math.max((hi-lo)*.15,n===3?.05:.5),top=hi+pad,bottom=lo-pad;
 const fmt=v=>v.toFixed(n===3?2:1),W=Math.max($('chart').clientWidth,245),H=210;
 const x=t=>49+(W-77)*(t-start)/(end-start),y=v=>12+160*(top-v)/(top-bottom);
 const line=points.map((p,i)=>(i&&p[0]-points[i-1][0]<95?'L':'M')+x(p[0]).toFixed(2)+' '+y(p[n]).toFixed(2)).join(' ');
 let markup='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+metric[1]+'" font-size="11" fill="#5f7468">';
 for(let i=0;i<5;i++){
   const v=bottom+(top-bottom)*i/4;
   markup+='<text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v)+'</text><path d="M49 '+y(v)+'H'+(W-28)+'" stroke="#e1ebe3"/>';
 }
 const ticks=W>420?4:2;
 for(let i=0;i<=ticks;i++){
  const t=start+(end-start)*i/ticks;
  markup+='<text text-anchor="middle" x="'+x(t)+'" y="198">'+new Date(t*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})+'</text>';
 }
 const p=points.at(-1);
 $('chart').innerHTML=markup+'<path d="'+line+'" stroke="'+metric[4]+'" stroke-width="2" stroke-linejoin="round" fill="none"/><circle cx="'+x(p[0])+'" cy="'+y(p[n])+'" r="4" fill="'+metric[4]+'"/></svg>';
 $('stats').textContent=tr('Range','പരിധി')+'   '+fmt(lo)+' – '+fmt(hi)+' '+metric[2]+'   ·   '+points.length+tr(' samples',' അളവുകൾ')+'   ·   IST';
}
function makeSnapshot(data=[]){
 const rows=data.map(r=>{
   const vpd=r.air==null?null:Math.round(6108*Math.exp(17.27*r.air/(r.air+237.3))*(1-r.humidity/100))/10000;
   return {ts:Date.parse(r.time)/1000,air:r.air,rh:r.humidity,soil:r.soil,water:r.water,vpd,probe:r.soil!=null?'soil':r.water!=null?'water':'off',wet_index:r.wet_index,adc:r.adc,plate:r.wet_index!=null?2:r.adc!=null?1:0};
 });
 const latest=rows.at(-1),now=latest?.ts||0;
 let minutes=0;
 for(let i=rows.length-1;i>=0;i--){
  const r=rows[i],gap=i<rows.length-1?rows[i+1].ts-r.ts:60;
  if(r.air==null||gap<45||gap>75||r.rh<80||r.air<22||r.air>34||r.vpd>.6)break;
  minutes=Math.floor((now-r.ts)/60);
 }
 const advice=[
  {rule:'bph',state:!latest?'waiting':minutes>=180?'inspect':'monitor',minutes,goal:180,
   message:!latest?'Open a sensor export to check low VPD intervals.':minutes>=180?'The recorded interval reached the scouting threshold. Inspect tiller bases before drawing conclusions.':'At the last sample, the continuous low-VPD interval was under three hours.',
   ml:!latest?'VPD പരിശോധിക്കാൻ സെൻസർ ഡാറ്റ തുറക്കുക.':minutes>=180?'രേഖപ്പെടുത്തിയ സമയത്ത് ഈർപ്പം കൂടി. നെൽച്ചുവടുകൾ പരിശോധിക്കുക.':'കുറഞ്ഞ VPD മൂന്ന് മണിക്കൂർ തികഞ്ഞിട്ടില്ല.'},
  {rule:'brown_spot',state:'waiting',minutes:0,goal:480,
   message:'A saved wetness total cannot verify an unbroken wet period. The live station needs a validated sensor.',
   ml:'തുടർച്ചയായ ഇലനനവ് അളക്കാൻ പരിശോധിച്ച സെൻസർ ആവശ്യമാണ്.'}
 ];
 return {advice,latest,points:rows.filter(r=>now-r.ts<=86400).map(r=>[r.ts,r.air,r.rh,r.vpd,r.water,r.wet_index,r.soil]),historical:!!latest,config:{node:null},alerts:[],archive_count:rows.length,total:rows.length,now};
}
function refresh(){if(!state)state=makeSnapshot();render();}
$('setup').onclick=()=>$('sensorFile').click();
$('alerts').onclick=()=>document.querySelector('.guidePanel').scrollIntoView({behavior:'smooth'});
document.querySelectorAll('.scanner').forEach(b=>b.onclick=()=>location.href='./notebook.html#scan');
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
function followLink(){
 const hash=location.hash;
 if(['#scan','#log','#regional','#photos','#overview'].includes(hash))location.replace('./notebook.html'+hash);
}
window.addEventListener('hashchange',followLink);followLink();

$('language').onclick=()=>{ml=!ml;localStorage.lang=ml?'ml':'en';translate();};
$('hours').onclick=e=>{
 if(e.target.tagName!=='BUTTON')return;
 range=parseInt(e.target.textContent);
 $('hours').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b===e.target));chart();
};
$('metric').onchange=chart;
window.addEventListener('resize',chart);
function showGuide(rule){
 const hopper=rule==='bph';
 const guide=hopper?[
   tr('Look just above the waterline at the base of several tillers. Check for small moving insects on the lower sheaths. Yellow patches alone have many possible causes.',
      'വെള്ളത്തിന് തൊട്ടുമുകളിൽ പല നെൽച്ചുവടുകളും നോക്കുക. ഇലപ്പാളിയിൽ ചെറിയ കീടങ്ങളുണ്ടോ എന്ന് ശ്രദ്ധിക്കുക. മഞ്ഞനിറം മാത്രം തെളിവല്ല.'),
   tr('Take a close-up of any insect and a wider photo of the affected patch. Use the field notebook to save your observations.',
      'കീടത്തിന്റെ അടുത്ത ചിത്രവും പാടത്തിന്റെ ചിത്രവും എടുക്കുക. ഈ മോഡലിൽ കീടങ്ങളെ തിരിച്ചറിയാൻ കഴിയില്ല.'),
   tr('Pilot rule · 3 continuous hours with air at 22–34 °C, humidity ≥80% and VPD ≤0.60 kPa. Low VPD only describes moist air.',
      'പരീക്ഷണ നിയമം · 3 മണിക്കൂർ തുടർച്ചയായി 22–34 °C, ഈർപ്പം ≥80%, VPD ≤0.60 kPa. ഇത് കീടസാന്നിധ്യം ഉറപ്പിക്കില്ല.'),
   'https://plantix.net/en/library/plant-diseases/600104/brown-planthopper/',
   'https://www.agritech.tnau.ac.in/expert_system/paddy/cppests_BPH.html','TNAU'
 ]:[
   tr('Look for distinct round or oval brown marks. Some have a paler centre or a yellow border. Compare nearby leaves and check whether the tissue is missing or discoloured.',
      'വട്ടത്തിലോ നീണ്ട വട്ടത്തിലോ തവിട്ടുപുള്ളികൾ നോക്കുക. ചില പുള്ളികൾക്ക് തെളിഞ്ഞ നടുഭാഗമോ മഞ്ഞ അരികോ കാണാം. അടുത്തുള്ള ഇലകളും നോക്കുക.'),
   tr('Photograph one leaf clearly and take a second photo of the whole plant. Compare the same spot on your next visit.',
      'ഒരു ഇലയുടെ അടുത്ത ചിത്രവും ചെടി മുഴുവനുള്ള ചിത്രവും എടുക്കുക. അടുത്ത സന്ദർശനത്തിൽ അതേ സ്ഥലം പരിശോധിക്കുക.'),
   tr('Pilot rule · 8 continuous wet hours with air at 16–36 °C and humidity ≥86%. The plate must be calibrated and checked against real leaves. Water temperature is shown for context.',
      'പരീക്ഷണ നിയമം · 8 മണിക്കൂർ തുടർച്ചയായ നനവ്, 16–36 °C, ഈർപ്പം ≥86%. ഇലയുമായി താരതമ്യം ചെയ്ത സെൻസർ വേണം.'),
   'https://plantix.net/en/library/plant-diseases/100064/brown-spot-of-rice/',
   'https://www.knowledgebank.irri.org/training/fact-sheets/pest-management/diseases/item/brown-spot','IRRI'
 ];
 $('guideTitle').textContent=titles(rule);
 const current=state?.advice.find(a=>a.rule===rule);
 $('guideBody').innerHTML='<img alt="" src="'+(hopper?'./assets/paddy-leaves-2026-11-10.webp':'./assets/paddy-field-2026-11-05.webp')+'"><small>'+(hopper?tr('Rice plant for orientation. No insect identified.','നെൽച്ചെടിയുടെ ചിത്രം. കീടത്തെ തിരിച്ചറിഞ്ഞിട്ടില്ല.'):tr('Field view for context. Inspect individual leaves.','ഇലകൾ നേരിട്ട് പരിശോധിക്കുക.'))+'</small><h3>'+tr('What to look for','എന്താണ് നോക്കേണ്ടത്')+'</h3><p>'+guide[0]+'</p><h3>'+tr('What to do next','അടുത്ത പടി')+'</h3><p>'+guide[1]+' '+tr('Ask Krishi Bhavan to confirm the cause before treatment.','ചികിത്സയ്ക്ക് മുമ്പ് കൃഷിഭവനിൽ സ്ഥിരീകരിക്കുക.')+'</p><div class="tips"><b>'+tr('How the sensor alert works','സെൻസർ മുന്നറിയിപ്പ്')+'</b><div>'+guide[2]+'</div><p>'+(current?(ml?current.ml:current.message):'')+'</p></div><small>'+tr('Read more','കൂടുതൽ അറിയുക')+' · <a href="'+guide[3]+'" target="_blank" rel="noopener noreferrer">Plantix ↗</a> &nbsp; <a href="'+guide[4]+'" target="_blank" rel="noopener noreferrer">'+guide[5]+' ↗</a></small>';
 $('guide').showModal();$('guide').scrollTop=0;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-guide]');if(b)showGuide(b.dataset.guide);});
const portable=true;
function renderSource(){
 const historical=!!state?.historical;
 $('sourceSwitch').hidden=!(state?.archive_count && state.config.node);
 $('sourceSwitch').textContent=historical?tr('Return to live','തത്സമയം'):tr('Saved readings','പഴയ അളവുകൾ');
 $('dataMode').textContent=historical?tr('Saved sensor readings','പഴയ സെൻസർ ഡാറ്റ'):tr('Live station','തത്സമയ സ്റ്റേഷൻ');
 $('modeInfo').textContent=tr('Open a SKIDO-Home JSON or CSV.','SKIDO-Home JSON അല്ലെങ്കിൽ CSV തുറക്കുക.');
 if(historical){
   $('status').textContent=tr('History · Saved readings','പഴയ ഡാറ്റ · തത്സമയ മുന്നറിയിപ്പില്ല');
   $('summary').textContent=tr('Recorded','രേഖപ്പെടുത്തി')+' · '+time(state.latest.ts)+' IST   /   '+state.total+tr(' saved readings',' അളവുകൾ');
   $('sync').textContent=tr('Saved samples · No live claims','സൂക്ഷിച്ച അളവുകൾ');
 }
 const data=(state?.points||[]).slice(-20).reverse();
 $('sampleList').hidden=!data.length;
 $('sampleBody').replaceChildren();
 for(const [ts,a,r,v,w,k,s] of data){
   const row=$('sampleBody').insertRow();
   for(const val of [time(ts),a,r,v,s,w,k])row.insertCell().textContent=val??'—';
 }
 if(portable){
   $('setup').textContent=tr('Open ESP32 file','സെൻസർ ഫയൽ തുറക്കുക');
   $('sync').textContent=tr('Private to this tab · Clear by reloading','ഈ ടാബിൽ മാത്രം · പുതുക്കുമ്പോൾ മായും');
   $('modeInfo').textContent=tr('JSON or CSV · Your sensor file stays in this tab.','ഫയൽ ഈ ടാബിൽ മാത്രം.');

   if(!historical){
    $('dataMode').textContent=tr('SKIDO-Home export','സെൻസർ ഫയൽ');
    $('status').textContent=tr('Rice · Field companion','നെൽപ്പാടം');
    $('summary').textContent=tr('View your saved readings, inspect a leaf or open the rice field guide.','സെൻസർ ഡാറ്റയും നെൽപ്പാടത്തിലെ ലക്ഷണങ്ങളും പരിശോധിക്കുക.');
   }
 }
}
function parseExport(raw){
 const text=raw.replace(/^\uFEFF/,'').trim();
 let rows;
 if(text.startsWith('['))rows=JSON.parse(text);
 else {
  const lines=text.split(/\r?\n/),cols=lines.shift().split(',');
  if(!['time_utc','air_c','humidity_pct','probe_mode','probe_c'].every(k=>cols.includes(k)))throw Error('Choose a SKIDO-Home CSV or JSON export.');
  rows=lines.filter(Boolean).map(l=>{
   const fields=l.split(',');
   if(fields.length!==cols.length)throw Error('Incomplete CSV row.');
   const o=Object.fromEntries(cols.map((v,i)=>[v,fields[i]]));
   const num=v=>!v?null:Number(v);
   return {time:o.time_utc,air:num(o.air_c),humidity:num(o.humidity_pct),soil:o.probe_mode==='soil'?num(o.probe_c):null,water:o.probe_mode==='water'?num(o.probe_c):null,adc:num(o.plate_adc),wet_index:num(o.plate_index),wet:null};
  });
 }
 if(!Array.isArray(rows)||!rows.length||rows.length>5000)throw Error('Use an export with 1 to 5,000 rows.');
 const data=new Map();
 for(const r of rows){
  if(!r ||typeof r.time!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(r.time)||!Number.isFinite(Date.parse(r.time)))throw Error('A timestamp or timezone is missing.');
  const clean={time:new Date(r.time).toISOString()};
  for(const [name,min,max] of [['air',-10,65],['humidity',0,100],['soil',-55,125],['water',-55,125],['wet',0,24],['adc',0,4095],['wet_index',0,100]]){
   const v=r[name]??null;
   if(v!==null&&(!Number.isFinite(v)||v<min||v>max))throw Error('Invalid sensor value.');
   clean[name]=v;
  }
  if((clean.air===null)!==(clean.humidity===null)||(clean.air==null&&clean.water==null&&clean.soil==null&&clean.wet==null)||(clean.soil!=null&&clean.water!=null))throw Error('Incomplete or inconsistent sensor readings.');
  if(data.has(clean.time)&&JSON.stringify(data.get(clean.time))!==JSON.stringify(clean))throw Error('Conflicting timestamps in this file.');
  data.set(clean.time,clean);
 }
 return [...data.values()].sort((a,b)=>a.time.localeCompare(b.time));
}
$('sourceSwitch').onclick=()=>{wantHistory=!state.historical;refresh();};
$('openFile').onclick=()=>$('sensorFile').click();
$('sensorFile').onchange=async()=>{
 const f=$('sensorFile').files[0];if(!f)return;
 $('fileReport').hidden=false;
 try{
   if(f.size>2000000)throw Error('Select a sensor export under 2 MB.');
   const readings=parseExport(await f.text());
   if(portable){
     state=makeSnapshot(readings);render();
     $('fileReport').textContent=tr('Loaded in this tab · ','ഫയൽ തുറന്നു · ')+readings.length;
   }
 }catch(err){$('fileReport').textContent=err instanceof SyntaxError?'Invalid JSON. Choose your sensor export.':err.message;}
 finally{$('sensorFile').value='';}
};
state=makeSnapshot();translate();
