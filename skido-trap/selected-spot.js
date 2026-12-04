// Fitted to local examples from the training split of Roboflow dataset
// skido-trap-paddy-spot-photos/2. Inputs use the scanner's 720 px working scale.
// A selected point is in pixels relative to the supplied window.
const patchWeights = [13.695936, 8.4511081, 0.7095104, 3.4347583, 0.1305937, -13.7640117, -12.754796, -8.4723803, 3.2572098, 1.0529003, 1.4803157, 7.5705771, -1.0669681, 0.1525455, 0.7215406];
const patchBias = -3.2072206;
const tapRadius = 12;
const sampleRadii = [3,5,8,12];

// For a whole photo, retain the clearest candidate per tile at each scale.
export function spotEvidence(rgba, width, height, point = null) {
  const count = width * height;
  const warmth = new Float32Array(count);
  const light = new Uint8Array(count);
  const green = new Uint8Array(count);
  for (let i=0;i<count;i++) {
    const r=rgba[4*i], g=rgba[4*i+1], b=rgba[4*i+2];
    warmth[i]=(r-g)/(r+g+1);
    light[i]=(r+2*g+b)/4;
    green[i]=g>45 && g>b*1.35 && g>r*.94 && g-b>20;
  }
  let best=-Infinity;
  const tilesWide=Math.ceil(width/6);
  for (const radius of sampleRadii) {
    const diagonal=Math.round(radius/Math.SQRT2);
    const axes=[radius,radius*width,diagonal*(width+1),diagonal*(width-1)];
    const ring=Array.from({length:16},(_,k)=>
      Math.round(radius*Math.cos(k*Math.PI/8))+width*Math.round(radius*Math.sin(k*Math.PI/8)));
    const margin=point ? radius+2 : radius*2+1;
    const tiles=point ? null : new Map();
    const minX=point ? Math.max(margin,Math.ceil(point.x-tapRadius)) : margin;
    const maxX=point ? Math.min(width-1-margin,Math.floor(point.x+tapRadius)) : width-1-margin;
    const minY=point ? Math.max(margin,Math.ceil(point.y-tapRadius)) : margin;
    const maxY=point ? Math.min(height-1-margin,Math.floor(point.y+tapRadius)) : height-1-margin;
    for (let y=minY;y<=maxY;y++) for (let x=minX;x<=maxX;x++) {
      const offset=point ? Math.hypot(x-point.x,y-point.y) : 0;
      if (offset>tapRadius) continue;
      const i=y*width+x;
      if (warmth[i]<=.015 || light[i]<24 || rgba[4*i+2]>rgba[4*i+1]*1.05) continue;
      let pairs=0;
      for (const step of axes) {
        const a=i-step,b=i+step;
        if (green[a] && green[b] && warmth[i]-Math.max(warmth[a],warmth[b])>=.053 &&
            (Math.min(light[a],light[b])-light[i])/(light[i]+32)>=.09) pairs++;
      }
      if (pairs<2) continue;
      let covered=0,total=0,squares=0,warmTotal=0,warmSquares=0,edges=0;
      for (const step of ring) {
        const j=i+step, v=light[j], w=warmth[j];
        if (!green[j] || w>=warmth[i]-.045 || v<=light[i]*1.08+3) continue;
        covered++; total+=v; squares+=v*v; warmTotal+=w; warmSquares+=w*w;
        edges+=Math.min(1,(Math.abs(light[j+2]-light[j-2])+Math.abs(light[j+2*width]-light[j-2*width]))/(v+25));
      }
      if (covered<10) continue;
      const ringLight=total/covered, ringWarmth=warmTotal/covered;
      const shadeVariation=Math.sqrt(Math.max(0,squares/covered-ringLight**2))/(ringLight+1);
      const colorVariation=Math.sqrt(Math.max(0,warmSquares/covered-ringWarmth**2));
      const roughness=edges/covered;
      if (roughness>=.35 || shadeVariation>=.16 || colorVariation>=.12) continue;
      const colorGap=warmth[i]-ringWarmth;
      const localContrast=Math.min(.5,colorGap)+.22*Math.min(1,(ringLight-light[i])/(light[i]+25));
      const quality=localContrast*(covered/16)/(1+4*shadeVariation+5*colorVariation+3*roughness);
      if (quality<=.055) continue;
      const key=Math.floor(y/6)*tilesWide+Math.floor(x/6);
      if (tiles && quality<=(tiles.get(key)?.quality || 0)) continue;
      const inner=Math.max(1,Math.round(radius*.42));
      let coreLight=0,coreWarmth=0,coreDeviation=0;
      for (const step of [-inner,inner,-inner*width,inner*width]) {
        coreLight+=light[i+step]/4; coreWarmth+=warmth[i+step]/4;
        coreDeviation+=Math.abs(light[i+step]-light[i])/4;
      }
      const values=[warmth[i],ringWarmth,colorGap,light[i]/255,ringLight/255,
        shadeVariation,colorVariation,roughness,covered/16,pairs/4,(coreLight-light[i])/(ringLight+1),
        coreWarmth-ringWarmth,coreDeviation/(ringLight+1),Math.log2(radius),rgba[4*i+2]/(rgba[4*i+1]+16)];
      const score=values.reduce((sum,v,k)=>sum+v*patchWeights[k],patchBias);
      if (tiles) tiles.set(key,{quality,score});
      else best=Math.max(best,score-.13*offset);
    }
    if (tiles) for (const patch of tiles.values()) best=Math.max(best,patch.score);
  }
  return best;
}

export async function inspectSelectedSpot(photo, point, tr) {
  const image=new Image();
  image.src=photo;
  await image.decode();
  const scale=Math.min(1,720/Math.max(image.width,image.height));
  const sample=document.createElement('canvas');
  sample.width=Math.max(1,Math.round(image.width*scale));
  sample.height=Math.max(1,Math.round(image.height*scale));
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,sample.width,sample.height);
  const x=Math.min(sample.width-1,Math.max(0,Math.round(point.x*(sample.width-1))));
  const y=Math.min(sample.height-1,Math.max(0,Math.round(point.y*(sample.height-1))));
  const padding=tapRadius+Math.max(...sampleRadii)+2;
  const left=Math.max(0,x-padding),top=Math.max(0,y-padding);
  const w=Math.min(sample.width,x+padding+1)-left,h=Math.min(sample.height,y+padding+1)-top;
  const found=spotEvidence(ctx.getImageData(left,top,w,h).data,w,h,{x:x-left,y:y-top})>=0;
  const text=found
    ? tr('Possible dark leaf spot at the selected point. The cause needs field confirmation.',
         'തിരഞ്ഞെടുത്ത ഭാഗത്ത് ഇരുണ്ട ഇലപ്പാട് ഉണ്ടാകാം. കാരണം പാടത്ത് പരിശോധിച്ച് ഉറപ്പാക്കൂ.')
    : tr('No clear dark spot at the selected point. Try a sharper close-up if you can see a mark.',
         'തിരഞ്ഞെടുത്ത ഭാഗത്ത് ഇരുണ്ട പാട് വ്യക്തമല്ല. പാട് കാണുന്നെങ്കിൽ കൂടുതൽ വ്യക്തമായ അടുത്ത ചിത്രം എടുക്കൂ.');
  const output=document.createElement('canvas');
  output.width=image.width;output.height=image.height;
  const draw=output.getContext('2d');
  draw.drawImage(image,0,0);
  const unit=Math.max(image.width,image.height)/720;
  draw.beginPath();
  draw.arc(point.x*(image.width-1),point.y*(image.height-1),11*unit,0,2*Math.PI);
  draw.strokeStyle='#182d26';draw.lineWidth=4*unit;draw.stroke();
  draw.strokeStyle='#fff';draw.lineWidth=2*unit;draw.stroke();
  // Show original pixels enlarged, including faint marks below the score cutoff.
  const detail=document.createElement('canvas');
  detail.width=192;detail.height=192;
  const extent=Math.min(image.width,image.height,Math.max(1,Math.round(76*unit)));
  const sx=Math.max(0,Math.min(image.width-extent,Math.round(point.x*(image.width-1)-extent/2)));
  const sy=Math.max(0,Math.min(image.height-extent,Math.round(point.y*(image.height-1)-extent/2)));
  detail.getContext('2d').drawImage(image,sx,sy,extent,extent,0,0,192,192);
  return {photo:output.toDataURL('image/jpeg',.88),detail:detail.toDataURL('image/jpeg',.9),
    text,kind:'selected-spot',count:0,point};
}

// The SVG and photo use the same centered "contain" layout. Transform screen
// coordinates through the SVG so taps in the letterbox margins are ignored.
export function mountSpotPicker(svg, {onPick, onCancel}) {
  const marker=svg.querySelector('g');
  let width=0,height=0,point={x:.5,y:.5};
  function position() {
    marker.setAttribute('transform',`translate(${point.x*width} ${point.y*height}) scale(${Math.max(width,height)/720})`);
  }
  svg.addEventListener('click', event=>{
    const matrix=svg.getScreenCTM();
    if (!matrix || !width || !height) return;
    const px=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    if (px.x<0 || px.x>width || px.y<0 || px.y>height) return;
    onPick({x:px.x/width,y:px.y/height});
  });
  svg.addEventListener('keydown', event=>{
    const offsets={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (event.key==='Escape') {event.preventDefault();onCancel();return;}
    if (event.key==='Enter'||event.key===' ') {event.preventDefault();onPick({...point});return;}
    const offset=offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const step = event.shiftKey ? .005 : .02;
    point={x:Math.max(0,Math.min(1,point.x+offset[0]*step)),y:Math.max(0,Math.min(1,point.y+offset[1]*step))};
    position();
  });
  return {
    open(image) {
      width=image.naturalWidth;height=image.naturalHeight;
      if (!width || !height) return false;
      point={x:.5,y:.5};
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      position();
      svg.removeAttribute('hidden');
      svg.focus();
      return true;
    },
    close(){svg.setAttribute('hidden','');}
  };
}
