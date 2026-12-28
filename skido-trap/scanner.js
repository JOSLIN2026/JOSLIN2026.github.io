import {inspectSelectedSpot,mountSpotPicker} from './selected-spot.js';
import {readAll} from './data.js';
import {modelSetup,runVision} from './vision.js';

export function mountScanner(root,{tr,icon,resizePhoto,notify,saveNote,previous,comparisonName}){
  root.innerHTML=`
    <section class="pagehead"><h1>${tr('Scan crop','വിള സ്കാൻ ചെയ്യൂ')}</h1>
      <p class="sub">${tr('Frame one leaf or stem in good light, or choose a photo from this device.','നല്ല വെളിച്ചത്തിൽ ഒരു ഇലയോ തണ്ടോ ചിത്രമെടുക്കൂ. ഉപകരണത്തിലെ ചിത്രവും തിരഞ്ഞെടുക്കാം.')}</p></section>
    <div class="scan-layout"><section class="box">
      <div class="scan-frame">
        <span data-id="placeholder">${icon('camera')}</span>
        <video hidden playsinline muted data-id="feed" aria-label="${tr('Camera preview','ക്യാമറ ദൃശ്യം')}"></video>
        <img hidden data-id="photo" alt="${tr('Selected crop photo','തിരഞ്ഞെടുത്ത വിളയുടെ ചിത്രം')}">
        <svg data-id="spotPicker" hidden tabindex="0" role="button" aria-label="${tr('Select a point on the leaf. Use arrow keys to move and Enter to check.', 'ഇലയിൽ ഒരു ഭാഗം തിരഞ്ഞെടുക്കൂ. അമ്പടയാള കീകൾ ഉപയോഗിച്ച് നീക്കി എന്റർ അമർത്തൂ.')}">
          <g fill="none"><circle r="11" stroke="#183023" stroke-width="4"/><circle r="11" stroke="white" stroke-width="2"/></g>
        </svg>
      </div>
      <div class="btnrow">
        <button type="button" class="btn primary" data-id="open">${icon('camera')}${tr('Open camera','ക്യാമറ തുറക്കൂ')}</button>
        <button type="button" class="btn primary" hidden data-id="capture">${icon('camera')}${tr('Take photo','ചിത്രമെടുക്കൂ')}</button>
        <button type="button" class="btn" hidden data-id="stop">${tr('Close camera','ക്യാമറ അടയ്ക്കൂ')}</button>
        <button type="button" class="btn" data-id="pick">${tr('Choose photo','ചിത്രം തിരഞ്ഞെടുക്കൂ')}</button>
        <button type="button" class="btn" data-id="sample">${tr('Try a field photo','മാതൃകാ ചിത്രം പരിശോധിക്കൂ')}</button>
        <input type="file" data-id="file" accept="image/*" hidden>
      </div>
      <div class="btnrow">
        <button type="button" class="btn" data-id="spot" aria-pressed="false" hidden>${tr('Check a spot','ഒരു പാട് പരിശോധിക്കൂ')}</button>
        <button type="button" class="btn" data-id="compare" hidden></button>
      </div>
      <p class="help" data-id="cameraMessage" role="status"></p>
    </section>
    <section class="box"><h2>${tr('Photo analysis','ചിത്രവിശകലനം')}</h2>
      <p data-id="modelState" class="help"></p>
      <p data-id="result" role="status"></p>
      ${comparisonName ? `<section data-id="comparePanel" class="comparison" hidden>
        <p>${tr('Use a close-up of one rice leaf. This experimental model compares six leaf appearances and cannot identify insects.', 'ഒരു നെല്ലിലയുടെ അടുത്ത ചിത്രം ഉപയോഗിക്കൂ. ആറു തരത്തിലുള്ള ഇലച്ചിത്രങ്ങളുമായി താരതമ്യം ചെയ്യാം. കീടങ്ങളെ തിരിച്ചറിയാനാവില്ല.')}</p>
        <button type="button" class="btn primary" data-id="suggest">${tr('Compare leaf with AI','AI ഉപയോഗിച്ച് താരതമ്യം ചെയ്യൂ')}</button>
        <div data-id="match" role="status"></div>
      </section>` : ''}
      <figure class="spot-detail" data-id="detail" hidden>
        <img data-id="detailPhoto" width="192" height="192" alt="${tr('Enlarged area around your selection','തിരഞ്ഞെടുത്ത ഭാഗത്തിന്റെ വലിയ ചിത്രം')}">
        <figcaption>${tr('Selected area, enlarged','തിരഞ്ഞെടുത്ത ഭാഗം വലുതാക്കി കാണിക്കുന്നു')}</figcaption>
      </figure>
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
  let picking=false;
  const picker=mountSpotPicker(el('spotPicker'),{onPick:checkPoint,onCancel:cancelPicker});
  function closePicker(){picking=false;picker.close();}
  function cancelPicker(){closePicker();status.textContent='';draw();el('spot').focus();}
  let comparing=false;
  if(comparisonName) el('suggest').onclick=async()=>{
    if(!active || !photo || busy || picking || stream || comparing) return;
    const input=photo, box=el('match'), button=el('suggest');
    comparing=true;
    button.disabled=true;
    box.textContent=tr('Comparing on this device…','ഈ ഉപകരണത്തിൽ പരിശോധിക്കുന്നു…');
    try {
      const {compareLeaf}=await import('./frontend/compare.js');
      const key=await compareLeaf(input);
      if(!active || photo!==input) return;
      const name=key && comparisonName(key);
      if(!name){
        box.textContent=tr('No clear match. Retake a close-up in daylight or browse the field guide.','വ്യക്തമായ സാമ്യം കണ്ടെത്തിയില്ല. പകൽവെളിച്ചത്തിൽ അടുത്ത ചിത്രമെടുക്കൂ അല്ലെങ്കിൽ പാടവഴികാട്ടി നോക്കൂ.');
        return;
      }
      box.textContent=tr('Compare with','താരതമ്യം ചെയ്യൂ');
      const link=document.createElement('button');
      link.type='button';link.className='more';link.dataset.guide=key;link.textContent=name+' →';
      const hint=document.createElement('p');
      hint.textContent=tr('This is a visual match only. Check the plant and ask an adviser to confirm the cause.', 'ചിത്രങ്ങൾ തമ്മിലുള്ള സാമ്യം മാത്രം. കാരണം ഉറപ്പിക്കാൻ ചെടി പരിശോധിച്ച് കൃഷി ഉദ്യോഗസ്ഥനെ സമീപിക്കൂ.');
      box.append(link,hint);
    } catch {
      if(active && photo===input) box.textContent=tr('Comparison unavailable. Reopen online or use the field guide.','താരതമ്യം ലഭ്യമല്ല. ഇന്റർനെറ്റ് ബന്ധം പരിശോധിക്കൂ അല്ലെങ്കിൽ പാടവഴികാട്ടി നോക്കൂ.');
    } finally {comparing=false;button.disabled=busy;}
  };
  function draw(){
    if(comparisonName){
      el('comparePanel').hidden=!photo || !!stream || picking;
      el('suggest').disabled=busy||comparing;
    }
    el('placeholder').hidden=!!(photo||stream);
    preview.hidden=!photo||!!stream;
    if(photo)preview.src=(picking||showOriginal)?photo:(analysis?.photo||photo);
    el('spot').hidden=!photo||!!stream;
    el('spot').disabled=busy;
    el('spot').setAttribute('aria-pressed',String(picking));
    el('spot').textContent=picking?tr('Cancel selection','തിരഞ്ഞെടുക്കൽ റദ്ദാക്കൂ'):tr('Check a spot','ഒരു പാട് പരിശോധിക്കൂ');
    const selectedPoint=analysis?.kind==='selected-spot';
    el('compare').hidden=(!analysis?.count&&!selectedPoint)||!!stream||busy||picking;
    el('compare').textContent=showOriginal?(selectedPoint?tr('Show selected point','തിരഞ്ഞെടുത്ത ഭാഗം കാണൂ'):tr('Show marks','പാടുകൾ കാണൂ')):tr('Show original','യഥാർത്ഥ ചിത്രം കാണൂ');
    feed.hidden=!stream;
    el('open').hidden=!!stream;
    el('capture').hidden=el('stop').hidden=!stream;
    el('capture').disabled=!feed.videoWidth;
    el('analyse').hidden=!photo||!!stream;
    el('analyse').disabled=busy;
    el('save').hidden=!photo||!!stream;
    el('save').disabled=busy||picking;
    result.textContent=busy?tr('Analysing on this device…','ഈ ഉപകരണത്തിൽ ചിത്രം പരിശോധിക്കുന്നു…'):analysis?.text||'';
    el('detail').hidden=!analysis?.detail||picking||busy||!!stream;
    if(analysis?.detail)el('detailPhoto').src=analysis.detail;
    el('modelState').textContent=hasModel?tr('Your trained model is ready on this device.','ഈ ഉപകരണത്തിലെ മോഡൽ തയ്യാറാണ്.'):tr('The scanner checks for visible dark spots on paddy leaves using field-photo examples. Numbered boxes, when shown, suggest elongated marks.','പാടത്തെ ചിത്രങ്ങളുടെ സഹായത്തോടെ നെല്ലിലയിലെ ഇരുണ്ട പാടുകൾ പരിശോധിക്കുന്നു. നമ്പറുള്ള ചതുരങ്ങൾ നീണ്ട പാടുകൾ ഉണ്ടാകാവുന്ന ഭാഗങ്ങൾ കാണിക്കുന്നു.');
  }
  function stopCamera(){
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;feed.srcObject=null;
  }
  function invalidate(){generation++;busy=false;closePicker();stopCamera();}
  async function checkModel(){
    const prefs=await readAll('prefs');
    if(active){hasModel=prefs.some(p=>p.id==='model');draw();}
  }
  async function analyse(){
    const version=++generation;
    closePicker();busy=true;showOriginal=false;status.textContent='';draw();
    try{const next=await runVision(photo,tr);if(active&&version===generation)analysis=next;}
    catch(e){if(active&&version===generation)status.textContent=e.userMessage||tr('Analysis failed. Try another photo.','മറ്റൊരു ചിത്രം ഉപയോഗിച്ച് വീണ്ടും ശ്രമിക്കൂ.');}
    finally{if(active&&version===generation){busy=false;draw();}}
  }
  async function checkPoint(point){
    if(!photo||!picking||busy)return;
    const version=++generation;
    closePicker();busy=true;showOriginal=false;status.textContent='';draw();
    try{
      const next=await inspectSelectedSpot(photo,point,tr);
      if(active&&version===generation)analysis=next;
    }catch{
      if(active&&version===generation)status.textContent=tr('Could not check that point. Choose the photo again.','ആ ഭാഗം പരിശോധിക്കാനായില്ല. ചിത്രം വീണ്ടും തിരഞ്ഞെടുക്കൂ.');
    }finally{
      if(active&&version===generation){busy=false;draw();el('spot').focus();}
    }
  }
  el('spot').onclick=()=>{
    if(picking){cancelPicker();return;}
    if(!photo||busy||stream)return;
    picking=picker.open(preview);
    if(picking)status.textContent=tr('Tap the mark on the leaf, or use the arrow keys and press Enter.','ഇലയിലെ പാടിൽ തൊടൂ. അല്ലെങ്കിൽ അമ്പടയാള കീകൾ ഉപയോഗിച്ച് നീക്കി എന്റർ അമർത്തൂ.');
    draw();
  };
  async function acceptPhoto(image){
    if(comparisonName) el('match').replaceChildren();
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
