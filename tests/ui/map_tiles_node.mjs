// מנהל המשבצות של המפה, ב-Node עם Worker מדומה: אחרי כל ההכנה (הזיכרון כמעט מלא) כל תצוגה חייבת להתחדד עד הסוף, והזיכרון לא עובר 12 מ"ב.
//   node tests/ui/map_tiles_node.mjs [פריימים לציור] [פריימים לפענוח]
let W;globalThis.OffscreenCanvas=class{};
globalThis.Worker=class{constructor(){W=this;this.q=[]}postMessage(m){this.q.push(m)}};
let decs=[];globalThis.createImageBitmap=(b)=>new Promise(r=>decs.push(()=>r({close(){}})));
const g=new Proxy({},{get:()=>()=>{},set:()=>true});
const LAT = +process.argv[2] || 1, DLAT = +process.argv[3] || 1, MB = 10300; // פריימים לציור משבצת, לפענוח, וגודל דחוסה ממוצע (נמדד)
const { createTiles } = await import('../../src/systems/ui/map/tiles.js');
let dirty=true;const T=createTiles({onTile:()=>{dirty=true},log:m=>console.log(m)});
T.start({buildings:[],roads:[]},[],[0,0,4000,4000]);
let fr=0,job=null,jt=0,dq=[];
async function frame(cam,dpr=1){fr++;
 if(!job&&W.q.length){job=W.q.shift();jt=fr}
 if(job&&fr-jt>=LAT){const m=job;job=null;
  if(m.t==='go')W.onmessage({data:{t:'ready',ms:1,ids:Array.from({length:14},(_,i)=>'s'+i)}});
  else if(m.t==='sprite')W.onmessage({data:{t:'sprite',id:m.id,night:m.night,b:{close(){}},w:1,h:1}});
  else if(m.t==='tile')W.onmessage({data:{t:'tile',key:m.key,ms:10,b:m.bmp?{close(){}}:null,blob:m.blob?{size:MB}:null}})}
 T.pump(true,!!cam);
 for(const d of decs.splice(0))dq.push([fr+DLAT,d]);dq=dq.filter(([f,d])=>f>fr||(d(),false));await null;await null;await null;
 if(cam&&dirty&&T.usable){dirty=false;for(const _ of T.paintSteps(g,cam,dpr,{}));}
 }
for(let i=0;i<3000;i++)await frame(null);let s=T.stats();console.log('אחרי הכנה: תמונות',s.tiles,'דחוסות',s.blobs,'מ"ב',s.mb,'דמויות',s.sprites);
let bad=0,tot=0,sum=0,mx=0;const R=(()=>{let a=7;return()=>(a=a*16807%2147483647)/2147483647})();
for(const [w,h] of [[1366,768],[1920,1080]]){for(let k=0;k<150;k++){const cam={x:300+R()*3400,z:300+R()*3400,s:Math.exp(Math.log(.17)+R()*Math.log(4/.17)),rot:0,cx:w/2,cy:h/2,w,h};dirty=true;cam.miss=1;const f0=fr;await frame(cam);while(cam.miss&&fr-f0<600)await frame(cam);tot++;if(cam.miss){bad++;if(bad<4)console.log('  לא הושלם',w,cam.x|0,cam.z|0,cam.s.toFixed(2),'חסרות',cam.miss)}else{sum+=fr-f0;mx=Math.max(mx,fr-f0)}}}
s=T.stats();console.log('  תצוגות',tot,'לא הושלמו',bad,'· פריימים להשלמה: ממוצע',(sum/(tot-bad)).toFixed(1),'מרבי',mx,'· שיא מ"ב',s.peakMb,'צוירו',s.made,'פוענחו',s.decoded);
const ok = !bad && s.peakMb <= 12 && s.sprites === 28;
console.log(ok ? '✓ כל התצוגות מתחדדות, עד 12 מ"ב' : '✗ נכשל'); process.exit(ok ? 0 : 1);
