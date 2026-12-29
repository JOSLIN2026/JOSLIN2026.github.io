// Replay never posts to the station, writes a sensor archive or sends notifications.
import { makeSnapshot, isLowVpd, consecutive } from './readings.js';

export function isSimulation(raw) {
  const text = raw.trim();
  if (text[0] === '[') return false;
  const lines = text.split(/\r?\n/);
  const fields = lines.shift().split(',');
  const i = fields.indexOf('skido_simulation');
  if (i < 0) return false;
  if (i !== fields.lastIndexOf('skido_simulation') ||
      lines.some(line => line && line.split(',')[i] !== '1')) throw Error('Mixed sources');
  return true;
}

export function timeline(data) {
  const rows = makeSnapshot(data).rows;
  const events = [];
  let first = -1, minutes = 0;
  rows.forEach((r,i) => {
    if (!isLowVpd(r)) first = -1;
    else if (first < 0 || !consecutive(r.ts - rows[i-1].ts)) first = i;
    const elapsed = first < 0 ? 0 : Math.floor((r.ts - rows[first].ts)/60);
    if (elapsed >= 180 && minutes < 180) events.push(i);
    minutes = elapsed;
  });
  return {data, rows, events, cursor:rows.length - 1};
}

const zone = {timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
const clock = ms => new Date(ms).toLocaleString('en-GB',{...zone, year:'numeric', second:'2-digit'});
export function controls(replay,tr,jump) {
  const {rows,events,cursor}=replay;
  const a = makeSnapshot(replay.data.slice(0,cursor+1)).advice[0];
  const box = document.createElement('section');
  box.className='box sim-week';
  const title=tr('Simulation','പരീക്ഷണം');
  const message=a.state==='inspect' ? tr('Inspect tiller bases','നെൽച്ചുവടുകൾ പരിശോധിക്കൂ') :
    a.state==='waiting'?tr('Waiting for data','അളവുകൾ ലഭ്യമല്ല'):tr('Monitor','നിരീക്ഷിക്കുക');
  box.innerHTML='<h2></h2><p class="sub"></p><label><span></span><select id="moment"></select></label><p class="sim-reading" role="status"></p><p class="help"></p><a class="more" href="#scan"></a>';
  box.querySelector('h2').textContent=title+' · '+events.length+tr(' scouting prompts',' പരിശോധനാ സൂചനകൾ');
  box.querySelector('.sub').textContent=rows.length.toLocaleString('en-IN')+tr(' test readings. No live alerts or database writes.',' പരീക്ഷണ അളവുകൾ. തത്സമയ അറിയിപ്പോ ഡാറ്റ സംഭരണമോ ഇല്ല.');
  box.querySelector('span').textContent=tr('Replay point (IST)','സമയം (IST)');
  const select=box.querySelector('select');
  const choices=new Map([[0,tr('Start','തുടക്കം')]]);
  events.forEach(i=>{
    choices.set(i-1,tr('Before','മുമ്പ്'));
    choices.set(i,tr('Prompt','സൂചന'));
    let j=i+1;
    while(j<rows.length && isLowVpd(rows[j]) && consecutive(rows[j].ts-rows[j-1].ts)) j++;
    if(j<rows.length) choices.set(j,tr('Reset','വീണ്ടും തുടങ്ങുക'));
  });
  if (!choices.has(rows.length-1)) choices.set(rows.length-1,tr('End','അവസാനം'));
  [...choices].sort(([a],[b])=>a-b).forEach(([i,label])=>{
    select.add(new Option(new Date(rows[i].ts*1000).toLocaleString('en-GB',zone)+' · '+label,String(i),false,i===cursor));
  });
  select.onchange=()=>jump(+select.value);
  box.querySelector('.sim-reading').textContent=message+' · '+a.minutes+tr(' min',' മിനിറ്റ്')+' · '+(rows[cursor].vpd?.toFixed(4)??'—')+' kPa';
  box.querySelector('.help').textContent=tr('Pilot rule for brown planthopper checks. VPD ≤ 0.60 kPa, humidity ≥ 80%, air 22–34 °C for 180 continuous minutes.','തവിട്ട് മുഞ്ഞ പരിശോധന. VPD ≤ 0.60 kPa, ഈർപ്പം ≥ 80%, ചൂട് 22–34 °C. തുടർച്ചയായി 180 മിനിറ്റ് വേണം.');
  box.querySelector('a').textContent=tr('Match a photo to this file','ഫോട്ടോയുടെ സമയം പരിശോധിക്കൂ');
  return box;
}

// Read JPEG EXIF DateTimeOriginal + its UTC offset only. Do not guess based on upload time.
export async function shotTime(file) {
  try {
    const b = new DataView(await file.slice(0,524288).arrayBuffer());
    if(b.getUint16(0)!==0xffd8)return null;
    for(let i=2; i+10 < b.byteLength && b.getUint8(i)===255;){
      const tag=b.getUint8(i+1), n=b.getUint16(i+2), end=i+2+n;
      if(n<2 || end>b.byteLength || tag===218 || tag===217) break;
      if(tag===225 && b.getUint32(i+4)===0x45786966 && b.getUint16(i+8)===0){
        const d=new DataView(b.buffer,i+10,end-i-10), le=d.getUint16(0)===0x4949;
        const u=p=>d.getUint16(p,le), l=p=>d.getUint32(p,le);
        if((!le && u(0)!==0x4d4d)||u(2)!==42)return null;
        function read(base,key) {
          const count=u(base);
          if(count>1024)return null;
          for(let j=0;j<count;j++){
            const p=base+2+j*12;
            if(u(p)!==key)continue;
            if(key===34665)return u(p+2)===4?l(p+8):null;
            const len=l(p+4);
            if(u(p+2)!==2 || len>64 || !len)return null;
            let s='', q=len<=4?p+8:l(p+8);
            for(let k=0;k<len && d.getUint8(q+k);k++)s+=String.fromCharCode(d.getUint8(q+k));
            return s.trim();
          }
          return null;
        }
        const sub=read(l(4),34665);
        if(!sub)return null;
        const t=read(sub,36867), o=read(sub,36881), f=read(sub,37521)||'0';
        if(!/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(t) || !/^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(o))return null;
        const iso=t.slice(0,10).replaceAll(':','-')+'T'+t.slice(11);
        const time=Date.parse(iso+'Z');
        if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,19)!==iso)return null;
        const value=Date.parse(iso+'.'+(/^\d+$/.test(f)?f:'0').padEnd(3,'0').slice(0,3)+o);
        return Number.isFinite(value)?value:null;
      }
      i=end;
    }
  }catch{}
  return null;
}

export function closest(rows,ms) {
  if(!rows?.length || !Number.isFinite(ms))return null;
  const r = rows.reduce((a,b)=>Math.abs(a.ts*1000-ms)<=Math.abs(b.ts*1000-ms)?a:b);
  const delta=r.ts*1000-ms;
  return Math.abs(delta)<=30000 ? {row:r,delta}:null;
}
export function describeTime(rows,ms,simulation,tr) {
  const label=simulation?tr('Simulation','പരീക്ഷണം'):tr('Saved readings','സൂക്ഷിച്ച അളവുകൾ');
  if(!Number.isFinite(ms))return label+' · '+tr('Use the original JPEG with capture time and UTC offset to link a reading.','സമയവും സമയമേഖലയും അടങ്ങിയ യഥാർത്ഥ JPEG വേണം.');
  const p=closest(rows,ms);
  const fraction=ms%1000?'.'+String(ms%1000).padStart(3,'0').replace(/0+$/,''):'';
  const time=label+' · '+tr('Photo','ഫോട്ടോ')+' '+clock(ms)+fraction+' IST';
  if(!p)return time+'\n'+tr('No reading within 30 seconds.','30 സെക്കൻഡിനുള്ളിൽ അളവില്ല.');
  const {row:r,delta}=p;
  const gap=(delta>0?'+':'')+(delta/1000)+' s';
  return time+'\n'+tr('Nearest','ഏറ്റവും അടുത്തത്')+' '+clock(r.ts*1000)+' IST ('+gap+')\n'+
    (r.air==null ? tr('Air data missing','അളവ് ലഭ്യമല്ല') : r.air+' °C · '+r.rh+'% RH · VPD '+r.vpd.toFixed(4)+' kPa');
}
