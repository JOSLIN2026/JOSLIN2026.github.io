import {readAll} from './data.js';
import {modelSetup,runVision} from './vision.js';

export function mountScanner(root,{tr,icon,resizePhoto,notify,saveNote,previous}){
  root.innerHTML=`
    <section class="pagehead"><h1>${tr('Scan crop','വിള സ്കാൻ ചെയ്യൂ')}</h1>
      <p class="sub">${tr('Frame one leaf or stem in good light, or choose a photo from this device.','നല്ല വെളിച്ചത്തിൽ ഒരു ഇലയോ തണ്ടോ ചിത്രമെടുക്കൂ. ഉപകരണത്തിലെ ചിത്രവും തിരഞ്ഞെടുക്കാം.')}</p></section>
    <div class="scan-layout"><section class="box">
      <div class="scan-frame">
        <span data-id="placeholder">${icon('camera')}</span>
        <video hidden playsinline muted data-id="feed" aria-label="${tr('Camera preview','ക്യാമറ ദൃശ്യം')}"></video>
        <img hidden data-id="photo" alt="${tr('Selected crop photo','തിരഞ്ഞെടുത്ത വിളയുടെ ചിത്രം')}">
      </div>
      <div class="btnrow">
        <button type="button" class="btn primary" data-id="open">${icon('camera')}${tr('Open camera','ക്യാമറ തുറക്കൂ')}</button>
        <button type="button" class="btn primary" hidden data-id="capture">${icon('camera')}${tr('Take photo','ചിത്രമെടുക്കൂ')}</button>
        <button type="button" class="btn" hidden data-id="stop">${tr('Close camera','ക്യാമറ അടയ്ക്കൂ')}</button>
        <button type="button" class="btn" data-id="pick">${tr('Choose photo','ചിത്രം തിരഞ്ഞെടുക്കൂ')}</button>
        <button type="button" class="btn" data-id="sample">${tr('Try a field photo','മാതൃകാ ചിത്രം പരിശോധിക്കൂ')}</button>
        <input type="file" data-id="file" accept="image/*" hidden>
      </div>
      <button type="button" class="btn" data-id="compare" hidden></button>
      <p class="help" data-id="cameraMessage" role="status"></p>
    </section>
    <section class="box"><h2>${tr('Photo analysis','ചിത്രവിശകലനം')}</h2>
      <p data-id="modelState" class="help"></p>
      <p data-id="result" role="status"></p>
      <div class="btnrow">
        <button type="button" data-id="analyse" class="btn primary" hidden>${tr('Analyse photo','ചിത്രം പരിശോധിക്കൂ')}</button>
        <button type="button" data-id="save" class="btn" hidden>${icon('log')}${tr('Add to field log','പാടരേഖയിൽ ചേർക്കൂ')}</button>
      </div>
      <details><summary>${tr('Optional trained model','പരിശീലിപ്പിച്ച മോഡൽ (ഐച്ഛികം)')}</summary>
        <button type="button" class="btn" data-id="configure">${tr('Configure model','മോഡൽ സജ്ജീകരിക്കുക')}</button>
      </details>
    </section></div>`;
  const el=name=>root.querySelector('[data-id="'+name+'"]');
  const feed=el('feed'), preview=el('photo'), status=el('cameraMessage'), result=el('result');
  let photo=previous?.photo||null, analysis=previous?.analysis||null, stream=null;
  let active=true,generation=0,hasModel=false,busy=false,showOriginal=false;
  function draw(){
    el('placeholder').hidden=!!(photo||stream);
    preview.hidden=!photo||!!stream;
    if(photo)preview.src=showOriginal?photo:(analysis?.photo||photo);
    el('compare').hidden=!analysis?.count||!!stream||busy;
    el('compare').textContent=showOriginal?tr('Show marks','പാടുകൾ കാണൂ'):tr('Show original','യഥാർത്ഥ ചിത്രം കാണൂ');
    feed.hidden=!stream;
    el('open').hidden=!!stream;
    el('capture').hidden=el('stop').hidden=!stream;
    el('capture').disabled=!feed.videoWidth;
    el('analyse').hidden=!photo||!!stream;
    el('analyse').disabled=busy;
    el('save').hidden=!photo||!!stream;
    el('save').disabled=busy;
    result.textContent=busy?tr('Analysing on this device…','ഈ ഉപകരണത്തിൽ ചിത്രം പരിശോധിക്കുന്നു…'):analysis?.text||'';
    el('modelState').textContent=hasModel?tr('Your trained model is ready on this device.','ഈ ഉപകരണത്തിലെ മോഡൽ തയ്യാറാണ്.'):tr('Experimental scanner. It compares your photo with five marks outlined in Roboflow. Check each numbered area yourself. The cause needs field confirmation.','പരീക്ഷണ സ്കാനർ. റോബോഫ്ലോയിൽ അടയാളപ്പെടുത്തിയ അഞ്ച് ഇലക്കറകളുമായി ചിത്രം താരതമ്യം ചെയ്യും. നമ്പറുള്ള ഭാഗങ്ങൾ നേരിട്ട് പരിശോധിക്കൂ. കാരണം പാടത്ത് പരിശോധിച്ച് ഉറപ്പാക്കണം.');
  }
  function stopCamera(){
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;feed.srcObject=null;
  }
  function invalidate(){generation++;busy=false;stopCamera();}
  async function checkModel(){
    const prefs=await readAll('prefs');
    if(active){hasModel=prefs.some(p=>p.id==='model');draw();}
  }
  async function analyse(){
    const version=++generation;
    busy=true;showOriginal=false;status.textContent='';draw();
    try{const next=await runVision(photo,tr);if(active&&version===generation)analysis=next;}
    catch(e){if(active&&version===generation)status.textContent=e.userMessage||tr('Analysis failed. Try another photo.','മറ്റൊരു ചിത്രം ഉപയോഗിച്ച് വീണ്ടും ശ്രമിക്കൂ.');}
    finally{if(active&&version===generation){busy=false;draw();}}
  }
  async function acceptPhoto(image){
    photo=image;analysis=null;showOriginal=false;status.textContent='';draw();
    const version=generation;
    await checkModel().catch(()=>{});
    if(active&&generation===version)await analyse();
  }
  el('open').onclick=async()=>{
    invalidate();const version=generation;
    const button=el('open');button.disabled=true;status.textContent=tr('Allow camera access to see the preview.','ദൃശ്യം കാണാൻ ക്യാമറ ഉപയോഗിക്കാൻ അനുമതി നൽകൂ.');
    try{
      const opened=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      if(!active||generation!==version){opened.getTracks().forEach(track=>track.stop());return;}
      stream=opened;feed.srcObject=stream;draw();await feed.play();
      if(active&&version===generation){draw();status.textContent='';}
    }catch{if(active&&generation===version){stopCamera();draw();status.textContent=tr('Camera unavailable. Allow camera access in your browser or use Choose photo.','ക്യാമറ ലഭ്യമല്ല. ബ്രൗസറിൽ അനുമതി നൽകൂ അല്ലെങ്കിൽ ചിത്രം തിരഞ്ഞെടുക്കൂ.');}}
    finally{button.disabled=false;}
  };
  feed.onloadeddata=()=>{if(active)draw();};
  el('stop').onclick=()=>{invalidate();status.textContent='';draw();};
  el('capture').onclick=async()=>{
    if(!feed.videoWidth||!stream)return;
    const canvas=document.createElement('canvas'),scale=Math.min(1,1100/Math.max(feed.videoWidth,feed.videoHeight));
    canvas.width=Math.max(1,Math.round(feed.videoWidth*scale));canvas.height=Math.max(1,Math.round(feed.videoHeight*scale));
    canvas.getContext('2d').drawImage(feed,0,0,canvas.width,canvas.height);
    invalidate();await acceptPhoto(canvas.toDataURL('image/jpeg',.82));
  };
  el('pick').onclick=()=>el('file').click();
  el('compare').onclick=()=>{showOriginal=!showOriginal;draw();};
  el('sample').onclick=async()=>{
    invalidate();draw();const version=generation;
    try{
      const response=await fetch('./assets/paddy-leaves-2026-11-10.webp');
      if(!response.ok)throw Error('sample');
      const image=await resizePhoto(await response.blob());
      if(active&&generation===version)await acceptPhoto(image);
    }catch{if(active&&generation===version)status.textContent=tr('The sample is unavailable. Choose a photo from this device.','മാതൃക ലഭ്യമല്ല. ഉപകരണത്തിലെ ഒരു ചിത്രം തിരഞ്ഞെടുക്കൂ.');}
  };
  el('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';invalidate();draw();const version=generation;
    try{const image=await resizePhoto(file);if(active&&version===generation)await acceptPhoto(image);}
    catch{if(active&&version===generation)status.textContent=tr('Choose an image under 16 MB that this browser can open.','ബ്രൗസറിൽ തുറക്കാവുന്ന 16 MB-യിൽ താഴെയുള്ള ചിത്രം തിരഞ്ഞെടുക്കൂ.');}
  };
  el('analyse').onclick=analyse;
  el('save').onclick=saveNote;
  el('configure').onclick=()=>modelSetup({tr,root,feedback:s=>{if(active)status.textContent=s;},notify:s=>{if(active){notify(s);checkModel().catch(()=>{});}}});
  const pause=()=>{if(document.hidden){invalidate();draw();}};
  document.addEventListener('visibilitychange',pause);
  const leave=()=>{invalidate();draw();};
  window.addEventListener('pagehide',leave);
  draw();checkModel().catch(()=>{});
  return {snapshot:()=>({photo,analysis}),dispose(){active=false;invalidate();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',leave);}};
}
