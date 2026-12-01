// Field records and region reports use separate stores. The demo is never persisted.
export const metricKeys = ['air','humidity','wet','soil'];
export const ranges = {air:[-10,65],humidity:[0,100],wet:[0,24],soil:[-10,65]};
export const districts = ['Thrissur','Palakkad','Kottayam'];
export const levels = ['routine','watch','inspect','unknown'];
const HOUR = 3600000;
export const SAMPLE = 'sample';
const demoField = {id:SAMPLE,name:'Tholur paddy field',district:'Thrissur',place:'Tholur'};
export const id = () => crypto.randomUUID();
export function clean(s,max=70) { return typeof s==='string' ? s.trim().slice(0,max) : ''; }
export function validateReading(raw) {
  const time = Date.parse(raw.time);
  if(!Number.isFinite(time) || time > Date.now()+60000) throw Error('time');
  const r = {time:new Date(time).toISOString()};
  for(const key of metricKeys){
    const value = raw[key];
    if(value === null && (key==='wet'||key==='soil')){ r[key]=null; continue; }
    if(typeof value!=='number'||!Number.isFinite(value)||value<ranges[key][0]||value>ranges[key][1]) throw Error(key);
    r[key]=Math.round(value*10)/10;
  }
  return r;
}
export function risk(row,now=Date.now()) {
  if(!row || now-Date.parse(row.time)>24*HOUR || row.wet===null) return 'unknown';
  if(row.humidity>=90 && row.wet>=10) return 'inspect';
  if(row.humidity>=85 || row.wet>=6) return 'watch';
  return 'routine';
}
export function demo(){
  const end = Math.floor(Date.now()/HOUR)*HOUR;
  const rows = Array.from({length:49},(_,i)=>{
    const phase=i*Math.PI/6;
    return {id:'sample-'+i,field:SAMPLE,type:'reading',source:'sample',time:new Date(end-(48-i)*3*HOUR).toISOString(),
      air:+(27.4+2.7*Math.sin(phase)).toFixed(1),humidity:Math.round(87-7*Math.sin(phase)+2*Math.sin(3*phase)),
      wet:+(7.5+1.5*Math.sin(phase)).toFixed(1),soil:+(25.2+1.4*Math.sin(phase)).toFixed(1)};
  });
  return {field:demoField,rows};
}
const db = new Promise((resolve,reject)=>{
  const op = indexedDB.open('skido-trap-fieldbook-v1',1);
  op.onupgradeneeded=()=>{for(const s of ['fields','rows','reports','prefs'])op.result.createObjectStore(s,{keyPath:'id'});};
  op.onsuccess=()=>resolve(op.result); op.onerror=()=>reject(op.error);
});
export async function readAll(store){
  const d=await db;
  return new Promise((resolve,reject)=>{const r=d.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
}
export async function save(store,items){
  const d=await db;
  return new Promise((resolve,reject)=>{const tx=d.transaction(store,'readwrite');const s=tx.objectStore(store);for(const item of items)s.put(item);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('storage'));});
}
export async function deviceId(){
  const d=await db;
  return new Promise((resolve,reject)=>{const tx=d.transaction('prefs','readwrite'),s=tx.objectStore('prefs');let key;
    const req=s.get('device');req.onsuccess=()=>{key=req.result?.value||id();if(!req.result)s.put({id:'device',value:key});};
    tx.oncomplete=()=>resolve(key);tx.onerror=tx.onabort=()=>reject(tx.error);});
}
export function summarize(fields,rows){
  const latest=new Map(),groups=new Map();
  for(const r of rows){if(r.type==='reading' && (!latest.has(r.field)||r.time>latest.get(r.field).time))latest.set(r.field,r);}
  for(const f of fields){
    const key=f.district+'|'+f.place.toLowerCase();
    const g=groups.get(key)||{district:f.district,place:f.place,routine:0,watch:0,inspect:0,unknown:0};
    g[risk(latest.get(f.id))]++; groups.set(key,g);
  }
  return [...groups.values()];
}
export function validateReport(o){
  if(o?.kind!=='skido-region-v1'||!/^[-a-f0-9]{36}$/i.test(o.id)||!Number.isFinite(Date.parse(o.time))||Date.parse(o.time)>Date.now()+60000||!Array.isArray(o.groups)||o.groups.length>500)throw Error('report');
  const groups=o.groups.map(g=>{
    if(!districts.includes(g.district)||!clean(g.place)||levels.some(k=>!Number.isInteger(g[k])||g[k]<0||g[k]>100000))throw Error('report');
    return {district:g.district,place:clean(g.place),...Object.fromEntries(levels.map(k=>[k,g[k]]))};
  });
  return {kind:o.kind,id:o.id,time:new Date(o.time).toISOString(),groups};
}
export function mergeGroups(groups){
  const merged=new Map();
  for(const g of groups){const key=g.district+'|'+g.place.toLowerCase();
    const a=merged.get(key)||{district:g.district,place:g.place,routine:0,watch:0,inspect:0,unknown:0};
    for(const k of levels)a[k]+=g[k]; merged.set(key,a);}
  return [...merged.values()].sort((a,b)=>a.district.localeCompare(b.district)||a.place.localeCompare(b.place));
}
