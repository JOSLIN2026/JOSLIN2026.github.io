import {spotEvidence} from './selected-spot.js';

// Identify compact brown patches with greener leaf tissue on opposite sides.
// All distances are measured on the scanner's 720-pixel working image.
export function spotFeatures(pixels, width, height) {
  const size = width * height;
  const warmth = new Float32Array(size);
  const light = new Uint8Array(size);
  const green = new Uint8Array(size);
  let greenCount = 0;
  for (let i = 0; i < size; i++) {
    const r = pixels[4 * i], g = pixels[4 * i + 1], b = pixels[4 * i + 2];
    warmth[i] = (r - g) / (r + g + 1);
    light[i] = (r + 2 * g + b) / 4;
    if (g > 45 && g > b * 1.35 && g > r * 0.94 && g - b > 20) {
      green[i] = 1;
      greenCount++;
    }
  }
  const greenFraction = greenCount / size;
  const peaks = [];
  let smoothSpot = 0;
  let broadLeafSpot = 0;
  let centralContrast = 0;
  // Ignore the outer margin where the surrounding leaf is unavailable.
  for (const radius of [3, 5, 8, 12, 18, 26]) {
    const d = Math.round(radius / Math.SQRT2);
    const axes = [radius, radius * width, d * (width + 1), d * (width - 1)];
    const ring = Array.from({length:16}, (_,k) => {
      const angle = k * Math.PI / 8;
      return Math.round(Math.cos(angle)*radius) + width*Math.round(Math.sin(angle)*radius);
    });
    const margin = radius * 2 + 1;
    for (let y = margin; y < height - margin; y += 1) {
      for (let x = margin; x < width - margin; x += 1) {
        const i = y * width + x;
        if (warmth[i] < -0.025 || light[i] < 24 || pixels[4*i+2] > pixels[4*i+1]*1.05) continue;
        if (Math.max(warmth[i-1], warmth[i+1], warmth[i-width], warmth[i+width]) < 0) continue;
        let pairs = 0;
        let contrast = 0;
        for (const step of axes) {
          const a = i - step, b = i + step;
          if (!green[a] || !green[b]) continue;
          const colorGap = warmth[i] - Math.max(warmth[a], warmth[b]);
          const lightGap = (Math.min(light[a], light[b]) - light[i]) / (light[i] + 32);
          if (colorGap < 0.053 || lightGap < 0.09) continue;
          pairs++;
          contrast += Math.min(colorGap, 0.38) + Math.min(lightGap, 0.85) * 0.19;
        }
        if (pairs < 2) continue;
        // A spot on a blade has a fairly uniform ring of lighter leaf.
        // Crossings between stems and bare soil tend to interrupt that ring.
        let clearTotal = 0, clearSquares = 0, clearWarm = 0, clearWarmSq = 0;
        let covered = 0, total = 0, squares = 0, warmTotal = 0, warmSquares = 0;
        for (const step of ring) {
          const j = i + step, v = light[j], w = warmth[j];
          if (green[j] && w < warmth[i] - 0.045 && v > light[i] * 1.08 + 3) {
            covered++; clearTotal+=v; clearSquares+=v*v; clearWarm+=w; clearWarmSq+=w*w;
          }
          total += v; squares += v*v; warmTotal += w; warmSquares += w*w;
        }
        // A larger spot can meet the edge of a broad leaf. Check agreement
        // across the part of the ring that still falls on that leaf.
        if (radius >= 5 && covered >= 10 && warmth[i] > 0.025) {
          const level = clearTotal/covered;
          const variation = Math.sqrt(Math.max(0,clearSquares/covered-level*level))/(level+1);
          const colorVariation = Math.sqrt(Math.max(0,clearWarmSq/covered-(clearWarm/covered)**2));
          if (x > width*.18 && x < width*.82 && y > height*.16 && y < height*.84 &&
              variation < .075 && colorVariation < .10) {
            centralContrast=Math.max(centralContrast,contrast/4 * (covered/16));
          }
          if (variation < .085 && colorVariation < .04) {
            const outer = radius*2;
            let flatSides = 0;
            for (const shift of [-outer,outer,-outer*width,outer*width]) {
              const j=i+shift;
              if (green[j] && Math.abs(light[j]-level)<level*.14 && Math.abs(warmth[j]-clearWarm/covered)<.055) flatSides++;
            }
            if (flatSides>=2) {
              const support = contrast/4 * (covered/16);
              if (radius <= 12) smoothSpot=Math.max(smoothSpot,support);
              else broadLeafSpot=Math.max(broadLeafSpot,support);
            }
          }
        }
        if (radius > 12 || covered < 15 || pairs < 3) continue;
        const mean = total/16;
        const texture = Math.sqrt(Math.max(0,squares/16-mean*mean))/(mean+1);
        const hueSpread = Math.sqrt(Math.max(0,warmSquares/16-(warmTotal/16)**2));
        if (texture > 0.13 || hueSpread > 0.085) continue;
        const strength = (contrast/4) / (1 + 5*texture + 5*hueSpread);
        peaks.push({x,y,radius,strength});
      }
    }
  }
  peaks.sort((a,b) => b.strength - a.strength);
  const selected = [];
  for (const peak of peaks) {
    if (selected.some(p => Math.hypot(p.x-peak.x,p.y-peak.y) < Math.max(p.radius,peak.radius)*1.6)) continue;
    selected.push(peak);
    if (selected.length === 20) break;
  }
  const top = selected[0]?.strength || 0;
  const third = selected[2]?.strength || 0;
  const strongCount = selected.filter(p => p.strength >= 0.13).length;
  const inner = selected.filter(p => p.x > width*.16 && p.x < width*.84 && p.y > height*.12 && p.y < height*.88);
  const innerTop = inner[0]?.strength || 0;
  return {greenFraction, features:[top, third, Math.log1p(strongCount),innerTop,smoothSpot,broadLeafSpot,centralContrast], selected};
}

// Roboflow dataset skido-trap-paddy-spot-photos/1: 18 training images.
const center = [0.2322128, 0.1590185, 1.707702, 0.218335, 0.2721983, 0.2415573, 0.3159307];
const scale = [0.0548655, 0.0461511, 0.6194293, 0.0682275, 0.0911147, 0.1302684, 0.0675795];
const kernelGamma = 0.14285714;
const intercept = 0.2584908;
const supportVectors = [
  {"coefficient": -1.0, "values": [-0.0797458, -0.4886954, -0.5188771, -1.1999617, 0.7418868, 0.8428044, -0.0790345]},
  {"coefficient": -1.0, "values": [-0.9788956, -0.1242816, 0.1357014, -0.5837801, -1.5567417, -0.8905051, -0.0539934]},
  {"coefficient": -0.9514762, "values": [-0.2844296, -1.1739882, -0.983308, -0.0253217, -0.0947371, -1.8543042, -0.7748557]},
  {"coefficient": -0.5844847, "values": [-1.0908076, -1.3397296, -0.983308, -0.6737748, -0.9204414, -0.7584798, -1.5336832]},
  {"coefficient": -0.4411607, "values": [-1.127623, -0.6863085, -0.983308, -1.3336331, -0.8097389, -1.1863365, -1.3280493]},
  {"coefficient": -1.0, "values": [0.5660692, 0.7319715, 0.7902799, 0.6586114, 0.4799745, 1.2146507, 1.0729161]},
  {"coefficient": -1.0, "values": [-0.0283073, 0.1676325, -0.5188771, 0.1806404, -0.4193877, 0.3945899, -0.0382344]},
  {"coefficient": 1.0, "values": [0.1285058, 0.4489622, 0.1357014, 0.3067425, 0.5563021, -0.5798749, 0.2722249]},
  {"coefficient": 1.0, "values": [0.1510678, 0.4970744, 0.1357014, 0.3248858, -0.1834747, 0.1724562, -1.1338604]},
  {"coefficient": 0.6801953, "values": [2.0615456, -1.3881117, -0.983308, 1.8612067, 1.7235766, 1.4711273, 1.7352596]},
  {"coefficient": 0.4552584, "values": [1.8622328, 1.0028311, 0.1357014, 1.7009283, 1.3903736, 1.2339648, 1.2780974]},
  {"coefficient": 1.0, "values": [0.0197073, 0.2035716, 0.6001323, 0.2192516, -0.0894586, 0.4243751, -0.767739]},
  {"coefficient": 0.7780153, "values": [0.7707546, 1.0888764, 1.8170134, 0.8232103, 0.8684885, 0.6069441, 1.5504211]},
  {"coefficient": 0.0636527, "values": [1.1560229, 2.1547627, 1.8170134, 1.1330258, 1.4228259, 0.3131434, 1.2712128]},
  {"coefficient": 1.0, "values": [-1.7753895, -1.5265124, -1.6378865, -1.224285, -1.8361057, -1.8543042, -1.1045524]}
];

// The image-level labels do not supply locations. Only show a symptom name
// when the field-photo decision and a local spot cue both support it.
export function visiblePaddySpots(pixels, width, height) {
  const {features, greenFraction, selected} = spotFeatures(pixels, width, height);
  const centralContrast = features[6];
  if (greenFraction < 0.12) return false;
  const evidence = spotEvidence(pixels,width,height);
  // Rounded beyond the training extremes (1.92 for spotted leaves,
  // 3.87 for unclear views). Defer to the existing model between them.
  if (evidence >= 4) return true;
  if (evidence < 1.5 || (!selected.length && centralContrast < 0.28)) return false;
  const normalized = features.map((value, i) => (value-center[i])/scale[i]);
  let margin = intercept;
  let similarity = 0;
  for (const vector of supportVectors) {
    const distance = normalized.reduce((sum, value, i) => sum + (value-vector.values[i])**2, 0);
    const match = Math.exp(-kernelGamma * distance);
    margin += vector.coefficient * match;
    similarity = Math.max(similarity, match);
  }
  // Threshold selected on the four validation photos. Abstain on unfamiliar images.
  return similarity >= 0.09 && margin >= 0.20;
}
