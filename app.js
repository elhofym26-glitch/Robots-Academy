/*! أكاديمية الروبوتات — app.js
 * ملف واحد لكل منطق التطبيق. الأقسام مرقّمة تحت؛ ابدأ من قسم ٢ لو عايز تعدّل الكلام أو الدروس.
 */

/* ============================================================
   1) النواة: التخزين، الحساب، النقاط، التنقل
   (المصدر: core.js)
   ============================================================ */
/* ================= Robotics Academy — core ================= */
window.RA=(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>Array.prototype.slice.call((r||document).querySelectorAll(s));
const ic=(n,cls)=>'<svg class="i '+(cls||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const KEY='ra_v2';
let DB={users:{},cur:null,prefs:{sound:true,theme:'dark'}};

function load(){
  try{const r=localStorage.getItem(KEY);if(r){const o=JSON.parse(r);if(o&&o.users)DB=Object.assign(DB,o);}}catch(e){}
  if(!DB.prefs)DB.prefs={sound:true,theme:'dark'};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){}}
function hash(s){let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36);}

/* ---------- user ---------- */
const me=()=>DB.cur&&DB.users[DB.cur]?DB.users[DB.cur]:null;
function newUser(name,email,pw){
  const id=email||('guest-'+Date.now().toString(36));
  DB.users[id]={id,name:name||'مهندس جديد',email:email||'',h:pw?hash(pw):'',xp:0,done:{},quiz:{},labs:{},badges:{},created:Date.now(),last:Date.now()};
  DB.cur=id;save();return DB.users[id];
}
function logout(){DB.cur=null;save();}
function level(u){u=u||me();const xp=u?u.xp:0;return{lv:Math.floor(xp/120)+1,into:xp%120,need:120};}

/* ---------- progress ---------- */
function addXp(n){const u=me();if(!u)return;u.xp+=n;u.last=Date.now();save();}
function markLesson(id){const u=me();if(!u)return false;if(u.done[id])return false;u.done[id]=Date.now();save();return true;}
function recordQuiz(id,ok){const u=me();if(!u)return;u.quiz[id]=u.quiz[id]||{tries:0};u.quiz[id].tries++;if(ok)u.quiz[id].ok=true;save();}
function recordLab(id,ok,stars){
  const u=me();if(!u)return false;
  const cur=u.labs[id]||{ok:false,stars:0,best:null};
  const first=ok&&!cur.ok;
  u.labs[id]={ok:cur.ok||ok,stars:Math.max(cur.stars||0,stars||0),best:cur.best,tries:(cur.tries||0)+1};
  save();return first;
}
const BADGES=[
  {id:'first',name:'أول خطوة',desc:'جاوبت أول اختبار صح',icon:'star',test:u=>Object.values(u.quiz).some(q=>q.ok)},
  {id:'light',name:'صانع الضوء',desc:'نجحت في معمل الدائرة',icon:'bulb',test:u=>u.labs.circuit&&u.labs.circuit.ok},
  {id:'pilot',name:'قائد الروبوت',desc:'الروبوت وقف قبل الحيطة',icon:'robot',test:u=>u.labs.robot&&u.labs.robot.ok},
  {id:'perfect',name:'دقة عالية',desc:'وقفة ٣ نجوم في المهمة',icon:'target',test:u=>u.labs.robot&&u.labs.robot.stars>=3},
  {id:'stage1',name:'أساسيات مكتملة',desc:'خلّصت كل المرحلة الأولى',icon:'trophy',test:u=>window.DATA.lessons.every(l=>u.done[l.id])}
];
function checkBadges(){
  const u=me();if(!u)return[];const fresh=[];
  BADGES.forEach(b=>{if(!u.badges[b.id]&&b.test(u)){u.badges[b.id]=Date.now();fresh.push(b);}});
  if(fresh.length)save();
  return fresh;
}
function nextStep(){
  const u=me();if(!u)return null;
  for(const l of window.DATA.lessons){if(!u.done[l.id])return l;}
  return null;
}
function progressPct(){
  const u=me();if(!u)return 0;
  return Math.round(window.DATA.lessons.filter(l=>u.done[l.id]).length/window.DATA.lessons.length*100);
}

/* ---------- sound ---------- */
let actx=null;
function beep(freq,dur,type,vol){
  if(!DB.prefs.sound)return;
  try{
    actx=actx||new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==='suspended')actx.resume();
    const o=actx.createOscillator(),g=actx.createGain();
    o.type=type||'sine';o.frequency.value=freq;
    g.gain.setValueAtTime(0,actx.currentTime);
    g.gain.linearRampToValueAtTime(vol||.06,actx.currentTime+.01);
    g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+(dur||.12));
    o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+(dur||.12)+.02);
  }catch(e){}
}
const sfx={
  tap:()=>beep(560,.06,'triangle',.04),
  ok:()=>{beep(660,.1,'triangle',.06);setTimeout(()=>beep(880,.14,'triangle',.06),90);},
  bad:()=>beep(150,.22,'sawtooth',.05),
  win:()=>{[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.16,'triangle',.06),i*95));},
  star:()=>beep(1046,.1,'sine',.05)
};

/* ---------- toast ---------- */
let toastT=null;
function toast(msg,bad){
  const t=$('#toast');if(!t)return;
  t.textContent=msg;t.className='toast on'+(bad?' bad':'');
  clearTimeout(toastT);toastT=setTimeout(()=>{t.className='toast'+(bad?' bad':'');},2600);
}

/* ---------- theme ---------- */
function applyTheme(){
  const th=DB.prefs.theme==='light'?'light':'dark';
  document.documentElement.setAttribute('data-theme',th);
  const m=document.querySelector('meta[name=theme-color]');
  if(m)m.setAttribute('content',th==='light'?'#f3f6fc':'#070b14');
}
function toggleTheme(){
  DB.prefs.theme=DB.prefs.theme==='light'?'dark':'light';save();applyTheme();window.RA.render();
}
function toggleSound(){
  DB.prefs.sound=!DB.prefs.sound;save();if(DB.prefs.sound)sfx.tap();window.RA.render();
}

/* ---------- router ---------- */
let route='home',sub=null;
function go(r,arg){
  route=r;sub=arg||null;
  const h='#/'+r+(arg?'/'+arg:'');
  if(location.hash!==h)location.hash=h;else window.RA.render();
  window.scrollTo({top:0,behavior:'instant'in document.documentElement.style?'instant':'auto'});
}
function parseHash(){
  const h=(location.hash||'').replace(/^#\/?/,'');
  const p=h.split('/').filter(Boolean);
  route=p[0]||'home';sub=p[1]||null;
}

return {$,$$,ic,esc,AR,DB,load,save,me,newUser,logout,level,addXp,markLesson,recordQuiz,recordLab,
  BADGES,checkBadges,nextStep,progressPct,sfx,toast,applyTheme,toggleTheme,toggleSound,
  go,parseHash,get route(){return route;},get sub(){return sub;},
  get DATA(){return window.DATA;},hash};
})();


/* ============================================================
   2) المحتوى: الدروس والمراحل وأمثلة البرامج — عدّل من هنا
   (المصدر: content.js)
   ============================================================ */
/* ================= content ================= */
window.DATA=(function(){
const lessons=[
{id:'l1',kind:'lesson',icon:'robot',mins:4,title:'الروبوت بيتحرك إزاي؟',sub:'حواس + عقل + عضلات',
 body:[
  {h:'الروبوت مش سحر',p:'أي روبوت شغّال في الدنيا فيه تلات حاجات بس: <b>حساسات</b> بتقرا اللي حواليه، <b>وحدة تحكم</b> بتفكر وتاخد قرار، و<b>مشغّلات</b> بتنفّذ القرار (موتور، لمبة، صفارة).'},
  {h:'مثال من المعمل',p:'عربية عايزة تقف قبل الحيطة: الحساس بيقيس المسافة، والوحدة بتقارنها برقم، والموتور بيقف لما المسافة تبقى صغيرة.'},
  {h:'لو شيلنا جزء؟',p:'شيل الحساس → العربية مش شايفة حاجة وهتخبط. شيل الموتور → عارفة إن فيه حيطة بس مش قادرة تتحرك. شيل الوحدة → مفيش حد يقرر.'},
  {tip:'القاعدة الذهبية: حساس → قرار → حركة. أي روبوت تفتكره، دوّر على التلاتة دول.'}
 ],
 q:{q:'شيلنا الحساس من عربية بتوقف قبل الحيطة. إيه أقرب نتيجة؟',
   o:['هتخبط في الحيطة لأنها مش هتشوفها','هتوقف عادي زي الأول','هتوقف أبدر من الأول'],a:0,
   why:'من غير حساس مفيش قراءة للمسافة، فالقرار اللي بيعتمد عليها مش هيحصل.'}},

{id:'l2',kind:'lesson',icon:'bolt',mins:4,title:'الدائرة الكهربائية',sub:'مسار مغلق يلف ويرجع',
 body:[
  {h:'التيار بيحب اللفة الكاملة',p:'الكهربا مش بتخرج من البطارية وتقف. لازم مسار يبدأ من طرف (+) ويعدّي على الحمل (لمبة/موتور) ويرجع للطرف (−). أول ما المسار يتقطع، التيار بيقف في اللحظة.'},
  {h:'قصر الدائرة',p:'لو وصلت (+) بـ (−) بسلك على طول، من غير أي حاجة تستهلك الطاقة، التيار بيبقى ضخم: السلك بيسخن والبطارية بتتعب. ده اسمه <b>قصر دائرة</b> وهو أخطر غلطة في التوصيل.'},
  {h:'في المعمل',p:'هتوصّل الأسلاك بإيدك. لو الدائرة ناقصة، البرنامج هيقولك فين القطع بالظبط.'},
  {tip:'لو اللمبة مش نوّرت: لفّ بإصبعك من (+) لـ (−) وشوف فين المسار واقف.'}
 ],
 q:{q:'إيه الشرط الأساسي عشان اللمبة تنوّر؟',
   o:['مسار مغلق من البطارية للمبة وللطرف التاني','البطارية قريبة من اللمبة','سلك طويل'],a:0,
   why:'المسافة بين القطع ملهاش علاقة. المهم إن المسار مقفول والتيار يلاقي طريقه.'}},

{id:'l3',kind:'lesson',icon:'bulb',mins:5,title:'المكونات: بطارية ومقاومة و LED',sub:'وكل واحد بيعمل إيه',
 body:[
  {h:'البطارية',p:'مصدر الطاقة. عندها طرف موجب (+) وطرف سالب (−).'},
  {h:'المقاومة',p:'بتقلّل التيار. في الدواير بنحطها مع الـ LED عشان تحميه من تيار كبير.'},
  {h:'LED',p:'لمبة صغيرة بتشتغل في اتجاه واحد بس. التيار لازم يدخل من <b>الأنود</b> (الطرف الطويل / ناحية المثلث) ويخرج من <b>الكاثود</b> (الطرف اللي فيه الشرطة). لو عكستها، مش بتنوّر ومش بتتلف.'},
  {h:'من غير مقاومة؟',p:'الـ LED بياخد تيار أكبر من اللي يستحمله، بيسخن وبيتحرق. عشان كده المقاومة مش رفاهية.'},
  {tip:'ترتيب الدائرة الصح: (+) ← مقاومة ← أنود LED كاثود ← (−).'}
 ],
 q:{q:'ليه بنحط مقاومة مع الـ LED؟',
   o:['عشان تحدّ التيار وتحمي الـ LED','عشان تزوّد الجهد','عشان تخزّن طاقة'],a:0,
   why:'المقاومة بتقلل التيار لأقل من الحد اللي يضر الـ LED.'}},

{id:'l4',kind:'lesson',icon:'wave',mins:5,title:'الحساس بيشوف إزاي؟',sub:'الحساس فوق الصوتي',
 body:[
  {h:'صوت مش بنسمعه',p:'الحساس بيبعت نبضة صوت عالية جدًا (فوق سماع ودننا)، وبيستنى ترتد من الحاجة اللي قدامه وترجع.'},
  {h:'المسافة = سرعة × زمن ÷ ٢',p:'النبضة بتمشي رايحة وجاية، فالزمن اللي بنقيسه زمن رحلة كاملة. عشان كده بنقسم على ٢.'},
  {h:'تلات أطراف',p:'<b>VCC</b> على 5V (الكهربا)، <b>GND</b> الأرضي، و<b>SIG</b> الإشارة اللي بتروح لدبوس في وحدة التحكم زي D2 عشان البرنامج يقرا القراءة.'},
  {tip:'الحساس مش بيشوف لون ولا ضلمة. بيقيس مسافة بالصوت.'}
 ],
 q:{q:'ليه بنقسم الزمن على ٢؟',
   o:['لأن الصوت رايح جاي، والزمن بيقيس الرحلة كاملة','لأن الصوت بطيء','عشان الرقم يطلع أصغر'],a:0,
   why:'النبضة بتقطع المسافة مرتين: مرة رايحة ومرة راجعة.'}},

{id:'lab1',kind:'lab',lab:'circuit',icon:'bulb',mins:8,title:'معمل ١: أضئ الـ LED',sub:'بطارية + مقاومة + لمبة على اللوحة'},

{id:'lab2',kind:'lab',lab:'robot',icon:'wrench',mins:12,title:'معمل ٢: ركّب الحساس ووقّف الروبوت',sub:'تجميع + توصيل + برمجة + مهمة'}
];

const stages=[
 {n:1,name:'أساسيات الكهرباء والحساسات',state:'open',desc:'الدائرة، المكونات، الحساسات، وأول مهمة حقيقية.'},
 {n:2,name:'المنطق والتفكير',state:'soon',desc:'إزاي تخلي الروبوت ياخد قرار: لو… غير كده…'},
 {n:3,name:'البرمجة بالبلوكات',state:'soon',desc:'برامج من غير كتابة كود، وبعدها أول لوب.'},
 {n:4,name:'Arduino بالمحاكاة',state:'soon',desc:'لوحة حقيقية في محاكي: مداخل ومخارج.'},
 {n:5,name:'الحساسات المتقدمة',state:'soon',desc:'خط، لون، حركة، ومسافة بدقة.'},
 {n:6,name:'المحركات والتحكم',state:'soon',desc:'سرعة، عزم، وتحكم في الاتجاه.'},
 {n:7,name:'الإلكترونيات الحقيقية',state:'soon',desc:'من اللوحة للتوصيل الحقيقي بأمان.'},
 {n:8,name:'تصميم ثلاثي الأبعاد',state:'soon',desc:'ارسم جسم الروبوت وصمّمه.'},
 {n:9,name:'أول روبوت كامل',state:'soon',desc:'روبوت بيتجنّب العوائق لوحده.'},
 {n:10,name:'تطوير الروبوت',state:'soon',desc:'أداء أفضل، بطارية، وزن، وثبات.'},
 {n:11,name:'بايثون والرؤية الحاسوبية',state:'soon',desc:'كاميرا + ذكاء اصطناعي.'},
 {n:12,name:'مشروع التخرّج',state:'soon',desc:'روبوت احترافي بمشروع كامل.'}
];

const EX1='لو المسافة < ٣٠\n  عجلات ٠ ٠\nغير\n  عجلات ٦٠ ٦٠\nنهاية';
const EX2='امشي ٦٠';
const EX3='لو المسافة < ٤٠\n  وقف\nغير\n  امشي ١٠٠\nنهاية';

return {lessons,stages,examples:[
  {id:'ex1',label:'البرنامج الصح',code:EX1,note:'كل لحظة: لو المسافة أقل من ٣٠ سم اقف، غير كده امشي.'},
  {id:'ex2',label:'يمشي على طول',code:EX2,note:'هيخبط، وده مقصود: شوف النتيجة.'},
  {id:'ex3',label:'وقفة بدري',code:EX3,note:'بيوقف على ٤٠ سم — بعيد عن الحيطة.'}
]};
})();


/* ============================================================
   3) معمل الدائرة (٢D SVG)
   (المصدر: circuit.js)
   ============================================================ */
/* ============ Circuit lab (2D SVG) — battery, resistor, LED, switch ============ */
window.CIRCUIT=(function(){
'use strict';
const W=360,H=220,GRID=40;
let svg=null,host=null;
let C=[],Wires=[],sel=null,drag=null,lit=false,tries=0,onChange=()=>{};
let nid=1;

const TYPES={
  B:{name:'بطارية',short:'بطارية'},
  R:{name:'مقاومة',short:'مقاومة'},
  L:{name:'LED',short:'LED'},
  S:{name:'مفتاح',short:'مفتاح'}
};
const COLORS={wire:'#38bdf8',bad:'#f87171',ok:'#34d399'};

function pinXY(c,side){return{x:c.x+(side==='a'?-34:34),y:c.y};}

function body(c){
  const t=c.t;
  if(t==='B')return '<rect x="-26" y="-17" width="52" height="34" rx="9" fill="#0e1729" stroke="#64748b" stroke-width="2"/>'+
    '<rect x="-26" y="-17" width="12" height="34" rx="9" fill="#dc2626"/>'+
    '<text x="-14" y="6" fill="#fff" font-size="16" font-weight="800" text-anchor="middle">+</text>'+
    '<text x="13" y="6" fill="#cbd5e1" font-size="16" font-weight="800" text-anchor="middle">−</text>';
  if(t==='R')return '<rect x="-24" y="-11" width="48" height="22" rx="5" fill="#1c2438" stroke="#b45309" stroke-width="1.5"/>'+
    '<path d="M-17,0 l5,-7 6,14 6,-14 6,14 5,-7" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linejoin="round"/>';
  if(t==='L'){
    const on=!!c.lit;
    return (on?'<circle r="27" fill="#fbbf24" opacity=".3"/>':'')+
      '<path d="M-9,-13 L-9,13 L9,0 Z" fill="'+(on?'#fde047':'#7c2d12')+'" stroke="'+(on?'#fbbf24':'#b45309')+'" stroke-width="1.8" stroke-linejoin="round"/>'+
      '<line x1="9" y1="-13" x2="9" y2="13" stroke="'+(on?'#fbbf24':'#b45309')+'" stroke-width="3.4"/>'+
      '<path d="M14,-16 l5,-6 M18,-9 l6,-3" stroke="'+(on?'#fde047':'#475569')+'" stroke-width="1.8" stroke-linecap="round"/>';
  }
  if(t==='S'){
    const cl=!!c.closed;
    return '<circle cx="-15" cy="0" r="4" fill="#0b1220" stroke="#94a3b8" stroke-width="2"/>'+
      '<circle cx="15" cy="0" r="4" fill="#0b1220" stroke="#94a3b8" stroke-width="2"/>'+
      '<line x1="-15" y1="0" x2="'+(cl?15:9)+'" y2="'+(cl?0:-15)+'" stroke="'+(cl?'#34d399':'#94a3b8')+'" stroke-width="3.4" stroke-linecap="round"/>';
  }
  return '';
}

function draw(){
  if(!svg)return;
  const wires=Wires.map((w,i)=>{
    const a=findPin(w.an),b=findPin(w.bn);if(!a||!b)return '';
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2-18;
    return '<path data-w="'+i+'" d="M'+a.x+','+a.y+' Q'+mx+','+my+' '+b.x+','+b.y+'" fill="none" stroke="'+w.col+'" stroke-width="4" stroke-linecap="round" class="'+(w.flow?'flow':'')+'"/>';
  }).join('');
  const comps=C.map(c=>{
    const p=c.t==='S'?c.closed:true;
    return '<g data-id="'+c.id+'" transform="translate('+c.x+','+c.y+')" style="cursor:grab">'+
      '<line x1="-34" y1="0" x2="-24" y2="0" stroke="#475569" stroke-width="3"/>'+
      '<line x1="24" y1="0" x2="34" y2="0" stroke="#475569" stroke-width="3"/>'+body(c)+
      '<text y="'+(c.t==='L'?34:30)+'" font-size="10.5" text-anchor="middle" fill="#93a1c0">'+TYPES[c.t].short+'</text>'+
      '<circle data-pin="'+c.id+'a" cx="-34" cy="0" r="7" fill="'+(sel===c.id+'a'?'#fbbf24':'#0b1220')+'" stroke="'+(sel===c.id+'a'?'#fbbf24':'#94a3b8')+'" stroke-width="2.6"/>'+
      '<circle data-pin="'+c.id+'b" cx="34" cy="0" r="7" fill="'+(sel===c.id+'b'?'#fbbf24':'#0b1220')+'" stroke="'+(sel===c.id+'b'?'#fbbf24':'#94a3b8')+'" stroke-width="2.6"/>'+
      '</g>';
  }).join('');
  svg.innerHTML='<style>'+
    '.flow{stroke-dasharray:7 7;animation:fl .55s linear infinite}@keyframes fl{to{stroke-dashoffset:-14}}'+
    'text{font-family:inherit;user-select:none}'+
    '</style>'+
    '<defs><pattern id="dg" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1.4" cy="1.4" r="1.2" fill="#1c2740"/></pattern></defs>'+
    '<rect x="0" y="0" width="'+W+'" height="'+H+'" fill="url(#dg)"/>'+wires+comps;
  onChange();
}

/* ---------- interactions ---------- */
function local(e){
  const r=svg.getBoundingClientRect();
  return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};
}
function snap(v,lo,hi){return Math.min(hi,Math.max(lo,Math.round(v/GRID)*GRID));}

function mount(el){
  svg=el;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  svg.addEventListener('pointerdown',e=>{
    const pin=e.target.dataset.pin,w=e.target.dataset.w;
    if(pin){handlePin(pin);return;}
    if(w!=null){Wires.splice(+w,1);lit=false;draw();return;}
    const g=e.target.closest('[data-id]');
    if(g){const c=C.find(x=>x.id==g.dataset.id);drag={c,dx:0,dy:0};svg.setPointerCapture(e.pointerId);}
  });
  svg.addEventListener('pointermove',e=>{
    if(!drag)return;const p=local(e);
    drag.c.x=snap(p.x,40,W-40);drag.c.y=snap(p.y,40,H-40);draw();
  });
  svg.addEventListener('pointerup',()=>{drag=null;});
  svg.addEventListener('pointercancel',()=>{drag=null;});
  draw();
}

function handlePin(pid){
  lit=false;
  if(!sel){sel=pid;draw();return;}
  if(sel===pid){sel=null;draw();return;}
  if(sel.slice(0,-1)===pid.slice(0,-1)){sel=pid;draw();return;}
  const a=findPin(sel),b=findPin(pid);
  if(a&&b){
    const dup=Wires.some(w=>(w.an===sel&&w.bn===pid)||(w.an===pid&&w.bn===sel));
    if(!dup)Wires.push({an:sel,bn:pid,col:COLORS.wire,flow:false});
  }
  sel=null;draw();
}
function findPin(pid){
  const c=C.find(x=>String(x.id)===pid.slice(0,-1));if(!c)return null;
  const p=pinXY(c,pid.slice(-1));return{x:p.x,y:p.y};
}

function add(type){
  if(C.length>=6)return{err:'اللوحة صغيرة: ٦ قطع كفاية.'};
  const spots=[[80,150],[180,58],[280,150],[80,58],[180,150],[280,58]];
  const used=C.map(c=>c.x+','+c.y);
  const spot=spots.find(s=>!used.includes(s[0]+','+s[1]))||[80,60];
  const c={id:nid++,t:type,x:spot[0],y:spot[1]};
  if(type==='S')c.closed=false;
  C.push(c);lit=false;draw();
  return{ok:true};
}
function toggleSwitch(id){
  const c=C.find(x=>x.id===id);if(!c||c.t!=='S')return;
  c.closed=!c.closed;lit=false;draw();
}
function reset(){C=[];Wires=[];sel=null;lit=false;tries=0;draw();}

/* ---------- solver ---------- */
function solve(){
  const B=C.find(c=>c.t==='B'),L=C.find(c=>c.t==='L'),R=C.find(c=>c.t==='R');
  if(!B)return{kind:'no-battery',msg:'مفيش مصدر طاقة. ضيف بطارية من الصينية.'};
  if(!L)return{kind:'no-led',msg:'مفيش حاجة تنوّر. ضيف LED من الصينية.'};
  // union-find over wire graph
  const parent={};
  const find=x=>{parent[x]=parent[x]||x;while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const uni=(x,y)=>{parent[find(x)]=find(y);};
  C.forEach(c=>{find(c.id+'a');find(c.id+'b');});
  Wires.forEach(w=>{find(w.an);find(w.bn);});
  Wires.forEach(w=>{uni(w.an,w.bn);});
  const nB=find(B.id+'a'),nBm=find(B.id+'b');
  // build graph over component terminals
  const adj={};
  const link=(u,v,info)=>{(adj[u]=adj[u]||[]).push(Object.assign({to:v},info));(adj[v]=adj[v]||[]).push(Object.assign({to:u,rev:true},info));};
  C.forEach(c=>{
    const u=find(c.id+'a'),v=find(c.id+'b');
    if(u===v)return;
    if(c.t==='R')link(u,v,{kind:'R'});
    else if(c.t==='S'){if(c.closed)link(u,v,{kind:'S'});}
    else if(c.t==='L'){(adj[u]=adj[u]||[]).push({to:v,kind:'L',dir:1});(adj[v]=adj[v]||[]).push({to:u,kind:'L',dir:-1});}
  });
  if(nB===nBm)return{kind:'short',msg:'قصر دائرة! طرفي البطارية متوصلين على طول. لازم التيار يعدّي على حاجة تستهلكه.'};

  // DFS from + to - tracking whether an LED was crossed in the right direction and whether R was in the path
  let best=null;
  const seen=new Set();
  (function dfs(node,ledFwd,ledRev,hasR,path,depth){
    if(depth>24||best)return;
    if(node===nBm){
      if(ledFwd&&!ledRev&&hasR)best={ok:true};
      else if(ledFwd&&!ledRev&&!hasR)best=best||{kind:'no-resistor'};
      else if(ledRev&&!ledFwd)best=best||{kind:'reversed'};
      else best=best||{kind:'no-led-path'};
      return;
    }
    for(const e of (adj[node]||[])){
      const k=node+'|'+e.to+'|'+(e.kind||'')+'|'+(e.dir||0);
      if(seen.has(k))continue;seen.add(k);
      if(e.kind==='L')dfs(e.to,e.dir===1?true:ledFwd,e.dir===-1?true:ledRev,hasR,path.concat(e),depth+1);
      else dfs(e.to,ledFwd,ledRev,hasR||e.kind==='R',path.concat(e),depth+1);
      seen.delete(k);
      if(best&&best.ok)return;
    }
  })(nB,false,false,false,[],0);

  if(best&&best.ok)return{kind:'ok',msg:'الدائرة كاملة والتيار بيمشي في الاتجاه الصح.'};
  if(best&&best.kind==='no-resistor')return{kind:'no-resistor',msg:'الدائرة مقفولة والـ LED في الاتجاه الصح، بس مفيش مقاومة! الـ LED هيشرب تيار زيادة ويحرق.'};
  if(best&&best.kind==='reversed')return{kind:'reversed',msg:'الـ LED راكب بالعكس. التيار بيدخل من الكاثود (الطرف اللي فيه الشرطة) ومش بينوّر.'};
  // diagnostics
  const hasOpenSwitch=C.some(c=>c.t==='S'&&!c.closed);
  if(hasOpenSwitch)return{kind:'switch-open',msg:'في مفتاح مفتوح في المسار، فالتيار واقف. دوس على المفتاح عشان تقفله.'};
  const anyPath=(function(){ // is + connected to - through any components at all?
    const vis=new Set([nB]),q=[nB];
    while(q.length){const n=q.shift();if(n===nBm)return true;
      for(const e of (adj[n]||[])){if(!vis.has(e.to)){vis.add(e.to);q.push(e.to);}}}
    return false;})();
  if(!anyPath)return{kind:'open',msg:'الدائرة مفتوحة. المسار من (+) البطارية لـ (−) فيه قطع: لفّ بإصبعك على الأسلاك وشوف فين الناقص.'};
  return{kind:'open',msg:'الدائرة مش مكتملة بالشكل الصح. راجع: (+) ← مقاومة ← LED (أنود الأول) ← (−).'};
}

function run(){
  const r=solve();
  const ok=r.kind==='ok';
  lit=ok;
  C.forEach(c=>{if(c.t==='L')c.lit=ok;});
  Wires.forEach(w=>{w.flow=ok;w.col=ok?COLORS.ok:(r.kind==='short'||r.kind==='no-resistor'||r.kind==='reversed')?COLORS.bad:COLORS.wire;});
  if(!ok)tries++;
  draw();
  return Object.assign({tries},r);
}

function getState(){return{C,Wires,lit,tries};}

return{mount,add,toggleSwitch,reset,run,getState,draw,
  set onChange(f){onChange=f;}};
})();


/* ============================================================
   4) لغة أوامر الروبوت العربية (المترجم)
   (المصدر: lang.js)
   ============================================================ */
// لغة الأوامر العربية الصغيرة: بتتحول لشجرة وتتنفذ كل لحظة (زي loop في الأردوينو)
(function(){
function norm(s){return s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\u064B-\u0652\u0640]/g,'');}
function num(t,ln){const v=Number(t);if(t===undefined||t===''||isNaN(v))throw new Error('سطر '+ln+': محتاج رقم صح بدل "'+(t===undefined?'':t)+'"');return v;}
function clamp(v){return Math.max(-100,Math.min(100,v));}
function parse(src){
  const lines=src.split('\n');const root=[];const stack=[{body:root}];
  lines.forEach((raw,i)=>{
    const ln=i+1;let l=norm(raw).replace(/\/\/.*$/,'').replace(/#.*$/,'').trim();
    if(!l)return;
    const w=l.split(/\s+/);const top=stack[stack.length-1];
    if(w[0]==='لو'){
      const m=l.match(/^لو\s+(?:ال)?مسافه\s*(<=|>=|==|<|>)\s*(-?[\d.]+)\s*$/);
      if(!m)throw new Error('سطر '+ln+': اكتب الشرط كده: لو المسافة < ٣٠');
      const node={t:'if',op:m[1],n:Number(m[2]),a:[],b:[],cur:'a'};top.body.push(node);stack.push({node,body:node.a});
    }else if(w[0]==='غير'||w[0]==='والا'){
      const node=top.node;if(!node||node.cur==='b')throw new Error('سطر '+ln+': "غير" من غير "لو" قبلها');
      node.cur='b';top.body=node.b;
    }else if(w[0]==='نهايه'){
      if(stack.length<2)throw new Error('سطر '+ln+': "نهاية" زيادة من غير "لو"');
      stack.pop();
    }else if(w[0]==='وقف'){top.body.push({t:'set',l:0,r:0});
    }else if(w[0]==='امشي'){const s=clamp(num(w[1],ln));top.body.push({t:'set',l:s,r:s});
    }else if(w[0]==='عجلات'){top.body.push({t:'set',l:clamp(num(w[1],ln)),r:clamp(num(w[2],ln))});
    }else if(w[0]==='لف'){
      const s=clamp(Math.abs(num(w[2],ln)));
      if(w[1]==='يمين')top.body.push({t:'set',l:s,r:-s});
      else if(w[1]==='شمال')top.body.push({t:'set',l:-s,r:s});
      else throw new Error('سطر '+ln+': لف يمين ولا لف شمال؟');
    }else throw new Error('سطر '+ln+': مش فاهم الأمر "'+raw.trim()+'"');
  });
  if(stack.length>1)throw new Error('ناقص "نهاية" في آخر "لو"');
  return root;
}
function exec(body,dist,out){
  for(const n of body){
    if(n.t==='set'){out.l=n.l;out.r=n.r;}
    else{const o=n.op,x=n.n;const c=o==='<'?dist<x:o==='>'?dist>x:o==='<='?dist<=x:o==='>='?dist>=x:dist===x;exec(c?n.a:n.b,dist,out);}
  }
}
window.RobotLang={parse,exec};
})();


/* ============================================================
   5) شاشات المعملين والتفاعل
   (المصدر: labs.js)
   ============================================================ */
/* ================= lab screens ================= */
window.LABS=(function(){
'use strict';
const RA=window.RA,{$,$$,ic,esc,AR}=RA,D=window.DATA;
const shell=()=>window.RA.shell.topbar(),tabs=()=>window.RA.shell.tabbar();

/* ================= circuit lab ================= */
function circuit(){
  const u=RA.me();
  const st=u&&u.labs&&u.labs.circuit;
  return shell()+
  '<main class="fadein">'+
   '<div class="between" style="margin:8px 0 0"><button class="btn sm ghost" data-act="nav" data-arg="path">'+ic('back','sm')+'المسار</button>'+
    (st&&st.ok?'<span class="pill ok">'+ic('check','sm')+'مكتمل</span>':'<span class="pill amb">'+ic('bulb','sm')+'مهمة عملية</span>')+'</div>'+
   '<h2 style="margin:10px 0 2px">معمل ١: أضئ الـ LED</h2>'+
   '<p class="mut" style="margin:0 0 10px">ضيف بطارية ومقاومة ولمبة، وصّلهم بمسار مغلق، وشغّل. لو غلطت البرنامج هيقولك السبب.</p>'+
   '<div class="lab">'+
    '<div class="stagewrap"><svg id="csvg" aria-label="لوحة الدائرة" style="display:block;width:100%;background:#060a13"></svg>'+
     '<div class="stage-hint">دوس على طرفين عشان توصّلهم · دوس على السلك عشان تحذفه</div>'+
    '</div>'+
    '<div>'+
     '<div class="card"><h3 style="margin-bottom:8px">القطع</h3>'+
      '<div class="chips">'+
       '<button class="btn sm" data-part="B">'+ic('battery','sm')+'بطارية</button>'+
       '<button class="btn sm" data-part="R">'+ic('resistor','sm')+'مقاومة</button>'+
       '<button class="btn sm" data-part="L">'+ic('bulb','sm')+'LED</button>'+
       '<button class="btn sm" data-part="S">'+ic('switch','sm')+'مفتاح</button>'+
      '</div>'+
      '<div class="row wrap" style="margin-top:10px;gap:8px">'+
       '<button class="btn pri" id="crun">'+ic('play','sm')+'شغّل</button>'+
       '<button class="btn" id="creset">'+ic('refresh','sm')+'إعادة</button>'+
      '</div>'+
     '</div>'+
     '<div class="card" style="margin-top:10px"><h3 style="margin-bottom:8px">خطوات المهمة</h3>'+
      '<ol class="steps" id="csteps">'+
       '<li class="cur">ضيف بطارية</li><li>ضيف مقاومة و LED</li><li>وصّل مسار مغلق من (+) لـ (−)</li><li>دوس «شغّل»</li>'+
      '</ol>'+
      '<div class="note tip" style="margin-top:10px;font-size:13.5px">'+ic('info','sm')+' الـ LED ليه اتجاه: الأنود (ناحية المثلث) بياخد الموجب.</div>'+
     '</div>'+
     '<div id="cnote" style="margin-top:10px"></div>'+
    '</div>'+
   '</div>'+
  '</main>'+tabs();
}

let cirBound=false;
function bindCircuit(){
  const svg=$('#csvg');if(!svg)return;
  window.CIRCUIT.mount(svg);
  $$('[data-part]').forEach(b=>b.onclick=()=>{
    const r=window.CIRCUIT.add(b.dataset.part);
    RA.sfx.tap();
    if(r&&r.err)note('cnote',r.err,'bad');
  });
  $('#crun').onclick=()=>{
    const r=window.CIRCUIT.run();
    if(r.kind==='ok'){
      RA.sfx.win();
      note('cnote','<b>'+ic('check','sm')+' نجحت!</b> الدائرة كاملة والتيار ماشي في الاتجاه الصح. اللمبة نوّرت.','ok');
      const first=RA.recordLab('circuit',true,3);
      if(first){RA.addXp(60);RA.toast('+٦٠ XP — أنجزت معمل الدائرة');}
      const fresh=RA.checkBadges();fresh.forEach(b=>RA.toast('شارة جديدة: '+b.name));
      const u=RA.me();if(u&&!u.done.lab1){RA.markLesson('lab1');RA.addXp(20);}
      refreshSteps(true);
      setTimeout(()=>{if(RA.route==='lab-circuit')RA.render();},1500);
    }else{
      RA.sfx.bad();note('cnote','<b>'+ic('x','sm')+' لسه:</b> '+esc(r.msg)+(r.tries>=2?'<br><small class="mut">جرّب تقرأ المسار من (+) لـ (−) بصوت عالي، خطوة خطوة.</small>':''),'bad');
      refreshSteps(false);
    }
  };
  $('#creset').onclick=()=>{window.CIRCUIT.reset();note('cnote','');refreshSteps(false);RA.sfx.tap();};
  window.CIRCUIT.onChange=()=>refreshSteps(window.CIRCUIT.getState().lit);
  refreshSteps(false);
}
function refreshSteps(lit){
  const st=window.CIRCUIT.getState();
  const has=t=>st.C.some(c=>c.t===t);
  const done=[has('B'),has('R')&&has('L'),st.Wires.length>=2,lit];
  const cur=done.findIndex(d=>!d);
  $$('#csteps li').forEach((li,i)=>{li.className=done[i]?'ok':(i===cur?'cur':'');});
}
function note(id,html,kind){
  const el=$('#'+id);if(!el)return;
  el.innerHTML=html?'<div class="note '+(kind||'')+'">'+html+'</div>':'';
}

/* ================= robot lab (3D) ================= */
let MISSION=false;
function robot(){
  const u=RA.me();
  const st=u&&u.labs&&u.labs.robot;
  return shell()+
  '<main class="fadein">'+
   '<div class="between" style="margin:8px 0 0"><button class="btn sm ghost" data-act="nav" data-arg="path">'+ic('back','sm')+'المسار</button>'+
    (st&&st.ok?'<span class="pill ok">'+ic('check','sm')+'مكتمل · '+AR(st.stars||0)+' نجوم</span>':'<span class="pill amb">'+ic('wrench','sm')+'ورشة + مهمة</span>')+'</div>'+
   '<h2 style="margin:10px 0 2px">معمل ٢: وقّف الروبوت قبل الحيطة</h2>'+
   '<p class="mut" style="margin:0 0 10px">ركّب حساس المسافة، وصّل أطرافه صح، وبعدين برمج الروبوت يقف قبل الحيطة.</p>'+
   '<div class="lab">'+
    '<div class="stagewrap">'+
     '<div class="gl-host" id="stageHost" aria-label="معمل ثلاثي الأبعاد"></div>'+
     '<div class="stage-hud" id="hud" style="display:none">'+
      '<div class="hudbox">المسافة <b id="hDist">--</b> سم</div>'+
      '<div class="hudbox">العجلات <b id="hWheels">٠ | ٠</b></div>'+
     '</div>'+
     '<div class="stage-tools"><button class="iconbtn" id="camReset" aria-label="إعادة الكاميرا">'+ic('camera')+'</button></div>'+
     '<div class="stage-hint" id="camHint">اسحب عشان تلف حوالين الروبوت · قرّب بإصبعين أو بعجلة الماوس</div>'+
     '<div class="result" id="result"></div>'+
    '</div>'+
    '<div>'+
     '<div class="card"><div class="between" style="margin-bottom:8px"><h3 style="margin:0">الخطوات</h3><span class="pill" id="stepPill">ورشة</span></div>'+
      '<ol class="steps" id="steps">'+
       '<li>اختار حساس المسافة من الصينية</li><li>ركّبه على مقدمة الروبوت</li><li>وصّل VCC وGND وSIG</li><li>اختبر التوصيل</li><li>شغّل المهمة</li>'+
      '</ol>'+
     '</div>'+
     '<div class="card" style="margin-top:10px"><h3 style="margin-bottom:8px">صينية القطع</h3>'+
      '<div class="tray" id="tray">'+
       '<button class="part" data-part="sensor"><svg viewBox="0 0 48 32" aria-hidden="true"><rect x="3" y="5" width="42" height="22" rx="4" fill="#1d4ed8" stroke="#93c5fd" stroke-width="1.5"/><circle cx="15" cy="16" r="7" fill="#dbe4ef"/><circle cx="33" cy="16" r="7" fill="#dbe4ef"/><circle cx="15" cy="16" r="3" fill="#0b1220"/><circle cx="33" cy="16" r="3" fill="#0b1220"/></svg>حساس مسافة</button>'+
       '<button class="part" data-part="led"><svg viewBox="0 0 48 32" aria-hidden="true"><path d="M16 24V13a8 8 0 0 1 16 0v11z" fill="#ef4444" stroke="#fca5a5" stroke-width="1.5"/><rect x="13" y="24" width="22" height="3" fill="#ef4444"/><rect x="19" y="27" width="2" height="5" fill="#94a3b8"/><rect x="27" y="27" width="2" height="5" fill="#94a3b8"/></svg>لمبة LED</button>'+
       '<button class="part" data-part="buzzer"><svg viewBox="0 0 48 32" aria-hidden="true"><circle cx="24" cy="16" r="12" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><circle cx="24" cy="16" r="3.5" fill="#94a3b8"/><path d="M9 6v20M39 6v20" stroke="#475569" stroke-width="2"/></svg>صفّارة</button>'+
      '</div>'+
      '<div class="row wrap" style="margin-top:8px;gap:8px">'+
       '<button class="btn pri" id="test">'+ic('check','sm')+'اختبر التوصيل</button>'+
       '<button class="btn sm" id="clearW">'+ic('trash','sm')+'امسح الأسلاك</button>'+
      '</div>'+
     '</div>'+
     '<div class="card" style="margin-top:10px" id="missionCard">'+
      '<div class="between" style="margin-bottom:6px"><h3 style="margin:0">'+ic('code','sm')+' البرنامج</h3><span class="pill" id="mState">مقفول</span></div>'+
      '<p class="mut" style="font-size:13.5px;margin:0 0 8px">لغة عربية بسيطة: <b>لو</b> / <b>غير</b> / <b>نهاية</b> · <b>امشي ٦٠</b> · <b>وقف</b> · <b>عجلات ٤٠ -٤٠</b> · <b>لف يمين ٥٠</b></p>'+
      '<textarea class="code" id="code" spellcheck="false"></textarea>'+
      '<div class="chips" style="margin-top:8px" id="exChips"></div>'+
      '<div class="row wrap" style="margin-top:10px;gap:8px">'+
       '<button class="btn amb" id="runBtn">'+ic('play','sm')+'شغّل المهمة</button>'+
       '<button class="btn sm" id="stopBtn">'+ic('refresh','sm')+'إعادة المحاولة</button>'+
       '<button class="btn sm" id="backBench">'+ic('wrench','sm')+'رجوع للورشة</button>'+
      '</div>'+
      '<p class="err" id="codeErr" style="margin:8px 0 0"></p>'+
     '</div>'+
     '<div id="note" style="margin-top:10px"></div>'+
    '</div>'+
   '</div>'+
  '</main>'+tabs();
}

function bindRobot(){
  const L=window.Lab3D;
  const host=$('#stageHost');if(!host||!L)return;
  MISSION=false;
  L.hooks({
    msg:(t,k)=>{note('note',esc(t),k==='ok'?'ok':k==='bad'?'bad':'tip');},
    steps:()=>{renderSteps();},
    state:s=>{
      const d=$('#hDist'),w=$('#hWheels');
      if(d)d.textContent=AR(Math.round(s.dist));
      if(w)w.textContent=AR(Math.round(s.l))+' | '+AR(Math.round(s.r));
    },
    pass:(stars,dist)=>{
      RA.sfx.win();
      const hd=$('#hDist');if(hd)hd.textContent=AR(Math.round(dist));
      const first=RA.recordLab('robot',true,stars);
      if(first){RA.addXp(80);const u=RA.me();if(u&&!u.done.lab2){RA.markLesson('lab2');RA.addXp(20);}}
      RA.checkBadges().forEach(b=>RA.toast('شارة جديدة: '+b.name));
      showResult(true,'وقفة ناجحة على '+AR(Math.round(dist))+' سم',stars);
    },
    fail:(text,dist)=>{
      RA.sfx.bad();
      const hd=$('#hDist');if(hd)hd.textContent=AR(Math.round(dist));
      showResult(false,text,0);
    }
  });
  L.attach(host);
  L.setMode('bench');
  L.start();
  renderSteps();
  const code=$('#code');
  if(code){
    code.value=window.__lastCode||D.examples[0].code;
    code.addEventListener('input',()=>{window.__lastCode=code.value;});
  }
  const chips=$('#exChips');
  if(chips)chips.innerHTML=D.examples.map((e,i)=>'<button class="chip" data-ex="'+i+'">'+esc(e.label)+'</button>').join('');
  $$('[data-ex]').forEach(b=>b.onclick=()=>{
    const e=D.examples[+b.dataset.ex];if(code)code.value=e.code;
    note('note',esc(e.note),'tip');RA.sfx.tap();
  });
  $$('#tray .part').forEach(b=>b.onclick=()=>{
    L.selectPart(b.dataset.part);
    $$('#tray .part').forEach(x=>x.classList.toggle('sel',x===b));
    if(L.ST.mounted)$$('#tray .part').forEach(x=>x.classList.add('used'));
    const st=$('.stagewrap');
    if(st&&st.getBoundingClientRect().top<0)st.scrollIntoView({block:'center',behavior:'smooth'});
  });
  $('#test').onclick=()=>{const ok=L.testWiring();ok?RA.sfx.ok():RA.sfx.bad();};
  $('#clearW').onclick=()=>{L.clearWires();RA.sfx.tap();};
  $('#camReset').onclick=()=>{L.resetView();RA.sfx.tap();};
  $('#runBtn').onclick=()=>runCode();
  $('#stopBtn').onclick=()=>{L.stopMission();L.setMode('mission');hideResult();RA.sfx.tap();};
  $('#backBench').onclick=()=>{L.stopMission();setMission(false);L.setMode('bench');hideResult();RA.sfx.tap();};
  renderSteps();
}

function runCode(){
  const L=window.Lab3D,code=$('#code'),err=$('#codeErr');
  if(!L.ST.wired){if(err)err.textContent='وصّل الحساس الأول من الورشة.';RA.sfx.bad();return;}
  L.setMode('mission');
  const r=L.runMission(code?code.value:'');
  if(r.err){if(err)err.textContent=r.err;RA.sfx.bad();return;}
  if(err)err.textContent='';
  hideResult();setMission(true);RA.sfx.tap();
}

function setMission(on){
  MISSION=on;
  const hud=$('#hud'),hint=$('#camHint'),pill=$('#stepPill'),ms=$('#mState');
  if(hud)hud.style.display=on?'flex':'none';
  if(hint)hint.style.display=on?'none':'block';
  if(pill)pill.textContent=on?'مهمة':'ورشة';
  if(ms){ms.textContent=on?'شغّال':'جاهز';ms.className='pill '+(on?'ok':'pri');}
}

function renderSteps(){
  const L=window.Lab3D,ST=L.ST;
  const done=[ST.part==='sensor'||ST.mounted,ST.mounted,ST.wires.length>=3,ST.tested,false];
  const cur=done.findIndex(d=>!d);
  $$('#steps li').forEach((li,i)=>{li.className=done[i]?'ok':(i===cur?'cur':'');});
  const test=$('#test');
  if(test)test.disabled=!(ST.mounted&&ST.wires.length>0);
  if(ST.mounted)$$('#tray .part').forEach(x=>x.classList.add('used'));
  if(ST.tested){
    setMission(false);
    const ms=$('#mState');if(ms){ms.textContent='جاهز';ms.className='pill ok';}
  }
}

function showResult(ok,text,stars){
  const r=$('#result');if(!r)return;
  const st=$('.stagewrap');
  if(st&&st.getBoundingClientRect().top<0)st.scrollIntoView({block:'center',behavior:'smooth'});
  r.className='result on '+(ok?'ok':'bad');
  r.innerHTML='<div class="between"><b>'+ic(ok?'trophy':'x','sm')+' '+(ok?'نجحت':'مش المرة دي')+'</b>'+
    (ok?'<span class="stars">'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'</span>':'')+'</div>'+
    '<p style="margin:6px 0 10px;font-size:14px">'+esc(text)+'</p>'+
    '<div class="row wrap" style="gap:8px">'+
     '<button class="btn pri sm" data-r="again">'+ic('refresh','sm')+'جرّب تاني</button>'+
     (ok?'<button class="btn sm" data-r="next">'+ic('back','sm')+'كمّل المسار</button>':'')+
    '</div>';
  $$('[data-r]',r).forEach(b=>b.onclick=()=>{
    if(b.dataset.r==='again'){hideResult();runCode();}
    else{RA.go('path');}
  });
  setMission(true);
}
function hideResult(){const r=$('#result');if(r){r.className='result';r.innerHTML='';}}

return {circuit,robot,bindCircuit,bindRobot,showResult};
})();


/* ============================================================
   6) الشاشات: الرئيسية، الدخول، اللوحة، المسار، الدرس، الحساب
   (المصدر: screens.js)
   ============================================================ */
/* ================= screens ================= */
(function(){
'use strict';
const RA=window.RA,{$,$$,ic,esc,AR}=RA;
const D=window.DATA;
let QS={answered:false,cur:null};

/* ---------- shell ---------- */
function topbar(){
  const u=RA.me();
  const th=RA.DB.prefs.theme==='light';
  return '<div class="topbar">'+
    '<div class="brand"><span class="mark">'+ic('robot','lg')+'</span><span>أكاديمية الروبوتات<small>معمل افتراضي</small></span></div>'+
    '<button class="iconbtn '+(RA.DB.prefs.sound?'on':'')+'" data-act="sound" aria-label="الصوت">'+ic(RA.DB.prefs.sound?'sound':'mute')+'</button>'+
    '<button class="iconbtn" data-act="theme" aria-label="الوضع">'+ic(th?'sun':'moon')+'</button>'+
    (u?'':'<button class="btn sm pri" data-act="nav" data-arg="auth">دخول</button>')+
  '</div>';
}
function tabbar(){
  const r=RA.route;
  const on=k=>r===k?'on':'';
  const u=RA.me();
  return '<nav class="tabbar" role="navigation">'+
    '<button class="tab '+on('home')+'" data-act="nav" data-arg="home">'+ic('home')+'الرئيسية</button>'+
    '<button class="tab '+on('path')+'" data-act="nav" data-arg="path">'+ic('path')+'المسار</button>'+
    '<button class="tab '+on('lab')+'" data-act="nav" data-arg="lab-robot">'+ic('flask')+'المعمل</button>'+
    '<button class="tab '+on('profile')+'" data-act="nav" data-arg="'+(u?'profile':'auth')+'">'+ic('user')+(u?'حسابي':'دخول')+'</button>'+
  '</nav>';
}

/* ---------- home ---------- */
function home(){
  const u=RA.me();
  return topbar()+
  '<main class="fadein">'+
   '<section class="hero">'+
    '<div class="hero-copy">'+
     '<span class="pill pri" style="margin-bottom:10px">'+ic('flask','sm')+' معمل ثلاثي الأبعاد</span>'+
     '<h1>اتعلّم الروبوتات <span>بإيدك</span></h1>'+
     '<p>تجمّع القطع، توصّل الأسلاك، وتبرمج روبوت حقيقي في معمل ثلاثي الأبعاد — بالعربي، ومن غير أي تثبيت.</p>'+
     '<div class="row wrap" style="justify-content:center;gap:8px">'+
      '<button class="btn pri" data-act="'+(u?'nav':'auth')+'" data-arg="'+(u?'path':'')+'">'+ic('play','sm')+(u?'كمّل مسارك':'ابدأ الآن مجانًا')+'</button>'+
      '<button class="btn" data-act="lab-go">'+ic('flask','sm')+'افتح المعمل</button>'+
     '</div>'+
    '</div>'+
    '<div class="gl-host" id="heroHost" aria-label="روبوت ثلاثي الأبعاد يدور"></div>'+
    '<div class="hero-fade"></div>'+
   '</section>'+
   '<div class="grid g3" style="margin-top:14px">'+
    card('wrench','ابنِ بإيدك','اسحب الحساس، ركّبه على الروبوت، ووصّل كل دبوس في مكانه الصح.')+
    card('code','برمجة عربية','اكتب أوامر بسيطة بالعربي («لو المسافة < ٣٠ …») وشوف النتيجة فورًا.')+
    card('target','تقييم حقيقي','كل مهمة ليها نجوم: دقة الوقفة بتحدد مستواك. غلط؟ الشرح بيوصلك.')+
   '</div>'+
   '<div class="card pad-lg" style="margin-top:12px">'+
    '<h3>إزاي بتشتغل؟</h3>'+
    '<div class="grid g3" style="margin-top:10px">'+
     step('١','اتعلّم','درس قصير + سؤال واحد يتأكد إنك فهمت.')+
     step('٢','جرّب','معمل تفاعلي: توصيل وبرمجة ومحاكاة.')+
     step('٣','اتقدّم','XP ونجوم وشارات، والمستوى اللي بعده يتفتح.')+
    '</div>'+
   '</div>'+
   '<p class="center dim" style="margin:18px 0 6px;font-size:12.5px">شغّال من غير إنترنت · بياناتك محفوظة على جهازك</p>'+
  '</main>'+tabbar();
}
const card=(i,t,p)=>'<div class="card"><div class="pill pri" style="margin-bottom:8px">'+ic(i,'sm')+'</div><h3 style="margin-bottom:4px">'+t+'</h3><p class="mut" style="font-size:14px;margin:0">'+p+'</p></div>';
const step=(n,t,p)=>'<div><div class="row" style="gap:8px"><span class="pill amb">'+n+'</span><b>'+t+'</b></div><p class="mut" style="font-size:13.5px;margin:6px 0 0">'+p+'</p></div>';

/* ---------- auth ---------- */
let mode='login';
function auth(){
  const reg=mode==='register';
  return topbar()+
  '<main class="fadein" style="max-width:460px;margin:0 auto">'+
   '<div class="card pad-lg" style="margin-top:18px">'+
    '<div class="center" style="margin-bottom:14px"><div class="pill pri">'+ic('shield','sm')+'حساب محلي على جهازك</div></div>'+
    '<h2 class="center">'+(reg?'إنشاء حساب':'تسجيل الدخول')+'</h2>'+
    '<p class="center mut" style="font-size:14px">تقدّمك بيتحفظ على الجهاز ده، ومحتاجش إنترنت.</p>'+
    (reg?'<div class="field"><label for="nm">الاسم</label><input class="input" id="nm" placeholder="اسمك" autocomplete="name"></div>':'')+
    '<div class="field"><label for="em">البريد الإلكتروني</label><input class="input" id="em" type="email" inputmode="email" placeholder="you@example.com" autocomplete="email"></div>'+
    '<div class="field"><label for="pw">كلمة المرور</label><input class="input" id="pw" type="password" placeholder="٦ أحرف على الأقل" autocomplete="'+(reg?'new-password':'current-password')+'"></div>'+
    '<p class="err" id="ae" style="margin:0 0 8px"></p>'+
    '<button class="btn pri wide" data-act="'+(reg?'do-register':'do-login')+'">'+(reg?'إنشاء الحساب':'دخول')+'</button>'+
    '<div class="center" style="margin-top:12px"><button class="btn ghost sm" data-act="auth-toggle">'+(reg?'عندي حساب بالفعل':'ماعنديش حساب — أعمل واحد')+'</button></div>'+
    '<hr class="hr">'+
    '<button class="btn wide" data-act="do-guest">'+ic('play','sm')+'دخول سريع كزائر</button>'+
    '<p class="center dim" style="font-size:12.5px;margin:10px 0 0">الزائر بياخد حساب على نفس الجهاز من غير بريد.</p>'+
   '</div>'+
  '</main>'+tabbar();
}
function doLogin(reg){
  const em=($('#em')||{}).value||'',pw=($('#pw')||{}).value||'',nm=($('#nm')||{}).value||'';
  const er=$('#ae');
  const email=em.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){er.textContent='اكتب بريد إلكتروني صحيح.';RA.sfx.bad();return;}
  if(pw.length<6){er.textContent='كلمة المرور ٦ أحرف على الأقل.';RA.sfx.bad();return;}
  if(reg){
    if(RA.DB.users[email]){er.textContent='البريد ده مسجّل قبل كده. جرّب تدخل.';RA.sfx.bad();return;}
    RA.newUser(nm.trim()||email.split('@')[0],email,pw);
  }else{
    const u=RA.DB.users[email];
    if(!u||u.h!==RA.hash(pw)){er.textContent='البريد أو كلمة المرور مش مظبوطين.';RA.sfx.bad();return;}
    RA.DB.cur=email;RA.save();
  }
  RA.sfx.ok();RA.toast('أهلًا بيك');RA.go('dash');
}
function doGuest(){
  const u=RA.newUser('زائر','','');
  RA.sfx.ok();RA.toast('دخلت كزائر — تقدّمك محفوظ على الجهاز');RA.go('dash');
}

/* ---------- dashboard ---------- */
function dash(){
  const u=RA.me();if(!u)return RA.go('auth');
  const L=RA.level(u),nx=RA.nextStep(),pct=RA.progressPct();
  const doneLessons=D.lessons.filter(l=>u.done[l.id]).length;
  const badges=RA.BADGES.map(b=>{
    const got=!!u.badges[b.id];
    return '<div class="center" style="opacity:'+(got?1:.38)+'"><div class="pill '+(got?'amb':'')+'" style="width:46px;height:46px;justify-content:center;border-radius:14px;margin-bottom:6px">'+ic(b.icon,'lg')+'</div><small style="font-size:11.5px;line-height:1.3;display:block">'+b.name+'</small></div>';
  }).join('');
  const board=Object.values(RA.DB.users).sort((a,b)=>b.xp-a.xp).slice(0,5).map((x,i)=>
    '<div class="kv"><span>'+(i+1)+'. '+esc(x.name)+(x.id===u.id?' (أنت)':'')+'</span><b>'+AR(x.xp)+' XP</b></div>').join('');
  return topbar()+
  '<main class="fadein">'+
   '<div class="card pad-lg">'+
    '<div class="row" style="gap:14px">'+
     '<div class="ring" style="--p:'+Math.round(L.into/L.need*100)+'"><b>'+AR(L.lv)+'</b></div>'+
     '<div style="flex:1">'+
      '<div class="row wrap between"><h3 style="margin:0">أهلًا '+esc(u.name)+'</h3><span class="pill pri">'+AR(u.xp)+' XP</span></div>'+
      '<p class="mut" style="font-size:13.5px;margin:4px 0 0">المستوى '+AR(L.lv)+' · باقي '+AR(L.need-L.into)+' XP للمستوى اللي بعده</p>'+
     '</div>'+
    '</div>'+
    '<div style="margin-top:14px"><div class="between" style="font-size:13px;color:var(--mut);margin-bottom:6px"><span>تقدّم المرحلة الأولى</span><b>'+AR(doneLessons)+' / '+AR(D.lessons.length)+'</b></div><div class="bar"><i style="width:'+pct+'%"></i></div></div>'+
    (nx?'<button class="btn pri wide" style="margin-top:14px" data-act="open" data-arg="'+nx.id+'">'+ic('play','sm')+'كمّل: '+esc(nx.title)+'</button>'
       :'<button class="btn pri wide" style="margin-top:14px" data-act="nav" data-arg="path">'+ic('trophy','sm')+'خلّصت المرحلة — شوف اللي جاي</button>')+
   '</div>'+
   '<div class="grid g3" style="margin-top:12px">'+
    '<div class="stat"><b>'+AR(doneLessons)+'</b><span>درس مكتمل</span></div>'+
    '<div class="stat"><b>'+AR(Object.keys(u.labs||{}).filter(k=>u.labs[k].ok).length)+'</b><span>معمل ناجح</span></div>'+
    '<div class="stat"><b>'+AR(Object.keys(u.badges||{}).length)+'</b><span>شارة</span></div>'+
   '</div>'+
   '<div class="card" style="margin-top:12px"><h3>الشارات</h3><div class="grid" style="grid-template-columns:repeat(5,1fr);gap:8px;margin-top:8px">'+badges+'</div></div>'+
   '<div class="card" style="margin-top:12px"><div class="between"><h3 style="margin:0">لوحة الترتيب</h3><span class="pill">على هذا الجهاز</span></div>'+board+'</div>'+
  '</main>'+tabbar();
}

/* ---------- path ---------- */
function path(){
  const u=RA.me();if(!u)return RA.go('auth');
  let unlocked=true;
  const nodes=D.lessons.map((l,i)=>{
    const done=!!u.done[l.id];
    const open=done||unlocked;
    if(!done)unlocked=false;
    const isLab=l.kind==='lab';
    return '<button class="node '+(open?'':'locked')+'" data-act="'+(open?'open':'locked')+'" data-arg="'+l.id+'">'+
      '<span class="dot '+(done?'done':(isLab?'lab':''))+'">'+ic(done?'check':l.icon)+'</span>'+
      '<span style="flex:1"><span class="t">'+esc(l.title)+'</span><span class="s">'+esc(l.sub||'')+' · '+AR(l.mins)+' د</span></span>'+
      '<span class="chev">'+ic(open?'back':'lock')+'</span>'+
    '</button>';
  }).join('');
  const rest=D.stages.slice(1).map(s=>
    '<div class="node locked" style="cursor:default"><span class="dot">'+ic('lock')+'</span>'+
    '<span style="flex:1"><span class="t">'+AR(s.n)+'. '+esc(s.name)+'</span><span class="s">'+esc(s.desc)+'</span></span>'+
    '<span class="pill">قريبًا</span></div>').join('');
  return topbar()+
  '<main class="fadein">'+
   '<h2 style="margin-top:10px">مسار التعلّم</h2>'+
   '<p class="mut" style="margin-top:-4px">١٢ مرحلة من الصفر للمشروع النهائي. المرحلة الأولى مفتوحة بالكامل دلوقتي.</p>'+
   '<div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:10px"><b>المرحلة ١ · أساسيات الكهرباء والحساسات</b><span class="pill amb">مفتوحة</span></div><div class="path">'+nodes+'</div></div>'+
   '<h3 style="margin:18px 0 8px">المراحل الجاية</h3><div class="path">'+rest+'</div>'+
  '</main>'+tabbar();
}

/* ---------- lesson ---------- */
function lesson(){
  const u=RA.me();if(!u)return RA.go('auth');
  const l=D.lessons.find(x=>x.id===RA.sub);
  if(!l)return RA.go('path');
  if(l.kind==='lab')return l.lab==='circuit'?window.LABS.circuit():window.LABS.robot();
  QS={answered:false,cur:l.id,picked:null};
  const blocks=(l.body||[]).map(b=>b.h?'<h3 style="margin-top:14px">'+esc(b.h)+'</h3><p>'+b.p+'</p>'
    :b.tip?'<div class="note tip" style="margin:12px 0"><b>'+ic('bulb','sm')+' فكرة:</b> '+esc(b.tip)+'</div>':'<p>'+b.p+'</p>').join('');
  const q=l.q?('<div class="card" style="margin-top:12px"><div class="pill pri" style="margin-bottom:8px">'+ic('help','sm')+'سؤال سريع</div><p style="font-weight:700">'+esc(l.q.q)+'</p>'+
    l.q.o.map((o,i)=>'<button class="opt" data-act="ans" data-arg="'+i+'"><span class="k">'+['أ','ب','ج','د'][i]+'</span><span>'+esc(o)+'</span></button>').join('')+
    '<div id="qres"></div></div>'):'';
  return topbar()+
  '<main class="fadein" style="max-width:760px;margin:0 auto">'+
   '<button class="btn sm ghost" data-act="nav" data-arg="path" style="margin:8px 0 0">'+ic('back','sm')+'المسار</button>'+
   '<div class="card pad-lg" style="margin-top:8px">'+
    '<div class="row" style="gap:10px;margin-bottom:6px"><span class="pill pri">'+ic(l.icon,'sm')+'درس</span><span class="pill">'+AR(l.mins)+' دقايق</span>'+(u.done[l.id]?'<span class="pill ok">'+ic('check','sm')+'مكتمل</span>':'')+'</div>'+
    '<h1 style="font-size:clamp(22px,5.4vw,30px)">'+esc(l.title)+'</h1>'+
    '<p class="mut" style="margin-top:-6px">'+esc(l.sub||'')+'</p>'+
    '<div style="font-size:15.5px">'+blocks+'</div>'+
   '</div>'+q+
   '<div id="lessonEnd"></div>'+
  '</main>'+tabbar();
}
function answer(i){
  const u=RA.me(),l=D.lessons.find(x=>x.id===QS.cur);if(!u||!l||!l.q)return;
  if(QS.answered)return;
  const btns=$$('.opt');
  const ok=i===l.q.a;
  if(ok){
    btns[i].classList.add('ok');QS.answered=true;
    RA.recordQuiz(l.id,true);
    const first=RA.markLesson(l.id);
    if(first)RA.addXp(20);
    const fresh=RA.checkBadges();
    RA.sfx.ok();
    $('#qres').innerHTML='<div class="note ok" style="margin-top:6px"><b>'+ic('check','sm')+' صح.</b> '+esc(l.q.why)+'</div>'+
      (first?'<div class="pill ok" style="margin-top:8px">+٢٠ XP</div>':'')+
      '<div style="margin-top:12px">'+nextBtn(l.id)+'</div>';
    fresh.forEach(b=>{RA.toast('شارة جديدة: '+b.name);RA.sfx.star();});
  }else{
    btns[i].classList.add('no');RA.recordQuiz(l.id,false);RA.sfx.bad();
    $('#qres').innerHTML='<div class="note bad" style="margin-top:6px"><b>مش دي الإجابة.</b> ارجع للفقرة اللي فوق وجرّب تاني — مفيش عقاب على المحاولة.</div>';
  }
}
function nextBtn(id){
  const idx=D.lessons.findIndex(x=>x.id===id);
  const nx=D.lessons[idx+1];
  if(!nx)return '<button class="btn pri wide" data-act="nav" data-arg="path">'+ic('trophy','sm')+'شوف المسار</button>';
  return '<button class="btn pri wide" data-act="open" data-arg="'+nx.id+'">'+ic('play','sm')+'اللي بعده: '+esc(nx.title)+'</button>';
}

/* ---------- profile ---------- */
function profile(){
  const u=RA.me();if(!u)return RA.go('auth');
  const L=RA.level(u);
  const badgeRows=RA.BADGES.map(b=>{
    const got=!!u.badges[b.id];
    return '<div class="kv"><span class="row" style="gap:8px;opacity:'+(got?1:.45)+'"><span class="pill '+(got?'amb':'')+'">'+ic(b.icon,'sm')+'</span><span><b style="font-weight:700">'+b.name+'</b><br><small class="mut">'+b.desc+'</small></span></span>'+(got?'<span class="pill ok">'+ic('check','sm')+'</span>':'<span class="dim">'+ic('lock','sm')+'</span>')+'</div>';
  }).join('');
  return topbar()+
  '<main class="fadein" style="max-width:640px;margin:0 auto">'+
   '<div class="card pad-lg" style="margin-top:12px">'+
    '<div class="row" style="gap:12px"><div class="avatar">'+esc((u.name||'م').trim().charAt(0))+'</div>'+
     '<div style="flex:1"><h3 style="margin:0">'+esc(u.name)+'</h3><p class="mut" style="margin:0;font-size:13.5px">'+(u.email?esc(u.email):'حساب زائر على هذا الجهاز')+'</p></div>'+
     '<span class="pill pri">'+ic('star','sm')+AR(u.xp)+' XP</span></div>'+
    '<div style="margin-top:12px"><div class="between" style="font-size:13px;color:var(--mut);margin-bottom:6px"><span>المستوى '+AR(L.lv)+'</span><span>'+AR(L.into)+' / '+AR(L.need)+'</span></div><div class="bar"><i style="width:'+Math.round(L.into/L.need*100)+'%"></i></div></div>'+
   '</div>'+
   '<div class="card" style="margin-top:12px"><h3>الشارات</h3>'+badgeRows+'</div>'+
   '<div class="card" style="margin-top:12px"><h3>الإعدادات</h3>'+
    '<div class="kv"><span>الصوت</span><button class="btn sm" data-act="sound">'+ic(RA.DB.prefs.sound?'sound':'mute','sm')+(RA.DB.prefs.sound?'مفتوح':'مقفول')+'</button></div>'+
    '<div class="kv"><span>الوضع</span><button class="btn sm" data-act="theme">'+ic(RA.DB.prefs.theme==='light'?'sun':'moon','sm')+(RA.DB.prefs.theme==='light'?'نهاري':'ليلي')+'</button></div>'+
    '<div class="kv"><span>تصفير تقدّم المرحلة</span><button class="btn sm" data-act="reset-progress">'+ic('refresh','sm')+'تصفير</button></div>'+
    '<div class="kv"><span>الخروج</span><button class="btn sm" data-act="logout">'+ic('logout','sm')+'خروج</button></div>'+
   '</div>'+
   '<p class="center dim" style="font-size:12.5px;margin:14px 0">نسخة المعمل الأولى · شغّالة من غير إنترنت</p>'+
  '</main>'+tabbar();
}

/* ---------- actions ---------- */
const ACT={
  nav:r=>{RA.sfx.tap();RA.go(r);},
  auth:()=>{mode='login';RA.go('auth');},
  'auth-toggle':()=>{mode=mode==='register'?'login':'register';RA.sfx.tap();window.RA.render();},
  'do-login':()=>doLogin(false),
  'do-register':()=>doLogin(true),
  'do-guest':doGuest,
  open:id=>{RA.sfx.tap();const l=D.lessons.find(x=>x.id===id);if(l&&l.kind==='lab')RA.go('lab-'+l.lab);else RA.go('lesson',id);},
  ans:i=>answer(+i),
  locked:()=>{RA.toast('خلّص اللي قبله الأول',true);RA.sfx.bad();},
  sound:()=>RA.toggleSound(),
  theme:()=>RA.toggleTheme(),
  logout:()=>{RA.logout();RA.toast('خرجت');RA.go('home');},
  'lab-go':()=>{RA.go(RA.me()?'lab-robot':'auth');},
  'reset-progress':()=>{
    const u=RA.me();if(!u)return;
    if(!confirm('هتمسح تقدّمك في المرحلة الأولى (الدروس والنجوم). متأكد؟'))return;
    u.done={};u.quiz={};u.labs={};u.badges={};u.xp=0;RA.save();RA.toast('تم التصفير');RA.render();
  }
};

/* ---------- render ---------- */
function render(){
  const r=RA.route;
  const app=$('#app');
  let html='';
  if(r==='home')html=home();
  else if(r==='auth')html=auth();
  else if(r==='dash')html=dash();
  else if(r==='path')html=path();
  else if(r==='lesson')html=lesson();
  else if(r==='lab-circuit')html=window.LABS.circuit();
  else if(r==='lab-robot')html=window.LABS.robot();
  else if(r==='profile')html=profile();
  else html=home();
  app.innerHTML=html;
  if(r==='home'){
    const h=$('#heroHost');
    if(h&&window.Lab3D){window.Lab3D.attach(h);window.Lab3D.setMode('hero');window.Lab3D.start();}
  }
  if(r==='lab-circuit'&&window.LABS)window.LABS.bindCircuit();
  if(r==='lab-robot'&&window.LABS)window.LABS.bindRobot();
}

document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(!el)return;
  const fn=ACT[el.dataset.act];
  if(fn){e.preventDefault();fn(el.dataset.arg,el);}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&RA.route==='auth'){
    const reg=document.getElementById('nm');
    doLogin(!!reg&&reg.offsetParent!==null);
  }
});

window.addEventListener('hashchange',()=>{RA.parseHash();render();});
window.RA.render=render;
window.RA.shell={topbar,tabbar};
window.RA.parseHash=RA.parseHash;
window.__RA=RA;
})();


/* ============================================================
   7) التشغيل
   ============================================================ */
(function(){try{
  RA.load();RA.applyTheme();
  if(!location.hash)history.replaceState(null,'','#/home');
  RA.parseHash();RA.render();
}catch(e){
  document.getElementById('app').innerHTML='<div class="card" style="margin:20px"><b>حصل خطأ في التحميل</b><pre style="white-space:pre-wrap;font-size:12px">'+String(e&&e.message)+'</pre></div>';
  console.error(e);
}})();