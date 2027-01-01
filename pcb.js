// A decorative, millimetre-inspired board model. The artwork is not fabrication data.
import * as T from './vendor/three.js';

function paint(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  draw(ctx);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Procedural studio reflection for the connector shell, copper and solder.
function studio() {
  const map = paint(512, 256, c => {
    c.fillStyle = '#283541';
    c.fillRect(0, 0, 512, 256);
    for (const [x,y,w,h,color] of [
      [0,0,512,58,'#d0e6ec'], [0,172,512,84,'#152230'],
      [0,70,120,29,'#f7fff9'], [145,85,62,83,'#9effe0'],
      [293,52,150,77,'#ffffff'], [432,122,80,18,'#87c5ff'],
      [32,145,80,12,'#ffdfab']
    ]) {
      c.fillStyle = color;
      c.fillRect(x,y,w,h);
    }
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

const holes = [[-3.55,2.55],[3.55,2.55],[-3.55,-2.55],[3.55,-2.55]];
function outline() {
  const s = new T.Shape();
  s.moveTo(-3.63,-3);
  s.lineTo(3.63,-3); s.quadraticCurveTo(4,-3,4,-2.63);
  s.lineTo(4,2.63); s.quadraticCurveTo(4,3,3.63,3);
  s.lineTo(-3.63,3); s.quadraticCurveTo(-4,3,-4,2.63);
  s.lineTo(-4,-2.63); s.quadraticCurveTo(-4,-3,-3.63,-3);
  for (const [x,y] of holes) {
    const hole = new T.Path();
    hole.absarc(x,y,0.195,0,Math.PI*2,true);
    s.holes.push(hole);
  }
  return s;
}

function boardArt(rear) {
  return paint(2048,1536,c => {
    c.scale(2.56,2.56);
    const base = c.createLinearGradient(80,10,790,520);
    base.addColorStop(0,'#0a5448');
    base.addColorStop(.7,'#073c37');
    base.addColorStop(1,'#075247');
    c.fillStyle=base; c.fillRect(0,0,800,600);
    const line=(points,color='#20917a',width=3)=>{
      c.strokeStyle=color; c.lineWidth=width; c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.stroke();
    };
    const via=(x,y,r=4)=>{
      c.fillStyle='#dcad5c'; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
      c.fillStyle='#0b2226'; c.beginPath(); c.arc(x,y,r*.52,0,Math.PI*2); c.fill();
    };
    const label=(str,x,y,size=10)=>{
      c.font='bold '+size+'px monospace'; c.fillStyle='#e3f4dc'; c.fillText(str,x,y);
    };
    const silk=(x,y,w,h)=>{
      c.strokeStyle='#ccedd2'; c.lineWidth=1.3; c.strokeRect(x,y,w,h);
    };
    c.lineJoin='round'; c.lineCap='round';
    // Fan the four buses out from the QFP. A few exposed pads highlight the route.
    for(let side=0;side<4;side++){
      c.save(); c.translate(400,300); c.rotate(side*Math.PI/2);
      for(let i=-8;i<=8;i++) {
        const x=i*13.5, end=i*31, y=165+(8-Math.abs(i))*5;
        const y2=side%2 ? 355-Math.abs(i)*8 : 260;
        const knee=Math.min(Math.abs(end-x),y2-y-14);
        const turn=x+Math.sign(i)*knee;
        const points=[[x,-117],[x,-y],[turn,-y-knee],[turn,-y2]];
        line(points,'#062d2b',6.3);
        line(points,i%5===0?'#53cda6':'#22947c',3.8);
        via(turn,-y2,4.3);
      }
      for(let i=0;i<7;i++){
        const x=113+i*12;
        line([[x,-114],[x,-132],[x+67,-199],[x+67,-213]],'#2c9e86',2.6);
        via(x+67,-213,3.5);
      }
      c.restore();
    }
    for (const m of [0,1]) {
      c.save();
      if(m){c.translate(800,600);c.rotate(Math.PI)}
      silk(100,20,600,40);
      for(let i=0;i<20;i++) via(115+i*30,40,10);
      for(let i=0;i<6;i++){
        const k=i*9;
        line([[115+k,58],[115+k,80],[67+k,128],[67+k,190]],'#2c9b7f',3.5);
        via(67+k,190);
      }
      for(let i=0;i<9;i++) via(23,180+i*26,3);
      if(!m) label('3V3   GND   IO2   IO4   CLK   SDA   SCL   RX    TX',111,78,10);
      for(let i=0;i<5;i++){
        const k=i*11;
        line([[23+k,380],[23+k,450],[93+k,520]],'#1f856c',4);
        via(93+k,520);
      }
      c.restore();
    }
    silk(251,151,298,298);
    for(let i=0;i<8;i++) via(230+i*49,481,3.8);
    if(rear){
      c.fillStyle='#063632';c.fillRect(255,155,290,290);
      for(let j=0;j<9;j++) for(let i=0;i<9;i++) via(288+i*28,188+j*28);
      label('JOSLIN JOSEPH   /   PCB STUDY',290,430,13);
      return;
    }
    for(const [x,y,w,h] of [[210,230,34,140],[40,220,83,160],[583,236,95,130],[590,105,136,82],[90,402,95,92],[206,415,32,62],[111,116,81,68]])silk(x,y,w,h);
    label('J1',68,216); label('U1',251,139); label('U2',584,230);
    label('SW1',126,510); label('SW2',139,109); label('C8',215,221);
    label('EN',705,422); label('TX',705,457); label('RX',705,492);
    c.fillStyle='#062f2e';c.fillRect(292,492,215,36); label('JOSLIN  /  REV 1.0',309,516,16); label('PWR',736,391,11);
  for(let j=0;j<8;j++) for(let i=0;i<8;i++) via(316+i*24,216+j*24,5);
    // Contact shadows on the solder mask.
    for(const [x,y,w,h] of [[30,225,85,150],[599,250,65,100],[103,412,71,71],[117,120,68,60],[102,24,598,34],[102,544,598,34],[601,117,115,61]]) {
      c.fillStyle='#03151a'; c.shadowColor='#00191b'; c.shadowBlur=27;
      c.shadowOffsetY=11; c.fillRect(x,y,w,h);
    }
  });
}

function chipArt(){
  return paint(768,768,c=>{
    const finish=c.createLinearGradient(0,0,640,680);
    finish.addColorStop(0,'#252e36'); finish.addColorStop(1,'#0b141f');
    c.fillStyle=finish; c.fillRect(0,0,768,768);
    c.fillStyle='#809297'; c.beginPath(); c.arc(52,52,16,0,2*Math.PI); c.fill();
    c.fillStyle='#93afa8'; c.font='bold 26px monospace'; c.fillText('U1',92,63);
    c.fillStyle='#98ada9';c.fillText('REV.01',595,63);
    c.lineWidth=54; c.lineJoin='round'; c.strokeStyle='#82ffcf';
    for(let offset of [-8,208]) {
      c.beginPath(); c.moveTo(210+offset,214); c.lineTo(342+offset,214);
      c.lineTo(342+offset,402); c.lineTo(284+offset,460); c.lineTo(217+offset,460);
      c.lineTo(177+offset,420); c.lineTo(177+offset,374); c.stroke();
    }
    c.textAlign='center';c.fillStyle='#edfff9';c.font='bold 53px monospace';
    c.fillText('JOSLIN JOSEPH',384,591);
    c.fillStyle='#95aca9';c.font='30px monospace'; c.fillText('E M B E D D E D',384,655);
  });
}

function buildBoard() {
  const board = new T.Group();
  const material=(color,metalness=0,roughness=.52)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const gold=material(0xffc263,.88,.25), tin=material(0xc3cbd2,.91,.3);
  const plastic=material(0x10181f,.14,.52), body=material(0x121d26,.34,.43);
  const ceramic=material(0xc79358,.28), rim=material(0x167060,.36,.33);
  const base=new Map(), chip=new Map(), pins=new Map();
  let grouped=base;
  function part(g,m,x=0,y=0,z=0) {
    g.translate(x,y,z);
    if (!grouped.has(m)) grouped.set(m,[]);
    grouped.get(m).push(g.index ? g.toNonIndexed() : g);
  }
  function box(m,x,y,z,w,h,d,round=0){
    const g=round ? new T.RoundedBoxGeometry(w,h,d,1,round) : new T.BoxGeometry(w,h,d);
    part(g,m,x,y,z);
  }
  function cyl(m,x,y,z,r,h) {
    const g=new T.CylinderGeometry(r,r,h,32);
    g.rotateX(Math.PI/2); part(g,m,x,y,z);
  }
  const shape=outline();
  part(new T.ExtrudeGeometry(shape,{depth:.17,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2}),rim,0,0,-.17);
  for(const rear of [false,true]){
    const skin=new T.ShapeGeometry(shape);
    const {position,uv}=skin.attributes;
    for(let i=0;i<position.count;i++) uv.setXY(i,.5+position.getX(i)/8,.5+position.getY(i)/6);
    part(skin,new T.MeshStandardMaterial({map:boardArt(rear),metalness:.12,roughness:.58,side:T.DoubleSide}),0,0,rear?-.184:.014);
    for(const [x,y] of holes) part(new T.RingGeometry(.187,.321,48),gold,x,y,rear?-.194:.024);
  }
  for(const [x,y] of holes) {
    part(new T.TorusGeometry(.197,.016,10,44),gold,x,y,.024);
    const sleeve=new T.CylinderGeometry(.187,.187,.205,48,1,true);
    sleeve.rotateX(Math.PI/2); gold.side=T.DoubleSide;
    part(sleeve,gold,x,y,-.08);
  }
  // Two rows of header pins and solder tails.
  for(const sign of [-1,1]){
    const y=sign*2.6;
    for(let i=0;i<20;i++){
      const x=(i-9.5)*.3;
      box(plastic,x,y,.119,.298,.30,.208,.037);
      box(gold,x,y,.191,.08,.08,.96,.012);
      cyl(tin,x,y,-.2,.087,.045);
    }
  }
  // QFP, pin-one marker and bent leads.
  grouped=chip;
  box(body,0,0,.226,2.65,2.65,.352,.066);
  box(plastic,0,0,.26,2.659,2.659,.047,.006);
  const face=new T.MeshStandardMaterial({map:chipArt(),metalness:.14,roughness:.68});
  part(new T.PlaneGeometry(2.54,2.54),face,0,0,.405);
  grouped=pins;
  for (let j=0;j<4;j++){
    for(let i=-8;i<=8;i++){
      const lead=(m,offset,z,length,height)=>{
        const s=j<2?1:-1;
        const v=i*.135;
        if(j%2===0) box(m,v,s*offset,z,.072,length,height);
        else box(m,s*offset,v,z,length,.072,height);
      };
      lead(gold,1.54,.031,.25,.03);
      lead(tin,1.524,.061,.194,.052);
      lead(tin,1.438,.145,.051,.19);
      lead(tin,1.365,.218,.189,.05);
    }
  }
  grouped=base;
  // USB-C shell, tongue, terminals, and two tactile switches.
  box(tin,-3.616,0,.236,1.02,1.466,.434,.121);
  box(plastic,-4.112,0,.236,.045,1.287,.286,.022);
  box(body,-4.139,0,.23,.028,.967,.09,.012);
  for(let i=-5;i<=5;i++) box(gold,-4.154,i*.078,.225,.021,.042,.042);
  for(const sign of [-1,1]){
    box(plastic,-3.8,sign*.398,.451,.26,.118,.009,.004);
    box(body,-3.273,sign*.694,.147,.228,.146,.254);
    const x=sign>0?-2.49:-2.63,y=sign>0?1.50:-1.47;
    box(plastic,x,y,.144,.699,.656,.238,.032);
    box(tin,x,y,.275,.64,.615,.043,.02);
    cyl(plastic,x,y,.379,.196,.188);cyl(body,x,y,.477,.156,.012);
    for(const a of [-1,1])for(const b of [-1,1]) {
      cyl(body,x+a*.244,y+b*.228,.304,.038,.022);
      box(tin,x+a*.368,y+b*.202,.074,.131,.106,.111);
    }
  }
  // SMD parts, a crystal can, supporting IC and test pads.
  function smd(x,y,vertical=false,m=ceramic) {
    const w=vertical ? .106:.263, h=vertical ? .263:.106;
    box(m,x,y,.087,w,h,.13,.013);
    for(const s of [-1,1]) box(tin,x+(vertical?0:s*.112),y+(vertical?s*.112:0),.088,
      vertical ? .111:.054,vertical ? .054:.111,.135);
  }
  for (let i=-3;i<=3;i++) smd(-1.73,i*.2,false,i%3?ceramic:body);
  for(const s of [-1,1]) for(let i=0;i<4;i++){
    smd(-2.95+i*.175,s*1.994,true);
    smd(-1.811,s*(1.166+i*.211),false,i%2?body:ceramic);
    smd(1.917+i*.191,s*.878,true,body);
  }
  box(plastic,2.306,0,.18,.666,1.055,.302,.044);
  cyl(tin,2.14,.326,.333,.052,.014);
  for(const s of [-1,1]) for(let i=-2;i<=2;i++){
    box(tin,2.306+s*.4,i*.193,.087,.227,.085,.117);
  }
  box(body,2.58,1.51,.13,1.221,.643,.208,.075);
  box(tin,2.58,1.51,.286,1.124,.567,.222,.097);
  box(body,2.58,-1.45,.164,.664,.659,.301,.066);
  cyl(tin,2.58,-1.45,.346,.291,.184);
  cyl(body,2.58,-1.45,.442,.228,.026);
  for(let i=0;i<6;i++) cyl(gold,3.564,.244*i-.451,.047,.073,.047);
  const glow=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#fff'); g.addColorStop(.22,'#ffffff78');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  for(const [i,color] of [0x58ffbc,0x41eaff,0xffab38].entries()){
    const y=-1.186-i*.347;
    smd(3.553,y,false,plastic);
    box(new T.MeshBasicMaterial({color:0xe6fffa}),3.553,y,.18,.149,.093,.077);
    const lamp=new T.Sprite(new T.SpriteMaterial({map:glow,color,blending:T.AdditiveBlending,depthWrite:false}));
    lamp.position.set(3.553,y,.238); lamp.scale.setScalar(.836);
    board.add(lamp);
  }
  // Batch by material so pins, traces and components need few draw calls.
  for(const [name,set] of Object.entries({base,chip,pins})){
    const layer=new T.Group();layer.name=name;board.add(layer);
    for(const [mat,list] of set){
    const g=list.length===1?list[0]:T.mergeGeometries(list);
    layer.add(new T.Mesh(g,mat));
    if(list.length>1) for(const piece of list) piece.dispose();
    }
  }
  return board;
}

const stage = document.getElementById('model');
const hero = document.getElementById('hero');
const canvas = stage.querySelector('canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 901px)');
const reset = document.getElementById('reset');
const clamp = (x,min=0,max=1) => Math.min(max,Math.max(min,x));

function mount() {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new T.Scene();
  scene.environment=studio();scene.environmentIntensity=.46;
  const camera=new T.PerspectiveCamera(33,1,.1,60);
  camera.position.z=16;
  const key=new T.DirectionalLight(0xfff8ee,1.70);
  key.position.set(-3,6,6);
  const fill=new T.DirectionalLight(0x88ffed,1.78);
  fill.position.set(5,3,-3);
  scene.add(new T.HemisphereLight(0xc5e2ff,0x4dd3ae,.59),key,fill);
  const board=buildBoard();
  const chip=board.getObjectByName('chip'), pins=board.getObjectByName('pins');
  scene.add(board);

  let rx=0,ry=0,progress=0,raf=0,visible=true,drag;
  function draw(){
    raf=0;
    if(!visible) return;
    const t=progress, lift=clamp((t-.16)/.84);
    const s=lift*lift*(3-2*lift);
    board.rotation.set(-.59-.40*t+rx, -.22+.44*t+ry, -.38+1.02*t, 'XYZ');
    board.position.y=.31-.64*s;
    board.scale.setScalar(1-.045*s-.105*clamp((Math.abs(ry)+Math.abs(rx))*1.5));
    chip.position.z=1.91*s;
    pins.position.z=.79*s;
    renderer.render(scene,camera);
    stage.classList.add('ready');
  }
  function schedule(){
    if(visible && !raf) raf=requestAnimationFrame(draw);
  }
  function onScroll(){
    if(!visible) return;
    const r=hero.getBoundingClientRect(), mobile=stage.getBoundingClientRect();
    const desktopDistance=Math.max(320,r.height-innerHeight*.93);
    const start=clamp(innerHeight*.78-mobile.height*.5,280,mobile.top+scrollY);
    const amount=wide.matches ? -r.top/desktopDistance :
      (start-mobile.top)/Math.max(175,start-114);
    const next=reduce.matches ? 0 : clamp(amount);
    if(progress!==next) {progress=next;schedule();}
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,1440/w));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.position.z=Math.max(14.8,17.4/camera.aspect);
    camera.updateProjectionMatrix();
    onScroll();schedule();
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible){onScroll();schedule();}
  },{rootMargin:'100px'}).observe(stage);
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',resize);
  reduce.addEventListener('change',onScroll);
  function restore(){rx=ry=0;schedule();}
  reset.addEventListener('click',restore);
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,rx,ry};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    ry=drag.ry+(e.clientX-drag.x)*.012;
    if(e.pointerType!=='touch')rx=drag.rx+(e.clientY-drag.y)*.01;
    schedule();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.classList.remove('held')});
  canvas.addEventListener('keydown',e=>{
    switch(e.key) {
      case 'ArrowLeft':ry-=.21;break;
      case 'ArrowRight':ry+=.21;break;
      case 'ArrowUp':rx-=.21;break;
      case 'ArrowDown':rx+=.21;break;
      case 'Home':restore();break;
      default:return;
    }
    e.preventDefault();schedule();
  });
  canvas.addEventListener('webglcontextlost',()=>stage.classList.remove('ready'));
  canvas.addEventListener('webglcontextrestored',resize);
  resize();
}
try { mount(); } catch(error) {
  console.warn('Showing the still view of the PCB.',error);
}
