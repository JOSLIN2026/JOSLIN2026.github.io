import {metricKeys,ranges,districts,levels,SAMPLE,id,clean,validateReading,risk,demo,readAll,save,deviceId,summarize,validateReport,mergeGroups} from './data.js';
import {mountScanner} from './scanner.js';
import {modelSetup,runVision} from './vision.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={overview:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',log:'<path d="M6 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm-1 12h14M8 8h7"/>',regional:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',lang:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',chev:'<path d="m6 9 6 6 6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',air:'<path d="M9 13.5V5a3 3 0 0 1 6 0v8.5a5 5 0 1 1-6 0zM12 8v9"/><circle cx="12" cy="17" r="1"/>',humidity:'<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12zM8.5 14a4 4 0 0 0 3 3.5"/>',wet:'<path d="M4 16C2 7 11 3 21 3c-1 10-5 17-13 15M3 21 16 8"/>',soil:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',sound:'<path d="m11 5-6 4H2v6h3l6 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',alert:'<path d="m10 4-8 14a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 4a2.3 2.3 0 0 0-4 0zM12 9v5m0 3v.1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',leaf:'<path d="M3 18C1 8 9 4 21 3c-1 12-7 18-15 15M3 21l13-13"/>',usb:'<path d="M12 21V3m-3 3 3-3 3 3M12 15l-5-3V8m5 5 5-3V7"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',down:'<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',check:'<path d="m4 12 5 5L20 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',right:'<path d="m9 5 7 7-7 7"/>',book:'<path d="M3 5c4-1 6-1 9 1 3-2 5-2 9-1v14c-4-1-6-1-9 1-3-2-5-2-9-1zM12 6v14"/>'};
const icon=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[n]+'</svg>';
let fields=[],rows=[],reports=[],prefs=[],selected=SAMPLE,lang='en',hours=24,metric='humidity',filter='all',district='all',ready=false,cacheReady=false,queue=Promise.resolve(),pending='',timer,device,channel,storageFailure=false;
const sample=demo(),dialog=$('#dialog');
const tr=(en,ml)=>lang==='ml'?ml:en;
const fmt=(s,opts)=>new Date(s).toLocaleString(lang==='ml'?'ml-IN':'en-IN',opts);
const when=s=>fmt(s,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const btn=(a,label,i,cl='')=>'<button type="button" data-act="'+a+'" class="btn '+cl+'">'+(i?icon(i):'')+label+'</button>';
const isSample=()=>selected===SAMPLE;
const current=()=>fields.find(x=>x.id===selected)||sample.field;
const fieldName=f=>f.id===SAMPLE?tr(f.name,'തോളൂർ നെൽപ്പാടം'):esc(f.name);
const sorted=items=>items.slice().sort((a,b)=>b.time.localeCompare(a.time));
const entries=()=>sorted(isSample()?sample.rows:rows.filter(x=>x.field===selected));
const climate=()=>entries().filter(x=>x.type==='reading');
const metricInfo=()=>({air:[tr('Air temperature','അന്തരീക്ഷ താപനില'),'°C','#ab6633','#f8ecdf'],humidity:[tr('Humidity','ആർദ്രത'),'%','#32718c','#e3f0f2'],wet:[tr('Leaf wetness','ഇലനനവ്'),'h','#527f3b','#e9f2df'],soil:[tr('Soil temperature','മണ്ണിലെ താപനില'),'°C','#896447','#f3ece4']});
const statusName=k=>({routine:tr('Routine','സാധാരണ'),watch:tr('Watch','ശ്രദ്ധിക്കുക'),inspect:tr('Inspect','പരിശോധിക്കുക'),unknown:tr('No current signal','പുതിയ സൂചനയില്ല')})[k];
const riskChip=k=>'<span class="risklabel '+k+'"><i class="dot"></i>'+statusName(k)+'</span>';
const noteText=k=>({routine:tr('Continue routine scouting. Record the next canopy reading on your usual field walk.','പതിവ് നിരീക്ഷണം തുടരുക. അടുത്ത സന്ദർശനത്തിൽ കാലാവസ്ഥാ അളവുകൾ രേഖപ്പെടുത്തുക.'),watch:tr('Check the leaves on your next field walk. Humid air or long periods of leaf wetness can favour rice blast.','അടുത്ത സന്ദർശനത്തിൽ ഇലകൾ പരിശോധിക്കുക. ഉയർന്ന ആർദ്രതയും നീണ്ട ഇലനനവും കുലവാട്ട രോഗത്തിന് അനുകൂലമാണ്.'),inspect:tr('Walk the field today. Photograph unusual leaf spots and ask your Krishi Bhavan to review them before choosing a treatment.','ഇന്ന് പാടം പരിശോധിക്കുക. ഇലകളിലെ അസാധാരണ പാടങ്ങളുടെ ചിത്രം എടുത്ത് ചികിത്സ തീരുമാനിക്കുന്നതിന് മുമ്പ് കൃഷിഭവനിൽ കാണിക്കുക.'),unknown:tr('Add a reading with leaf-wetness hours from the past 24 hours to see the field’s scouting priority.','നിരീക്ഷണ മുൻഗണന അറിയാൻ കഴിഞ്ഞ 24 മണിക്കൂറിലെ ഇലനനവ് ഉൾപ്പെടുന്ന പുതിയ അളവ് ചേർക്കുക.')})[k];
const alertTitle=k=>({routine:tr('Keep your usual rounds','പതിവ് പരിശോധന തുടരൂ'),watch:tr('Watch the canopy','ഇലകൾ ശ്രദ്ധിക്കൂ'),inspect:tr('Inspect the field today','ഇന്ന് പാടം പരിശോധിക്കൂ'),unknown:tr('A fresh reading is needed','പുതിയ അളവ് വേണം')})[k];
const typeName=k=>k==='reading'?tr('Canopy reading','കാലാവസ്ഥാ അളവ്'):tr('Scouting note','നിരീക്ഷണക്കുറിപ്പ്');
const symptomNames=()=>({spots:tr('Spindle-shaped leaf spots','നീണ്ട അഗ്രങ്ങളുള്ള ഇലപ്പാടുകൾ'),stem:tr('Deadhearts or whiteheads','ഉണങ്ങിയ നടുനാമ്പ് അല്ലെങ്കിൽ വെളുത്ത കതിർ'),fold:tr('Folded leaves','ചുരുണ്ട ഇലകൾ'),none:tr('No visible symptoms','ലക്ഷണങ്ങൾ കണ്ടില്ല'),other:tr('Other signs','മറ്റു ലക്ഷണങ്ങൾ')});
function notify(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',5500);}
function modal(title,body){$('#inside').innerHTML='<div class="dhead"><h2 id="modal-title">'+title+'</h2><button class="iconbtn" data-act="close" aria-label="'+tr('Close','അടയ്ക്കുക')+'">'+icon('close')+'</button></div>'+body+'<p role="alert" id="feedback" class="message"></p>';dialog.setAttribute('aria-labelledby','modal-title');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
function feedback(s){if(dialog.open)$('#feedback').textContent=s;else notify(s);}
function download(name,obj){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function refresh(){[fields,rows,reports,prefs]=await Promise.all(['fields','rows','reports','prefs'].map(readAll));}
async function mutate(store,items){await save(store,items);await refresh();channel?.postMessage('update');}
const scanLink=()=>'<a href="#scan" class="btn scan-link">'+icon('camera')+tr('Scan crop','വിള സ്കാൻ ചെയ്യൂ')+'</a>';
const photoLink = () => '<a class="btn" href="#photos">' + icon('camera') + tr('Field photos','പാടത്തെ ചിത്രങ്ങൾ') + '</a>';
const view=()=>['log','regional','scan','photos'].includes(location.hash.slice(1))?location.hash.slice(1):'overview';
function top(){
 const tabs=[['overview',tr('Overview','അവലോകനം')],['log',tr('Field log','പാടരേഖ')],['regional',tr('Regional view','പ്രദേശങ്ങൾ')]];
 $('#top').innerHTML='<a class="brand" href="#overview"><img src="./assets/icon.svg" alt="">SKIDO-TRAP</a><nav aria-label="'+tr('Main navigation','പ്രധാന മെനു')+'">'+tabs.map(([key,label])=>'<a href="#'+key+'" '+(view()===key?'aria-current="page"':'')+'>'+icon(key)+label+'</a>').join('')+'</nav><button class="lang" data-act="language">'+icon('lang')+tr('മലയാളം','English')+'</button>';
 $('#foot').innerHTML='<b>SKIDO-TRAP</b><span class="indicator">'+icon('check')+(storageFailure?tr('Storage unavailable','സംഭരണം ലഭ്യമല്ല'):cacheReady?tr('Available offline on this device','ഈ ഉപകരണത്തിൽ ഓഫ്‌ലൈനായി ലഭ്യമാണ്'):tr('On-device field notebook','ഉപകരണത്തിലെ പാടരേഖ'))+'</span>';
}
function spark(data,color){if(data.length<2)return '<div class="minichart"></div>';const min=Math.min(...data),max=Math.max(...data),y=v=>23-(v-min)/(max-min||1)*17;
 const pts=data.map((v,i)=>[i*200/(data.length-1),y(v)].join(',')).join(' ');return '<svg aria-hidden="true" class="minichart" viewBox="0 0 200 28" preserveAspectRatio="none"><polygon points="0,28 '+pts+' 200,28" fill="'+color+'" opacity=".08"/><polyline points="'+pts+'" fill="none" stroke="'+color+'" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>';}
function trend(data){
 const info=metricInfo()[metric],end=isSample()?Date.parse(sample.rows.at(-1).time):Date.now(),start=end-hours*3600000;
 const points=data.filter(r=>r[metric]!==null&&Date.parse(r.time)>=start&&Date.parse(r.time)<=end+60000).reverse();
 if(!points.length)return '<p class="empty">'+tr('No readings in this time range.','ഈ കാലയളവിൽ അളവുകളില്ല.')+'</p>';
 const vals=points.map(r=>r[metric]),lo=Math.floor(Math.min(...vals)-1),hi=Math.ceil(Math.max(...vals)+1);
 const x=t=>40+450*(t-start)/(end-start),y=v=>112-(v-lo)*93/(hi-lo),p=points.map(r=>[x(Date.parse(r.time)),y(r[metric])]);
 let grid='';for(let i=0;i<4;i++){const yy=19+31*i;grid+='<line x1="40" x2="491" y1="'+yy+'" y2="'+yy+'" stroke="#dce3d8" stroke-dasharray="3 4"/><text x="32" y="'+(yy+4)+'" text-anchor="end">'+Math.round((hi-(hi-lo)*i/3)*10)/10+'</text>';}
 for(let i=0;i<=3;i++){const time=start+(end-start)*i/3;grid+='<text x="'+x(time)+'" y="136" text-anchor="'+(i===0?'start':i===3?'end':'middle')+'">'+esc(fmt(time,hours===24?{hour:'2-digit',minute:'2-digit',hour12:false}:{day:'numeric',month:'short'}))+'</text>';}
 return '<svg class="graph" viewBox="0 0 506 143" role="img" aria-label="'+esc(info[0]+' '+Math.min(...vals)+'–'+Math.max(...vals)+' '+info[1])+'"><g font-family="system-ui" font-size="10" fill="#526155">'+grid+'</g><polygon points="'+p[0][0]+',112 '+p.map(v=>v.join(',')).join(' ')+' '+p.at(-1)[0]+',112" fill="#568c58" opacity=".09"/><polyline fill="none" stroke="#37794e" stroke-width="2.6" stroke-linejoin="round" points="'+p.map(v=>v.join(',')).join(' ')+'"/>'+p.filter((v,i)=>p.length<14||i===p.length-1).map(v=>'<circle cx="'+v[0]+'" cy="'+v[1]+'" r="3" stroke="#fff" fill="#37794e"/>').join('')+'</svg>';
}
function overview(){
 const f=current(),readings=climate(),r=readings[0],k=risk(r),m=metricInfo();
 const hero='<section class="hero"><div><span class="pill"><i class="dot"></i>'+ (isSample()?tr('Sample field','മാതൃകാ പാടം'):tr('My field','എന്റെ പാടം'))+'</span><h1>'+fieldName(f)+'</h1><p>'+icon('pin')+esc(f.place)+' · '+esc(f.district)+', '+tr('Kerala','കേരളം')+'</p></div><div class="scan-links">'+scanLink()+photoLink()+btn('fields',tr('Switch field','പാടം മാറ്റുക'),'chev')+'</div></section>';
 const cards=metricKeys.map(key=>{const [label,unit,color,bg]=m[key];return '<article class="card"><div class="metriclabel"><span class="metricicon" style="color:'+color+';background:'+bg+'">'+icon(key)+'</span>'+label+'</div><div class="metricval">'+(r?.[key]??'—')+'<small>'+unit+'</small></div>'+spark(readings.slice(0,16).reverse().map(x=>x[key]).filter(v=>v!==null),color)+'</article>';}).join('');
 const trendBox='<section class="box"><div class="boxhead"><div><h2>'+tr('Canopy trends','കാലാവസ്ഥാ പ്രവണത')+'</h2></div><div class="range" aria-label="'+tr('Time range','കാലയളവ്')+'">'+[24,168].map(n=>'<button data-act="range" data-n="'+n+'" aria-pressed="'+(hours===n)+'" class="'+(hours===n?'active':'')+'">'+(n===24?tr('24 hours','24 മണിക്കൂർ'):tr('7 days','7 ദിവസം'))+'</button>').join('')+'</div></div><div class="chartkey"><i></i><select id="metric" class="selectlike" aria-label="'+tr('Chart measurement','ഗ്രാഫിലെ അളവ്')+'">'+metricKeys.map(key=>'<option value="'+key+'" '+(key===metric?'selected':'')+'>'+m[key][0]+' ('+m[key][1]+')</option>').join('')+'</select></div>'+trend(readings)+'</section>';
 const adv='<aside class="advice '+k+'"><div class="advtop">'+icon('leaf')+'<h2>'+tr('Field advisory','പാടത്തിനുള്ള നിർദേശം')+'</h2></div><h3>'+alertTitle(k)+'</h3>'+riskChip(k)+'<p>'+noteText(k)+'</p>'+btn('speak',tr('Listen in Malayalam','നിർദേശം കേൾക്കൂ'),'sound')+'</aside>';
 return hero+'<div class="split"><div><h2>'+tr('Canopy readings','പാടത്തിലെ അളവുകൾ')+'</h2><p class="sub">'+(r?(isSample()?tr('Sample readings','മാതൃകാ അളവുകൾ'):tr('Latest reading','അവസാന അളവ്'))+' · '+esc(when(r.time)):tr('Your first reading will appear here.','ആദ്യ അളവ് ഇവിടെ കാണാം.'))+'</p></div>'+btn('reading',tr('Log reading','അളവ് ചേർക്കൂ'),'plus','primary')+'</div><section class="cards">'+cards+'</section><div class="dashgrid">'+trendBox+adv+'</div><div class="split"><h2>'+tr('Recent activity','സമീപകാല രേഖകൾ')+'</h2><a class="btn" href="#log">'+tr('Open field log','പാടരേഖ തുറക്കൂ')+icon('right')+'</a></div><section class="box">'+listEntries(entries().slice(0,3))+'</section>';
}
function listEntries(list){if(!list.length)return '<p class="empty">'+tr('No entries yet. Save a reading or a scouting note to start this field’s history.','പാടരേഖ തുടങ്ങാൻ ഒരു അളവോ നിരീക്ഷണക്കുറിപ്പോ ചേർക്കുക.')+'</p>';
 return list.map(r=>{const reading=r.type==='reading',sym=symptomNames(),key=reading?'humidity':'camera';return '<div class="entry"><span class="metricicon" style="background:#e9efdf;color:#3f6844">'+icon(key)+'</span><div><strong>'+typeName(r.type)+'</strong><div class="meta">'+esc(when(r.time))+' · '+(reading?esc(r.air+' °C / '+r.humidity+'% RH'):(r.tags||[]).map(x=>esc(sym[x])).join(', '))+'</div></div>'+(reading?'':'<button class="iconbtn end" data-act="detail" data-id="'+esc(r.id)+'" aria-label="'+tr('Open note','കുറിപ്പ് തുറക്കൂ')+'">'+icon('right')+'</button>')+'</div>';}).join('');}
function fieldLog(){const f=current(),list=entries().filter(x=>filter==='all'||x.type===filter);
 return '<div class="pagehead split"><div><h1>'+tr('Field log','പാടരേഖ')+'</h1><p class="sub">'+fieldName(f)+' · '+(isSample()?tr('Sample data','മാതൃകാ ഡാറ്റ'):esc(f.place))+'</p></div>'+btn('fields',tr('Switch field','പാടം മാറ്റുക'),'chev')+'</div><section class="box"><div class="actions">'+scanLink()+(isSample()?photoLink():'')+btn('scout',tr('Add scouting note','നിരീക്ഷണം ചേർക്കൂ'),'camera','primary')+btn('reading',tr('Log reading','അളവ് ചേർക്കൂ'),'plus')+btn('sensor',tr('Import sensor data','സെൻസർ ഡാറ്റ ചേർക്കൂ'),'usb')+'</div><div class="filters">'+[['all',tr('All entries','എല്ലാ രേഖകളും')],['reading',tr('Readings','അളവുകൾ')],['scout',tr('Scouting','നിരീക്ഷണങ്ങൾ')]].map(([key,name])=>'<button class="chip '+(filter===key?'active':'')+'" data-act="filter" data-key="'+key+'" aria-pressed="'+(filter===key)+'">'+name+'</button>').join('')+'</div><div class="entries">'+listEntries(list.slice(0,logLimit))+'</div>'+(list.length>logLimit?btn('more',tr('Show more','കൂടുതൽ കാണൂ'),'chev'):'')+'</section>';}
let logLimit=30;
function fieldPhotos() {
  const photos = [
    {
      file: 'paddy-field-2026-11-05.webp',
      stamp: '2026-11-05T17:36:00+05:30',
      date: tr('5 November 2026, 5:36 pm IST', '2026 നവംബർ 5, വൈകിട്ട് 5:36 IST'),
      title: tr('Paddy field overview', 'നെൽപ്പാടത്തിന്റെ ദൃശ്യം'),
      caption: tr('Standing water is visible between the rows of rice plants.', 'നെൽച്ചെടികളുടെ നിരകൾക്കിടയിൽ വെള്ളം കാണാം.')
    },
    {
      file: 'paddy-leaves-2026-11-10.webp',
      stamp: '2026-11-10T17:47:00+05:30',
      date: tr('10 November 2026, 5:47 pm IST', '2026 നവംബർ 10, വൈകിട്ട് 5:47 IST'),
      title: tr('Leaf scouting observation', 'ഇലകളിലെ നിരീക്ഷണം'),
      caption: tr('Several rice leaves show yellowing and long, narrow holes. Cause unconfirmed.', 'ചില നെല്ലിലകളിൽ മഞ്ഞനിറവും നീണ്ട ഇടുങ്ങിയ ദ്വാരങ്ങളും കാണുന്നു. കാരണം സ്ഥിരീകരിച്ചിട്ടില്ല.')
    }
  ];

  const cards = photos.map(photo => {
    const path = './assets/' + photo.file;
    return `<figure class="box field-photo">
      <a href="${path}" aria-label="${esc(photo.title)}"><img src="${path}" alt="${esc(photo.title)}"></a>
      <figcaption><time datetime="${photo.stamp}">${photo.date}</time>
      <h2>${photo.title}</h2><p>${photo.caption}</p></figcaption>
    </figure>`;
  }).join('');

  return `<div class="pagehead split"><div><h1>${tr('Field photos','പാടത്തെ ചിത്രങ്ങൾ')}</h1>
    <p class="sub">${tr('Photographs and field observations by Joslin Joseph.', 'ജോസ്‌ലിൻ ജോസഫിന്റെ പാടത്തെ ചിത്രങ്ങളും നിരീക്ഷണങ്ങളും.')}</p>
    </div><a class="btn" href="#overview">${tr('Overview','അവലോകനം')}</a></div>
    <div class="field-photos">${cards}</div>`;
}
function regional(){
 const cutoff=Date.now()-86400000;
 const fresh=reports.filter(r=>Date.parse(r.time)>=cutoff&&r.id!==device);
 const groups=mergeGroups([...summarize(fields,rows),...fresh.flatMap(r=>r.groups)]).filter(g=>district==='all'||g.district===district);
 const names=levels.map(k=>'<th class="count">'+statusName(k)+'</th>').join('');
 let table=groups.length?'<div class="heatwrap"><table><thead><tr><th>'+tr('Panchayat','പഞ്ചായത്ത്')+'</th>'+names+'</tr></thead><tbody>'+groups.map(g=>'<tr><td class="tableplace">'+esc(g.place)+'<small>'+esc(g.district)+'</small></td>'+levels.map(k=>'<td class="count"><span class="'+(g[k]?'risklabel '+k:'')+'">'+g[k]+'</span></td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="empty">'+tr('No field reports for this selection. Add your field or import a summary from another device.','ഈ പ്രദേശത്തിന് റിപ്പോർട്ടുകളില്ല. പാടം ചേർക്കുകയോ മറ്റൊരു ഉപകരണത്തിൽ നിന്ന് റിപ്പോർട്ട് എടുക്കുകയോ ചെയ്യുക.')+'</p>';
 return '<div class="pagehead"><h1>'+tr('Regional view','പ്രാദേശിക അവലോകനം')+'</h1><p class="sub">'+tr('Panchayat-level scouting priorities for Krishi Bhavan field teams.','കൃഷിഭവൻ സംഘങ്ങൾക്കായി പഞ്ചായത്തുതല നിരീക്ഷണ മുൻഗണനകൾ.')+'</p></div><section class="box"><div class="boxhead"><div><h2>'+tr('Scouting priority by panchayat','പഞ്ചായത്ത് അടിസ്ഥാനത്തിലുള്ള മുൻഗണന')+'</h2><p class="sub">'+tr('Each count represents a field. Imported summaries expire after 24 hours.','ഓരോ സംഖ്യയും പാടങ്ങളുടെ എണ്ണമാണ്. ഇറക്കുമതി ചെയ്ത സംഗ്രഹത്തിന് 24 മണിക്കൂർ കാലാവധി.')+'</p></div><select class="selectlike" id="district" aria-label="'+tr('District','ജില്ല')+'"><option value="all">'+tr('All districts','എല്ലാ ജില്ലകളും')+'</option>'+districts.map(d=>'<option '+(district===d?'selected':'')+'>'+d+'</option>').join('')+'</select></div>'+table+'</section><section class="box"><h2>'+tr('Share a field summary','പാടങ്ങളുടെ സംഗ്രഹം കൈമാറുക')+'</h2><p class="help">'+tr('Exchange a small JSON file between devices. It contains panchayat counts and an anonymous device ID. Farm names, notes and photos stay on this device.','ഉപകരണങ്ങൾക്കിടയിൽ JSON ഫയൽ പങ്കിടാം. പഞ്ചായത്ത് കണക്കുകളും പേരില്ലാത്ത ഉപകരണ ഐഡിയും മാത്രം കൈമാറും. പാടത്തിന്റെ പേരും കുറിപ്പുകളും ചിത്രങ്ങളും ഉപകരണത്തിൽ സൂക്ഷിക്കും.')+'</p><div class="actions">'+btn('export',tr('Export summary','സംഗ്രഹം എടുക്കുക'),'down')+btn('report',tr('Import summary','സംഗ്രഹം ചേർക്കുക'),'upload')+'</div></section>';}
let scanner=null,scannerLang='';
function render(){
 player?.pause();window.speechSynthesis?.cancel();document.documentElement.lang=lang==='ml'?'ml':'en-IN';top();
 if(view()==='scan'){
   if(scanner&&scannerLang===lang)return;
   const previous=scanner?.snapshot();scanner?.dispose();scannerLang=lang;
   scanner=mountScanner($('#main'),{tr,icon,resizePhoto,notify,previous,saveNote:()=>actions('scan-note').catch(handleError)});
   return;
 }
 scanner?.dispose();scanner=null;
 $('#main').innerHTML=view()==='overview'?overview():view()==='log'?fieldLog():view()==='photos'?fieldPhotos():regional();
}
function field(label,input,wide=false){return '<label class="field '+(wide?'wide':'')+'">'+label+input+'</label>';}
function form(name,contents,label){return '<form class="formgrid" id="'+name+'">'+contents+'<div class="wide actions"><button class="btn primary" type="submit">'+icon('check')+label+'</button></div></form>';}
function chooseFields(){
 const options=[...fields,sample.field];
 modal(tr('Choose a field','പാടം തിരഞ്ഞെടുക്കുക'),options.map(f=>'<button class="rowcard" data-act="choose" data-id="'+esc(f.id)+'">'+icon('leaf')+'<span><strong>'+fieldName(f)+'</strong><small>'+esc(f.place)+' · '+(f.id===SAMPLE?tr('Sample field','മാതൃകാ പാടം'):esc(f.district))+'</small></span>'+ (f.id===selected?'<span class="end">'+icon('check')+'</span>':'')+'</button>').join('')+btn('newfield',tr('Add my field','എന്റെ പാടം ചേർക്കൂ'),'plus','primary'));
}
function newField(){modal(tr('Add your field','പാടം ചേർക്കൂ'),'<p class="help">'+tr('Use a name you will recognise on your field walks.','പാടം തിരിച്ചറിയാൻ ഒരു പേര് നൽകൂ.')+'</p>'+form('new-field',field(tr('Field name','പാടത്തിന്റെ പേര്'),'<input name="name" required maxlength="70" autocomplete="off">',true)+field(tr('Panchayat','പഞ്ചായത്ത്'),'<input name="place" required maxlength="70" autocomplete="off">')+field(tr('District','ജില്ല'),'<select name="district">'+districts.map(d=>'<option>'+d+'</option>').join('')+'</select>'),tr('Save field','പാടം സൂക്ഷിക്കൂ')));}
const localDate=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
function readingForm(){
 const info=metricInfo();
 const inputs=metricKeys.map(key=>field(info[key][0]+' ('+info[key][1]+')','<input type="number" name="'+key+'" step="0.1" min="'+ranges[key][0]+'" max="'+ranges[key][1]+'" '+(['air','humidity'].includes(key)?'required':'')+'>')).join('');
 modal(tr('Log canopy reading','അളവ് രേഖപ്പെടുത്തൂ'),form('reading-form',field(tr('Date and time','തീയതിയും സമയവും'),'<input type="datetime-local" name="time" value="'+localDate()+'" max="'+localDate()+'" required>',true)+inputs+'<p class="help wide">'+tr('Leaf wetness is the total wet hours in the last 24 hours. Leave unknown wetness or soil temperature blank.','കഴിഞ്ഞ 24 മണിക്കൂറിൽ ഇല നനഞ്ഞിരുന്ന ആകെ സമയം നൽകുക. ഇലനനവോ മണ്ണിലെ താപനിലയോ അറിയില്ലെങ്കിൽ ഒഴിച്ചിടാം.')+'</p>',tr('Save reading','അളവ് സൂക്ഷിക്കൂ')));}
let draftPhoto=null,draftVision=null,photoVersion=0;
function scoutForm(photo=null,analysis=null){draftPhoto=photo;draftVision=analysis;photoVersion++;
 modal(tr('New scouting note','പുതിയ നിരീക്ഷണക്കുറിപ്പ്'),form('scout-form','<fieldset class="wide"><legend>'+tr('What did you see?','എന്താണ് കണ്ടത്?')+'</legend><div class="checks">'+Object.entries(symptomNames()).map(([k,v])=>'<label><input type="checkbox" name="tag" value="'+k+'">'+v+'</label>').join('')+'</div></fieldset>'+field(tr('Photo (optional)','ചിത്രം (ഐച്ഛികം)'),'<input type="file" id="photo-input" accept="image/*">',true)+'<div id="photo-review" class="wide"></div>'+field(tr('Field notes','നിരീക്ഷണങ്ങൾ'),'<textarea name="note" maxlength="600" rows="2"></textarea>',true),tr('Save note','കുറിപ്പ് സൂക്ഷിക്കൂ'))+'<details><summary>'+tr('On-device vision model','ഉപകരണത്തിലെ ചിത്രവിശകലന മോഡൽ')+'</summary><p class="help">'+tr('Load your trained YOLOv8 segmentation model to analyse photos on this device. Manual scouting works immediately.','ചിത്രങ്ങൾ വിലയിരുത്താൻ പരിശീലിപ്പിച്ച YOLOv8 മോഡൽ ചേർക്കുക. നേരിട്ടുള്ള നിരീക്ഷണം ഇപ്പോൾ തന്നെ രേഖപ്പെടുത്താം.')+'</p>'+btn('model',tr('Configure model','മോഡൽ സജ്ജീകരിക്കുക'),'camera')+'</details>');paintPhoto();}
async function resizePhoto(file){if(!file||file.size>16*1024*1024)throw Error('photo');const image=await createImageBitmap(file);try{const scale=Math.min(1,1100/Math.max(image.width,image.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.8);}finally{image.close();}}
function paintPhoto(){const box=$('#photo-review');if(!box)return;box.innerHTML=draftPhoto?'<img class="photo" src="'+(draftVision?.photo||draftPhoto)+'" alt="'+tr('Field observation','പാടത്തിലെ നിരീക്ഷണം')+'"><div class="btnrow">'+btn('analyse',tr('Analyse with my model','മോഡൽ ഉപയോഗിച്ച് പരിശോധിക്കുക'),'camera')+'</div>'+(draftVision?'<p class="help">'+esc(draftVision.text)+'</p>':''):'';}
function detail(r){modal(tr('Scouting note','നിരീക്ഷണക്കുറിപ്പ്'),'<p class="meta">'+esc(when(r.time))+'</p>'+(r.photo?'<img class="photo" src="'+r.photo+'" alt="'+tr('Field photo','പാടത്തിന്റെ ചിത്രം')+'">':'')+'<p>'+esc((r.tags||[]).map(x=>symptomNames()[x]).join(', '))+'</p><p>'+esc(r.note)+'</p>'+(r.vision?'<p class="help">'+esc(r.vision)+'</p>':''));}
function sensorForm(){modal(tr('Import sensor data','സെൻസർ ഡാറ്റ ചേർക്കൂ'),'<p class="help">'+tr('Import a JSON reading or batch from your ESP32 gateway. On a supported browser, you can also receive newline-delimited JSON over USB at 115200 baud.','ESP32 ഗേറ്റ്‌വേയിൽ നിന്നുള്ള JSON അളവുകൾ ചേർക്കുക. പിന്തുണയുള്ള ബ്രൗസറിൽ USB വഴി 115200 baud വേഗത്തിലും സ്വീകരിക്കാം.')+'</p>'+field(tr('Sensor JSON file','സെൻസർ JSON ഫയൽ'),'<input type="file" id="sensor-file" accept=".json,application/json">')+'<div class="btnrow">'+btn('example',tr('Example format','ഉദാഹരണ ഫോർമാറ്റ്'),'down')+('serial' in navigator?btn('serial',tr('Read USB node','USB നോഡ് വായിക്കുക'),'usb'):'')+'</div><p class="help">'+tr('Unknown leaf wetness or soil temperature can be null. Files require a timestamp with a timezone.','അറിയാത്ത ഇലനനവും മണ്ണിലെ താപനിലയും null ആയി നൽകാം. ഫയലിൽ സമയമേഖല സഹിതം സമയം വേണം.')+'</p>');}
async function importSamples(raw,from,fieldId){
 const items=Array.isArray(raw)?raw:[raw];if(!items.length||items.length>5000)throw Error('invalid');
 const records=items.map(o=>{if(!o||typeof o!=='object')throw Error('invalid');const time=o.time??(from==='usb'?new Date().toISOString():'');
 if(typeof time!=='string'||!/(Z|[+-]\d\d:\d\d)$/i.test(time))throw Error('time');
 const data=validateReading({...o,time});return {...data,id:'sensor:'+fieldId+':'+data.time,field:fieldId,type:'reading',source:from};});
 await mutate('rows',records);return new Set(records.map(r=>r.id)).size;
}
let stopSerial=null;
async function serial(){
 const target=selected;let port,reader,timeout,closed=false;
 try{port=await navigator.serial.requestPort();await port.open({baudRate:115200});const writer=port.writable.getWriter();try{await writer.write(new TextEncoder().encode('READ\n'));}finally{writer.releaseLock();}reader=port.readable.getReader();const stop=()=>{closed=true;reader.cancel().catch(()=>{});};stopSerial=stop;
 feedback(tr('Waiting for a reading. Press the node’s reset button if needed.','അളവിനായി കാത്തിരിക്കുന്നു. ആവശ്യമെങ്കിൽ നോഡിന്റെ റീസെറ്റ് ബട്ടൺ അമർത്തുക.'));
 timeout=setTimeout(stop,25000);let buf='';const decoder=new TextDecoder();
 while(!closed){const {value,done}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});if(buf.length>65536)throw Error('serial');
 let cut;while((cut=buf.indexOf('\n'))>=0){const line=buf.slice(0,cut).trim();buf=buf.slice(cut+1);if(!line.startsWith('{'))continue;await importSamples(JSON.parse(line),'usb',target);render();dialog.close();notify(tr('Sensor reading saved.','സെൻസർ അളവ് സൂക്ഷിച്ചു.'));return;}}
 if(dialog.open)feedback(tr('No complete reading received. Check the node and try again.','അളവ് ലഭിച്ചില്ല. നോഡ് പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കൂ.'));
 }finally{clearTimeout(timeout);stopSerial=null;if(reader){await reader.cancel().catch(()=>{});reader.releaseLock();}if(port?.readable)await port.close().catch(()=>{});}}
let player=null;
function speak(){
 if(player&&!player.paused){player.pause();player=null;return;}
 const k=risk(climate()[0]);const msg=({routine:'പതിവ് നിരീക്ഷണം തുടരുക. അടുത്ത സന്ദർശനത്തിൽ അളവുകൾ രേഖപ്പെടുത്തുക.',watch:'അടുത്ത സന്ദർശനത്തിൽ ഇലകൾ പരിശോധിക്കുക. ഇലകളിൽ അസാധാരണ പാടങ്ങളുണ്ടോ എന്ന് നോക്കുക.',inspect:'ഇന്ന് പാടം പരിശോധിക്കുക. ഇലകളിലെ അസാധാരണ പാടങ്ങളുടെ ചിത്രം എടുത്ത് കൃഷിഭവനിൽ കാണിക്കുക.',unknown:'പാടത്തിലെ അളവുകൾ ചേർക്കുക. കഴിഞ്ഞ ഇരുപത്തിനാല് മണിക്കൂറിലെ ഇലനനവും രേഖപ്പെടുത്തുക.'})[k];
 const speech=window.speechSynthesis;const voice=speech?.getVoices().find(v=>/^ml(?:-|_|$)/i.test(v.lang)&&v.localService);
 if(!voice){player=new Audio('./assets/audio/'+k+'.mp3');player.play().catch(()=>modal(tr('Malayalam advisory','മലയാളം നിർദേശം'),'<p lang="ml">'+msg+'</p>'));return;}
 speech.cancel();const u=new SpeechSynthesisUtterance(msg);u.lang='ml-IN';u.voice=voice;u.rate=.9;u.onerror=()=>feedback(msg);speech.speak(u);
}
async function actions(a,b){
 if(a==='close'){dialog.close();return;}
 if(a==='language'){lang=lang==='en'?'ml':'en';await save('prefs',[{id:'lang',value:lang}]);render();return;}
 if(a==='fields'){pending='';chooseFields();return;}
 if(a==='newfield'){newField();return;}
 if(a==='choose'){selected=b.dataset.id;await save('prefs',[{id:'selected',value:selected}]);logLimit=30;dialog.close();render();if(pending&&!isSample()){const next=pending;pending='';await actions(next,b);}return;}
 if(['reading','scout','sensor','scan-note'].includes(a)&&isSample()){pending=a;if(fields.length)chooseFields();else newField();return;}
 if(a==='reading')readingForm();
 if(a==='scout')scoutForm();
 if(a==='scan-note'){const snap=scanner?.snapshot();if(snap?.photo)scoutForm(snap.photo,snap.analysis);}
 if(a==='sensor')sensorForm();
 if(a==='range'){hours=Number(b.dataset.n);render();}
 if(a==='filter'){filter=b.dataset.key;logLimit=30;render();}
 if(a==='more'){logLimit+=30;render();}
 if(a==='detail'){const r=rows.find(x=>x.id===b.dataset.id);if(r)detail(r);}
 if(a==='speak')speak();
 if(a==='serial')await serial();
 if(a==='example')download('skido-reading-example.json',{time:new Date().toISOString(),air:27.4,humidity:87,wet:7.5,soil:25.2});
 if(a==='model'){modelSetup({tr,feedback,notify,root:$('#inside')});}
 if(a==='analyse'){if(!draftPhoto)return;const v=photoVersion;feedback(tr('Analysing locally…','ചിത്രം പരിശോധിക്കുന്നു…'));const result=await runVision(draftPhoto,tr);if(v===photoVersion&&$('#photo-review')){draftVision=result;paintPhoto();feedback('');}}
 if(a==='export'){if(!fields.length){feedback(tr('Add your first field before exporting a summary.','സംഗ്രഹം എടുക്കാൻ ആദ്യ പാടം ചേർക്കൂ.'));return;}
 download('skido-panchayat-summary.json',{kind:'skido-region-v1',id:device,time:new Date().toISOString(),groups:summarize(fields,rows)});}
 if(a==='report'){modal(tr('Import regional summary','പ്രാദേശിക സംഗ്രഹം ചേർക്കുക'),field(tr('Summary JSON file','സംഗ്രഹ JSON ഫയൽ'),'<input type="file" id="report-file" accept=".json,application/json">'));}
}
function handleError(e){if(e?.name==='NotFoundError'||e?.name==='AbortError')return;
 const msg=e?.userMessage|| (e?.name==='QuotaExceededError'?tr('Device storage is full. Free up space and retry.','ഉപകരണത്തിൽ ഒഴിവിടം വേണം. ഇടം ഉണ്ടാക്കി വീണ്ടും ശ്രമിക്കൂ.'):tr('Could not save or read this entry. Check the file, values and timestamp, then try again.','രേഖ വായിക്കാനോ സൂക്ഷിക്കാനോ കഴിഞ്ഞില്ല. ഫയലും അളവുകളും സമയവും പരിശോധിക്കുക.'));feedback(msg);}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||!ready)return;b.disabled=true;try{await actions(b.dataset.act,b);}catch(err){handleError(err);}finally{b.disabled=false;}});
document.addEventListener('submit',async e=>{const f=e.target;if(!['new-field','reading-form','scout-form'].includes(f.id))return;e.preventDefault();const d=new FormData(f),submit=f.querySelector('[type=submit]');submit.disabled=true;
 try{
 if(f.id==='new-field'){const name=clean(d.get('name')),place=clean(d.get('place'));if(!name||!place)throw Error('blank');const fid=id();await mutate('fields',[{id:fid,name,place,district:d.get('district')}]);selected=fid;await save('prefs',[{id:'selected',value:fid}]);dialog.close();render();notify(tr('Field added.','പാടം ചേർത്തു.'));const next=pending;pending='';if(next)await actions(next,submit);return;}
 if(isSample())throw Error('field');
 if(f.id==='reading-form'){const rec=validateReading({time:d.get('time'),...Object.fromEntries(metricKeys.map(k=>[k,d.get(k)===''?null:Number(d.get(k))]))});await mutate('rows',[{...rec,id:id(),field:selected,type:'reading',source:'manual'}]);}
 if(f.id==='scout-form'){const tags=d.getAll('tag'),note=clean(d.get('note'),600);
 if(!tags.length&&!note&&!draftPhoto){feedback(tr('Add a symptom, photo or note before saving.','സൂക്ഷിക്കാൻ ലക്ഷണമോ ചിത്രമോ കുറിപ്പോ ചേർക്കൂ.'));return;}
 if(tags.includes('none')&&tags.length>1){feedback(tr('Choose either visible symptoms or “No visible symptoms”.','ലക്ഷണങ്ങൾ അല്ലെങ്കിൽ “ലക്ഷണങ്ങൾ കണ്ടില്ല” തിരഞ്ഞെടുക്കൂ.'));return;}
 await mutate('rows',[{id:id(),field:selected,type:'scout',time:new Date().toISOString(),tags,note,photo:draftVision?.photo||draftPhoto,vision:draftVision?.text||null}]);}
 dialog.close();if(f.id==='scout-form'&&view()==='scan')location.hash='log';render();notify(tr('Saved to your field log.','പാടരേഖയിൽ സൂക്ഷിച്ചു.'));
 }catch(err){handleError(err);}finally{submit.disabled=false;}});
document.addEventListener('change',async e=>{const el=e.target;try{
 if(el.id==='metric'){metric=el.value;render();return;}
 if(el.id==='district'){district=el.value;render();return;}
 if(el.id==='photo-input'){const version=++photoVersion;draftPhoto=null;draftVision=null;paintPhoto();const submit=$('#scout-form [type=submit]');submit.disabled=true;try{const image=el.files[0]?await resizePhoto(el.files[0]):null;if(version===photoVersion){draftPhoto=image;paintPhoto();feedback('');}}finally{if(version===photoVersion)submit.disabled=false;}return;}
 if(!['report-file','sensor-file'].includes(el.id))return;const file=el.files[0];if(!file)return;const target=selected;
 if(file.size>2e6)throw Error('file');const raw=JSON.parse(await file.text());
 if(el.id==='sensor-file'){const n=await importSamples(raw,'file',target);notify(tr('Sensor records imported','സെൻസർ രേഖകൾ ചേർത്തു')+' · '+n);}
 else {const report=validateReport(raw);if(report.id===device||reports.some(r=>r.id===report.id&&r.time>=report.time)){feedback(tr('This summary is already on this device, or a newer one exists.','ഈ സംഗ്രഹമോ പുതിയ പതിപ്പോ ഇവിടെ ഉണ്ട്.'));return;}
 if(Date.now()-Date.parse(report.time)>86400000){feedback(tr('This summary is older than 24 hours. Request a fresh export.','ഈ സംഗ്രഹത്തിന് 24 മണിക്കൂറിൽ കൂടുതൽ പഴക്കമുണ്ട്. പുതിയ സംഗ്രഹം ചേർക്കൂ.'));return;}
 await mutate('reports',[report]);notify(tr('Regional summary imported.','പ്രാദേശിക സംഗ്രഹം ചേർത്തു.'));}
 dialog.close();render();
 }catch(err){handleError(err);}finally{if(['sensor-file','report-file'].includes(el.id))el.value='';}});
dialog.addEventListener('close',()=>{if(!dialog.open){photoVersion++;stopSerial?.();}});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();if(ready){render();window.scrollTo(0,0);}});
async function boot(){
 try{await refresh();device=await deviceId();selected=prefs.find(x=>x.id==='selected')?.value||SAMPLE;if(!fields.some(f=>f.id===selected))selected=SAMPLE;
 lang=prefs.find(x=>x.id==='lang')?.value==='ml'?'ml':'en';ready=true;
 if('BroadcastChannel'in window){channel=new BroadcastChannel('skido-field-v1');channel.onmessage=()=>{queue=queue.then(refresh).then(render).catch(handleError);};}
 }catch{storageFailure=true;ready=true;notify('Device storage is unavailable. Field entries cannot be saved here.');}
 render();window.speechSynthesis?.getVoices();
 if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;cacheReady=true;top();}catch{/* The online field notebook remains usable. */}}
}
boot();
