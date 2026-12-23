// בדיקה מהירה של הלוגיקה של scenes.js בלי דפדפן (עולם מדומה ושטוח): סדר השורות, שוטים, מסירה, דילוג, עצירה, חזרת השליטה.
// המראה עצמו (קומפוזיציה, קירות אמיתיים, אנימציה) נבדק ב-scenes.mjs. שימוש: node tests/missions/scenes_node.mjs
import { createScenes } from '../../src/systems/missions/scenes.js';
let bad=0,all=0;
const ok=(name,c,info='')=>{all++;if(!c)bad++;console.log((c?'✓ ':'✗ ')+name+(info?' — '+info:''))};
function world(o={}){
  const npcs=new Map(); const y={x:0,y:0,z:0,heading:0,speed:0}; let ctl=true,cut=null,cine=false,vid=null; const ev=[]; let vo=null,voId=0,stage=null; let walkY=null, act=null, gaze=null;
  const boxes=o.boxes||[]; const free=(x,z,m)=>!boxes.some(b=>x>b[0]-m-.28&&x<b[1]+m+.28&&z>b[2]-m-.28&&z<b[3]+m+.28);
  const cam={position:{x:0,y:2,z:3.5},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},fov:57,aspect:16/9};
  const N={list:()=>[...npcs.keys()],get:id=>{const n=npcs.get(id);return n?{id,x:n.x,y:0,z:n.z,heading:n.h,state:n.w?'walk':'stand',talking:n.talk}:null},
    spawn:(id,p)=>{npcs.set(id,{x:p.x,z:p.z,h:p.heading||0,w:null});return true},despawn:id=>npcs.delete(id),walkTo:(id,x,z)=>{const n=npcs.get(id);if(!n)return false;n.w={x,z};return true},
    talk:(id,on)=>{const n=npcs.get(id);if(n)n.talk=on},gesture:()=>true,wave:()=>true,point:()=>true,
    stage(ids){const me=stage={ids:[...ids]};return{ok:()=>stage===me,adopt:()=>true,join:id=>{me.ids.push(id);return true},into(id,q){if(id==='yosef'){Object.assign(q,{x:y.x,y:1.66,z:y.z,gy:0,h:y.heading,walk:false,sit:false,ride:vid});return true}const n=npcs.get(id);if(!n)return false;Object.assign(q,{x:n.x,y:1.64,z:n.z,gy:0,h:n.h,walk:!!n.w,sit:false,ride:null});return true},
      look(id,x,yy,z){const n=npcs.get(id);if(n)n.l={x,z}},listen(){},place(id,x,z,h){Object.assign(npcs.get(id),{x,z,h,w:null})},leave(id){},free,open:(x,z,m)=>free(x,z,m-.28),road:()=>false,ground:()=>0,cam(){},release(){if(stage===me)stage=null}}}};
  const P={position:()=>({...y}),vehicle:()=>vid,controlEnabled:()=>ctl,setControlEnabled:v=>{ctl=v},cameraCut:c=>{cut=c?{...c}:null;if(c)ev.push('cut')},cameraMove(x,yy,z,lx,ly,lz){if(![x,yy,z,lx,ly,lz].every(Number.isFinite))throw new Error('NaN cam');Object.assign(cut,{x,y:yy,z,lx,ly,lz})},
    walkTo:(x,z,s)=>{if(x===null){walkY=null;return true}if(s){y.x=x;y.z=z}else walkY={x,z};return true},walking:()=>!!walkY,gaze:(x,yy,z)=>{gaze=x===null?null:{x,z}},view(){},action:()=>act,setAction:k=>{act=k}};
  const A={say:(w)=>{if(vo)return null;vo={id:'v'+(++voId),t:1.5};const v=vo;queueMicrotask(()=>{});S.event('audio:voice-start',{id:v.id,duration:1.5,who:w});return v.id},stopVoice:id=>{if(vo&&vo.id===id){vo=null;S.event('audio:voice-end',{id})}},speaking:()=>!!vo};
  const map={npc:N,player:P,audio:A,ui:{subtitle(){}},world:{poi:id=>id==='garage_turbo'?{x:20,z:-20}:null},city:{raycast:()=>null},vehicles:{list:()=>o.cars||[],get:id=>(o.cars||[]).find(c=>c.id===id),spec:()=>({w:1.9,len:4.6,h:1.5,kind:'car'})},render:{camera:()=>cam}};
  const looks=o.looks||{};if(!o.looks)for(const i of ['zeev','yoni','shabtai','shuki','mordechai','yaakov','gideon'])looks[i]={};
  const inp={d:false,p:false};
  const S=createScenes({api:i=>map[i],isWater:()=>false,readPos:()=>y,npcLooks:{characters:looks},emit:(t,p)=>{if(t==='scene:cine')cine=p.on;ev.push(t+(p&&p.kind?':'+p.kind+'>'+p.on:''))},notify(){},input:{down:()=>inp.d,pressed:()=>inp.p,consume(){inp.p=false}},recorded:o.recorded,hands:o.hands});
  if(o.vid)vid=o.vid;
  const step=(dt=1/60)=>{
    if(walkY){const d=Math.hypot(walkY.x-y.x,walkY.z-y.z);if(d<.06)walkY=null;else{const k=Math.min(1,2*dt/d);y.x+=(walkY.x-y.x)*k;y.z+=(walkY.z-y.z)*k}}
    if(gaze)y.heading=Math.atan2(gaze.x-y.x,-(gaze.z-y.z));
    if(vo&&(vo.t-=dt)<=0){const v=vo;vo=null;S.event('audio:voice-end',{id:v.id})}
    S.tick(dt);inp.p=false;
    for(const n of npcs.values()){if(n.w){const dx=n.w.x-n.x,dz=n.w.z-n.z,d=Math.hypot(dx,dz);if(d<.12)n.w=null;else{n.h=Math.atan2(dx,-dz);const k=Math.min(1,1.2*dt/d);n.x+=dx*k;n.z+=dz*k}}else if(n.l)n.h=Math.atan2(n.l.x-n.x,-(n.l.z-n.z))}
    if(cut){const c=cam;c.position={x:cut.x,y:cut.y,z:cut.z};const dx=cut.lx-cut.x,dy=cut.ly-cut.y,dz=cut.lz-cut.z,L=Math.hypot(dx,dy,dz);c.matrixWorld.elements[8]=-dx/L;c.matrixWorld.elements[9]=-dy/L;c.matrixWorld.elements[10]=-dz/L;c.fov=cut.fov}
  };
  return {S,npcs,y,step,ev,inp,N,P,get ctl(){return ctl},get cut(){return cut},get cine(){return cine},get act(){return act}};
}
const L=(...a)=>a.map(([char,text,act,note],i)=>({id:'m01.0'+i,char,text,act,note}));
function run(name,o,lines,spec,hook){
  const w=world(o);let done=0;if(o.pre)o.pre(w);
  const h=w.S.play(null,spec||null,lines,{onDone:()=>done++});
  const log=[];let n=0,last=null,face=null;
  for(;n<6000&&w.S.active();n++){w.step();if(hook)hook(w,n);const s=w.S.state();if(s&&s.shot){const k=s.shot+':'+s.on+'@'+s.index;if(k+s.cuts!==last){last=k+s.cuts;log.push(k)}if(s.phase==='lines'&&s.shotT>.8)face=s.cast.map(a=>[a.id,a.arrived,+Math.hypot(a.x-a.mx,a.z-a.mz).toFixed(2)])}else if(s&&s.phase==='lines'&&s.nocam&&!log.includes('NOCAM'))log.push('NOCAM '+JSON.stringify(s.tries))}
  ok(name,h&&h.done&&!h.error&&done===1&&w.ctl&&!w.cut&&!w.cine&&!w.act&&log.length>1&&!log.some(x=>/NOCAM/.test(x))&&n<60*30,(n/60).toFixed(1)+' שנ׳ · '+log.join(' '));
  return w;
}
const conv=L(['zeev','הנה אתה! תן לי לראות. ידיים של נהג. טוב מאוד.'],['zeev','המפתחות בפנים. אני יכול לנהוג, אבל העיניים שלי אוהבות היום את הנוף יותר מאת הכביש.'],['yosef','אני נוהג. רק תגיד לאן.'],['zeev','למוסך, בעיר העתיקה.']);
run('בסיס',{},conv);
run('קיים',{pre:w=>w.N.spawn('zeev',{x:1,z:-5})},conv);
const two=L(['shabtai','בורג שלוש'],['yoni','איך אתה יודע?'],['shabtai','חישבתי'],['yoni','גם אני יכול'],['shabtai','מצוין']);
run('m08 משני הצדדים',{pre:w=>{w.N.spawn('shabtai',{x:1.4,z:.6});w.N.spawn('yoni',{x:-1.7,z:.6})}},two);
run('m08 בקיר',{boxes:[[1,9,-9,9]],cars:[{id:'c',type:'s',x:0,z:-4,y:0,heading:0}],pre:w=>{w.N.spawn('shabtai',{x:1.4,z:.6});w.N.spawn('yoni',{x:-1.7,z:.6})}},two);
const four=L(['zeev','א'],['shabtai','ב'],['shuki','ג'],['yosef','ד'],['yoni','ה']);
run('ארבעה',{},four);
run('חמישה',{},four,{cast:['mordechai','zeev','shabtai','shuki','yoni','gideon'].map(char=>({char}))});
run('כתוב',{},L(['zeev','תכיר',{gesture:'point',look:'yoni',shot:'pan'}],['yoni','שלום',{gesture:'wave'}],['rivi','טלפון',null,'בטלפון'],['zeev','תסתכל על המוסך',{look:'garage_turbo',shot:'prop'}],['yoni','הולך',{walk:[1.2,2.4],shot:'follow'}],['zeev','שוט',{shot:{at:{x:4,y:3,z:4},look:{x:0,y:1,z:0},to:{x:5,y:4,z:4},sec:2}}]),{cast:[{char:'zeev',from:[6,4],to:[1.3,1.1],stay:true},{char:'yoni',to:[-.6,1.7],look:'zeev'}],open:{shot:'wide',sec:2},close:{shot:'wide',sec:1.5}});
const hands={show:()=>({}),reach(){},pass(){},drop(){}};
run('מסירה',{hands},L(['zeev','קח',{give:{from:'zeev',to:'yosef',prop:{kind:'keys'}}}],['yosef','הנה',{give:{from:'yosef',to:'zeev',prop:{kind:'paper'},keep:true}}]));
run('בלי הקלטה',{recorded:()=>false},conv);
run('ברכב',{cars:[{id:'c',type:'s',x:0,z:0,y:0,heading:0}],vid:'c'},conv);
run('יוני בצד',{pre:w=>w.N.spawn('yoni',{x:.6,z:-1})},conv,null,(w,n)=>{if(n===420){const q=w.npcs.get('yoni');ok('יוני זז הצידה',Math.hypot(q.x,q.z)>3)}});
run('נעלם',{},conv,null,(w,n)=>{if(n===400)w.N.despawn('zeev')});
run('F מוחזק',{},conv,null,(w,n)=>{if(n===420){w.inp.d=true;w.inp.p=true}if(n===500)w.inp.d=false});
for(const at of [1,10,30,80,200,500]){const w=world();let d=0;w.S.play(null,null,conv,{onDone:()=>d++});for(let i=0;i<at;i++)w.step();w.S.stop();const w2=world();let d2=0;w2.S.play(null,null,conv,{onDone:()=>d2++});for(let i=0;i<at;i++)w2.step();w2.S.skipAll();const z=w2.npcs.get('zeev');ok('עצירה ודילוג בצעד '+at,d===0&&w.ctl&&!w.cut&&!w.cine&&d2===1&&w2.ctl&&!w2.cut&&!w2.cine)}
{const w=world();let d=0;const pts=[0,1,2].map(i=>({x:i*5,y:3+i,z:5,lx:0,ly:1,lz:0,t:i*2}));w.S.camPath(pts,{onDone:()=>d++});let n=0;while(w.S.active()&&n<999){w.step();n++}ok('תנועת מצלמה',d===1&&w.ctl&&!w.cut&&!w.cine&&n>240&&n<300)}

// ---------- כל הסצנות שבנתוני הסיפור (פרקים 1–6): מי אמור לעמוד על הבמה — והאם הוא עומד ----------
// רק מה שעובר דרך scenes.js: ‏talk מסוג scene, פתיח וסיום מסוג scene. שלבים עם קוד במה משלהם (stage, port_meet…) לא נבדקים כאן
{
  const fs=await import('node:fs'), {fileURLToPath}=await import('node:url');
  const root=fileURLToPath(new URL('../../data/story/',import.meta.url));
  const J=(f)=>JSON.parse(fs.readFileSync(root+f,'utf8'));
  const real=J('npc_looks.json').characters, REMOTE=/בטלפון|בקשר|בשידור|מרחוק|ברדיו/;
  const SHOTS=new Set(['wide','two','over','close','prop','pan','follow']);
  let own=0;
  for(let c=1;c<=6;c++)for(const m of J(`missions_ch${c}.json`).missions){
    const groups=[];
    for(const k of ['intro','outro'])if(m[k]&&m[k].lines&&(m[k].kind||'scene')==='scene')groups.push([m.id+'.'+k,m[k]]);
    for(const s of m.steps)if(s.lines&&(s.kind||'scene')==='scene'){if(s.type==='talk')groups.push([s.id,s]);else own++;}
    for(const [id,g] of groups){
      const why=[],cast=(g.scene&&g.scene.cast)||[];
      const mute=g.npc===false&&!cast.length,nobody=!cast.length&&g.lines.every(l=>l.char==='yosef'||(l.note&&REMOTE.test(l.note)));
      const w=world({looks:real});let on=new Set(),off=new Set(),none=false;
      const h=mute||nobody?null:w.S.play(null,g.scene||null,g.lines,{});
      for(let n=0;h&&n<9000&&w.S.active();n++){w.step();const s=w.S.state();if(s&&s.phase!=='settle')for(const a of s.cast){if(a.exists)on.add(a.id);if(a.gone)off.add(a.id)}if(s&&s.nocam)none=true}
      if(h===false)why.push('אין אף דמות להעמיד');
      for(const x of cast)if(!on.has(x.char))why.push(x.char+' ב-cast ולא עומד'+(real[x.char]?'':' (אין מראה)'));
      for(const ch of new Set(g.lines.filter(l=>l.char!=='yosef'&&!(l.note&&REMOTE.test(l.note))).map(l=>l.char)))if(!on.has(ch)&&h)why.push(ch+' מדבר ולא עומד'+(real[ch]?'':' (אין מראה — קול בלבד)'));
      if(off.size)why.push('ירד מהבמה: '+[...off]);
      if(none)why.push('בלי שוט');
      for(const l of g.lines){const q=l.act&&l.act.shot;if(q&&(typeof q==='string'?!SHOTS.has(q):!(q.at&&q.look)))why.push(l.id+': shot לא מוכר')}
      ok('נתונים '+id,!why.length,why.join(' · ')||(mute?'npc:false בלי cast — לא דרך scenes.js':nobody?'רק יוסף מדבר — קול בלבד':[...on].join(', ')));
    }
  }
  console.log(`  (${own} שלבים עם שורות פנים אל פנים רצים בקוד משלהם ולא דרך scenes.js)`);
}

console.log(`\n${all-bad}/${all} עברו`);
process.exit(bad?1:0);
