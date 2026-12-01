// Runs a user-supplied NHWC TensorFlow.js YOLOv8 segmentation graph locally.
import {readAll,save,id} from './data.js';
let runtimePromise;
function runtime(){
 if(!runtimePromise)runtimePromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./vendor/tf.min.js';script.onload=()=>resolve(window.tf);script.onerror=()=>{runtimePromise=null;reject(Error('runtime'));};document.head.append(script);});
 return runtimePromise;
}
function userError(message){return Object.assign(Error(message),{userMessage:message});}
export function modelSetup({tr,feedback,notify,root}){
 const area=root.querySelector('details');area.open=true;
 if(area.querySelector('[data-configure]'))return;
 const block=document.createElement('div');block.dataset.configure='true';block.className='formgrid';
 const field=(label,el)=>{const l=document.createElement('label');l.className='field wide';l.append(label,el);block.append(l);};
 const files=document.createElement('input');files.type='file';files.multiple=true;files.accept='.json,.bin';field(tr('Select model.json and all weight shards together','model.json ഉം എല്ലാ .bin ഫയലുകളും തിരഞ്ഞെടുക്കൂ'),files);
 const names=document.createElement('input');names.placeholder='Rice blast, Stem borer';field(tr('Class names in training order, comma-separated','പരിശീലന ക്രമത്തിൽ കോമയിട്ട് ക്ലാസ് പേരുകൾ'),names);
 const coords=document.createElement('select');for(const [value,label] of [['normalized',tr('Normalised (0–1)','നോർമലൈസ് ചെയ്തത് (0–1)')],['pixels',tr('Input pixels','പിക്‌സൽ')]]){coords.add(new Option(label,value));}
 field(tr('Box coordinate format','ബോക്സ് കോഓർഡിനേറ്റുകൾ'),coords);
 const install=document.createElement('button');install.className='btn primary wide';install.type='button';install.textContent=tr('Install model on this device','ഈ ഉപകരണത്തിൽ മോഡൽ സൂക്ഷിക്കൂ');block.append(install);area.append(block);
 install.onclick=async()=>{let model,staged,old,persisted=false;install.disabled=true;
 try{const all=[...files.files],json=all.filter(f=>f.name==='model.json'),bins=all.filter(f=>f.name.endsWith('.bin')),labels=names.value.split(',').map(s=>s.trim()).filter(Boolean);
 if(json.length!==1||!bins.length||!labels.length||labels.length>100||all.reduce((s,f)=>s+f.size,0)>80e6)throw Error('files');
 const tf=await runtime();await tf.ready();model=await tf.loadGraphModel(tf.io.browserFiles([json[0],...bins]));
 const shape=model.inputs[0]?.shape;if(model.inputs.length!==1||shape?.length!==4||shape[3]!==3||shape[1]!==shape[2]||shape[1]<32||shape[1]>1024)throw Error('shape');
 // Verify both output tensors before replacing any previously installed model.
 const input=tf.zeros([1,shape[1],shape[2],3]);let outputs;
 try{outputs=await model.executeAsync(input);tensorLayout(outputs,labels.length);}finally{input.dispose();if(outputs)tf.dispose(outputs);}
 old=(await readAll('prefs')).find(x=>x.id==='model');staged='indexeddb://skido-vision-'+id();await model.save(staged);
 await save('prefs',[{id:'model',path:staged,labels,size:shape[1],coords:coords.value}]);persisted=true;
 if(old?.path)await tf.io.removeModel(old.path).catch(()=>{});feedback('');notify(tr('Vision model installed.','മോഡൽ സജ്ജമാണ്.'));install.textContent=tr('Model installed','മോഡൽ സജ്ജമാണ്');area.open=false;
 }catch{if(staged&&!persisted)await window.tf?.io.removeModel(staged).catch(()=>{});feedback(tr('Model installation failed. Check the graph, weight shards, input shape and class order.','മോഡൽ ചേർക്കാനായില്ല. ഫയലുകളും ഇൻപുട്ട് രൂപവും ക്ലാസ് ക്രമവും പരിശോധിക്കുക.'));}
 finally{model?.dispose();install.disabled=false;}};
}
function tensorLayout(outputs,n){
 const list=Array.isArray(outputs)?outputs:[outputs],head=list.find(t=>t.shape.length===3&&t.shape[0]===1),proto=list.find(t=>t.shape.length===4&&t.shape[0]===1);
 if(!head||!proto)throw Error('outputs');
 const mask=proto.shape[3],c=4+n+mask;
 if(mask<1||mask>128||head.shape[1]!==c||proto.shape[1]<2||proto.shape[2]<2)throw Error('layout');
 return {head,proto,mask,anchors:head.shape[2]};
}
const overlap=(a,b)=>{const w=Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l)),h=Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));return w*h/((a.r-a.l)*(a.b-a.t)+(b.r-b.l)*(b.b-b.t)-w*h||1);};
export function candidates(values,anchors,labels,mask,unit){
 const out=[];for(let i=0;i<anchors;i++){let cls=0,score=-Infinity;for(let c=0;c<labels;c++){const v=values[(4+c)*anchors+i];if(v>score){cls=c;score=v;}}
 if(!Number.isFinite(score)||score<.4||score>1)continue;
 const [x,y,w,h]=[0,1,2,3].map(j=>values[j*anchors+i]/unit);if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
 const l=Math.max(0,x-w/2),r=Math.min(1,x+w/2),t=Math.max(0,y-h/2),b=Math.min(1,y+h/2);if(r<=l||b<=t)continue;
 const coeff=Array.from({length:mask},(_,j)=>values[(4+labels+j)*anchors+i]);out.push({l,r,t,b,cls,score,coeff});}
 out.sort((a,b)=>b.score-a.score);const kept=[];
 for(const a of out){if(!kept.some(b=>b.cls===a.cls&&overlap(a,b)>.45))kept.push(a);if(kept.length===30)break;}return kept;
}
export async function runVision(photo,tr){
 const config=(await readAll('prefs')).find(x=>x.id==='model');if(!config)throw userError(tr('Open “On-device vision model” below and install your trained model first.','താഴെയുള്ള മോഡൽ ക്രമീകരണം തുറന്ന് പരിശീലിപ്പിച്ച മോഡൽ ചേർക്കുക.'));
 let input,model,outputs;
 try{const tf=await runtime();await tf.ready();model=await tf.loadGraphModel(config.path);
 const img=new Image();img.src=photo;await img.decode();const size=config.size,scale=Math.min(size/img.width,size/img.height),w=Math.round(img.width*scale),h=Math.round(img.height*scale),dx=Math.floor((size-w)/2),dy=Math.floor((size-h)/2);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#727272';ctx.fillRect(0,0,size,size);ctx.drawImage(img,dx,dy,w,h);
 input=tf.tidy(()=>tf.browser.fromPixels(canvas).toFloat().div(255).expandDims(0));outputs=await model.executeAsync(input);
 const {head,proto,mask,anchors}=tensorLayout(outputs,config.labels.length),preds=candidates(await head.data(),anchors,config.labels.length,mask,config.coords==='pixels'?size:1);
 const pdata=await proto.data(),[,ph,pw]=proto.shape,colors=[[217,81,55],[226,174,34],[68,157,179],[148,91,173]];
 const overlay=document.createElement('canvas');overlay.width=pw;overlay.height=ph;const octx=overlay.getContext('2d'),pixels=octx.createImageData(pw,ph);
 for(const p of [...preds].reverse()){const rgb=colors[p.cls%colors.length];
 for(let y=Math.max(0,Math.floor(p.t*ph));y<Math.min(ph,Math.ceil(p.b*ph));y++)for(let x=Math.max(0,Math.floor(p.l*pw));x<Math.min(pw,Math.ceil(p.r*pw));x++){
 const index=y*pw+x;let logit=0;for(let j=0;j<mask;j++)logit+=p.coeff[j]*pdata[index*mask+j];if(logit>0)pixels.data.set([...rgb,145],index*4);}}
 octx.putImageData(pixels,0,0);
 const result=document.createElement('canvas');result.width=img.width;result.height=img.height;const draw=result.getContext('2d');draw.drawImage(img,0,0);draw.drawImage(overlay,dx*pw/size,dy*ph/size,w*pw/size,h*ph/size,0,0,img.width,img.height);
 const labels=preds.map(p=>config.labels[p.cls]+' '+Math.round(p.score*100)+'%');
 return {photo:result.toDataURL('image/jpeg',.82),text:labels.length?tr('Model suggestions','മോഡൽ സൂചനകൾ')+' · '+labels.join(', '):tr('No detections above the model threshold. Continue visual scouting.','പരിധിക്ക് മുകളിൽ മോഡൽ സൂചനകളില്ല. നേരിട്ടുള്ള നിരീക്ഷണം തുടരുക.')};
 }catch(err){throw userError(tr('This model could not analyse the photo. Check the export format and available device memory.','ചിത്രം വിലയിരുത്താനായില്ല. മോഡൽ ഫോർമാറ്റും ലഭ്യമായ മെമ്മറിയും പരിശോധിക്കുക.'));}
 finally{input?.dispose();if(outputs)window.tf.dispose(outputs);model?.dispose();}
}
