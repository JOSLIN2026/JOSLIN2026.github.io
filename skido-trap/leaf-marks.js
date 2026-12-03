import {visiblePaddySpots} from './paddy-spots.js';

// Local comparisons across a leaf help distinguish a narrow dark mark from a single leaf edge.
function leafPixels(rgba, count) {
  const light = new Uint8Array(count);
  const leafy = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const r = rgba[4*i], g = rgba[4*i+1], b = rgba[4*i+2];
    light[i] = (r + 2*g + b) / 4;
    leafy[i] = g > 50 && g > b*1.2 && g >= r*0.80 && r > b*0.9;
  }
  return {light, leafy};
}

function findRidges(width, height, radius, light, leafy) {
  const count = width * height;
  const contrast = new Uint8Array(count);
  const direction = new Int32Array(count);
  const diag = Math.max(1, Math.round(radius / Math.SQRT2));
  const offsets = [radius, radius*width, diag*(width+1), diag*(width-1)];
  for (let y = radius; y < height-radius; y++) {
    for (let x = radius; x < width-radius; x++) {
      const i = y*width+x;
      for (const delta of offsets) {
        const a = i-delta, b = i+delta;
        if (!leafy[a] || !leafy[b]) continue;
        const darkerSide = Math.min(light[a], light[b]);
        if (Math.abs(light[a]-light[b]) > 65) continue;
        const diff = darkerSide-light[i];
        if (diff < 15 || diff < darkerSide*0.15 || diff <= contrast[i]) continue;
        contrast[i] = diff;
        direction[i] = delta;
      }
    }
  }
  return {contrast, direction};
}

function components(rgba, width, height, radius, light, ridges) {
  const {contrast, direction} = ridges;
  const queue = new Int32Array(width * height);
  const seen = new Uint8Array(queue.length);
  const steps = [-width-1,-width,-width+1,-1,1,width-1,width,width+1];
  const candidates = [];
  for (let start = 0; start < queue.length; start++) {
    if (!contrast[start] || seen[start]) continue;
    let n=1, x0=width, y0=height, x1=0, y1=0;
    let sx=0, sy=0, sxx=0, syy=0, sxy=0, centerR=0, centerG=0, centerB=0;
    let sideR=0, sideG=0, sideB=0, relContrast=0;
    queue[0] = start;
    seen[start] = 1;
    for (let read=0; read<n; read++) {
      const i=queue[read], x=i%width, y=Math.floor(i/width);
      x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y);
      sx+=x; sy+=y; sxx+=x*x; syy+=y*y; sxy+=x*y;
      const d=direction[i], a=(i-d)*4, b=(i+d)*4;
      centerR+=rgba[i*4]; centerG+=rgba[i*4+1]; centerB+=rgba[i*4+2];
      sideR+=(rgba[a]+rgba[b])/2; sideG+=(rgba[a+1]+rgba[b+1])/2; sideB+=(rgba[a+2]+rgba[b+2])/2;
      relContrast+=contrast[i]/(light[i]+contrast[i]+1);
      for (const step of steps) {
        const j=i+step;
        if (contrast[j] && !seen[j]) {seen[j]=1;queue[n++]=j;}
      }
    }
    if (n<5 || n>2500) continue;
    const cx=sx/n, cy=sy/n;
    const xx=sxx/n-cx*cx, yy=syy/n-cy*cy, xy=sxy/n-cx*cy;
    const spread=Math.hypot(xx-yy,2*xy);
    const length=Math.sqrt(12*(xx+yy+spread)/2+1);
    const thickness=Math.sqrt(Math.max(0,12*(xx+yy-spread)/2)+1);
    const aspect=length/thickness;
    if (length<4 || length>Math.min(170,Math.max(width,height)*0.38) || aspect<1.45 || aspect>13) continue;
    const fill=n/(length*thickness);
    if (fill<0.43 || thickness>radius*2) continue;
    candidates.push({x0,y0,x1,y1,cx,cy,n,features:[
      centerR/(centerG+1),centerB/(centerG+1),sideR/(sideG+1),sideB/(sideG+1),
      sideG/(n*255),relContrast/n,Math.log(aspect),fill
    ]});
  }
  return candidates;
}

// Look for a leaf blade that is large enough to inspect at the scanner's working resolution.
// Edges in a small patch of a blade tend to share a direction. Distant rows of plants
// can be green across the whole frame while offering little leaf-level detail.
function hasResolvableLeaf(width, height, light, leafy) {
  const tile = 24;
  const cols = Math.floor(width / tile);
  const rows = Math.floor(height / tile);
  if (cols < 4 || rows < 4) return false;
  const aligned = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let xx = 0, yy = 0, xy = 0, green = 0;
      const left = col * tile, top = row * tile;
      let count = 0;
      for (let y = top + 2; y < top + tile - 2; y += 2) {
        for (let x = left + 2; x < left + tile - 2; x += 2) {
          const i = y * width + x;
          const level = light[i] + 45;
          const dx = (light[i + 2] - light[i - 2]) / level;
          const dy = (light[i + 2 * width] - light[i - 2 * width]) / level;
          xx += dx * dx;
          yy += dy * dy;
          xy += dx * dy;
          green += leafy[i];
          count++;
        }
      }
      const energy = xx + yy;
      if (green >= 0.30 * count && energy >= 0.17 ** 2 * count &&
          Math.hypot(xx - yy, 2 * xy) >= 0.75 * energy) {
        aligned[row * cols + col] = 1;
      }
      if (row < 3 || col < 3) continue;
      let support = 0;
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 4; dx++) support += aligned[(row - dy) * cols + col - dx];
      }
      if (support >= 6) return true;
    }
  }
  return false;
}

// Nearest-example features measured from the five Roboflow polygons (photos 07, 09 and 12).
// Channels are relative to green. Shape uses log elongation and occupied area.
const examples = [
  [0.9799, 0.6826, 1.0126, 0.6579, 0.8843, 0.3684, 2.4421, 0.8095],
  [0.6248, 0.3645, 0.7986, 0.4578, 0.7848, 0.3401, 2.1962, 0.8235],
  [1.0404, 0.4257, 0.9927, 0.6224, 0.8369, 0.365, 1.7426, 0.8531],
  [0.6545, 0.0995, 0.7144, 0.2506, 0.7573, 0.4074, 1.0983, 0.9383],
  [0.87, 0.2989, 0.9043, 0.4997, 0.9734, 0.2941, 0.8209, 0.9213]
];
const tolerance = [0.12,0.13,0.10,0.12,0.16,0.16,0.72,0.30];
function exampleDistance(features) {
  let best = Infinity;
  for (const example of examples) {
    let squared = 0;
    for (let i=0; i<example.length; i++) squared += ((features[i]-example[i])/tolerance[i])**2;
    best = Math.min(best, squared);
  }
  return best;
}

function sameMark(a,b) {
  const intersectX = Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)+1);
  const intersectY = Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)+1);
  const area = r=>(r.x1-r.x0+1)*(r.y1-r.y0+1);
  return intersectX*intersectY > 0.35*Math.min(area(a),area(b));
}

export function assessLeafPhoto(data,width,height) {
  const {light,leafy}=leafPixels(data,width*height);
  if (!hasResolvableLeaf(width,height,light,leafy)) return {needsCloseup:true, marks:[]};
  const regions=[3,6,12,22].flatMap(radius=>
    components(data,width,height,radius,light,findRidges(width,height,radius,light,leafy)));
  const candidates=regions.map(region=>({...region,distance:exampleDistance(region.features)}))
    .filter(region=>region.distance<=1.65).sort((a,b)=>a.distance-b.distance);
  const selected=[];
  for (const region of candidates) {
    if (selected.some(prior=>sameMark(prior,region))) continue;
    selected.push(region);
    if (selected.length===3) break;
  }
  return {needsCloseup:false, marks:selected};
}

export function suggestMarks(data,width,height) {
  return assessLeafPhoto(data,width,height).marks;
}

function markPhoto(context, marks, scaleX, scaleY) {
  const unit=Math.max(1,Math.max(context.canvas.width,context.canvas.height)/650);
  marks.forEach((mark,i)=>{
    const x=Math.max(0,(mark.x0-4)*scaleX), y=Math.max(0,(mark.y0-4)*scaleY);
    const w=(mark.x1+5)*scaleX-x, h=(mark.y1+5)*scaleY-y;
    context.lineWidth=3*unit;context.strokeStyle='#23180e';context.strokeRect(x,y,w,h);
    context.lineWidth=1.6*unit;context.strokeStyle='#ffbd4a';context.strokeRect(x,y,w,h);
    const tag=Math.ceil(16*unit);
    const tagX=Math.min(x,context.canvas.width-tag), tagY=y>=tag?y-tag:y+1;
    context.fillStyle='#241a11';context.fillRect(tagX,tagY,tag,tag);
    context.fillStyle='#fff3da';context.font='bold '+Math.round(12*unit)+'px sans-serif';
    context.textAlign='center';context.textBaseline='middle';
    context.fillText(String(i+1),tagX+tag/2,tagY+tag/2);
  });
}

export async function scanLeafMarks(photo,tr) {
  const image=new Image();
  image.src=photo;
  await image.decode();
  const scale=Math.min(1,720/Math.max(image.width,image.height));
  const sample=document.createElement('canvas');
  sample.width=Math.max(1,Math.round(image.width*scale));
  sample.height=Math.max(1,Math.round(image.height*scale));
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,sample.width,sample.height);
  const pixels = ctx.getImageData(0,0,sample.width,sample.height).data;
  const {needsCloseup,marks} = assessLeafPhoto(pixels,sample.width,sample.height);
  if (needsCloseup) {
    const text=tr('More leaf detail needed. Move closer until one leaf fills the frame, hold steady and take another photo.',
      'ഇല കൂടുതൽ വ്യക്തമായി കാണണം. ഒരു ഇല ചിത്രത്തിൽ നിറയുന്ന വിധം അടുത്തേക്ക് നീങ്ങി, ഫോൺ അനക്കാതെ വീണ്ടും ചിത്രമെടുക്കൂ.');
    return {photo,text,kind:'leaf-marks',count:0,needsCloseup:true};
  }
  const spotted = visiblePaddySpots(pixels,sample.width,sample.height);
  const finding = spotted
    ? tr('Possible dark leaf spots on paddy. Check the leaf in the field to confirm the cause.',
         'നെല്ലിലയിൽ ഇരുണ്ട പാടുകൾ ഉണ്ടാകാം. കാരണം ഉറപ്പാക്കാൻ ഇലയിലെ പാടുകൾ നേരിട്ട് പരിശോധിക്കൂ.')
    : tr('Dark spots are unclear. Take a closer photo of one leaf in good light.',
         'ഇരുണ്ട പാടുകൾ വ്യക്തമല്ല. നല്ല വെളിച്ചത്തിൽ ഒരു ഇലയുടെ അടുത്ത ചിത്രം എടുക്കൂ.');
  // The photo classifier supplies a name. Only the independent elongated-mark
  // detector supplies boxes, so label those separately in a combined result.
  const boxes = spotted ? marks.filter(mark => mark.distance < 0.3) : marks;
  const kind = spotted ? 'paddy-spot-photo' : 'leaf-marks';
  if (!boxes.length) return {photo,text:finding,kind,count:0};
  const summary = finding+' '+tr('Possible elongated marks in numbered boxes',
    'നമ്പറുള്ള ചതുരങ്ങളിൽ നീണ്ട പാടുകൾ ഉണ്ടാകാം')+' · '+boxes.length;
  const output=document.createElement('canvas');
  output.width=image.width;output.height=image.height;
  const draw=output.getContext('2d');
  draw.drawImage(image,0,0);
  markPhoto(draw,boxes,image.width/sample.width,image.height/sample.height);
  return {photo:output.toDataURL('image/jpeg',0.88),text:summary,kind,count:boxes.length};
}

