import {shotTime} from './frontend/replay.js';
import {inspectSelectedSpot,mountSpotPicker} from './selected-spot.js';
import {readAll} from './data.js';
import {modelSetup,runVision} from './vision.js';

export function mountScanner(root,{tr,icon,resizePhoto,notify,saveNote,previous,referenceTopic,enlarge,photoContext}){
  const isRice=!!referenceTopic;
  const sample=isRice?'guide/narrow':'paddy-leaves-2026-11-10';
  root.innerHTML=`
    <section class="pagehead"><h1>${tr('Scan crop','വിള സ്കാൻ ചെയ്യൂ')}</h1>
      <p class="sub">${isRice ? tr('Take a close-up of one rice leaf in daylight. The app compares it on your device.', 'പകൽവെളിച്ചത്തിൽ ഒരു നെല്ലിലയുടെ അടുത്ത ചിത്രമെടുക്കൂ. ഈ ഉപകരണത്തിൽ തന്നെ താരതമ്യം ചെയ്യാം.') : tr('Frame one leaf or stem in good light, or choose a photo from this device.','നല്ല വെളിച്ചത്തിൽ ഒരു ഇലയോ തണ്ടോ ചിത്രമെടുക്കൂ. ഉപകരണത്തിലെ ചിത്രവും തിരഞ്ഞെടുക്കാം.')}</p></section>
    <div class="scan-layout"><section class="box">
      ${isRice ? `<div class="pair-stage" data-id="stage">
        <div class="leaf-side">
          <strong data-id="caption" class="side-title" hidden>${tr('Your photo','നിങ്ങളുടെ ചിത്രം')}</strong>` : ''}
      <div class="scan-frame">
        <span data-id="placeholder">${icon('camera')}</span>
        <video hidden playsinline muted data-id="feed" aria-label="${tr('Camera preview','ക്യാമറ ദൃശ്യം')}"></video>
        <img hidden data-id="photo" alt="${tr('Selected crop photo','തിരഞ്ഞെടുത്ത വിളയുടെ ചിത്രം')}">
        <svg data-id="spotPicker" hidden tabindex="0" role="button" aria-label="${tr('Select a point on the leaf. Use arrow keys to move and Enter to check.', 'ഇലയിൽ ഒരു ഭാഗം തിരഞ്ഞെടുക്കൂ. അമ്പടയാള കീകൾ ഉപയോഗിച്ച് നീക്കി എന്റർ അമർത്തൂ.')}">
          <g fill="none"><circle r="11" stroke="#183023" stroke-width="4"/><circle r="11" stroke="white" stroke-width="2"/></g>
        </svg>
      </div>
      ${isRice ? `  <button type="button" class="zoom-leaf" data-id="zoom" hidden aria-label="${tr('Enlarge your photo','നിങ്ങളുടെ ചിത്രം വലുതാക്കൂ')}">${icon('arrow-up-right')}</button>
        </div>
        <div class="leaf-side" data-id="reference" hidden>
          <strong class="side-title" data-id="refTitle"></strong>
          <button class="scan-frame" type="button" data-id="zoomRef" aria-label="${tr('Enlarge reference photo','മാതൃക വലുതാക്കൂ')}">
            <img data-id="refImage" alt="">${icon('arrow-up-right')}
          </button>
        </div>
      </div>
      <div data-id="comparePanel" class="comparison" hidden>
        <div data-id="match" role="status" aria-live="polite" aria-atomic="true"></div>
        <div data-id="alternates" class="alternate-leaves" hidden></div>
        <button type="button" data-id="retry" class="more" hidden>${tr('Retry comparison','വീണ്ടും താരതമ്യം ചെയ്യൂ')}</button>
      </div>` : ''}
      <p data-id="captureLink" class="shot-context" hidden></p>
      <div class="btnrow">
        <button type="button" class="btn primary" data-id="open">${icon('camera')}${tr('Open camera','ക്യാമറ തുറക്കൂ')}</button>
        <button type="button" class="btn primary" hidden data-id="capture">${icon('camera')}${tr('Take photo','ചിത്രമെടുക്കൂ')}</button>
        <button type="button" class="btn" hidden data-id="stop">${tr('Close camera','ക്യാമറ അടയ്ക്കൂ')}</button>
        <button type="button" class="btn" data-id="pick">${tr('Choose photo','ചിത്രം തിരഞ്ഞെടുക്കൂ')}</button>
        <button type="button" class="btn" data-id="sample">${isRice?tr('Try a sample leaf','മാതൃകാ ഇല നോക്കൂ'):tr('Try a field photo','മാതൃകാ ചിത്രം പരിശോധിക്കൂ')}</button>
        <input type="file" data-id="file" accept="image/*" hidden>
      </div>
      <div class="btnrow">
        <button type="button" class="btn" data-id="spot" aria-pressed="false" hidden>${tr('Check a spot','ഒരു പാട് പരിശോധിക്കൂ')}</button>
        <button type="button" class="btn" data-id="compare" hidden></button>
      </div>
      <p class="help" data-id="cameraMessage" role="status"></p>
    </section>
    <section class="box"><h2 data-id="sideHeading">${tr('Photo analysis','ചിത്രവിശകലനം')}</h2>
      <p data-id="modelState" class="help"></p>
      <p data-id="result" role="status"></p>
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
  let taken=previous?.taken??null;
  let photo=previous?.photo||null, analysis=previous?.analysis||null, stream=null;
  let active=true,generation=0,hasModel=false,busy=false,showOriginal=false;
  let picking=false, samplePhoto=!!previous?.samplePhoto;
  const pair=isRice ? mountComparison(el,{tr,referenceTopic,enlarge,icon}) : null;
  const picker=mountSpotPicker(el('spotPicker'),{onPick:checkPoint,onCancel:cancelPicker});
  function closePicker(){picking=false;picker.close();}
  function cancelPicker(){closePicker();status.textContent='';draw();el('spot').focus();}
  function draw(){
    const timing=el('captureLink');
    timing.textContent=(photo&&!stream&&!samplePhoto&&photoContext) ? photoContext(taken) : '';
    timing.hidden=!timing.textContent;
    if(pair){
      pair.show(!!photo && !stream && !picking,showOriginal ? photo : analysis?.photo||photo,samplePhoto);
      el('sample').hidden=!!stream || !!photo;
      el('sideHeading').textContent=photo?tr('Spot check','പാടുകൾ പരിശോധിക്കൂ'):tr('Compare rice leaves','ഇലകൾ താരതമ്യം ചെയ്യൂ');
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
    if(isRice && !busy && analysis?.needsCloseup){
      result.textContent=tr('Individual marks are hard to outline. Take a closer photo or tap “Check a spot” to inspect one area.', 'പാടുകളുടെ അതിരുകൾ വ്യക്തമല്ല. അടുത്ത് നിന്ന് ചിത്രമെടുക്കൂ അല്ലെങ്കിൽ “ഒരു പാട് പരിശോധിക്കൂ” അമർത്തൂ.');
    }
    el('detail').hidden=!analysis?.detail||picking||busy||!!stream;
    if(analysis?.detail)el('detailPhoto').src=analysis.detail;
    el('modelState').textContent=isRice && !photo
      ?tr('The scanner searches 120 photos across six leaf appearances. It cannot identify insects. You can also check a single spot or save a photo for your next visit.',
          'ആറ് വിഭാഗങ്ങളിലെ 120 ഇലച്ചിത്രങ്ങളുമായി താരതമ്യം ചെയ്യാം. കീടങ്ങളെ തിരിച്ചറിയാൻ കഴിയില്ല. ഒരു പാട് പ്രത്യേകം പരിശോധിക്കാനും ചിത്രം സൂക്ഷിക്കാനും കഴിയും.')
      :isRice && !hasModel ? '' :hasModel?tr('Your trained model is ready on this device.','ഈ ഉപകരണത്തിലെ മോഡൽ തയ്യാറാണ്.'):tr('The scanner checks for visible dark spots on paddy leaves using field-photo examples. Numbered boxes, when shown, suggest elongated marks.','പാടത്തെ ചിത്രങ്ങളുടെ സഹായത്തോടെ നെല്ലിലയിലെ ഇരുണ്ട പാടുകൾ പരിശോധിക്കുന്നു. നമ്പറുള്ള ചതുരങ്ങൾ നീണ്ട പാടുകൾ ഉണ്ടാകാവുന്ന ഭാഗങ്ങൾ കാണിക്കുന്നു.');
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
    const input=photo;
    closePicker();busy=true;showOriginal=isRice;status.textContent='';draw();
    try{const next=await runVision(photo,tr);if(active&&version===generation)analysis=next;}
    catch(e){if(active&&version===generation)status.textContent=e.userMessage||tr('Analysis failed. Try another photo.','മറ്റൊരു ചിത്രം ഉപയോഗിച്ച് വീണ്ടും ശ്രമിക്കൂ.');}
    finally{
      if(active && version===generation){
        busy=false;
        draw();
        if(pair) pair.search(input,!!analysis?.needsCloseup);
      }
    }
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
  async function acceptPhoto(image,isSample=false,ms=null){
    taken=ms;
    samplePhoto=isSample;
    pair?.reset();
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
    invalidate();await acceptPhoto(canvas.toDataURL('image/jpeg',.82),false,Date.now());
  };
  el('pick').onclick=()=>el('file').click();
  el('compare').onclick=()=>{showOriginal=!showOriginal;draw();};
  el('sample').onclick=async()=>{
    invalidate();draw();const version=generation;
    try{
      const response=await fetch('./assets/'+sample+'.webp');
      if(!response.ok)throw Error('sample');
      const image=await resizePhoto(await response.blob());
      if(active&&generation===version)await acceptPhoto(image,true);
    }catch{if(active&&generation===version)status.textContent=tr('The sample is unavailable. Choose a photo from this device.','മാതൃക ലഭ്യമല്ല. ഉപകരണത്തിലെ ഒരു ചിത്രം തിരഞ്ഞെടുക്കൂ.');}
  };
  el('file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';invalidate();
    if(pair){pair.reset();photo=analysis=null;preview.removeAttribute('src');}
    draw();const version=generation;
    try{
      const [image,ms]=await Promise.all([resizePhoto(file),shotTime(file)]);
      if(active&&version===generation)await acceptPhoto(image,false,ms);
    }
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
  if(pair && photo) analyse();
  return {snapshot:()=>({photo,analysis,samplePhoto,taken}),dispose(){active=false;pair?.reset();invalidate();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',leave);}};
}

// The reference is always calculated from the original capture, never an overlay.
function mountComparison(el,{tr,referenceTopic,enlarge,icon}) {
  const panel=el('comparePanel'), message=el('match'), strip=el('alternates');
  const stage=el('stage'), image=el('refImage'), title=el('refTitle');
  let visible=false, sequence=0, urls=[], state='idle', displayPhoto;
  let yours=tr('Your photo','നിങ്ങളുടെ ചിത്രം');
  const closest=tr('Closest match','സമാന ചിത്രം');
  const another=tr('Similar photo','മറ്റൊരു ചിത്രം');

  function sync(){
    const paired=visible && state==='ready';
    stage.classList.toggle('paired',paired);
    el('caption').hidden=el('reference').hidden=!paired;
    el('zoom').hidden=!visible;
    panel.hidden=!visible || state==='idle';
    panel.dataset.state=state;
    strip.hidden=!paired || urls.length<2;
    el('retry').hidden=state!=='error';
  }
  function clearImages(){
    image.removeAttribute('src');
    strip.replaceChildren();
    urls.forEach(url=>URL.revokeObjectURL(url));
    urls=[];
  }
  function reset(){
    sequence++;
    clearImages();
    message.replaceChildren();
    el('retry').onclick=null;
    state='idle';
    sync();
  }
  function select(i){
    title.textContent=i===0?closest:another;
    image.src=urls[i];
    Array.from(strip.querySelectorAll('button')).forEach((button,j)=>{
      button.setAttribute('aria-pressed',String(i===j));
    });
  }
  function explainUncertainty(visual){
    const tip=document.createElement('strong');
    tip.textContent=visual
      ? tr('Similar appearance only','കാഴ്ചയിൽ സാമ്യം മാത്രം')
      : tr('No clear match','വ്യക്തമായ സാമ്യം കണ്ടെത്തിയില്ല');
    const help=document.createElement('p');
    help.textContent=visual
      ? tr('The scanner could not identify a condition. Compare the visible marks or try a closer photo.',
           'കാരണം തിരിച്ചറിയാനായില്ല. പാടുകൾ താരതമ്യം ചെയ്യൂ അല്ലെങ്കിൽ അടുത്ത് നിന്ന് വീണ്ടും ചിത്രമെടുക്കൂ.')
      : tr('Fill the frame with one rice leaf. Keep the affected area sharp and try again.',
           'ഒരു നെല്ലില മാത്രം ഫ്രെയിമിൽ വരട്ടെ. പാടുള്ള ഭാഗം വ്യക്തമായി കാണുന്ന വിധത്തിൽ വീണ്ടും ചിത്രമെടുക്കൂ.');
    const browse=document.createElement('a');
    browse.href='#guide';
    browse.className='more';
    browse.textContent=tr('Browse field guide →','വഴികാട്ടി കാണൂ →');
    message.replaceChildren(tip,help,browse);
  }
  function present(match,topic){
    urls=match.photos.map(item=>URL.createObjectURL(new Blob([item.image],{type:'image/webp'})));
    image.alt=tr('Rice leaf reference','നെല്ലിലയുടെ മാതൃക')+(topic?' · '+topic.name:'');
    const label=document.createElement('span');
    label.textContent=tr('Compare photos','ചിത്രങ്ങൾ താരതമ്യം ചെയ്യൂ');
    strip.append(label);
    urls.forEach((url,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label',i===0?closest:another+' '+(i+1));
      const thumb=new Image();
      thumb.src=url;
      thumb.alt='';
      button.append(thumb);
      button.onclick=()=>select(i);
      strip.append(button);
    });
    select(0);
    state='ready';
    sync();
    if(!topic){
      explainUncertainty(true);
      return;
    }
    const link=document.createElement('button');
    link.type='button';
    link.className='more';
    link.dataset.guide=match.key;
    link.innerHTML=icon('chevron-right');
    link.prepend(document.createTextNode(topic.name));
    const finding=document.createElement('p'), caution=document.createElement('small');
    finding.textContent=topic.look;
    caution.textContent=tr('Visual similarity only. Ask an adviser to confirm the cause.',
                           'ചിത്രത്തിലെ സാമ്യം മാത്രം. കാരണം കൃഷി ഉദ്യോഗസ്ഥനോട് ചോദിച്ച് ഉറപ്പാക്കൂ.');
    const heading=document.createElement('small');
    heading.className='match-type';
    heading.textContent=tr('Reference photo','മാതൃകാ ചിത്രം');
    message.replaceChildren(heading,link,finding,caution);
  }

  async function search(input,needsCloseup){
    reset();
    const job=sequence;
    state='searching';
    message.textContent=tr('Finding similar rice leaves…','സമാനമായ ഇലകൾ തിരയുന്നു…');
    sync();
    try{
      const {compareLeaf}=await import('./frontend/compare.js');
      if(job!==sequence) return;
      const match=await compareLeaf(input,needsCloseup);
      if(job!==sequence) return;
      if(match){
        present(match,match.key && referenceTopic(match.key));
      }else{
        state='unmatched';
        explainUncertainty(false);
        sync();
      }
    }catch{
      if(job!==sequence) return;
      clearImages();
      state='error';
      message.textContent=tr('Could not load comparison. Reconnect and try again.',
        'താരതമ്യം ചെയ്യാനായില്ല. ഇന്റർനെറ്റ് ബന്ധം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കൂ.');
      el('retry').onclick=()=>search(input,needsCloseup);
      sync();
    }
  }
  el('zoom').onclick=()=>enlarge(displayPhoto,yours);
  el('zoomRef').onclick=()=>enlarge(image.src,title.textContent);
  return {search,reset,show(on,src,isSample){
    visible=on;
    displayPhoto=src;
    yours=isSample?tr('Sample leaf','മാതൃകാ ഇല'):tr('Your photo','നിങ്ങളുടെ ചിത്രം');
    el('caption').textContent=yours;
    sync();
  }};
}
