import { runtime } from '../vision.js';
let model, bank;
function decode(tf, bytes) {
  const length=new DataView(bytes).getUint32(0,true);
  if(length>65536)throw Error('Invalid header');
  const config=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  if(config.version!==1||config.size!==192||config.labels.length!==6)throw Error('Model version');
  let pos=4+length;
  function floats(n) {
    pos+=4*n;
    return new Float32Array(bytes.slice(pos-4*n,pos));
  }
  function parse(block) {
    if(block.ops)return {skip:block.skip,ops:block.ops.map(parse)};
    if(block.se)return {se:block.se.map(parse)};
    const [out,input,kh,kw]=block.shape;
    const scale=floats(out),bias=tf.tensor1d(floats(out));
    const count=input*kw*kh,q=new Int8Array(bytes,pos,out*count);
    pos+=q.length;
    const w=new Float32Array(q.length);
    for(let i=0;i<q.length;++i)w[i]=scale[Math.floor(i/count)]*q[i];
    const kernel=tf.tidy(()=>tf.tensor4d(w,block.shape).transpose(block.dw?[2,3,0,1]:[2,3,1,0]));
    return {...block,bias,kernel};
  }
  const layers=config.ops.map(parse);
  const head=tf.tensor2d(floats(6*576),[6,576]),bias=tf.tensor1d(floats(6));
  if(pos!==bytes.byteLength)throw Error('Weight length');
  return {...config,layers,head,bias};
}
function apply(tf,x,block) {
  if(block.ops){
    const z=block.ops.reduce((y,op)=>apply(tf,y,op),x);
    return block.skip?tf.add(z,x):z;
  }
  const hard=a=>tf.div(tf.clipByValue(tf.add(a,3),0,6),6);
  if(block.se){
    const squeeze=tf.mean(x,[1,2],true);
    return tf.mul(x,hard(block.se.reduce((y,op)=>apply(tf,y,op),squeeze)));
  }
  const conv=block.dw?tf.depthwiseConv2d:tf.conv2d;
  const h=tf.add(conv(x,block.kernel,block.stride,block.pad,'NHWC',1,'floor'),block.bias);
  return block.act==='swish'?tf.mul(h,hard(h)):block.act==='relu'?tf.relu(h):h;
}
async function load(tf) {
  await tf.ready();
  const file=await fetch('./assets/leaf-v1.dat');
  if(!file.ok)throw Error('Comparison unavailable');
  return decode(tf,await file.arrayBuffer());
}
export async function comparePixels(pixels){
  const tf=await runtime();
  if(!model)model=load(tf).catch(e=>{model=null;throw e;});
  const net=await model;
  const output=tf.tidy(()=>{
    const input=tf.tensor4d(pixels,[1,net.size,net.size,3],'float32');
    const normalized=input.div(255).sub([.485,.456,.406]).div([.229,.224,.225]);
    const z=net.layers.reduce((v,b)=>apply(tf,v,b),normalized);
    const descriptor=tf.mean(z,[1,2]);
    const scores=tf.softmax(tf.matMul(descriptor,net.head,false,true).add(net.bias));
    return tf.concat([scores,descriptor],1);
  });
  try{
    const data=await output.data(), scores=Array.from(data.slice(0,6));
    const vector=unit(data.subarray(6));
    if(!scores.every(Number.isFinite))throw Error('Invalid result');
    const best=Math.max(...scores);
    return {scores,vector,key:best>=net.cutoff?net.labels[scores.indexOf(best)]:null};
  } finally{output.dispose();}
}

// Cosine search uses the same 576 pooled features as the classifier.
// Each photo is stored alongside its signed 8-bit descriptor. Only selected
// references need to be decoded into images, including when offline.
function unit(values) {
  let sum=0;
  for (const x of values) sum+=x*x;
  if (!(sum>0) || !Number.isFinite(sum)) throw Error('Invalid feature vector');
  const scale=1/Math.sqrt(sum);
  return Float32Array.from(values,x=>x*scale);
}

async function loadBank(){
  const response=await fetch('./assets/leaf-bank-v1.dat');
  if(!response.ok) throw Error('Reference photos unavailable');
  const bytes=await response.arrayBuffer();
  const length=new DataView(bytes).getUint32(0,true);
  if (length>65536) throw Error('Invalid bank header');
  const metadata=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  if (metadata.version!==1 || metadata.dim!==576 || metadata.entries.length!==120)
    throw Error('Unexpected reference version');
  let pos=4+length;
  const items=metadata.entries.map(([id,key,size])=>{
    const vector=unit(new Int8Array(bytes,pos,metadata.dim));
    pos+=metadata.dim;
    const image=new Uint8Array(bytes,pos,size);
    pos+=size;
    return {id,key,vector,image};
  });
  if (pos!==bytes.byteLength) throw Error('Invalid photo bank length');
  return items;
}

export function nearestPhotos(query,references,needsCloseup=false) {
  const ranked=references.map(ref=>{
    let cosine=0;
    for(let i=0;i<query.vector.length;i++) cosine+=query.vector[i]*ref.vector[i];
    return {ref,cosine};
  }).sort((a,b)=>b.cosine-a.cosine);
  const nearest=ranked[0];
  // Keep the visual search separate from the stricter decision to display a name.
  const minimum=needsCloseup ? .70 : .60;
  if(!nearest || nearest.cosine<minimum) return null;
  const key=nearest.ref.key===query.key ? query.key : null;
  if(needsCloseup && !key) return null;
  const photos=ranked.filter(hit=>(!key || hit.ref.key===key) && hit.cosine>=minimum)
                     .slice(0,3).map(hit=>hit.ref);
  return {key,photos};
}

export async function compareLeaf(src,needsCloseup=false) {
  const photo=new Image();
  photo.src=src;
  await photo.decode();
  if(Math.min(photo.naturalWidth,photo.naturalHeight)<120)return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(photo,0,0,192,192);
  const rgba=ctx.getImageData(0,0,192,192).data;
  const pixels=new Uint8Array(192*192*3);
  let green=0,sum=0,square=0;
  for(let i=0,j=0;i<rgba.length;i+=4){
    const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
    pixels[j++]=r;pixels[j++]=g;pixels[j++]=b;
    if(g>b*1.07 && g>=r*.85 && g>30)green++;
    sum+=g;square+=g*g;
  }
  const n=192*192;
  if(green<n*.05 || square/n-(sum/n)**2<65)return null;
  const query=await comparePixels(pixels);
  if(!bank) bank=loadBank().catch(error=>{bank=null;throw error;});
  return nearestPhotos(query,await bank,needsCloseup);
}
