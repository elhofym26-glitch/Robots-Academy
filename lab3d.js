/*! أكاديمية الروبوتات — lab3d.js
 * محرك المعمل ثلاثي الأبعاد (three.js). كل المشهد والفيزياء هنا.
 */
/* ================= Lab3D — the 3D workbench + mission ================= */
window.Lab3D=(function(){
'use strict';
const T=window.THREE;
let renderer,scene,camera,canvas,host=null,built=false,hasGL=true;
let mode='hero',dirty=true,clock=0;
const H={msg:()=>{},steps:()=>{},pass:()=>{},fail:()=>{},state:()=>{}};
const AR=n=>String(Math.round(n)).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);

/* ---------- world (cm) ---------- */
const ROOM={w:300,wallZ:-300,backZ:60},LEN=22,WID=16,TRACK=14,TAU=.2,MAXT=14,START={x:0,z:-40};
const ST={part:null,mounted:false,wires:[],pending:null,tested:false,wired:false};
let S={};
function resetState(){S={x:START.x,z:START.z,th:0,vl:0,vr:0,tl:0,tr:0,t:0,run:false,done:false,moved:false,still:0,prog:null,dist:0,wr:0,ok:null,msg:''};S.dist=sense();}
function sense(){
  const hx=Math.sin(S.th),hz=-Math.cos(S.th),ox=S.x+hx*LEN/2,oz=S.z+hz*LEN/2;let best=400;
  const hit=t=>{if(t>0&&t<best)best=t};
  if(hz<-1e-6)hit((ROOM.wallZ-oz)/hz);if(hz>1e-6)hit((ROOM.backZ-oz)/hz);
  if(hx>1e-6)hit((ROOM.w/2-ox)/hx);if(hx<-1e-6)hit((-ROOM.w/2-ox)/hx);
  return Math.max(0,best);
}
function corners(){const c=Math.cos(S.th),s=Math.sin(S.th),r=[];
  for(const[a,b]of[[-WID/2,-LEN/2],[WID/2,-LEN/2],[WID/2,LEN/2],[-WID/2,LEN/2]])r.push([S.x+a*c+b*s,S.z+a*s-b*c]);return r;}

/* ---------- geometry helpers ---------- */
const MAT=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.62,metalness:.18},o||{}));
function edges(mesh,color,opacity){
  const e=new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color:color,transparent:true,opacity:opacity==null?.55:opacity}));
  mesh.add(e);return e;
}
function tex(size,draw){
  const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');draw(x,size);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
let glowTex=null;
function glowTexture(){if(glowTex)return glowTex;glowTex=tex(128,(x,s)=>{const g=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,s,s)});return glowTex;}

/* ---------- scene objects ---------- */
let robot,wheelL,wheelR,beam,bench,room,sensorG,slot,wireGroup,pins=[],boardMeshes=[],labels=[],particles;
const cam={az:.55,pol:.92,dist:150,tx:0,ty:26,tz:-8};

function makePin(id,side,x,y,z,parent){
  const col=side==='s'?0x22d3ee:0x34d399;
  const m=new T.Mesh(new T.SphereGeometry(.75,12,10),new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.85,roughness:.3,metalness:.4}));
  m.position.set(x,y,z);parent.add(m);
  const spr=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),color:col,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));
  spr.scale.set(4.4,4.4,1);spr.position.copy(m.position);parent.add(spr);
  const h=new T.Mesh(new T.SphereGeometry(2.2,8,6),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  h.position.copy(m.position);parent.add(h);
  const lab=document.createElement('div');lab.className='pinlab '+(side==='s'?'s':'b');lab.textContent=id;
  const p={id,side,mesh:m,hit:h,lab,spr,base:col};h.userData.pin=p;pins.push(p);labels.push(lab);return p;
}

function buildRobot(){
  robot=new T.Group();
  const bodyMat=MAT(0x2c3f5e,{roughness:.42,metalness:.55});
  const plate=new T.Mesh(new T.BoxGeometry(WID,1.6,LEN),bodyMat);plate.position.y=8;robot.add(plate);edges(plate,0x22d3ee,.35);boardMeshes.push(plate);
  const deck=new T.Mesh(new T.BoxGeometry(WID-3,3.4,LEN-7),MAT(0x18233a,{roughness:.65,metalness:.25}));deck.position.set(0,10.5,2);robot.add(deck);boardMeshes.push(deck);
  const wheelG=new T.CylinderGeometry(5,5,3,20);
  const wMat=MAT(0x0d1320,{roughness:.95,metalness:.05});
  wheelL=new T.Mesh(wheelG,wMat);wheelL.rotation.z=Math.PI/2;wheelL.position.set(-WID/2-1,5,2);robot.add(wheelL);
  const hub=new T.Mesh(new T.CylinderGeometry(2,2,3.2,16),MAT(0xfbbf24,{roughness:.4,metalness:.5}));
  hub.rotation.z=Math.PI/2;hub.position.copy(wheelL.position);hub.position.x-=.2;robot.add(hub);
  wheelR=wheelL.clone();wheelR.position.x=WID/2+1;robot.add(wheelR);
  const hr=hub.clone();hr.position.x=WID/2+1.2;robot.add(hr);
  const ball=new T.Mesh(new T.SphereGeometry(2.2,14,12),MAT(0x64748b,{metalness:.7,roughness:.3}));ball.position.set(0,2.6,8);robot.add(ball);
  const pcb=new T.Mesh(new T.BoxGeometry(12,.8,8),MAT(0x14532d,{roughness:.55}));pcb.position.set(0,12.6,3);robot.add(pcb);edges(pcb,0x34d399,.3);boardMeshes.push(pcb);
  const chip=new T.Mesh(new T.BoxGeometry(4.6,1.1,3.4),MAT(0x0b0f18,{roughness:.8}));chip.position.set(-1,13.4,3.6);robot.add(chip);
  const usb=new T.Mesh(new T.BoxGeometry(3,1.6,2.2),MAT(0xcbd5e1,{metalness:.8,roughness:.25}));usb.position.set(3.4,13.2,6.2);robot.add(usb);
  [['5V',-4.5],['GND',-1.5],['D2',1.5],['D3',4.5]].forEach(([id,x])=>makePin(id,'b',x,13.4,0,robot));
  const bat=new T.Mesh(new T.BoxGeometry(7,3,4),MAT(0x1f2937));bat.position.set(-2,10.4,-6);robot.add(bat);
  const batTop=new T.Mesh(new T.BoxGeometry(7.2,.5,1.6),MAT(0xef4444,{emissive:0x7f1d1d,emissiveIntensity:.3}));batTop.position.set(-2,12,-6.8);robot.add(batTop);
  slot=new T.Mesh(new T.BoxGeometry(11,.9,4.6),new T.MeshBasicMaterial({color:0xfbbf24,transparent:true,opacity:.45}));
  slot.position.set(0,9.1,-LEN/2-2.4);robot.add(slot);
  const slotEdges=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(11,1.6,4.6)),new T.LineBasicMaterial({color:0xfbbf24}));
  slot.add(slotEdges);
  const slotLabel=document.createElement('div');slotLabel.className='pinlab';slotLabel.style.borderColor='#fbbf24';slotLabel.style.color='#fde68a';slotLabel.textContent='حط الحساس هنا';
  slot.userData.label=slotLabel;
  sensorG=new T.Group();sensorG.position.set(0,8.6,-LEN/2-2.2);sensorG.visible=false;
  const sb=new T.Mesh(new T.BoxGeometry(10,4.6,2.6),MAT(0x1d4ed8,{roughness:.5}));sensorG.add(sb);edges(sb,0x93c5fd,.35);
  for(const sx of[-1,1]){
    const e=new T.Mesh(new T.CylinderGeometry(1.8,1.8,2.6,18),MAT(0xdbe4ef,{metalness:.85,roughness:.2}));
    e.rotation.x=Math.PI/2;e.position.set(sx*2.8,0,-1.7);sensorG.add(e);
    const i=new T.Mesh(new T.CylinderGeometry(.9,.9,2.7,14),MAT(0x0b1220,{roughness:.9}));i.rotation.x=Math.PI/2;i.position.set(sx*2.8,0,-1.75);sensorG.add(i);
  }
  [['VCC',-3.2],['SIG',0],['GND',3.2]].forEach(([id,x])=>makePin(id,'s',x,2.9,0,sensorG));
  wireGroup=new T.Group();robot.add(wireGroup);robot.add(sensorG);
  const shTex=tex(128,(x,sz)=>{const g=x.createRadialGradient(sz/2,sz/2,0,sz/2,sz/2,sz/2);
    g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.55,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g;x.fillRect(0,0,sz,sz)});
  const shadow=new T.Mesh(new T.PlaneGeometry(30,40),new T.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.35,1);robot.add(shadow);
  scene.add(robot);
}

function buildBench(){
  bench=new T.Group();scene.add(bench);
  const topTex=tex(256,(x,s)=>{x.fillStyle='#101a2e';x.fillRect(0,0,s,s);
    x.strokeStyle='rgba(56,189,248,.16)';x.lineWidth=2;
    for(let i=0;i<=s;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,s);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(s,i);x.stroke();}});
  topTex.wrapS=topTex.wrapT=T.RepeatWrapping;topTex.repeat.set(4,3);
  const top=new T.Mesh(new T.PlaneGeometry(300,220),new T.MeshStandardMaterial({map:topTex,roughness:.92,metalness:.05}));
  top.rotation.x=-Math.PI/2;top.position.y=0;bench.add(top);
  const frame=new T.Mesh(new T.BoxGeometry(304,9,224),MAT(0x0a1222,{roughness:.8}));frame.position.y=-4.6;bench.add(frame);edges(frame,0x22d3ee,.5);
  const pad=new T.Mesh(new T.CircleGeometry(52,48),new T.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:.06}));
  pad.rotation.x=-Math.PI/2;pad.position.y=.15;bench.add(pad);
  const ring=new T.Mesh(new T.TorusGeometry(52,.35,8,64),new T.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:.35}));
  ring.rotation.x=Math.PI/2;ring.position.y=.2;bench.add(ring);
  const floor=new T.Mesh(new T.PlaneGeometry(1400,1400),MAT(0x05080f,{roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-70;bench.add(floor);
  const g=new T.BufferGeometry();const pos=new Float32Array(80*3);
  for(let i=0;i<80;i++){pos[i*3]=(Math.random()-.5)*320;pos[i*3+1]=Math.random()*120+6;pos[i*3+2]=(Math.random()-.5)*220;}
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  particles=new T.Points(g,new T.PointsMaterial({color:0x67e8f9,size:1.6,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending}));
  bench.add(particles);
}

function buildRoom(){
  room=new T.Group();scene.add(room);
  const depth=ROOM.backZ-ROOM.wallZ,cz=(ROOM.wallZ+ROOM.backZ)/2;
  const ftex=tex(256,(x,s)=>{x.fillStyle='#0b1526';x.fillRect(0,0,s,s);x.strokeStyle='rgba(56,189,248,.13)';x.lineWidth=2;
    for(let i=0;i<=s;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,s);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(s,i);x.stroke();}});
  ftex.wrapS=ftex.wrapT=T.RepeatWrapping;ftex.repeat.set(6,8);
  const floor=new T.Mesh(new T.PlaneGeometry(ROOM.w,depth),new T.MeshStandardMaterial({map:ftex,roughness:.95}));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,0,cz);room.add(floor);
  const wtex=tex(256,(x,s)=>{x.fillStyle='#1e1b4b';x.fillRect(0,0,s,s);
    x.save();x.translate(0,0);x.rotate(-.5);x.fillStyle='#fbbf24';
    for(let i=-s;i<s*2;i+=64){x.fillRect(i,0,26,s*2);}x.restore();});
  wtex.wrapS=wtex.wrapT=T.RepeatWrapping;wtex.repeat.set(5,1);
  const wall=new T.Mesh(new T.BoxGeometry(ROOM.w,64,6),new T.MeshStandardMaterial({map:wtex,roughness:.85}));
  wall.position.set(0,32,ROOM.wallZ-3);room.add(wall);
  const mark=new T.Mesh(new T.PlaneGeometry(ROOM.w,1.6),new T.MeshBasicMaterial({color:0xfbbf24,transparent:true,opacity:.85}));
  mark.rotation.x=-Math.PI/2;mark.position.set(0,.4,ROOM.wallZ+40);room.add(mark);
  for(const sx of[-1,1]){const sw=new T.Mesh(new T.BoxGeometry(4,18,depth),MAT(0x0f1a30));sw.position.set(sx*(ROOM.w/2+2),9,cz);room.add(sw);}
  beam=new T.Mesh(new T.BoxGeometry(1.4,1.4,1),new T.MeshBasicMaterial({color:0xfbbf24,transparent:true,opacity:.6,blending:T.AdditiveBlending}));
  room.add(beam);
}

/* ---------- init / attach ---------- */
function init(){
  if(built)return hasGL;built=true;
  const AA=!/noaa/.test(location.search||'');
  try{renderer=new T.WebGLRenderer({antialias:AA,alpha:false,powerPreference:'high-performance'});}
  catch(e){hasGL=false;return false;}
  if(!renderer.getContext()){hasGL=false;return false;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  canvas=renderer.domElement;canvas.style.touchAction='none';
  scene=new T.Scene();scene.background=new T.Color(0x060a13);scene.fog=new T.Fog(0x060a13,320,760);
  camera=new T.PerspectiveCamera(48,16/10,.6,2400);
  scene.add(new T.HemisphereLight(0xbfd8ff,0x0a1020,1.0));
  const key=new T.DirectionalLight(0xffffff,2.6);key.position.set(90,220,120);scene.add(key);
  const fill=new T.DirectionalLight(0x9fd8ff,1.0);fill.position.set(-160,120,160);scene.add(fill);
  const rim=new T.PointLight(0x22d3ee,180,600,2);rim.position.set(-120,90,-90);scene.add(rim);
  const warm=new T.PointLight(0xfbbf24,90,420,2);warm.position.set(110,40,-120);scene.add(warm);
  buildBench();buildRoom();buildRobot();
  bindPointer();
  setMode('hero');
  return true;
}

function attach(h){
  if(!h)return;
  if(!init()){h.innerHTML='<div class="gl-fallback">المتصفح مش بيدعم WebGL. جرّب Chrome أو Safari حديث.</div>';return;}
  if(host!==h){host=h;h.appendChild(canvas);}
  resize();
}
function resize(){
  if(!hasGL||!host)return;
  const w=host.clientWidth||800,hh=host.clientHeight||400;
  renderer.setSize(w,hh,false);camera.aspect=w/hh;camera.updateProjectionMatrix();
  canvas.style.width='100%';canvas.style.height='100%';dirty=true;
}

/* ---------- camera ---------- */
function placeCam(dt){
  if(mode==='mission'){
    const back=95,up=64;
    const desired=new T.Vector3(S.x+Math.sin(S.th)*back*1.05,up,S.z+Math.cos(S.th)*back*1.05);
    camera.position.lerp(desired,Math.min(1,(dt||.016)*2.2));
    camera.lookAt(S.x,10,S.z-25);
    return;
  }
  const sp=Math.sin(cam.pol);
  camera.position.set(cam.tx+cam.dist*sp*Math.sin(cam.az),cam.ty+cam.dist*Math.cos(cam.pol),cam.tz-cam.dist*sp*Math.cos(cam.az));
  camera.lookAt(cam.tx,cam.ty,cam.tz);
}

function setMode(m){
  mode=m;
  const b=(m==='bench');
  bench.visible=(m==='bench'||m==='hero');room.visible=(m==='mission');
  if(robot){
    robot.scale.setScalar(b?3.2:(m==='hero'?2.5:1));
    robot.position.set(0,0,0);robot.rotation.y=0;
    wireGroup.visible=b;pins.forEach(p=>{p.mesh.visible=b;p.spr.visible=b;});
    slot.visible=b&&!ST.mounted;sensorG.visible=ST.mounted;
    labels.forEach(l=>l.style.display='none');
  }
  if(m==='hero'){cam.az=.6;cam.pol=.86;cam.dist=128;cam.tx=0;cam.ty=27;cam.tz=-10;if(particles)particles.visible=true;}
  if(m==='bench'){cam.az=.62;cam.pol=.84;cam.dist=196;cam.tx=0;cam.ty=29;cam.tz=-16;if(particles)particles.visible=false;}
  if(m==='mission'){resetState();if(particles)particles.visible=false;}
  dirty=true;
}
function focusBench(){cam.az=.55;cam.pol=.8;cam.dist=150;cam.ty=30;cam.tz=-18;dirty=true;}

/* ---------- labels ---------- */
const _v=new T.Vector3();
function updateLabels(){
  if(!hasGL||!host)return;
  const w=host.clientWidth,hh=host.clientHeight;
  for(const p of pins){
    const show=(mode==='bench')&&(p.side==='b'||ST.mounted);
    if(show&&!p.lab.isConnected&&host&&host.parentNode)host.parentNode.appendChild(p.lab);
    p.lab.style.display=show?'block':'none';if(!show)continue;
    p.mesh.getWorldPosition(_v);_v.project(camera);
    p.lab.style.left=((_v.x+1)/2*w)+'px';p.lab.style.top=((1-_v.y)/2*hh)+'px';
    p.lab.classList.toggle('sel',ST.pending===p);
  }
  const sl=slot&&slot.userData.label;
  if(sl){
    const show=(mode==='bench'&&!ST.mounted);
    if(!sl.isConnected&&host&&host.parentNode)host.parentNode.appendChild(sl);
    sl.style.display=show?'block':'none';
    if(show){
      slot.getWorldPosition(_v);_v.y+=7;_v.project(camera);
      sl.style.left=((_v.x+1)/2*w)+'px';sl.style.top=((1-_v.y)/2*hh)+'px';
    }
  }
}

/* ---------- wiring ---------- */
function addWire(s,b){
  const old=ST.wires.findIndex(w=>w.s===s);
  if(old>=0){wireGroup.remove(ST.wires[old].mesh);ST.wires.splice(old,1);}
  const a=new T.Vector3(),c=new T.Vector3();
  s.mesh.getWorldPosition(a);b.mesh.getWorldPosition(c);robot.worldToLocal(a);robot.worldToLocal(c);
  const mid=a.clone().add(c).multiplyScalar(.5);mid.y+=3.4;
  const col={VCC:0xef4444,GND:0x94a3b8,SIG:0xfbbf24}[s.id];
  const curve=new T.QuadraticBezierCurve3(a,mid,c);
  const mesh=new T.Mesh(new T.TubeGeometry(curve,20,.34,7,false),new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.35,roughness:.5}));
  wireGroup.add(mesh);ST.wires.push({s,b,mesh,col,curve});
}
function setWireColor(w,col){w.mesh.material.color.setHex(col);w.mesh.material.emissive.setHex(col);}

/* ---------- picking ---------- */
const ray=new T.Raycaster();
function ndc(cx,cy){const r=canvas.getBoundingClientRect();return{x:((cx-r.left)/r.width)*2-1,y:-((cy-r.top)/r.height)*2+1};}
function pick(cx,cy){
  ray.setFromCamera(ndc(cx,cy),camera);
  const live=pins.filter(p=>p.side==='b'||ST.mounted);
  const ph=ray.intersectObjects(live.map(p=>p.hit),false);
  if(ph.length)return{kind:'pin',pin:ph[0].object.userData.pin};
  if(!ST.mounted){
    if(ray.intersectObject(slot,false).length)return{kind:'slot'};
    if(ray.intersectObjects(boardMeshes,false).length)return{kind:'board'};
  }
  return{kind:'none'};
}

/* ---------- pointer / orbit ---------- */
const ptrs=new Map();let moved=0,pinch0=0;
function bindPointer(){
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;
    if(ptrs.size===2){const a=[...ptrs.values()];pinch0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}
  });
  canvas.addEventListener('pointermove',e=>{
    const p=ptrs.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
    if(mode==='mission')return;
    if(ptrs.size===1){cam.az-=dx*.0075;cam.pol=Math.max(.22,Math.min(1.45,cam.pol-dy*.0055));dirty=true;}
    else if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      if(pinch0)cam.dist=Math.max(60,Math.min(280,cam.dist*pinch0/d));pinch0=d;dirty=true;}
  });
  const up=e=>{const had=ptrs.has(e.pointerId);ptrs.delete(e.pointerId);
    if(had&&moved<7&&ptrs.size===0&&mode==='bench'){const h=pick(e.clientX,e.clientY);
      if(h.kind==='pin')onPin(h.pin);else if(h.kind==='slot'||h.kind==='board')tryMount(h.kind==='slot');}
  };
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',e=>ptrs.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{if(mode==='mission')return;e.preventDefault();
    cam.dist=Math.max(60,Math.min(280,cam.dist*(1+Math.sign(e.deltaY)*.1)));dirty=true;},{passive:false});
  window.addEventListener('resize',resize);
}

/* ---------- bench logic ---------- */
const PN={sensor:'حساس المسافة',led:'لمبة LED',buzzer:'الصفّارة'};
function selectPart(k){
  if(ST.mounted)return;
  ST.part=k;
  if(k==='sensor')H.msg('اخترت حساس المسافة. دوس على المربع المنوّر في مقدمة الروبوت (أو اسحب القطعة عليه).','ok');
  else H.msg('اخترت '+PN[k]+'. ده مش اللي محتاجينه: الروبوت محتاج حاجة تقيس المسافة. جرّب الحساس.','bad');
  H.steps();
}
function tryMount(onSlot){
  if(!ST.part){H.msg('اختار قطعة من الصينية الأول.','bad');return;}
  if(!onSlot){H.msg('مكانه في المقدمة، عند المربع الأصفر المنوّر مش هنا.','bad');return;}
  if(ST.part!=='sensor'){H.msg('مينفعش تركّب '+PN[ST.part]+' هنا. المكان ده للحساس.','bad');return;}
  ST.mounted=true;sensorG.visible=true;slot.visible=false;focusBench();
  H.msg('الحساس اتركّب في المقدمة. دلوقتي وصّله: دبوس من الحساس (أزرق) ودبوس من اللوحة (أخضر).','ok');
  H.steps();
}
function onPin(p){
  if(!ST.mounted)return;
  if(ST.tested){ST.tested=false;ST.wired=false;ST.wires.forEach(w=>setWireColor(w,w.col));}
  if(!ST.pending){ST.pending=p;H.msg('اخترت '+p.id+'. دوس دلوقتي على الدبوس اللي هتوصّله بيه.','ok');H.steps();dirty=true;return;}
  if(ST.pending===p){ST.pending=null;H.steps();dirty=true;return;}
  if(ST.pending.side===p.side){ST.pending=p;H.msg('لازم توصّل دبوس من الحساس بدبوس من اللوحة. غيّرت اختيارك لـ '+p.id+'.','bad');dirty=true;return;}
  const s=p.side==='s'?p:ST.pending,b=p.side==='b'?p:ST.pending;ST.pending=null;
  addWire(s,b);H.msg('تم توصيل '+s.id+' على '+b.id+'. كمّل باقي الأسلاك.','ok');H.steps();dirty=true;
}
function testWiring(){
  if(!ST.mounted){H.msg('ركّب الحساس الأول.','bad');return false;}
  ST.wires.forEach(w=>setWireColor(w,w.col));
  const exp={VCC:'5V',GND:'GND',SIG:'D2'};let err=null,bad=[];
  for(const w of ST.wires){
    if(exp[w.s.id]===w.b.id)continue;bad.push(w);
    if(err)continue;const s=w.s.id,b=w.b.id;
    if((s==='VCC'&&b==='GND')||(s==='GND'&&b==='5V'))err='الكهربا معكوسة! VCC لازم يروح على 5V، والـ GND على GND. لو عكستهم الحساس ممكن يتحرق.';
    else if(s==='SIG'&&b==='D3')err='الإشارة وصلت على D3، ودي مخصصة لسواقة المحركات. وصّل SIG على D2 عشان البرنامج يقرا منها.';
    else if(s==='SIG')err='SIG ده سلك الإشارة (بيبعت القراءة)، مينفعش يتوصل بالكهربا. وصّله على D2.';
    else if(s==='VCC')err='VCC ده البلس (الكهربا)، يتوصل على 5V مش على دبوس بيانات.';
    else err='GND ده الأرضي، لازم يروح على GND في اللوحة.';
  }
  if(!err){
    const miss=Object.keys(exp).filter(k=>!ST.wires.some(w=>w.s.id===k));
    if(miss.length)err='لسه ناقص توصيل: '+miss.join(' و ')+'. كل دبوس في الحساس محتاج سلك.';
  }
  if(err){bad.forEach(w=>setWireColor(w,0xff2222));ST.tested=false;ST.wired=false;
    H.msg(err+(bad.length?' (الأسلاك الحمرا فيها المشكلة: دوس على دبوس الحساس وبعدين الدبوس الصح.)':''),'bad');
    H.steps();dirty=true;return false;}
  ST.wires.forEach(w=>setWireColor(w,0x34d399));ST.tested=true;ST.wired=true;
  H.msg('التوصيل صح. الحساس متوصل بـ 5V وGND وD2. اضغط «شغّل المهمة».','ok');H.steps();dirty=true;return true;
}
function clearWires(){ST.wires.forEach(w=>wireGroup.remove(w.mesh));ST.wires=[];ST.pending=null;ST.tested=false;ST.wired=false;H.steps();dirty=true;}

/* ---------- simulation ---------- */
function step(dt){
  if(mode!=='mission'||!S.run||S.done)return;
  S.t+=dt;
  const reading=Math.max(0,S.dist+(Math.random()-.5));
  const out={l:S.tl,r:S.tr};
  try{window.RobotLang.exec(S.prog,reading,out);}catch(e){}
  S.tl=out.l;S.tr=out.r;
  const k=1-Math.exp(-dt/TAU);S.vl+=(S.tl-S.vl)*k;S.vr+=(S.tr-S.vr)*k;
  const v=(S.vl+S.vr)/2,w=(S.vl-S.vr)/TRACK;
  S.th+=w*dt;S.x+=Math.sin(S.th)*v*dt;S.z+=-Math.cos(S.th)*v*dt;S.wr+=dt;
  S.dist=sense();
  if(Math.abs(v)>2)S.moved=true;
  if(corners().some(p=>p[1]<=ROOM.wallZ||p[1]>=ROOM.backZ||Math.abs(p[0])>=ROOM.w/2)){
    S.vl=S.vr=0;S.dist=0;S.done=true;S.ok=false;S.msg='خبطت في الحيطة! الروبوت ماوقفش في الوقت.';
    H.fail(S.msg,0);return;}
  if(S.moved&&Math.abs(v)<.5&&Math.abs(S.tl)<1&&Math.abs(S.tr)<1)S.still+=dt;else S.still=0;
  if(S.still>.6){
    S.done=true;const g=S.dist;
    if(g>=3&&g<=40){const stars=(g>=12&&g<=28)?3:2;S.ok=true;S.msg='نجحت! وقف على '+AR(g)+' سم من الحيطة.';H.pass(stars,g);}
    else if(g>40){S.ok=false;S.msg='وقف بدري أوي: '+AR(g)+' سم. قرّب الحد شوية.';H.fail(S.msg,g);}
    else{S.ok=false;S.msg='وقف لازق في الحيطة ('+AR(g)+' سم). وقّفه أبدر.';H.fail(S.msg,g);}
    return;}
  if(S.t>MAXT){S.done=true;S.ok=false;S.msg='الوقت خلص والروبوت لسه ما استقرش.';H.fail(S.msg,0);}
}
function runMission(src){
  resetState();
  if(!ST.wired)return{err:'الحساس مش متوصل. ارجع للورشة ووصّله.'};
  let prog;try{prog=window.RobotLang.parse(src);}catch(e){return{err:e.message};}
  if(!prog.length)return{err:'البرنامج فاضي. اكتب أمر واحد على الأقل.'};
  S.prog=prog;S.run=true;dirty=true;return{ok:true};
}
function stopMission(){S.run=false;S.done=true;dirty=true;}

/* ---------- render loop ---------- */
let last=performance.now();
function frame(t){
  const dt=Math.min((t-last)/1000||.016,.05);last=t;clock+=dt;
  let rem=dt;while(rem>0){const h=Math.min(rem,1/120);step(h);rem-=h;}
  if(hasGL&&built){
    if(mode==='hero'){
      if(robot)robot.rotation.y+=dt*.35;
      if(particles)particles.rotation.y+=dt*.02;
      dirty=true;
    }else if(mode==='bench'){
      const p=.35+.28*Math.sin(clock*2.4);
      if(slot&&slot.visible)slot.material.opacity=p;
      pins.forEach(q=>{const sel=ST.pending===q;q.mesh.scale.setScalar(sel?1.45+.25*Math.sin(clock*6):1);});
      dirty=true;
    }else if(mode==='mission'){
      if(S.run&&!S.done){
        if(robot){robot.position.set(S.x,0,S.z);robot.rotation.y=-S.th;
          wheelL.rotation.x=-S.wr*S.vl*.3;wheelR.rotation.x=-S.wr*S.vr*.3;}
        const hx=Math.sin(S.th),hz=-Math.cos(S.th),d=Math.min(S.dist,400);
        if(beam){beam.scale.z=Math.max(d,.1);beam.position.set(S.x+hx*(LEN/2+d/2),9,S.z+hz*(LEN/2+d/2));beam.rotation.y=-S.th;
          beam.material.color.setHex(d<20?0xef4444:d<45?0xfbbf24:0x34d399);}
        H.state({dist:S.dist,l:S.tl,r:S.tr});
      }
      dirty=true;
    }
    if(dirty){placeCam(dt);renderer.render(scene,camera);updateLabels();dirty=false;}
  }
  requestAnimationFrame(frame);
}

/* ---------- public ---------- */
return {
  get mode(){return mode;},get S(){return S;},ST,
  get gl(){return hasGL;},
  attach,setMode,resize,selectPart,tryMount,testWiring,clearWires,runMission,stopMission,
  hooks(h){Object.assign(H,h);},
  pinXY(id,side){
    const p=pins.find(q=>q.id===id&&q.side===side);if(!p)return null;
    const v=new T.Vector3();p.mesh.getWorldPosition(v);v.project(camera);
    const r=canvas.getBoundingClientRect();
    return{x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};
  },
  slotXY(){
    const v=new T.Vector3();slot.getWorldPosition(v);v.project(camera);
    const r=canvas.getBoundingClientRect();
    return{x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};
  },
  debug(){const v=new T.Vector3();slot.getWorldPosition(v);
    return {mode,camPos:camera.position.toArray().map(n=>+n.toFixed(1)),camTarget:[cam.tx,cam.ty,cam.tz],fov:camera.fov,aspect:+camera.aspect.toFixed(2),
      slotWorld:v.toArray().map(n=>+n.toFixed(1)),robotScale:robot.scale.x,robotPos:robot.position.toArray()};},
  advance(sec){let t=0;while(t<sec&&!S.done){step(1/120);t+=1/120;}dirty=true;if(robot){robot.position.set(S.x,0,S.z);robot.rotation.y=-S.th;}return{d:Math.round(S.dist),ok:S.ok,msg:S.msg};},
  pickAt(x,y){return pick(x,y);},
  resetView(){if(mode==='bench'){cam.az=.62;cam.pol=.84;cam.dist=196;cam.ty=29;cam.tz=-16;}else{cam.az=.6;cam.pol=.86;cam.dist=128;cam.ty=27;cam.tz=-10;}dirty=true;},
  start(){if(!built)init();if(!window.__lab3dLoop){window.__lab3dLoop=1;requestAnimationFrame(frame);}},
  tick(){if(hasGL&&built){placeCam(1);renderer.render(scene,camera);updateLabels();}}
};
})();