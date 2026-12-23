/* ==== D‑545 · שלב 3 של הדיג — הדיג העמוק בים, מהמרינה (F3) · ענף fish3 =====================================================================
   במועדון השייט: השכרת סירת דיג (F — מסך המקום, כלל 30). שתי סירות אמיתיות בשני מעגנים פנויים של המרינה (מעגן 10 במזח 1 ומעגן 18 במזח 2):
   הן תמיד שם — במעגן, בים עם השחקן, או בדרך חזרה עם הסקיפר של המועדון (כללים 25 ו-32) — ואף פעם לא מופיעות ולא נעלמות.
   הנהיגה: אותם מקשים כמו ברכב (W ו-S מצערת, A ו-D הגה, רווח — עצירה), בפיזיקה של סירה: תאוצה איטית, סחף בפנייה, רוח, זרם וגלים; שובל מאחור.
   נקודות הדיג במים העמוקים (ציפורים מעל, אדוות, מצוף סימון), התפריט של שלב 3 (חכה וסליל, פיתיון, משקולת, עומק, רשת וגאף; מזג האוויר
   והגלים משפיעים), דגי הים מתוך 24 הסוגים בגודל אמיתי (אורך, משקל, הציור מהספרייה), הדייג ב-3/4 על הסירה (P34 ו-FISHX — ההטלה, המשיכה,
   הרמת הדג), הקשירה במעגן, המכירה במועדון (ובחנות הדיג של C2), והסיפור "הדייג הוותיק מהמרינה" (D‑512). */
/* ==== D‑550 · הצייר של סירת הדיג — פונקציה אחת נפרדת (צייר אחד לסירה, עם הגדרות גודל וצבע) ====================================================
   כך אפשר להחליף אותו בצייר החדש של כל כלי השיט בעיר (D‑544 / D‑550) בלי לגעת בלוגיקה של הדיג: FISH3.setPainter(fn).
   הממשק: paint(c, spec, x, y, h, t, o) — c הקנבס בקואורדינטות העולם; spec = {kind:'console'|'cabin', L, B (פיקס׳, 10 = 1 מ׳), fb (גובה הדופן, מ׳),
   hull, stripe, top, rim, deck (צבעים), ph}; x, y — מרכז הסירה בקו המים; h — הכיוון; t — שניות; o = {u (מהירות), trail (השובל), wave (גלים, מ׳), night (0–1),
   under (בשיט — אורות ניווט), fishing (פנס עבודה), thumb (תמונה קטנה), people: [{lx, ly, draw(p, o)}] — האנשים מצוירים בסדר העומק בתוך הסירה}. */
var F3_BOAT_PAINT=(function(){
 const TAU=Math.PI*2,KZ=S9K*S9HM,cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,ERR={e:null};let NN=0;
 const HULL={};function hullPts(b){const key=(b.id||b.kind)+'|'+b.L+'|'+b.B;if(HULL[key])return HULL[key];const L=b.L,B=b.B,R=[[L*.5,0],[L*.42,B*.24],[L*.3,B*.4],[L*.12,B*.49],[-L*.3,B*.5],[-L*.5,B*.46],[-L*.5,-B*.46],[-L*.3,-B*.5],[L*.12,-B*.49],[L*.3,-B*.4],[L*.42,-B*.24]];return HULL[key]=R}
 function mkO(b,x,y,h,t,moving,wv){return{x,y,h,c:Math.cos(h),s:Math.sin(h),bob:Math.sin(t*1.6+b.ph)*(.5+wv*.9),roll:Math.sin(t*1.25+b.ph*1.3)*(.05+wv*.08)*(moving?.6:1),t}}
 const pj=(o,lx,ly,z)=>[o.x+lx*o.c-ly*o.s+z*KZ*o.roll,o.y+lx*o.s+ly*o.c-z*KZ+o.bob];
 function poly(c,P){c.beginPath();c.moveTo(P[0][0],P[0][1]);for(let i=1;i<P.length;i++)c.lineTo(P[i][0],P[i][1]);c.closePath()}
 function shade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return 'rgb('+f(n>>16&255)+','+f(n>>8&255)+','+f(n&255)+')'}
 /* קופסה (קונסולה, תא הגה, מנוע): הקירות שפונים אל הצופה, ואז הגג */
 function box(c,o,x0,x1,y0,y1,z0,z1,col,opt){opt=opt||{};const C=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],N=[[0,-1],[1,0],[0,1],[-1,0]],N2=NN;
  for(let i=0;i<4;i++){const a=C[i],b=C[(i+1)%4],nx=N[i][0]*o.c-N[i][1]*o.s,ny=N[i][0]*o.s+N[i][1]*o.c;if(ny<=.02)continue;const Q=[pj(o,a[0],a[1],z0),pj(o,b[0],b[1],z0),pj(o,b[0],b[1],z1),pj(o,a[0],a[1],z1)];
   c.fillStyle=shade(col,.78+.2*(-nx)*.5+.12*ny);poly(c,Q);c.fill();
   if(opt.win){const front=i===1,u0=front?.06:.12,u1=front?.94:.88,zA=z0+(z1-z0)*(front?.32:.42),zB=z0+(z1-z0)*.86,A=[lerp(a[0],b[0],u0),lerp(a[1],b[1],u0)],Bp=[lerp(a[0],b[0],u1),lerp(a[1],b[1],u1)];
    const W=[pj(o,A[0],A[1],zA),pj(o,Bp[0],Bp[1],zA),pj(o,Bp[0],Bp[1],zB),pj(o,A[0],A[1],zB)];c.fillStyle=N2>.5&&opt.lit?'rgba(255,214,130,.85)':(front?'#2b4b63':'#24394c');poly(c,W);c.fill();
    if(N2<.5){c.fillStyle='rgba(200,230,255,.22)';poly(c,[W[0],W[1],[lerp(W[1][0],W[2][0],.5),lerp(W[1][1],W[2][1],.5)],[lerp(W[0][0],W[3][0],.25),lerp(W[0][1],W[3][1],.25)]]);c.fill()}}}
  if(opt.top!==false){c.fillStyle=opt.topCol||shade(col,1.04);poly(c,C.map(p=>pj(o,p[0],p[1],z1)));c.fill()}}
 function rodUp(c,o,x,y,z,dx,dy,dz,col,tip){const a=pj(o,x,y,z),b=pj(o,x+dx,y+dy,z+dz);c.strokeStyle=col;c.lineWidth=.9;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();c.strokeStyle=tip;c.lineWidth=.6;const m=pj(o,x+dx*.82,y+dy*.82,z+dz*.82);c.beginPath();c.moveTo(m[0],m[1]);c.lineTo(b[0],b[1]);c.stroke();c.fillStyle='#2a2d31';c.beginPath();c.arc(a[0],a[1],.9,0,TAU);c.fill()}
 function light(c,p,col,r,a){const g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,col.replace('A',a));g.addColorStop(1,col.replace('A','0'));c.fillStyle=g;c.fillRect(p[0]-r,p[1]-r,2*r,2*r);c.fillStyle=col.replace('A','1');c.beginPath();c.arc(p[0],p[1],1.1,0,TAU);c.fill()}
 function wake(c,b,T){if(!T||T.length<2)return;const now=performance.now();c.save();c.lineCap='round';
  for(const side of[1,-1]){let prev=null;for(let i=T.length-1;i>=0;i--){const p=T[i],a=(now-p.t)/1000;if(a>7)break;const sp=b.B*.42+a*p.u*.17,sx=-Math.sin(p.h)*side,sy=Math.cos(p.h)*side,q=[p.x+sx*sp,p.y+sy*sp];
    if(prev){c.strokeStyle='rgba(255,255,255,'+(.55*(1-a/7)*cl(p.u/50,.25,1)).toFixed(3)+')';c.lineWidth=1+a*.45;c.beginPath();c.moveTo(prev[0],prev[1]);c.lineTo(q[0],q[1]);c.stroke()}prev=q}}
  for(let i=T.length-1;i>=0;i--){const p=T[i],a=(now-p.t)/1000;if(a>1.8)break;c.fillStyle='rgba(255,255,255,'+(.32*(1-a/1.8)*cl(p.u/40,.3,1)).toFixed(3)+')';c.beginPath();c.ellipse(p.x,p.y,b.B*.28+a*7,b.B*.2+a*4,p.h,0,TAU);c.fill()}
  c.restore()}
 function paint(c,b,x,y,h,t,o2){o2=o2||{};const u=o2.u!=null?o2.u:(b.u||0),moving=Math.abs(u)>4,o=mkO(b,x,y,h,t,moving,o2.wave==null?.6:o2.wave),N=NN=o2.night!=null?o2.night:(+window.__TC_NIGHT||0),L=b.L,B=b.B,fb=b.fb,H=hullPts(b);
  if(!o2.thumb)wake(c,b,o2.trail||b.trail);
  /* הצל והשתקפות */
  c.fillStyle='rgba(4,18,30,.26)';poly(c,H.map(p=>{const q=pj(o,p[0],p[1],0);return[q[0]+3.5,q[1]+4.5]}));c.fill();
  c.save();c.globalAlpha=.13;const sup=b.kind==='console'?[-L*.04,L*.12,-B*.2,B*.2,2.1]:[-L*.14,L*.2,-B*.38,B*.38,1.75];
  {const r=[[sup[0],sup[2]],[sup[1],sup[2]],[sup[1],sup[3]],[sup[0],sup[3]]].map(p=>pj(o,p[0],p[1],-(fb+sup[4])*.8)),r2=[[sup[0],sup[2]],[sup[1],sup[2]],[sup[1],sup[3]],[sup[0],sup[3]]].map(p=>pj(o,p[0],p[1],0));c.fillStyle=b.top;poly(c,[r2[0],r2[1],r[1],r[0]]);c.fill();poly(c,[r2[2],r2[3],r[3],r[2]]);c.fill()}
  c.fillStyle=b.hull;poly(c,H.map(p=>pj(o,p[0],p[1],-fb*.9)));c.fill();c.restore();
  /* דפנות הגוף, הפס והקו של המים */
  for(let i=0;i<H.length;i++){const a=H[i],q=H[(i+1)%H.length];let nx=q[1]-a[1],ny=-(q[0]-a[0]);const mx=(a[0]+q[0])/2,my=(a[1]+q[1])/2;if(nx*mx+ny*my<0){nx=-nx;ny=-ny}const n=Math.hypot(nx,ny)||1;nx/=n;ny/=n;
   const wx=nx*o.c-ny*o.s,wy=nx*o.s+ny*o.c;if(wy<=-.05)continue;const k=.72+.18*(-wx)+.14*wy;
   c.fillStyle=shade(b.hull,k);poly(c,[pj(o,a[0],a[1],0),pj(o,q[0],q[1],0),pj(o,q[0],q[1],fb),pj(o,a[0],a[1],fb)]);c.fill();
   c.fillStyle=shade(b.stripe,k);poly(c,[pj(o,a[0],a[1],fb*.6),pj(o,q[0],q[1],fb*.6),pj(o,q[0],q[1],fb*.78),pj(o,a[0],a[1],fb*.78)]);c.fill();
   c.fillStyle='rgba(20,30,40,.55)';poly(c,[pj(o,a[0],a[1],0),pj(o,q[0],q[1],0),pj(o,q[0],q[1],.1),pj(o,a[0],a[1],.1)]);c.fill()}
  /* הסיפון: הדופן העליונה והרצפה */
  c.fillStyle=b.rim||b.top;poly(c,H.map(p=>pj(o,p[0],p[1],fb)));c.fill();c.fillStyle=b.deck;poly(c,H.map(p=>pj(o,p[0]*.86-L*.02,p[1]*.8,fb)));c.fill();
  if((typeof Camera!=='undefined'&&Camera.zoom>.7)||o2.thumb){c.strokeStyle='rgba(90,80,60,.22)';c.lineWidth=.4;c.beginPath();for(let k=-2;k<=2;k++){const a=pj(o,-L*.44,k*B*.14,fb),q=pj(o,L*.3,k*B*.14,fb);c.moveTo(a[0],a[1]);c.lineTo(q[0],q[1])}c.stroke()}
  /* מעקה החרטום */
  c.strokeStyle='#c9d0d5';c.lineWidth=.7;c.beginPath();H.filter(p=>p[0]>L*.1).sort((a,q)=>a[1]-q[1]).forEach((p,i)=>{const q=pj(o,p[0]*.94,p[1]*.9,fb+.45);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.stroke();
  /* החלקים לפי הסדר במסך (מה שרחוק יותר — קודם) */
  const items=[];const add=(lx,ly,f)=>{const q=pj(o,lx,ly,0);items.push({y:q[1],f})};
  const motors=b.kind==='console'?[0]:[-B*.18,B*.18];for(const my of motors)add(-L*.52,my,()=>{box(c,o,-L*.56,-L*.5,my-B*.07,my+B*.07,-.2,fb+.5,'#3a3f45',{top:false});box(c,o,-L*.57,-L*.49,my-B*.09,my+B*.09,fb+.5,fb+.95,'#f2f2f0',{topCol:'#ffffff'})});
  if(b.kind==='console'){add(L*.04,0,()=>{box(c,o,-L*.04,L*.12,-B*.2,B*.2,fb,fb+1,'#f1f1ed',{win:false,topCol:'#e6e9ea'});const g=[pj(o,L*.12,-B*.2,fb+1),pj(o,L*.12,B*.2,fb+1),pj(o,L*.07,B*.22,fb+1.45),pj(o,L*.07,-B*.22,fb+1.45)];c.fillStyle='rgba(120,170,205,.6)';poly(c,g);c.fill();
    c.strokeStyle='#aeb6bc';c.lineWidth=.8;c.beginPath();for(const [px,py] of[[-L*.08,-B*.26],[-L*.08,B*.26],[L*.1,-B*.26],[L*.1,B*.26]]){const a=pj(o,px,py,fb),q=pj(o,px,py,fb+2.15);c.moveTo(a[0],a[1]);c.lineTo(q[0],q[1])}c.stroke();
    for(let k=-1.5;k<=1.5;k++)rodUp(c,o,-L*.13,k*B*.12,fb+2.15,-L*.16,k*B*.1,1.9,'#22303c','#e8c33a');
    box(c,o,-L*.13,L*.16,-B*.31,B*.31,fb+2.1,fb+2.2,'#eef1f2',{topCol:'#f6f7f8'});c.strokeStyle=b.stripe;c.lineWidth=.9;poly(c,[[-L*.13,-B*.31],[L*.16,-B*.31],[L*.16,B*.31],[-L*.13,B*.31]].map(p=>pj(o,p[0],p[1],fb+2.2)));c.stroke()})}
  else add(L*.03,0,()=>{box(c,o,-L*.14,L*.2,-B*.38,B*.38,fb,fb+1.75,'#f1efe8',{win:true,lit:true,topCol:'#fbfaf6'});const d=pj(o,L*.04,0,fb+1.75);c.fillStyle='#fdfdfb';c.beginPath();c.ellipse(d[0],d[1]-1.6,3.2,2,0,0,TAU);c.fill();
    const m0=pj(o,-L*.07,0,fb+1.75),m1=pj(o,-L*.07,0,fb+2.75);c.strokeStyle='#c4c9cc';c.lineWidth=.8;c.beginPath();c.moveTo(m0[0],m0[1]);c.lineTo(m1[0],m1[1]);c.stroke();
    for(let k=-1.5;k<=1.5;k++)rodUp(c,o,-L*.13,k*B*.13,fb+1.75,-L*.14,k*B*.08,1.7,'#262a2e','#d23a3a')});
  for(const sd of[1,-1])add(-L*.42,sd*B*.42,()=>rodUp(c,o,-L*.42,sd*B*.4,fb,-L*.2,sd*B*.32,1.7,b.kind==='console'?'#16324a':'#262a2e',b.kind==='console'?'#e8c33a':'#d23a3a'));
  add(-L*.2,b.kind==='console'?B*.16:-B*.2,()=>box(c,o,-L*.26,-L*.15,(b.kind==='console'?B*.06:-B*.3),(b.kind==='console'?B*.26:-B*.1),fb,fb+.45,'#f4f6f7',{topCol:'#3c87b8'}));
  for(const pp of(o2.people||[]))add(pp.lx,pp.ly,()=>{try{pp.draw(pj(o,pp.lx,pp.ly,fb),o)}catch(e){ERR.e=ERR.e||'person '+e}});
  items.sort((a,q)=>a.y-q.y);for(const it of items)it.f();
  /* אורות הניווט בלילה (אדום משמאל, ירוק מימין, לבן מאחור ובתורן); פנס העבודה בירכתיים כשדגים */
  if(N>.25&&(o2.under||o2.fishing)){const A=(.55*N).toFixed(2),top=b.kind==='console'?fb+2.25:fb+2.75;light(c,pj(o,L*.36,-B*.36,fb+.4),'rgba(255,40,40,A)',9,A);light(c,pj(o,L*.36,B*.36,fb+.4),'rgba(40,255,90,A)',9,A);
   light(c,pj(o,-L*.5,0,fb+.6),'rgba(255,255,240,A)',8,A);light(c,pj(o,b.kind==='console'?L*.02:-L*.07,0,top),'rgba(255,255,240,A)',10,A);
   if(o2.fishing){const p=pj(o,-L*.75,0,0),g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],L*.9);g.addColorStop(0,'rgba(255,240,190,'+(.32*N).toFixed(2)+')');g.addColorStop(1,'rgba(255,240,190,0)');c.fillStyle=g;c.beginPath();c.ellipse(p[0],p[1],L*.9,L*.55,0,0,TAU);c.fill()}}
  return o}
 return{paint,light,poly,ERR}})();
var FISH3=(function(){
 const TAU=Math.PI*2,KZ=S9K*S9HM,cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,ang=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI},isoNow=()=>new Date().toISOString();
 const ERR={e:null,n:0},er=(w,e)=>{ERR.n++;if(!ERR.e)ERR.e=w+' '+String(e&&e.stack||e).slice(0,260)};
 const NOW=()=>performance.now(),night=()=>+window.__TC_NIGHT||0,res=()=>p599Res(Camera.zoom*(window.devicePixelRatio||1));
 /* ---- המרינה: הנתיבים באגן (בין שורות המעגנים), נתיב היציאה המזרחי, הפתח שליד הפנס הירוק ---- */
 const LANE_Y=2244,LANES=[1910,2244,2455],FAIR_X=6927,FAIR_S=[6927,2470],GAP_IN=[7050,2505],GAP_OUT=[7050,2650],BASIN_V=26,PERMIT=0,BTHZ=[6540,2750,6726,3226];   /* D‑570: ההיתר היומי בוטל — צריך רישיון דיג עמוק (LIC‑12) */
 const inBasin=(x,y)=>x>6560&&x<7200&&y>1880&&y<2552;
 function berthOf(i){const b=S9DF.berths[i],cx=b.x+b.w/2,cy=b.y+b.h/2,north=b.y<2062||b.y>=2200,f0=north?b.y+b.h-60:b.y,f1=north?b.y+b.h:b.y+60;
  return{i,n:i+1,pier:b.pier,cx,cy,h:north?Math.PI/2:-Math.PI/2,board:[b.x,(f0+f1)/2],rect:[b.x,b.y,b.x+b.w,b.y+b.h]}}
 /* ---- הסירות להשכרה (גודל אמיתי: 10 פיקס׳ = 1 מ׳, כמו המעגנים) ---- */
 const BOATS=[
  {id:'F3-RB-A',name:'שחף',kind:'console',berth:17,L:60,B:24,fb:.75,maxV:120,acc:26,turn:1.15,price:70,price0:180,hull:'#f5f5f1',stripe:'#1d6fa5',top:'#ffffff',rim:'#1d6fa5',deck:'#d8d3c4',
   type:'סירת דיג עם קונסולה מרכזית',len:6.0,engine:'מנוע חיצוני 115 כ״ס',speed:22,seats:3,rods:['SR-JIG'],tools:['net'],weights:['w150','w300'],baits:{'sea-squid':6,'sea-jig':1},
   gear:['2 תושבות חכה בדופן ו-4 על הגגון','חכת ג׳יגינג 1.9 מ׳ עם סליל ספינינג 8000','רשת הרמה','צידנית 80 ל׳ עם קרח','מד עומק','6 קלמרי וג׳יג מתכת 200 ג׳','משקולות 150 ו-300 ג׳','אפודי הצלה ומכשיר קשר ימי']},
  {id:'F3-RB-B',name:'אלבטרוס',kind:'cabin',berth:9,L:74,B:28,fb:.9,maxV:150,acc:22,turn:1.0,price:120,price0:320,hull:'#1f3f66',stripe:'#e8e4d8',top:'#f3f1ea',rim:'#24497a',deck:'#e6e0d0',
   type:'סירת דיג ספורט עם תא הגה',len:7.4,engine:'שני מנועים חיצוניים 2 × 150 כ״ס',speed:28,seats:5,rods:['SR-JIG','SR-TROLL','SR-DEEP'],tools:['net','gaff'],weights:['w0','w150','w300','w600'],
   baits:{'sea-squid':6,'sea-sardine':6,'sea-live':4,'sea-jig':1,'sea-plug':1},
   gear:['תא הגה סגור, 2 תושבות בדופן ו-4 על הגג','3 חכות: ג׳יגינג, טרולינג וחכת עומק עם סליל חשמלי','רשת הרמה וגאף לדגים גדולים','בור פיתיון חי וצידנית 200 ל׳','סונאר, מד עומק ומערכת ניווט לווינית','פנסי עבודה לדיג בלילה','קלמרי, סרדין, דגיג חי, ג׳יג ורפלה','משקולות 150, 300 ו-600 ג׳']}];
 /* D‑570: סירת המבחן של בית הספר לשייט — סירה אמיתית במעגן 4 (שהיה פנוי). השחקן נוהג בה רק במבחן לרישיון סירה (BOAT‑B), בנתיב המבחן בלבד */
 BOATS.push({id:'F3-SB-X',name:'סירת המבחן',school:true,kind:'console',berth:3,L:58,B:23,fb:.75,maxV:110,acc:26,turn:1.15,price:0,hull:'#ffffff',stripe:'#c43b2f',top:'#ffffff',rim:'#c43b2f',deck:'#d8d3c4',
  type:'סירת המבחן של בית הספר לשייט',len:5.8,engine:'מנוע חיצוני 90 כ״ס',speed:20,seats:3,rods:[],tools:[],weights:[],baits:{},gear:[]});
 for(const b of BOATS){b.be=berthOf(b.berth);b.ph=b.berth*.7}
 /* D‑569 / D‑582: הסירות של השחקן (074g_boatshop.js) נכנסות לאותה רשימה — אותה פיזיקה, אותה התנגשות, אותה עגינה. HOOK — הווים של החלק ההוא:
    sync / after (טעינה), board / ashore / left (עלייה וירידה), thr (דלק), canFish, hud, decks, keep (מים שלא חוצים), runs (הדרכים לבדיקה), step */
 const HOOK={};
 /* D‑586: הנתיב של כל מעגן — הנתיב באגן שאליו יוצאים ישר מהמעגן בלי לחצות מזח (היה: נתיב אחד, y ‏2244, גם למעגן שמעבר למזח) */
 function laneOf(b){const be=b.be,c=[...LANES].sort((p,q)=>Math.abs(p-be.cy)-Math.abs(q-be.cy));for(const ly of c){let ok=true;for(let k=0;k<=24&&ok;k++){const y=lerp(be.cy,ly,k/24),H=obb(be.cx,y,Math.PI/2,b.L*1.0,b.B*.95);for(const d of F34_DECKS)if(sat(H,rectP(d))){ok=false;break}}
   if(ok){for(let k=0;k<=30&&ok;k++){const x=lerp(be.cx,FAIR_X,k/30),H=obb(x,ly,0,b.L,b.B*.95);for(const d of F34_DECKS)if(sat(H,rectP(d))){ok=false;break}}}if(ok)return ly}return LANE_Y}
 /* ---- הציוד של שלב 3 ---- */
 const RODS3={
  'SR-JIG':{name:'חכת ג׳יגינג',sub:'קצרה וקשיחה · 1.9 מ׳',cls:1,len:1.9,line:14,reel:'סליל ספינינג 8000 · חוט קלוע 30 ליברות',spd:5.2,cap:260,blank:'#16324a',tip:'#e8c33a',dia:[15,2.4],heavy:false},
  'SR-TROLL':{name:'חכת טרולינג וסטנד-אפ',sub:'בתושבת בזמן השיט · 2.1 מ׳',cls:2,len:2.1,line:24,reel:'סליל מולטיפלייר 30 · חוט 50 ליברות',spd:4.2,cap:420,blank:'#262a2e',tip:'#d23a3a',dia:[19,3.2],heavy:true},
  'SR-DEEP':{name:'חכת עומק',sub:'עם סליל חשמלי · 2.4 מ׳',cls:3,len:2.4,line:36,reel:'סליל חשמלי 3000 · חוט 80 ליברות',spd:6.8,cap:800,blank:'#b4521c',tip:'#f4ef4a',dia:[21,3.8],heavy:true}};
 const BAITS3={
  'sea-jig':{label:'ג׳יג מתכת 200 ג׳',key:'jig',reuse:true,price:120,pack:1,desc:'מקרל, ברקודה ולוקוס — משחקים בו מהתחתית למעלה'},
  'sea-plug':{label:'רפלה — דמוי דגיג צולל',key:'plug',reuse:true,price:150,pack:1,desc:'לטרולינג בשיט איטי: ברקודה, לברק וטונה'},
  'sea-squid':{label:'קלמרי שלם',key:'squid',price:36,pack:6,desc:'לוקוס, מורנה, ובלילה — דג חרב'},
  'sea-sardine':{label:'סרדין שלם',key:'sardine',price:30,pack:6,desc:'מורנה, לוקוס ומקרל'},
  'sea-live':{label:'דגיג חי (סקד)',key:'live',price:56,pack:4,desc:'הפיתיון הטוב ביותר לטונה, ללוקוס ולברקודה'},
  'sea-chunk':{label:'נתחי טונה (צ׳אנק)',key:'chunk',price:48,pack:6,desc:'זורקים נתחים למים — טונה ולוקוס גדולים'}};
 const WEIGHTS3={w0:{label:'בלי משקולת — טרולינג',max:4,sink:0,desc:'הפיתיון שוחה מאחורי הסירה בשיט איטי (3–6 קשר)'},w150:{label:'משקולת 150 ג׳',max:45,sink:9,desc:'עד 45 מ׳ במים רגועים'},
  w300:{label:'משקולת 300 ג׳',max:140,sink:14,desc:'עד 140 מ׳; ברוח ובזרם — פחות'},w600:{label:'משקולת 600 ג׳',max:600,sink:20,desc:'לעומק — עם החכה והסליל החשמלי'}};
 const TOOLS3={net:{label:'רשת הרמה',max:15},gaff:{label:'גאף',max:400}};
 /* ---- דגי הים מתוך 24 הסוגים (התוכנית: אגם / חוף / ים): האורך מהספרייה (ס״מ), המשקל — k × (אורך במטרים)³ ---- */
 const SEA=[
  {id:'FS-SE-02',name:'מקרל',base:35,value:42,k:9.3,d:[0,45],bot:false,rod:1,pow:1.1,tod:'any',hab:{reef:3,shelf:8,open:6,blue:2},b:{jig:8,plug:6,squid:2,sardine:5,live:1,chunk:3}},
  {id:'FS-SE-04',name:'לברק',base:65,value:86,k:10.9,d:[0,30],bot:false,rod:1,pow:1,tod:'dawn',hab:{reef:6,shelf:5,open:2,blue:.3},b:{jig:5,plug:9,squid:4,sardine:3,live:8,chunk:2}},
  {id:'FS-SE-05',name:'לוקוס',base:80,value:118,k:14.6,d:[15,160],bot:true,rod:1,pow:1,tod:'day',hab:{reef:10,shelf:4,open:1,blue:.4},b:{jig:6,plug:.5,squid:8,sardine:6,live:9,chunk:4}},
  {id:'FS-SE-07',name:'ברקודה',base:110,value:130,k:6,d:[0,60],bot:false,rod:1,pow:1.15,tod:'dawn',hab:{reef:3,shelf:6,open:7,blue:3},b:{jig:6,plug:10,squid:2,sardine:3,live:8,chunk:2}},
  {id:'FS-SE-12',name:'מורנה',base:110,value:92,k:4.5,d:[8,60],bot:true,rod:1,pow:.9,tod:'night',hab:{reef:9,shelf:2,open:.3,blue:0},b:{jig:1,plug:0,squid:8,sardine:9,live:2,chunk:6}},
  {id:'FS-SE-06',name:'טונה כחולת סנפיר',base:150,value:420,k:16.3,d:[0,200],bot:false,rod:2,pow:1.3,tod:'dawn',hab:{reef:.2,shelf:1,open:6,blue:10},b:{jig:4,plug:8,squid:3,sardine:4,live:10,chunk:9}},
  {id:'FS-SE-08',name:'דג חרב',base:220,value:650,k:7.5,d:[200,560],dn:[0,120],bot:false,rod:3,rodN:2,pow:1.2,tod:'night',hab:{reef:0,shelf:.2,open:2,blue:8},b:{jig:1,plug:1,squid:10,sardine:3,live:4,chunk:3}}];
 const SEA_ID=Object.fromEntries(SEA.map(q=>[q.id,q]));
 /* ---- נקודות הדיג: במים של F4–F5 מחוץ לנתיב השיט (x 6600–6950 מ-y 3450) ולקו המצופים, ואחת במים העמוקים ממזרח ---- */
 const SPOTS=[
  {id:'F3-SPOT-1',name:'השונית הסלעית',x:6905,y:3215,hab:'reef',bottom:24,zone:'F4',desc:'שונית סלעים בתחתית — לוקוסים, מורנות ולברקים'},
  {id:'F3-SPOT-2',name:'מדף החוף',x:7150,y:2905,hab:'shelf',bottom:38,zone:'F4',desc:'שפת המדף — להקות מקרל וברקודות'},
  {id:'F3-SPOT-3',name:'התעלה העמוקה',x:7105,y:3720,hab:'open',bottom:66,zone:'F5',desc:'מים פתוחים ממזרח לנתיב השיט — טונות וברקודות'},
  {id:'F3-SPOT-4',name:'המים הכחולים',x:7130,y:4140,hab:'blue',bottom:160,zone:'F5',desc:'קניון תת-ימי — טונה כחולת סנפיר ודג חרב'},
  {id:'F3-SPOT-5',name:'קצה המדף',x:7660,y:3480,hab:'blue',bottom:320,zone:'G5',desc:'המים העמוקים ביותר — דג חרב בעומק'}];
 const SPOT_ID=Object.fromEntries(SPOTS.map(s=>[s.id,s]));
 const HAB_HE={reef:'שונית',shelf:'שפת המדף',open:'מים פתוחים',blue:'מים כחולים',none:'מים פתוחים — בלי להקות'};
 function depthAt(x,y){if(inBasin(x,y))return 4;let d=4+Math.max(0,x-6560)*.09+Math.max(0,y-2600)*.012;for(const s of SPOTS){const r=Math.hypot(x-s.x,y-s.y);if(r<260){const f=Math.exp(-r*r/(2*95*95));d=lerp(d,s.bottom,f)}}return Math.max(2,Math.round(d))}
 function nearSpot(x,y,r=150){let best=null,bd=1e9;for(const s of SPOTS){const d=Math.hypot(x-s.x,y-s.y);if(d<r&&d<bd){bd=d;best=s}}return best}
 /* ---- מזג האוויר והים: תחזית לפי היום והשעה של השעון של המשחק ---- */
 const hsh=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
 function clockNow(){try{const g=gameClock();return{day:g.day,h:g.hour+g.minute/60,abs:(g.day-1)*1440+g.min,hhmm:g.hhmm}}catch(e){return{day:1,h:12,abs:720,hhmm:'12:00'}}}
 /* WEATHER‑01: התחזית קוראת את WeatherState האחד של המשחק (074c) — כשמזג האוויר ייבנה, הדיג כבר מחובר אליו; בלי המודול — התחזית הישנה לפי היום והשעה */
 function seaAt(day,h){if(typeof WEATHER!=='undefined'){const w=WEATHER.at(day,h),storm=(w.kind==='wind'&&w.wind>24)||(w.kind==='rain'&&w.wind>18),wind=+w.wind.toFixed(1),
   sky=storm?'סוער':w.kind==='rain'?'גשום':w.kind==='wind'?'רוח חזקה':w.cloud>.55?'מעונן':w.cloud>.3?'מעונן חלקית':'בהיר';
   return{wind,dir:w.dir,wave:+cl(.15+wind*.075,.1,3.6).toFixed(1),sky,storm,temp:+(22.5+2*Math.sin(day*.3)-(w.season==='winter'?7:0)).toFixed(1),h,weather:w.kind,season:w.season}}
  return seaAt0(day,h)}
 function seaAt0(day,h){const r=hsh(day),sk=hsh(day+.37),storm=sk>.94,base=5+r*11+(storm?13:0),dur=Math.sin((h-8)/24*TAU)*.35+1,wind=+(base*dur).toFixed(1),dir=hsh(day+.71)*TAU,
   wave=+cl(.15+wind*.075,.1,3.6).toFixed(1),sky=storm?'סוער':sk>.8?'מעונן':sk>.55?'מעונן חלקית':'בהיר';return{wind,dir,wave,sky,storm,temp:+(22.5+2*Math.sin(day*.3)).toFixed(1),h}}
 function seaNow(){const c=clockNow();return seaAt(c.day,c.h)}
 const tod=h=>(h>=20||h<5)?'night':((h>=5&&h<8)||(h>=17&&h<20))?'dawn':'day',TOD_HE={night:'לילה',dawn:'שחר ובין ערביים',day:'יום'};
 const dirHe=a=>['מזרחית','דרום-מזרחית','דרומית','דרום-מערבית','מערבית','צפון-מערבית','צפונית','צפון-מזרחית'][((Math.round(ang(a)/(Math.PI/4))%8)+8)%8];
 function seaEffect(W){const o=[];if(W.storm)o.push('סערה: גלים גבוהים — החוט נקרע בקלות, והמועדון ממליץ להישאר באגן.');else if(W.wave>=1.8)o.push('ים גבוה: הסירה מטלטלת, יותר דגים בורחים במשיכה, והמשקולת צריכה להיות כבדה יותר.');
  else if(W.wave>=.6)o.push('אדוות וגלים בינוניים — טוב לדיג: הדגים פעילים, הטונות עולות לפני המים.');else o.push('ים שקט — קל לדוג, אבל הדגים הטורפים זהירים יותר.');
  if(W.wind>=14)o.push('רוח של '+W.wind+' קשר — הסירה נסחפת מהר מעל הנקודה.');return o.join(' ')}
 /* ---- המצב (נשמר ב-PlayerProfile.worldPersistent.fish3) ---- */
 const S={aboard:null,pedX:0,pedY:0,f:null,cfg:null,hold:false,auto:false,menu:false,hudT:0,lastP:null,mooring:false,demo:null};
 function P(){const w=PlayerProfile.worldPersistent||(PlayerProfile.worldPersistent={});return w.fish3||(w.fish3={boats:{},rental:null,aboard:null,trips:0,sold:0,earned:0,caught:0})}
 const boatById=id=>BOATS.find(b=>b.id===id);
 function init(){const p=P();if(S.lastP===p)return;S.lastP=p;S.f=null;if(HOOK.sync)try{HOOK.sync(p)}catch(e){er('sync',e)}
  for(const b of BOATS){const st=p.boats[b.id];b.trail=[];b.u=0;b.vl=0;b.r=0;b.hitT=0;b.legs=[];
   if(st&&Number.isFinite(st.x)&&Number.isFinite(st.y)){b.x=st.x;b.y=st.y;b.h=st.h||0;b.mode=st.mode==='moored'?'moored':'return'}else{b.x=b.be.cx;b.y=b.be.cy;b.h=b.be.h;b.mode='moored'}}
  S.aboard=null;const a=p.aboard&&boatById(p.aboard);
  if(a&&PlayerProfile.mode==='walk'&&Math.hypot(PlayerPed.x-a.x,PlayerPed.y-a.y)<60){S.aboard=a.id;a.mode='player';placePed(a)}else{p.aboard=null;for(const b of BOATS)if(b.mode==='return')b.legs=legsHome(b)}if(HOOK.after)try{HOOK.after(p)}catch(e){er('after',e)}}
 function save(b){const p=P();p.boats[b.id]={x:+b.x.toFixed(1),y:+b.y.toFixed(1),h:+b.h.toFixed(3),mode:b.mode==='moored'?'moored':'away'}}
 /* ---- גוף הסירה: מגע עם החוף, הקירות, המזחים, הסירות העוגנות וקו המצופים ---- */
 /* D‑586: הגוף כמלבן מסובב (לא רק 7 נקודות) — מול כל משטח של המרינה (מזח, אצבע, רציף, קיר) ומול כל סירה אחרת, במבחן של הציר המפריד */
 const BEAMR={'SH-MB-01':.34,'SH-SP-01':.34,'SH-RB-01':.4,'SH-YT-01':.27,'SH-PB-01':.3,'SH-FB-01':.33};
 function obb(x,y,h,L,B){const c=Math.cos(h),s=Math.sin(h),l=L/2,w=B/2;return[[x+l*c-w*s,y+l*s+w*c],[x-l*c-w*s,y-l*s+w*c],[x-l*c+w*s,y-l*s-w*c],[x+l*c+w*s,y+l*s-w*c]]}
 function sat(A,Bp){for(const P of[A,Bp])for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],nx=b[1]-a[1],ny=a[0]-b[0];let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const q of A){const d=q[0]*nx+q[1]*ny;if(d<a0)a0=d;if(d>a1)a1=d}for(const q of Bp){const d=q[0]*nx+q[1]*ny;if(d<b0)b0=d;if(d>b1)b1=d}if(a1<=b0||b1<=a0)return false}return true}
 const rectP=d=>[[d[0],d[1]],[d[2],d[1]],[d[2],d[3]],[d[0],d[3]]];
 const mooredF34=()=>F34_BOATS.filter(o=>!o.fish).map(o=>({id:o.id,P:obb(o.x,o.y,o.h,o.len*.96,o.len*(BEAMR[o.asset]||.33)*.92)}));
 function hullHit(b,x,y,h){const c=Math.cos(h),s=Math.sin(h),L=b.L,B=b.B,pts=[[L*.5,0],[L*.3,B*.45],[L*.3,-B*.45],[-L*.1,B*.5],[-L*.1,-B*.5],[-L*.5,B*.45],[-L*.5,-B*.45]];
  for(const [lx,ly] of pts){const px=x+lx*c-ly*s,py=y+lx*s+ly*c;if(!w3IsSea(px,py))return 'החוף';if(px>BTHZ[0]&&px<BTHZ[2]&&py>BTHZ[1]&&py<BTHZ[3])return 'קו המצופים של הרחצה'}
  if(x>6500&&x<8100&&y>1820&&y<2960){const H=obb(x,y,h,L*.97,B*.92),bx0=Math.min(...H.map(q=>q[0])),bx1=Math.max(...H.map(q=>q[0])),by0=Math.min(...H.map(q=>q[1])),by1=Math.max(...H.map(q=>q[1]));
   for(const d of F34_DECKS){if(d[0]>bx1||d[2]<bx0||d[1]>by1||d[3]<by0)continue;if(sat(H,rectP(d)))return 'המזח'}
   for(const o of F34_BOATS){if(o.fish)continue;if(Math.abs(o.x-x)>o.len+L||Math.abs(o.y-y)>o.len+L)continue;if(sat(H,obb(o.x,o.y,o.h,o.len*.96,o.len*(BEAMR[o.asset]||.33)*.92)))return 'סירה עוגנת'}
   for(const o of BOATS){if(o===b||o.id===b.id)continue;if(Math.abs(o.x-x)>o.L+L||Math.abs(o.y-y)>o.L+L)continue;if(sat(H,obb(o.x,o.y,o.h,o.L*.97,o.B*.92)))return 'סירה'}}
  if(HOOK.hit){try{const r=HOOK.hit(b,x,y,h);if(r)return r}catch(e){er('hit',e)}}   /* S10 ב (D‑596 / D‑586): גשרי המסילה מעל הים — רק במפתח השיט; האסדה, ספינת האספקה והאוניות שבנמל */
  return null}
 /* וקטור ההפרדה הקטן ביותר בין שני מצולעים קמורים (מבחן הציר המפריד); null — אין חפיפה. הכיוון — מ-Bp אל A */
 function mtv(A,Bp){let best=1e9,bx=0,by=0;for(const Q of[A,Bp])for(let i=0;i<Q.length;i++){const a=Q[i],c=Q[(i+1)%Q.length];let nx=c[1]-a[1],ny=a[0]-c[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
   for(const q of A){const d=q[0]*nx+q[1]*ny;if(d<a0)a0=d;if(d>a1)a1=d}for(const q of Bp){const d=q[0]*nx+q[1]*ny;if(d<b0)b0=d;if(d>b1)b1=d}const o=Math.min(a1,b1)-Math.max(a0,b0);if(o<=0)return null;if(o<best){best=o;const sg=(a0+a1)<(b0+b1)?-1:1;bx=nx*sg*o;by=ny*sg*o}}return[bx,by]}
 /* כמה להזיז את הגוף כדי לצאת מכל המזחים והסירות שהוא חופף (סכום וקטורי ההפרדה, ועוד 0.4 פיקס׳); null — אין חפיפה כזו */
 function hullPush(b,x,y,h){const H=obb(x,y,h,b.L*.97,b.B*.92),R=b.L+40;let px=0,py=0,n=0;const add=Q=>{const m=mtv(H,Q);if(m){px+=m[0];py+=m[1];n++}};
  for(const d of F34_DECKS){if(d[0]>x+R||d[2]<x-R||d[1]>y+R||d[3]<y-R)continue;add(rectP(d))}
  for(const o of F34_BOATS){if(o.fish||Math.abs(o.x-x)>o.len+R||Math.abs(o.y-y)>o.len+R)continue;add(obb(o.x,o.y,o.h,o.len*.96,o.len*(BEAMR[o.asset]||.33)*.92))}
  for(const o of BOATS){if(o===b||o.id===b.id||Math.abs(o.x-x)>o.L+R||Math.abs(o.y-y)>o.L+R)continue;add(obb(o.x,o.y,o.h,o.L*.97,o.B*.92))}
  if(!n)return null;const l=Math.hypot(px,py)||1;return[px+px/l*.4,py+py/l*.4]}
 /* קצה אצבע מרופד: כמה להזיז את הגוף לרוחב (בציר x בלבד) כדי לצאת מהמזחים שהוא נוגע בהם; null — אם צריך יותר מ-mx פיקס׳ או לשני הכיוונים (אז זו מכה של ממש) */
 function bandX(H,y0,y1){let c0=1e9,c1=-1e9;const add=x=>{if(x<c0)c0=x;if(x>c1)c1=x};for(let i=0;i<H.length;i++){const a=H[i],q=H[(i+1)%H.length];if(a[1]>=y0&&a[1]<=y1)add(a[0]);
   for(const yy of[y0,y1])if((a[1]-yy)*(q[1]-yy)<0)add(a[0]+(q[0]-a[0])*(yy-a[1])/(q[1]-a[1]))}return c1>=c0?[c0,c1]:null}   /* הרוחב של הגוף בתוך רצועה אופקית (בדיוק — לא לפי המלבן החוסם) */
 function hullPushX(b,x,y,h,mx){const H=obb(x,y,h,b.L*.97,b.B*.92),R=b.L+40;let lo=0,hi=0;
  for(const d of F34_DECKS){if(d[0]>x+R||d[2]<x-R||d[1]>y+R||d[3]<y-R)continue;if(!sat(H,rectP(d)))continue;const c=bandX(H,d[1],d[3]);if(!c)continue;if(x<(d[0]+d[2])/2)lo=Math.min(lo,d[0]-c[1]);else hi=Math.max(hi,d[2]-c[0])}
  if(lo&&hi)return null;const sx=lo||hi;if(!sx||Math.abs(sx)>mx)return null;return sx+Math.sign(sx)*.4}
 function trail(b){const t=NOW();if(Math.abs(b.u)<5)return;const T=b.trail;if(T.length&&t-T[T.length-1].t<100)return;T.push({x:b.x-Math.cos(b.h)*b.L*.5,y:b.y-Math.sin(b.h)*b.L*.5,h:b.h,u:Math.abs(b.u),t});if(T.length>80)T.shift()}
 /* ---- 10.11 (הבעלים: "בזמן דייג הספינה זזה מדי — היא לא נשארת במקום איפה שיש את הדגים") — העוגן ----
    המקור שנמדד ב-S7F283 (fx_anchor.js, ‏3 דקות דיג בכל נקודה): בזמן דיג המצערת וההגה נעולים, אבל הפיזיקה ממשיכה — הסחף של הרוח והזרם והטלטול של הגלים. בכל 5 הנקודות,
    בסירה שכורה ובסירה של השחקן: 20 מתוך 20 יצאו מהתחום של הנקודה (150 פיקס׳) — מהמרכז אחרי 30–49 שנ׳, ועד 2.1–3.1 פיקס׳ לשנייה; הטייס לא נוגע בסירה (כל הזמן "player").
    עכשיו: כשהפיתיון יורד למים הסירה מטילה עוגן — המרכז שלה נשאר בעיגול קטן (12–28 פיקס׳) סביב המקום, והחרטום מסתובב לאט אל העוגן, נגד הרוח; נשאר נדנוד קטן של גלים.
    ואם הסירה בשוליים של הנקודה — העיגול נמשך פנימה, כדי שלא תצא מהתחום. העוגן עולה כשמרימים את החכה (F בזמן שהפיתיון במים), כשמתחילים לשוט (W או S), או כשיורדים מהסירה;
    אחרי דג — הוא נשאר למטה, כדי לזרוק שוב באותה נקודה. רואים שרשרת מהחרטום, חבל במים ומצוף כתום מעל העוגן. */
 function anchorDrop(b,quiet){if(b.anchor&&b.anchor.st!=='up')return false;const W=seaNow(),R=cl(10+b.L*.1,12,28);let ax=b.x,ay=b.y;const sp=(S.f&&S.f.spot)||nearSpot(b.x,b.y);
  if(sp){const d=Math.hypot(ax-sp.x,ay-sp.y),lim=150-R-6;if(d>lim){ax=sp.x+(ax-sp.x)*lim/d;ay=sp.y+(ay-sp.y)*lim/d}}
  const up=W.dir+Math.PI,reach=b.L*.5+R+16;b.anchor={x:ax,y:ay,R,px:ax+Math.cos(up)*reach,py:ay+Math.sin(up)*reach,st:'down',t0:NOW()};
  if(!quiet)toast('העוגן במים — "'+b.name+'" מחזיקה מקום'+(sp?' מעל "'+sp.name+'"':''));try{SaveManager.log('fishing','anchor_down',{boat:b.id,spot:sp&&sp.id})}catch(e){}return true}
 function anchorUp(b,why){if(!b||!b.anchor||b.anchor.st==='up')return false;b.anchor.st='up';b.anchor.t0=NOW();if(why)toast(why);return true}
 function anchorHold(b,dt,nx,ny){const A=b.anchor;if(A.st==='up'&&NOW()-A.t0>1500){b.anchor=null;if(S.aboard===b.id)toast('העוגן למעלה — אפשר לשוט');return[nx,ny]}
  const vx=nx-A.x,vy=ny-A.y,dd=Math.hypot(vx,vy);if(dd>A.R){const k=Math.max(A.R,dd-8*dt)/dd;nx=A.x+vx*k;ny=A.y+vy*k}b.u*=Math.pow(.15,dt);b.vl*=Math.pow(.15,dt);
  const ht=Math.atan2(A.py-ny,A.px-nx);b.h=ang(b.h+cl(ang(ht-b.h),-.06*dt,.06*dt));return[nx,ny]}
 function anchorDraw(c,b,now){const A=b.anchor;if(!A)return;const L=b.L||60,B=b.B||22,fb=(b.fb||1)*KZ,c0=Math.cos(b.h),s0=Math.sin(b.h),bx=b.x+c0*L*.47,by=b.y+s0*L*.47;
  let dx=A.px-bx,dy=A.py-by;const dl=Math.hypot(dx,dy)||1;dx/=dl;dy/=dl;const k=Math.min(dl,4+L*.05),wx=bx+dx*k,wy=by+dy*k,t=NOW();
  let u=A.st==='up'?1-cl((t-A.t0)/1500,0,1):cl((t-A.t0)/1000,0,1);const px=lerp(wx,A.px,u),py=lerp(wy,A.py,u);c.save();
  c.strokeStyle='rgba(16,40,56,.4)';c.lineWidth=.9;c.setLineDash([3,3]);c.beginPath();c.moveTo(wx,wy);c.lineTo(px,py);c.stroke();c.setLineDash([]);
  c.strokeStyle='#2b3036';c.lineWidth=Math.max(.9,B*.04);c.beginPath();c.moveTo(bx,by-fb*.9);c.lineTo(wx,wy);c.stroke();
  const r=2.5+Math.sin(t/400)*.8;c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=.7;c.beginPath();c.ellipse(wx,wy,r,r*.45,0,0,Math.PI*2);c.stroke();
  if(u>.05){c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.ellipse(px,py+1,3.6+Math.sin(t/500),1.5,0,0,Math.PI*2);c.stroke();c.fillStyle='#f25a1a';c.beginPath();c.arc(px,py-1,2.3,0,Math.PI*2);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.arc(px-.7,py-1.8,.8,0,Math.PI*2);c.fill()}
  c.restore()}
 /* ---- הפיזיקה של הסירה: מצערת, הגה, סחף, רוח וגלים (השחקן) ---- */
 /* 10.11 09:43 (הבעלים: "בלי לעשות כלום הוא נוגע בקיר ונתקע בגלל הסחף"): מים שקטים — האגן, והמעגן של השחקן (HOOK.calm): בלי סחף של רוח וזרם, בלי טלטול של גלים, ועד 5 קשר.
    נמדד ב-S7F283 בנהיגה במקשים (fx_dockDrive.js): במעגן החדש (מחוץ לאגן) הסחף המלא — כ-4.9 פיקס׳ לשנייה ברוח של 13 קשר — דחף כל סירה אל האצבע תוך 8 שנ׳ בלי מקשים (3–11 פיקס׳, 8–12 מגעים). */
 const calmAt=(x,y)=>inBasin(x,y)||!!(HOOK.calm&&HOOK.calm(x,y));
 function physics(b,dt,thr,rud){const inB=calmAt(b.x,b.y),W=seaNow(),acc=b.acc,c1=acc*.4/b.maxV,c2=acc*.6/(b.maxV*b.maxV);
  b.u+=(thr*acc-c1*b.u-c2*b.u*Math.abs(b.u))*dt;if(inB&&b.u>BASIN_V)b.u=Math.max(BASIN_V,b.u-acc*1.6*dt);if(b.u<-b.maxV*.3)b.u=-b.maxV*.3;
  const sp=Math.abs(b.u),auth=cl(sp/(b.maxV*.3),0,1),pivot=sp<b.maxV*.12?.45:0,rt=rud*(b.turn*auth*(b.u<0?-1:1)+pivot);b.r+=(rt-b.r)*Math.min(1,dt*2.2);
  const t=NOW()/1000,h0=b.h;b.h=ang(b.h+b.r*dt+(inB?0:Math.sin(t*.8+b.ph)*.014*W.wave*dt));b.vl+=(-b.u*b.r*.32-b.vl*1.4)*dt;
  const dr=inB?0:(.32*W.wind+.6)*(1-cl(sp/60,0,.85)),dx=Math.cos(W.dir)*dr,dy=Math.sin(W.dir)*dr,fx=Math.cos(b.h),fy=Math.sin(b.h);
  let nx=b.x+(fx*b.u-fy*b.vl+dx)*dt,ny=b.y+(fy*b.u+fx*b.vl+dy)*dt;
  if(b.anchor){const q=anchorHold(b,dt,nx,ny);nx=q[0];ny=q[1]}   /* העוגן מחזיק את הסירה במקום */
  if(nx>9350||ny>7450||nx<-2600){b.u*=.9;nx=cl(nx,-2600,9350);ny=Math.min(ny,7450);if(!b.edgeT||NOW()-b.edgeT>4000){b.edgeT=NOW();toast('קצה הים של העיר — הסירה מאטה ונעצרת')}}   /* D‑153: הגבול הרך */
  const hit=hullHit(b,nx,ny,b.h);if(hit){const imp=Math.abs(b.u),soft=hit!=='החוף'&&hit!=='קו המצופים של הרחצה',mx=nx-b.x,my=ny-b.y;let slid=null;
   /* 10.11 09:43: קודם — כל צעד שנגע במזח בוטל, והסחף (או ההגה) גרם שכל צעד ייגע: הסירה נתקעה ולא יצאה גם אחורה (נמדד ב-S7F283: 3 היתקעויות של 4 שנ׳ ב-S).
      עכשיו, מול מזח, אצבע או סירה: (א) הסירה נהדפת החוצה לאורך הנורמל של הקיר ומחליקה לאורכו — רק אם ההדיפה נגד כיוון התנועה (לא דרך האצבע הצרה);
      (ב) או זזה רק בציר אחד (המזחים והאצבעות ישרים); (ג) ואם גם זה נוגע — הצעד מתבטל, והסיבוב של הצעד הזה מתבטל (לא מסתובבים לתוך הקיר) */
   if(soft&&Math.abs(my)>1.5*Math.abs(mx)){const sx=hullPushX(b,nx,ny,b.h,5);if(sx!=null&&!hullHit(b,nx+sx,ny,b.h))slid=[nx+sx,ny,Math.sign(sx),0,.98]}   /* נכנסים או יוצאים מהמקום ונוגעים קצת בקצה של אצבע — האצבע המרופדת מסיטה את הסירה הצידה, והיא ממשיכה */
   if(soft&&!slid){const Pp=hullPush(b,nx,ny,b.h);if(Pp&&Pp[0]*mx+Pp[1]*my<=.25*Math.hypot(Pp[0],Pp[1])*Math.hypot(mx,my)&&!hullHit(b,nx+Pp[0],ny+Pp[1],b.h))slid=[nx+Pp[0],ny+Pp[1],Pp[0],Pp[1]];
    else if(Math.abs(mx)>.02&&!hullHit(b,nx,b.y,b.h))slid=[nx,b.y,0,-Math.sign(my)||1];else if(Math.abs(my)>.02&&!hullHit(b,b.x,ny,b.h))slid=[b.x,ny,-Math.sign(mx)||1,0]}
   if(slid){b.x=slid[0];b.y=slid[1];const pl=Math.hypot(slid[2],slid[3])||1,ux=slid[2]/pl,uy=slid[3]/pl,vx=fx*b.u-fy*b.vl,vy=fy*b.u+fx*b.vl,vn=vx*ux+vy*uy;
    if(vn<0){const wx=vx-1.3*vn*ux,wy=vy-1.3*vn*uy;b.u=(wx*fx+wy*fy)*(slid[4]||.85);b.vl=(-wx*fy+wy*fx)*.5}b.r*=.5}
   else{b.h=h0;b.u*=-.25;b.vl=0;b.r*=.3;const P0=soft?hullPush(b,b.x,b.y,b.h):null;if(P0&&!hullHit(b,b.x+P0[0],b.y+P0[1],b.h)){b.x+=P0[0];b.y+=P0[1]}}
   const fresh=NOW()-(b.bumpT||0)>700;b.bumpT=NOW();if(fresh){b.hitN=(b.hitN||0)+1;b.lastHit=hit;try{p599Shake&&p599Shake(2)}catch(e){}}if(fresh&&(imp>18||b.school)&&NOW()-b.hitT>1500){b.hitT=NOW();toast('הסירה נגעה ב'+hit+(b.school?' — במבחן זו פגיעה':' — לאט!'))}}else{b.x=nx;b.y=ny}
  trail(b)}
 /* ---- הטייס של המועדון: נתיב של קטעים (קדימה, אחורה, סיבוב במקום, המתנה) — תנועה רציפה, בלי קפיצות ---- */
 function moveBy(b,dt){b.x+=Math.cos(b.h)*b.u*dt;b.y+=Math.sin(b.h)*b.u*dt;b.r=0;b.vl*=.9;trail(b)}
 function autopilot(b,dt){const L=b.legs[0];if(!L){arrive(b);return}
  if(L.k==='settle'){if(L.t==null){L.t=0;L.x0=b.x;L.y0=b.y;L.h0=b.h;L.dh=ang(L.h-b.h)}L.t+=dt;const u=cl(L.t/L.T,0,1),e=u*u*(3-2*u);b.x=lerp(L.x0,L.x,e);b.y=lerp(L.y0,L.y,e);b.h=ang(L.h0+L.dh*e);b.u=0;b.r=0;b.vl=0;if(u>=1){b.h=ang(L.h);b.legs.shift()}return}   /* D‑587: נצמדת בעדינות — בלי סיבוב */
  if(L.k==='pivot'){const d=ang(L.h-b.h),w=cl(d*1.6,-.55,.55);b.h=ang(b.h+w*dt);b.u*=Math.pow(.15,dt);moveBy(b,dt);if(Math.abs(d)<.02&&Math.abs(b.u)<3)b.legs.shift();return}
  if(L.k==='hold'){L.t-=dt;b.u*=Math.pow(.3,dt);moveBy(b,dt);if(L.t<=0)b.legs.shift();return}
  const dx=L.x-b.x,dy=L.y-b.y,d=Math.hypot(dx,dy),want=Math.atan2(dy,dx)+(L.rev?Math.PI:0),dh=ang(want-b.h);
  if(d<(L.tol||5)){b.legs.shift();if(L.end){b.x=L.x;b.y=L.y}return}
  if(L.end&&d<16){const k=Math.min(1,dt*2.5);b.x+=dx*k;b.y+=dy*k;b.u*=Math.pow(.2,dt);b.r=0;return}   /* D‑587: הסוף של הכניסה למעגן — גלישה ישרה, בלי להסתובב סביב הנקודה */
  const vmax=Math.min(L.v||b.maxV*.6,inBasin(b.x,b.y)?BASIN_V:1e9),vT=(L.rev?-1:1)*Math.min(vmax,Math.max(5,d*.8))*(Math.abs(dh)>.8?.3:1);
  b.h=ang(b.h+cl(dh*2.2,-1,1)*(Math.abs(b.u)>4?b.turn*.9:.5)*dt);b.u+=cl(vT-b.u,-b.acc*1.4*dt,b.acc*dt);moveBy(b,dt)}
 function arrive(b){if(b.onArrive){const f=b.onArrive;b.onArrive=null;return f(b)}if(b.mode==='return'||b.mode==='moor'){const wasMoor=b.mode==='moor';b.mode='moored';b.u=0;b.h=b.moorH!=null?b.moorH:b.be.h;b.moorH=null;save(b);if(wasMoor&&S.aboard===b.id)stepAshore(b,'berth')}else if(b.mode==='auto'){if(b.school&&S.exam&&S.exam.demo){b.mode='moor';b.legs=legsHome(b);return}b.mode='player';S.demo=null}}
 const go=(x,y,v,o)=>Object.assign({k:'go',x,y,v},o||{}),pivot=h=>({k:'pivot',h});
 const laneY=b=>b.be.lane!=null?b.be.lane:(b.be.lane=laneOf(b));
 function legsOut(b,to){if(b.route)return b.route.out(b,to);const be=b.be,ly=laneY(b),fw=Math.abs(ang(Math.atan2(ly-be.cy,0)-(b.h!=null?b.h:be.h)))<Math.PI/2,L=[go(be.cx,ly,9,{rev:!fw,tol:3}),pivot(0),go(FAIR_X,ly,24),pivot(Math.PI/2),go(FAIR_S[0],FAIR_S[1],24),go(GAP_IN[0],GAP_IN[1],24),go(GAP_OUT[0],GAP_OUT[1],40,{tol:10})];if(to)L.push(go(to[0],to[1],b.maxV*.65,{tol:16}));return L}
 function seaLine(x0,y0,x1,y1){for(let i=1;i<=14;i++){const x=lerp(x0,x1,i/14),y=lerp(y0,y1,i/14);if(!w3IsSea(x,y)||(x>BTHZ[0]-20&&x<BTHZ[2]+20&&y>BTHZ[1]-20&&y<BTHZ[3]+20)||(HOOK.keep&&HOOK.keep(x,y)))return false}return true}
 function legsHome(b){if(b.route)return b.route.home(b);const be=b.be,L=[];
  if(inBasin(b.x,b.y)){const ly=b.y<2010?LANES[0]:b.y<2350?LANES[1]:LANES[2],rev=Math.abs(ang(Math.atan2(ly-b.y,0)-b.h))>Math.PI/2;if(Math.abs(b.y-ly)>6)L.push(go(b.x,ly,9,{rev,tol:4}));
   if(ly!==laneY(b)){L.push(go(FAIR_X,ly,20),go(FAIR_X,laneY(b),20))}}
  else{if(!seaLine(b.x,b.y,GAP_OUT[0],GAP_OUT[1])){if(b.x>7160&&b.y<2960)L.push(go(b.x,2960,b.maxV*.6,{tol:20}));else L.push(go(Math.max(b.x,7120),b.y,b.maxV*.6,{tol:20}));L.push(go(7120,2880,b.maxV*.6,{tol:20}))   /* D‑582: נקודת ההמתנה שלפני הפתח זזה מ-(7300, 2700) אל (7120, 2880) — שם עומד עכשיו המעגן של השחקן */}
   L.push(go(GAP_OUT[0],GAP_OUT[1],b.maxV*.55,{tol:12}),go(GAP_IN[0],GAP_IN[1],22),go(FAIR_S[0],FAIR_S[1],20),pivot(-Math.PI/2),go(FAIR_X,laneY(b),20))}
  L.push(pivot(Math.PI),go(be.cx,laneY(b),14,{tol:3}),pivot(be.h),go(be.cx,be.cy,7,{tol:2,end:true}),pivot(be.h));return L}
 /* D‑587: עגינה — הסירה בתוך המקום של המעגן: נצמדת בעדינות למרכז ולכיוון הקרוב (החרטום פנימה או החוצה — מה שקרוב יותר; לכל היותר ±90°) */
 function inBerth(b){const r=b.be.rect;return b.x>r[0]-6&&b.x<r[2]+6&&b.y>r[1]-10&&b.y<r[3]+10}
 function dockH(b){const a=b.be.h,o=ang(a+Math.PI);return Math.abs(ang(a-b.h))<=Math.abs(ang(o-b.h))?a:o}
 function legsDock(b){const h=dockH(b);b.moorH=h;return[{k:'settle',x:b.be.cx,y:b.be.cy,h,T:cl(.6+Math.hypot(b.x-b.be.cx,b.y-b.be.cy)/25+Math.abs(ang(h-b.h))*.9,.6,2.6)}]}
 function legsMoor(b){return inBerth(b)?legsDock(b):legsHome(b)}
 /* ---- השחקן על הסירה ---- */
 function helmLocal(b){return b.helm||(b.kind==='console'?[-b.L*.1,0]:[-b.L*.22,0])}
 function aftLocal(b,side){return[-b.L*.33,side*b.B*.16]}
 function placePed(b){const [lx,ly]=(S.f&&S.f.phase!=='idle')?aftLocal(b,S.f.side||1):helmLocal(b),c=Math.cos(b.h),s=Math.sin(b.h);PlayerPed.x=b.x+lx*c-ly*s;PlayerPed.y=b.y+lx*s+ly*c;PlayerPed.heading=b.h;PlayerPed.pose='idle';PlayerPed.moving=false;
  try{PlayerPed.dir=personDirection(c,s)}catch(e){}S.pedX=PlayerPed.x;S.pedY=PlayerPed.y}
 function take(b){const p=P();clearFishState();b.anchor=null;S.aboard=b.id;p.aboard=b.id;b.mode='player';b.u=0;b.r=0;b.legs=[];placePed(b);try{State.navigation=null}catch(e){}return true}   /* D‑569: העלייה עצמה — לסירה של השחקן */
 function board(b){const p=P();if(b.owned)return HOOK.board?HOOK.board(b):false;if(b.school){if(!S.exam||S.exam.phase!=='board')return toast('סירת המבחן של בית הספר לשייט — עולים עליה רק במבחן לרישיון סירה (במועדון השייט)');if(b.mode!=='moored')return toast('הסירה עוד לא במעגן');
   clearFishState();S.aboard=b.id;p.aboard=b.id;b.mode='player';b.u=0;b.r=0;placePed(b);S.exam.phase='run';S.exam.t0=NOW();S.exam.hit0=b.hitT||0;S.exam.hitN0=b.hitN||0;S.exam.px=b.x;S.exam.py=b.y;toast('המבחן התחיל! יציאה מהמעגן, 4 שערים בין המצופים — דרומה, וחזרה למעגן '+b.be.n+'. באגן עד 5 קשר, בלי פגיעה, עד 4 דקות');return true}
  if(!p.rental||p.rental.boat!==b.id)return toast('הסירה "'+b.name+'" להשכרה — שוכרים במועדון השייט (F במועדון)');if(b.mode!=='moored')return toast('הסירה עוד לא במעגן');
  clearFishState();S.aboard=b.id;p.aboard=b.id;p.rental.boarded=1;b.mode='player';b.u=0;b.r=0;placePed(b);try{State.navigation=null}catch(e){}
  toast('עלית לסירה "'+b.name+'" · W ו-S מצערת · A ו-D הגה · רווח — עצירה · באגן עד 5 קשר · היציאה לים דרך הפתח שליד הפנס הירוק');SaveManager.log('fishing','boat_board',{boat:b.id});return true}
 function nearDeck(x,y,r){let best=null,bd=1e9;for(const d of[...S9DF.piers.map(q=>q.rect),S9DF.fuel_pontoon.rect,[6560,1819,7200,1880],...(HOOK.decks?HOOK.decks():[])]){const px=cl(x,d[0],d[2]),py=cl(y,d[1],d[3]),dd=Math.hypot(x-px,y-py);if(dd<bd){bd=dd;best=[px,py]}}return bd<=r?best:null}
 function tryLeave(){const b=boatById(S.aboard);if(!b)return false;if(S.f&&S.f.phase!=='idle')return toast('קודם מרימים את החכה (F)');const be=b.be,d=Math.hypot(b.x-be.cx,b.y-be.cy);
  if(Math.abs(b.u)>14)return toast('מאטים לפני הקשירה');
  if(inBerth(b)){b.mode='moor';b.legs=legsDock(b);S.mooring=true;toast('קושרים את "'+b.name+'" במעגן '+be.n+'…');return true}
  if(b.owned&&HOOK.dock){const r=HOOK.dock(b);if(r)return true}
  if(d<90)return toast('התקרב למעגן '+be.n+' — היכנס לתוך המקום, ואז E');
  if(b.school&&S.exam&&S.exam.phase==='run')return toast('במבחן — חוזרים למעגן '+be.n+' וקושרים (E ליד המעגן)');
  const dk=nearDeck(b.x,b.y,30);if(dk){clearFishState();S.aboard=null;P().aboard=null;PlayerPed.x=dk[0];PlayerPed.y=dk[1];PlayerPed.pose='idle';b.mode='return';b.legs=legsHome(b);if(b.owned){if(HOOK.left)HOOK.left(b,'deck')}else closeRental('deck');return true}
  return toast(inBasin(b.x,b.y)?'אי אפשר לרדת כאן — מתקרבים למזח או למעגן '+be.n:'אי אפשר לרדת מהסירה בים — חוזרים למרינה')}
 /* D‑590: מצב הדיג (הדיג באגם ובחוף, והדיג העמוק) מתנקה בכל עלייה לסירה ובכל ירידה ממנה — כדי שהשחקן לא יישאר "בדיג" על היבשה */
 function clearFishState(){try{S.f=null;const s=State.fishingSession;if(s){if(s.busy)s.busy=false;s.last=null;s.lastAt=0;s.hooked=null}State.fishingSetup=null}catch(e){}}
 function stepAshore(b,why){clearFishState();b.anchor=null;S.aboard=null;S.mooring=false;P().aboard=null;const [bx,by]=b.be.board;PlayerPed.x=bx;PlayerPed.y=by;PlayerPed.pose='idle';PlayerPed.moving=false;if(b.school){examFinish(b);return}if(b.owned){if(HOOK.ashore)HOOK.ashore(b,why);return}closeRental(why)}
 function leaveBoat(b,why){clearFishState();b.anchor=null;S.aboard=null;S.mooring=false;S.f=null;P().aboard=null;b.mode='return';b.legs=legsHome(b);if(b.owned){if(HOOK.left)HOOK.left(b,why);return}if(b.school){examFail('ירדת מהסירה באמצע המבחן');examFinish(b);return}if(P().rental)closeRental(why)}
 /* ---- ההשכרה ---- */
 function rentLeft(){const r=P().rental;if(!r)return 0;return r.from+r.hours*60-clockNow().abs}
 function rent(id,hours){init();const b=boatById(id),p=P();if(!b)return;if(b.school)return toast('סירת המבחן לא להשכרה — היא של בית הספר לשייט');if(!licenseOwned('LIC-12'))return toast('לדיג העמוק צריך רישיון דיג עמוק — '+(typeof LIC570!=='undefined'?LIC570.missingText():'15 תפיסות באגם ו-10 בחוף'));if(S.exam)return toast('קודם מסיימים את מבחן הסירה');if(p.rental)return toast('כבר יש לך סירה שכורה — "'+boatById(p.rental.boat).name+'"');if(b.mode!=='moored')return toast('"'+b.name+'" עוד לא חזרה למעגן');
  const price=b.price*hours+PERMIT;if(PlayerProfile.money<price)return toast('אין מספיק כסף — צריך '+money(price));PlayerProfile.money-=price;
  try{recordTransaction('boat-rental',-price,{boat:id,hours})}catch(e){}p.rental={boat:id,from:clockNow().abs,hours,paid:price,baits:{...b.baits},at:isoNow()};
  try{g77MsgIn('pl-club','"'+b.name+'" מחכה לך במעגן '+b.be.n+' ('+(b.be.pier==='PIER-1'?'המזח הראשון':'המזח השני')+'). עולים ב-F או ב-E ליד הסירה. באגן — לאט, עד 5 קשר.')}catch(e){}
  try{setNavigationTarget('F3-BOARD-'+b.id,{silent:true})}catch(e){}SaveManager.log('fishing','boat_rent',{boat:id,hours,price});try{SaveManager.save('boat-rent',{backup:false,silent:true})}catch(e){}
  toast('שכרת את "'+b.name+'" ל-'+hours+' '+(hours===1?'שעה':'שעות')+' · '+money(price));return true}
 function cancelRental(){const p=P(),r=p.rental;if(!r)return;if(r.boarded)return toast('הסירה כבר יצאה — מחזירים אותה למעגן');const back=boatById(r.boat).price*r.hours;PlayerProfile.money+=back;try{recordTransaction('boat-rental-refund',back,{boat:r.boat})}catch(e){}p.rental=null;toast('ההשכרה בוטלה · הוחזרו '+money(back))}
 function closeRental(why){const p=P(),r=p.rental;if(!r)return;const b=boatById(r.boat),used=clockNow().abs-r.from,over=Math.max(0,used-r.hours*60),extra=Math.ceil(over/60-1e-6)*b.price,fee=why==='berth'?0:60,tot=extra+fee;
  if(tot){PlayerProfile.money-=tot;try{recordTransaction('boat-rental-extra',-tot,{boat:b.id,over:Math.round(over),fee})}catch(e){}}p.rental=null;p.trips=(p.trips||0)+1;
  const txt=why==='berth'?'"'+b.name+'" קשורה במעגן '+b.be.n+' — תודה!':'"'+b.name+'" חוזרת למעגן עם אורי מהמועדון'+(fee?' · שירות החזרה '+g77Coins(fee):'');   /* D‑589: הסכום כאסימון — מוצג עם אייקון המטבע ולא כקוד */
  try{g77MsgIn('pl-club',txt+(extra?' · שעות נוספות '+g77Coins(extra):''))}catch(e){try{toast(g77CoinsHtml(txt))}catch(e2){}}SaveManager.log('fishing','boat_return',{boat:b.id,why,over:Math.round(over),extra,fee});try{SaveManager.save('boat-return',{backup:false,silent:true})}catch(e){}}
 function rentalTick(){const p=P(),r=p.rental;if(!r)return;const left=rentLeft();if(left<0&&!r.warned){r.warned=1;try{g77MsgIn('pl-club','הזמן של "'+boatById(r.boat).name+'" נגמר — חוזרים למעגן. כל שעה נוספת במחיר של שעה.')}catch(e){}}
  if(left<-12*60&&!r.boarded){p.rental=null;try{g77MsgIn('pl-club','לא הגעת לסירה — ההשכרה נסגרה.')}catch(e){}}}
 /* ======================= D‑570 · המבחן לרישיון סירה (BOAT‑B) — שיט בים מהמרינה ======================= */
 /* המסלול: יציאה ממעגן 4, דרך הפתח שליד הפנס הירוק, ארבעה שערים בין המצופים של נתיב השיט (אדום ממערב, ירוק ממזרח) — דרומה, וחזרה וקשירה במעגן 4.
    תנאי המעבר: כל 4 השערים לפי הסדר; עד 4 דקות; בלי פגיעה (בחוף, במזח, בסירה או בקו המצופים); באגן — עד 5 קשר; לא יוצאים מנתיב המבחן יותר מ-3 שניות. */
 const EXAM={fee:120,limit:240,gates:[3450,3650,3850,4050].map((y,i)=>({n:i+1,y,x0:6600,x1:6950})),box:[6540,2440,7220,4200]};
 const examClock=()=>{const e=S.exam;if(!e||!e.t0)return '4:00';const l=Math.max(0,EXAM.limit-(NOW()-e.t0)/1000);return Math.floor(l/60)+':'+String(Math.floor(l%60)).padStart(2,'0')};
 function examRec(){const p=P();return p.exam||(p.exam={tries:0,passes:0,best:null,last:null,log:[]})}
 function examStart(){init();const sb=BOATS.find(b=>b.school);if(licenseOwned('LIC-10'))return toast('רישיון הסירה כבר בבעלותך');if(S.exam)return toast('המבחן כבר פתוח — סירת המבחן במעגן '+sb.be.n);if(S.aboard||P().rental)return toast('קודם מחזירים את הסירה השכורה');
  if(sb.mode!=='moored')return toast('סירת המבחן עוד חוזרת למעגן');if(PlayerProfile.money<EXAM.fee)return toast('אגרת המבחן — '+money(EXAM.fee));PlayerProfile.money-=EXAM.fee;try{recordTransaction('license-exam',-EXAM.fee,{id:'LIC-10'})}catch(e){}
  S.exam={phase:'board',next:0,hits:0,slowT:0,outT:0,why:null};examRec().tries++;examCard('info');try{setNavigationTarget('F3-BOARD-'+sb.id,{silent:true})}catch(e){}
  try{g77MsgIn('pl-school','המבחן לרישיון סירה: סירת המבחן במעגן '+sb.be.n+'. עולים ב-F או ב-E. יוצאים מהמעגן, עוברים 4 שערים בין המצופים — דרומה, וחוזרים לקשור. באגן — עד 5 קשר. בהצלחה!')}catch(e){}SaveManager.log('license','boat_exam_start',{});return true}
 function examFail(why){const e=S.exam;if(!e||e.phase==='failed')return;e.phase='failed';e.why=why;const b=BOATS.find(q=>q.school);toast('המבחן נכשל — '+why+' · המדריך מחזיר את הסירה למעגן; אפשר לנסות שוב');
  if(b&&S.aboard===b.id){b.mode='moor';b.legs=legsHome(b)}}
 function examStep(b,dt){const e=S.exam;if(!e||e.phase!=='run')return;const t=(NOW()-e.t0)/1000;
  if(t>EXAM.limit)return examFail('הזמן נגמר (4 דקות)');if((b.hitN||0)>e.hitN0){e.hits=(b.hitN||0)-e.hitN0;e.hitV=1;return examFail('פגיעה ב'+(b.lastHit||'מזח')+' — במבחן אסור לגעת')}
  if(inBasin(b.x,b.y)&&Math.abs(b.u)>BASIN_V*1.12){e.slowT+=dt;if(e.slowT>1.5){e.speedV=1;return examFail('מהירות באגן מעל 5 קשר')}}else e.slowT=Math.max(0,e.slowT-dt);
  const X=EXAM.box,inside=inBasin(b.x,b.y)||(b.x>X[0]&&b.x<X[2]&&b.y>X[1]&&b.y<X[3]);if(!inside){e.outT+=dt;if(e.outT>3){e.outV=1;return examFail('יצאת מנתיב המבחן')}}else e.outT=0;
  const g=EXAM.gates[e.next];if(g&&e.py<g.y&&b.y>=g.y){const f=(g.y-e.py)/Math.max(1e-6,b.y-e.py),x=e.px+(b.x-e.px)*f;if(x>g.x0&&x<g.x1){e.next++;toast(e.next<EXAM.gates.length?'שער '+e.next+' / '+EXAM.gates.length:'כל השערים! חוזרים למעגן '+b.be.n+' וקושרים')}else return examFail('עברת מחוץ לשער '+g.n)}
  e.px=b.x;e.py=b.y}
 function examFinish(b){clearFishState();const e=S.exam;if(!e)return;S.exam=null;const R=examRec(),sec=e.t0?Math.round((NOW()-e.t0)/1000):0;let ok=e.phase==='run'&&e.next>=EXAM.gates.length&&sec<=EXAM.limit;
  const why=ok?null:(e.why||(e.next<EXAM.gates.length?'לא עברת את כל השערים ('+e.next+' / '+EXAM.gates.length+')':'הזמן נגמר'));R.last={ok,why,sec,gates:e.next,at:isoNow()};R.log=(R.log||[]).concat([R.last]).slice(-10);
  if(ok){R.passes++;R.best=R.best?Math.min(R.best,sec):sec;const cur=PlayerProfile.licenses['LIC-10']||{};PlayerProfile.licenses['LIC-10']={...cur,state:'owned',acquiredAt:isoNow(),bestScore:100,examSec:sec};try{g77MsgIn('pl-school','עברת את המבחן! רישיון סירה (ים פתוח) — בזמן '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'. עכשיו מותר לשוט לבד.')}catch(e2){}}
  else{try{g77MsgIn('pl-school','המבחן לא עבר — '+why+'. אפשר לנסות שוב במועדון.')}catch(e2){}}
  if(!(e.demo&&/ההדגמה/.test(e.why||'')))examCard('sum',{ok,sec,e});SaveManager.log('license',ok?'boat_exam_passed':'boat_exam_failed',{sec,gates:e.next,why});try{SaveManager.save(ok?'license-pass':'license-fail',{backup:ok,silent:true})}catch(e2){}return R.last}
 /* בדיקה בתוך המשחק: מבחן שעובר (נסיעה אמיתית בטייס של המדריך דרך כל השערים) ומבחן שנכשל (מדלגים על שער) — הכול בצעדים של 1/30 שנייה */
 function examRun(skip){init();const sb=BOATS.find(b=>b.school);if(S.aboard||P().rental||sb.mode!=='moored')return{err:'busy'};const had=licenseOwned('LIC-10');if(had)delete PlayerProfile.licenses['LIC-10'];PlayerProfile.money=Math.max(PlayerProfile.money,500);
  examStart();walkTo(sb.be.board[0],sb.be.board[1]);board(sb);const e=S.exam,T0=NOW();let clk=0;const realNow=NOW;
  const G=EXAM.gates,route=legsOut(sb).concat(G.filter(g=>!skip||g.n<skip).map(g=>go((g.x0+g.x1)/2,g.y+30,sb.maxV*.6,{tol:12})),skip?[go(7120,G[skip-1].y-80,sb.maxV*.6,{tol:12}),go(7120,G[G.length-1].y+30,sb.maxV*.6,{tol:12})]:[]);sb.mode='auto';sb.legs=route;
  let n=0;for(;n<30*400;n++){stepAll(1/30);if(S.aboard)stepAboard(1/30);if(sb.mode==='player'&&!sb.legs.length&&S.exam&&S.exam.phase==='run'){sb.mode='moor';sb.legs=legsHome(sb)}if(!S.exam)break}
  const R=examRec().last,own=licenseOwned('LIC-10');if(had&&!own)PlayerProfile.licenses['LIC-10']={state:'owned',acquiredAt:isoNow(),restored:true};return{steps:n,result:R,licensed:own}}
 /* ======================= D‑586 · המבחן ברור: כרטיס ההוראות עם מפה של המסלול, המסלול המודגש על המים, שורת ההוראה והסיכום ======================= */
 function examRoute(){const sb=BOATS.find(q=>q.school),be=sb.be,ly=laneY(sb),G=EXAM.gates,mid=g=>[(g.x0+g.x1)/2,g.y];
  const out=[[be.cx,be.cy],[be.cx,ly],[FAIR_X,ly],FAIR_S,GAP_IN,GAP_OUT,...G.map(mid),[(G[3].x0+G[3].x1)/2,G[3].y+90]],back=[[(G[3].x0+G[3].x1)/2+120,G[3].y+90],[6900,3300],GAP_OUT,GAP_IN,FAIR_S,[FAIR_X,ly],[be.cx,ly],[be.cx,be.cy]];return{out,back,be,G}}
 function examMapSvg(){const R=examRoute(),X0=6520,Y0=1840,X1=7240,Y1=4180,W=170,H=Math.round(W*(Y1-Y0)/(X1-X0)),k=W/(X1-X0),P=q=>(((q[0]-X0)*k).toFixed(1))+','+(((q[1]-Y0)*k).toFixed(1));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#16597d;border-radius:8px;display:block;margin:6px auto" role="img" aria-label="מפת מסלול המבחן">`;
  s+=`<rect x="${((6560-X0)*k).toFixed(1)}" y="${((1880-Y0)*k).toFixed(1)}" width="${(640*k).toFixed(1)}" height="${(672*k).toFixed(1)}" fill="#2a7aa3" stroke="#d8c9a0" stroke-width="1"/>`;
  for(const d of F34_DECKS)s+=`<rect x="${((d[0]-X0)*k).toFixed(1)}" y="${((d[1]-Y0)*k).toFixed(1)}" width="${Math.max(.6,(d[2]-d[0])*k).toFixed(1)}" height="${Math.max(.6,(d[3]-d[1])*k).toFixed(1)}" fill="#b98a55"/>`;
  s+=`<polyline points="${R.out.map(P).join(' ')}" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-linejoin="round"/><polyline points="${R.back.map(P).join(' ')}" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-dasharray="3 3"/>`;
  for(const g of R.G){s+=`<line x1="${((g.x0-X0)*k).toFixed(1)}" y1="${((g.y-Y0)*k).toFixed(1)}" x2="${((g.x1-X0)*k).toFixed(1)}" y2="${((g.y-Y0)*k).toFixed(1)}" stroke="#ffffff" stroke-opacity=".5" stroke-dasharray="2 2"/><circle cx="${((g.x0-X0)*k).toFixed(1)}" cy="${((g.y-Y0)*k).toFixed(1)}" r="3" fill="#e0402c"/><circle cx="${((g.x1-X0)*k).toFixed(1)}" cy="${((g.y-Y0)*k).toFixed(1)}" r="3" fill="#2fa64a"/><text x="${(((g.x0+g.x1)/2-X0)*k).toFixed(1)}" y="${((g.y-Y0)*k-3).toFixed(1)}" fill="#fff" font-size="8" text-anchor="middle" font-weight="700">${g.n}</text>`}
  s+=`<circle cx="${((R.be.cx-X0)*k).toFixed(1)}" cy="${((R.be.cy-Y0)*k).toFixed(1)}" r="4" fill="#ffd23f" stroke="#1d1f22"/><text x="${((R.be.cx-X0)*k+6).toFixed(1)}" y="${((R.be.cy-Y0)*k+3).toFixed(1)}" fill="#fff" font-size="8">מעגן ${R.be.n}</text>`;
  s+=`<circle cx="${((GAP_IN[0]-X0)*k).toFixed(1)}" cy="${((GAP_IN[1]-Y0)*k).toFixed(1)}" r="2.5" fill="#4dff7a"/><text x="${((GAP_IN[0]-X0)*k+5).toFixed(1)}" y="${((GAP_IN[1]-Y0)*k+3).toFixed(1)}" fill="#fff" font-size="7">הפתח</text></svg>`;return s}
 const EXAM_RULES=['יציאה ממעגן 4 לאט — באגן עד 5 קשר','דרך הפתח שליד הפנס הירוק, אל נתיב השיט','4 שערים בין המצוף האדום לירוק — לפי הסדר, דרומה','חזרה למרינה וקשירה במעגן 4 (E ליד המעגן)','עד 4 דקות · בלי שום מגע במזח, בסירה או בחוף · לא יוצאים מהמסלול'];
 function examDom(){let d=document.getElementById('f3ExamBar');if(!d){d=document.createElement('div');d.id='f3ExamBar';d.style.cssText='position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:60;direction:rtl;font:700 15px/1.35 Segoe UI,Arial,sans-serif;background:rgba(10,22,32,.9);color:#fff;border:2px solid #ffd23f;border-radius:12px;padding:8px 16px;display:none;text-align:center;min-width:420px;max-width:80vw;pointer-events:none';document.body.appendChild(d)}
  let c=document.getElementById('f3ExamCard');if(!c){c=document.createElement('div');c.id='f3ExamCard';c.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147482000;direction:rtl;font:500 14px/1.45 Segoe UI,Arial,sans-serif;background:#0f1d29;color:#eef6fb;border:1px solid #3b6a88;border-radius:14px;padding:14px 18px;display:none;width:min(560px,92vw);box-shadow:0 10px 40px rgba(0,0,0,.5)';document.body.appendChild(c);
   c.addEventListener('click',ev=>{if(ev.target&&ev.target.closest&&ev.target.closest('[data-exam-close]'))c.style.display='none'})}return{d,c}}
 function examCard(kind,o){try{const {c}=examDom();const ok=v=>v?'<b style="color:#5fe08f">✓</b>':'<b style="color:#ff6a5a">✗</b>';let h='';
   if(kind==='info')h=`<div style="font:700 18px Segoe UI,Arial;margin-bottom:4px">המבחן לרישיון סירה — ההוראות</div><div style="display:flex;gap:14px;align-items:flex-start"><div>${examMapSvg()}</div><div><ol style="margin:4px 0;padding-inline-start:18px">${EXAM_RULES.map(r=>'<li style="margin:3px 0">'+r+'</li>').join('')}</ol>
    <div style="opacity:.8;margin-top:6px">על המים: הקו הצהוב — המסלול, החצים — הכיוון, השער הבא מהבהב עם המספר שלו. השורה למעלה אומרת מה לעשות עכשיו.</div><div style="opacity:.8">נהיגה: W ו-S מצערת · A ו-D הגה · רווח — עצירה · E — קשירה.</div></div></div>`;
   else{const e=o.e,sec=o.sec,t=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');h=`<div style="font:700 18px Segoe UI,Arial;margin-bottom:6px">${o.ok?'עברת את המבחן! רישיון סירה — בבעלותך':'המבחן לא עבר — אפשר לנסות שוב במועדון'}</div>
    <table style="width:100%;border-collapse:collapse">${[['4 השערים לפי הסדר',e.next>=EXAM.gates.length,e.next+' / '+EXAM.gates.length],['הזמן — עד 4 דקות',sec<=EXAM.limit&&!(e.why||'').includes('הזמן'),t],['בלי מגע',!e.hitV,e.hitV?(e.hits||1)+' פגיעות':'0 פגיעות'],['באגן עד 5 קשר',!e.speedV,e.speedV?'מעל 5 קשר':'בסדר'],['בתוך המסלול',!e.outV,e.outV?'יצאת מהמסלול':'בסדר'],['חזרה וקשירה במעגן 4',o.ok,o.ok?'נקשרה':'—']].map(r=>`<tr><td style="padding:3px 0">${ok(r[1])} ${r[0]}</td><td style="text-align:left;opacity:.85">${r[2]}</td></tr>`).join('')}</table>${e.why?'<div style="margin-top:6px;color:#ffb3a8">הסיבה: '+e.why+'</div>':''}`}
   c.innerHTML=h+'<div style="text-align:left;margin-top:10px"><button data-exam-close style="font:inherit;background:#ffd23f;color:#0b1520;border:0;border-radius:8px;padding:6px 16px;cursor:pointer">הבנתי</button></div>';c.style.display='block';if(S.exam&&S.exam.demo)setTimeout(()=>{c.style.display='none'},3500)}catch(err){er('examCard',err)}}
 function examText(b){const e=S.exam;if(!e)return'';if(e.phase==='board')return 'עלה לסירת המבחן במעגן '+BOATS.find(q=>q.school).be.n+' — F או E ליד הסירה';if(e.phase==='failed')return 'המבחן נכשל — '+e.why+' · המדריך מחזיר את הסירה';
  const inB=inBasin(b.x,b.y),G=EXAM.gates;if(e.next<G.length)return inB?'צא מהמעגן לאט — עד 5 קשר — אל הפתח שליד הפנס הירוק':'עבור בין המצופים בשער '+(e.next+1)+' — בין האדום לירוק';
  if(!inB)return 'כל 4 השערים! חזור למרינה דרך הפתח';return Math.hypot(b.x-b.be.cx,b.y-b.be.cy)<60?'לחץ E כדי לקשור במעגן '+b.be.n:'חזור למעגן '+b.be.n+' וקשור — עד 5 קשר'}
 function examHud(){const {d}=examDom(),e=S.exam,b=BOATS.find(q=>q.school);if(!e){d.style.display='none';return}const t=NOW();if(t-(S.exHudT||0)<150)return;S.exHudT=t;
  const kn=(Math.abs(b.u)/10*1.944).toFixed(1),hits=Math.max(0,(b.hitN||0)-(e.hitN0||b.hitN||0)),fast=inBasin(b.x,b.y)&&Math.abs(b.u)>BASIN_V*1.05;
  d.innerHTML=`<div style="font-size:17px">${examText(b)}</div><div style="font:600 12.5px Segoe UI,Arial;opacity:.9;margin-top:3px">שער ${Math.min(e.next+(e.next<EXAM.gates.length?1:0),EXAM.gates.length)} / ${EXAM.gates.length} · זמן ${examClock()} · <span style="color:${fast?'#ff6a5a':'#9fe8b5'}">${kn} קשר</span> · פגיעות ${hits}</div>`;d.style.display='block'}
 /* המסלול המודגש על המים: הקו הצהוב עם חצים, הדרך חזרה מקווקוות, השערים — הבא מהבהב עם המספר */
 function examDraw(c,now){const e=S.exam;if(!e)return;const R=examRoute(),z=Camera.zoom||1,lw=Math.max(2.2,3.2/z),t=now/1000;c.save();c.lineJoin='round';c.lineCap='round';
  const path=(P,col,w,dash)=>{c.setLineDash(dash||[]);c.strokeStyle=col;c.lineWidth=w;c.beginPath();P.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke();c.setLineDash([])};
  path(R.out,'rgba(20,24,28,.55)',lw+2.4);path(R.out,'rgba(255,210,63,.95)',lw);path(R.back,'rgba(255,255,255,.75)',lw*.7,[10/z+6,8/z+5]);
  c.fillStyle='rgba(255,210,63,.95)';for(const P of[R.out]){let acc=(t*40)%110;for(let i=1;i<P.length;i++){const a=P[i-1],b2=P[i],L=Math.hypot(b2[0]-a[0],b2[1]-a[1]),h=Math.atan2(b2[1]-a[1],b2[0]-a[0]);for(let s=110-acc;s<L;s+=110){const x=a[0]+(b2[0]-a[0])*s/L,y=a[1]+(b2[1]-a[1])*s/L,k=7+3/z;c.beginPath();c.moveTo(x+Math.cos(h)*k,y+Math.sin(h)*k);c.lineTo(x+Math.cos(h+2.5)*k,y+Math.sin(h+2.5)*k);c.lineTo(x+Math.cos(h-2.5)*k,y+Math.sin(h-2.5)*k);c.fill()}acc=(acc+L)%110}}
  R.G.forEach((g,i)=>{const done=i<e.next,nx=i===e.next&&e.phase==='run',pul=.5+.5*Math.sin(t*6);c.setLineDash(nx?[]:[8,6]);c.strokeStyle=done?'rgba(95,224,143,.9)':nx?'rgba(255,230,90,'+(.55+.45*pul).toFixed(2)+')':'rgba(255,255,255,.45)';c.lineWidth=nx?lw*1.6+pul*2:lw*.7;c.beginPath();c.moveTo(g.x0+10,g.y);c.lineTo(g.x1-10,g.y);c.stroke();c.setLineDash([]);
   const mx=(g.x0+g.x1)/2;c.fillStyle=done?'rgba(30,110,60,.9)':nx?'rgba(255,210,63,.95)':'rgba(20,30,40,.75)';c.beginPath();c.arc(mx,g.y-18,nx?13+pul*2:10,0,Math.PI*2);c.fill();c.fillStyle=nx?'#0b1520':'#fff';c.font='700 '+(nx?14:11)+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(done?'✓':String(g.n),mx,g.y-18);c.textBaseline='alphabetic'});
  const be=R.be,pul2=.5+.5*Math.sin(t*5);if(e.next>=R.G.length||e.phase==='board'){c.strokeStyle='rgba(255,210,63,'+(.5+.5*pul2).toFixed(2)+')';c.lineWidth=lw;c.strokeRect(be.cx-16,be.cy-34,32,68)}c.restore()}
 try{S9_HOOKS.live.push((c,now)=>{try{examDraw(c,now)}catch(err){er('examDraw',err)}})}catch(err){}
 /* ======================= D‑570 · הקצב בדיג העמוק: כמה דגים בשעה של משחק (סימולציה לפי אותם סיכויים ואותה משיכה) ======================= */
 const TUNE={w0:2.2,w1:4.4,react:.8,over:2.0,reel:1.25};   /* היה: 3.5 + עד 7 שנ׳ המתנה לנשיכה, וגלגול רגיל (D‑570 — "גג 3 דגים בשעה") */
 function simFight(q,row,cfg,W,b){const rod=RODS3[cfg.rod],pow=row.weightKg*q.pow*.32,dt=1/30;let line=(row.depthM||20)+6+Math.random()*6,T=.35,stam=1,runT=0,run=0,tt=0;
  for(;tt<240;tt+=dt){if(tt>runT){const big=Math.random()<.45;run=big?(.45+Math.random()*.55)*stam:.12*stam;runT=tt+(big?.9+Math.random()*1.9:.7+Math.random()*1.3)}
   const ratio=cl(pow*run/rod.line,0,2.2),noise=W.wave*.07*Math.sin(tt*1000/140)+(W.storm?.08*Math.sin(tt*1000/57):0),hold=T<.7;let Tt;
   if(hold){line=Math.max(0,line-rod.spd*TUNE.reel*(1-Math.min(.88,ratio*.75))*dt);Tt=.24+ratio*.62+noise}else{if(run>.3)line+=ratio*4.2*dt;Tt=.1+ratio*.36+noise*.5}
   T+=(Tt-T)*Math.min(1,dt*4.5);stam=Math.max(.18,stam-dt*(hold?.045:.02)*(run>.3?1.6:1));
   if(q.id==='FS-SE-05'&&tt<4.5&&!hold&&Math.random()<.035*dt)return{t:tt,ok:false};if(T>=1||line>rod.cap||Math.random()<(.004+W.wave*.004)*dt*(hold?1:.5))return{t:tt,ok:false};
   if(line<=1.6){const tool=TOOLS3[cfg.tool],ok=b.tools.includes(cfg.tool)&&row.weightKg<=tool.max;if(!ok&&Math.random()<.55)return{t:tt,ok:false};return{t:tt+.9+2.8,ok:true}}}return{t:tt,ok:false}}
 function rateSim(hours,o){o=o||{};const tune=Object.assign({},TUNE),old=o.old;if(old)Object.assign(TUNE,{w0:3.5,w1:7,reel:1});const secH=60/(G84_CLOCK.rate||.5),out=[];
  try{for(const b of BOATS.filter(q=>!q.school))for(const s of SPOTS)for(const h of[6,12,22]){const W=seaAt(1+(h%3),h),bottom=s.bottom,cfg=defaultCfg(b,s,bottom);let t=0,n=0,big=0,val=0,lost=0;const bb=Object.assign({},b,{u:0});
     while(t<hours*secH){const rows=weights(cfg,s,bottom,W,h,bb),sum=rows.reduce((a,r)=>a+r.w,0);t+=TUNE.over+1.1+effDepth(cfg,bottom,W)/((WEIGHTS3[cfg.weight].sink||3)*1.6);if(sum<.05){t+=9;continue}
      t+=(TUNE.w0+Math.random()*TUNE.w1)/cl(sum/14,.35,1.7)+TUNE.react;let r=Math.random()*sum,q=rows[0].q;for(const x of rows){r-=x.w;if(r<=0){q=x.q;break}}
      const row=makeRow(q,pickSize(RODS3[cfg.rod].cls,BAITS3[cfg.bait].key),{spot:s,cfg,depth:effDepth(cfg,bottom,W)}),F=simFight(q,row,cfg,W,b);t+=F.t;if(F.ok){if(t>hours*secH)break;n++;val+=row.value;if(row.sizeIndex>=2)big++}else{lost++;t+=1.5}}
     out.push({boat:b.name,spot:s.name,hour:h,perHour:+(n/hours).toFixed(2),bigPerHour:+(big/hours).toFixed(2),valuePerHour:Math.round(val/hours),avgValue:n?Math.round(val/n):0,lostPerHour:+(lost/hours).toFixed(2)})}}finally{Object.assign(TUNE,tune)}
  const by=k=>{const g={};for(const r of out){(g[r[k]]=g[r[k]]||[]).push(r)}return Object.fromEntries(Object.entries(g).map(([n,L])=>[n,{perHour:+(L.reduce((a,r)=>a+r.perHour,0)/L.length).toFixed(2),bigPerHour:+(L.reduce((a,r)=>a+r.bigPerHour,0)/L.length).toFixed(2),valuePerHour:Math.round(L.reduce((a,r)=>a+r.valuePerHour,0)/L.length),avgValue:Math.round(L.reduce((a,r)=>a+r.avgValue,0)/L.length)}]))};
  const common=['FS-SE-02','FS-SE-04','FS-SE-05','FS-SE-07','FS-SE-12'].map(id=>SEA_ID[id].value),two=Math.round(2*common.reduce((a,v)=>a+v,0)/common.length);
  return{hours,secPerGameHour:secH,byBoat:by('boat'),bySpot:by('spot'),rows:out,twoCommonFish:two,prices:BOATS.filter(q=>!q.school).map(b=>({boat:b.name,before:b.price0,after:b.price}))}}
 /* ---- הצעד של הסימולציה ---- */
 function stepAll(dt){try{init();if(S.aboard){const b=boatById(S.aboard);if(PlayerProfile.mode!=='walk'||State.taxiRide||State.ferryRide||Math.hypot(PlayerPed.x-S.pedX,PlayerPed.y-S.pedY)>40){leaveBoat(b,'away');if(!b.owned)try{g77MsgIn('pl-club','השארת את "'+b.name+'" — אני מחזיר אותה למעגן.')}catch(e){}}}
   for(const b of BOATS){if(b.id===S.aboard&&(b.mode==='player'||b.mode==='moor'||b.mode==='auto'))continue;   /* D‑569: הסירה שהשחקן עליה מתקדמת ב-stepAboard בלבד — קודם הטייס (עגינה, הדגמה) רץ פעמיים בכל פריים, והסירה שטה במהירות כפולה */
   if(b.mode==='return'||b.mode==='moor'||b.mode==='auto'||b.mode==='yard')autopilot(b,dt);if(b.mode!=='moored'||!b.saved){save(b);b.saved=b.mode==='moored'}}
   if(HOOK.step)HOOK.step(dt);rentalTick()}catch(e){er('step',e)}}
 function stepAboard(dt){const b=boatById(S.aboard);if(!b)return;if(b.mode==='player'){const fishing=S.f&&S.f.phase!=='idle',lock=S.menu||fishing,fw=Input.down('KeyW','ArrowUp'),bw=Input.down('KeyS','ArrowDown'),br=Input.down('Space'),lr=(Input.down('KeyD','ArrowRight')?1:0)-(Input.down('KeyA','ArrowLeft')?1:0);
   if(fishing&&(!b.anchor||b.anchor.st==='up'))anchorDrop(b,true);if(b.anchor&&b.anchor.st==='down'&&!fishing&&!S.menu&&(fw||bw))anchorUp(b,'מרימים את העוגן — עוד רגע שטים');const anc=!!b.anchor;
  let thr=lock||anc?0:fw?1:bw?-.55:0;if(!lock&&!anc&&br)thr=b.u>4?-1.5:b.u<-4?1.5:0;if(b.owned&&HOOK.thr)thr=HOOK.thr(b,thr,dt);physics(b,dt,thr,lock||anc?0:lr)}
  else if(b.mode==='moor'||b.mode==='auto')autopilot(b,dt);
  if(S.aboard===b.id)placePed(b);if(b.school)examStep(b,dt);else fishStep(dt)}
 /* ======================= הדיג — שלב 3 ======================= */
 function inv(id){const r=P().rental;return((r&&r.baits&&r.baits[id])||0)+(PlayerProfile.inventory[id]||0)}
 function useBait(id){const q=BAITS3[id];if(!q||q.reuse)return;const r=P().rental;if(r&&r.baits&&r.baits[id]>0){r.baits[id]--;return}if(PlayerProfile.inventory[id]>0)PlayerProfile.inventory[id]--}
 function gearOf(b){const r=P().rental;return{rods:b.rods,tools:b.tools,weights:b.weights,baits:Object.keys(BAITS3).filter(id=>inv(id)>0||(b.baits[id]!=null))}}
 function defaultCfg(b,spot,bottom){const g=gearOf(b),rod=g.rods[g.rods.length-1],bait=g.baits.find(id=>inv(id)>0)||'sea-squid',w=g.weights.includes('w300')?'w300':g.weights[0];return{rod,bait,weight:w,depth:Math.min(bottom,Math.max(10,Math.round(bottom*.85))),bottomMode:true,tool:g.tools.includes('gaff')?'gaff':'net'}}
 function effDepth(cfg,bottom,W){const w=WEIGHTS3[cfg.weight],drift=1-cl((W.wind-8)*.025+(W.wave-.6)*.12,0,.5),mx=cfg.weight==='w0'?w.max:Math.round(w.max*drift),reel=RODS3[cfg.rod].cap*.9;return Math.max(1,Math.min(cfg.bottomMode?bottom:cfg.depth,bottom,mx,reel))}
 function weights(cfg,spot,bottom,W,h,b){const hab=spot?spot.hab:'none',T=tod(h),rod=RODS3[cfg.rod],D=effDepth(cfg,bottom,W),bk=BAITS3[cfg.bait].key,moving=b&&Math.abs(b.u)>14&&Math.abs(b.u)<50,rows=[];
  for(const q of SEA){let w=(hab==='none'?.6:q.hab[hab]||0)*(q.b[bk]||0);if(!w){rows.push({q,w:0,why:'לא בפיתיון הזה או במקום הזה'});continue}
   const dr=(q.dn&&T==='night')?q.dn:q.d;let why='';
   if(q.bot){if(!(bottom>=dr[0]&&bottom<=dr[1])){w*=.05;why='התחתית לא בעומק שלו'}else if(D<bottom-8){w*=.08;why='צריך להגיע לתחתית'}}else if(D<dr[0]||D>dr[1]){w*=.07;why='לא בעומק שלו ('+dr[0]+'–'+dr[1]+' מ׳)'}
   const need=(q.rodN&&T==='night')?q.rodN:q.rod;if(rod.cls<need){w*=.3;why=why||'צריך חכה כבדה יותר'}
   if(q.tod==='dawn'&&T==='dawn')w*=1.7;else if(q.tod==='night'){w*=T==='night'?1.9:.55}else if(q.tod==='day'&&T==='day')w*=1.3;else if(T==='night'&&q.tod!=='night')w*=.6;
   if(W.wave<.5&&!q.bot)w*=.8;else if(W.wave<1.6)w*=1.2;else w*=.6;
   if(cfg.weight==='w0'){if(bk==='plug'&&moving&&!q.bot)w*=2.2;else w*=.25}
   rows.push({q,w,why})}
  return rows}
 function odds(cfg,spot,bottom,W,h,b){const rows=weights(cfg,spot,bottom,W,h,b),sum=rows.reduce((n,r)=>n+r.w,0)||1;return rows.map(r=>({...r,pct:100*r.w/sum})).sort((a,b)=>b.pct-a.pct)}
 const SIZE_ODDS={1:[40,38,18,4],2:[30,38,25,7],3:[24,36,30,10]};
 function pickSize(cls,bk){const o=SIZE_ODDS[cls].slice();if(bk==='live'||bk==='chunk'){o[0]-=8;o[2]+=5;o[3]+=3}let r=Math.random()*100;for(let i=0;i<4;i++){r-=o[i];if(r<=0)return i}return 1}
 function makeRow(q,si,f){const len=Math.max(12,Math.round(q.base*FISH_SIZE_SCALE[si]*(.88+Math.random()*.22))),kg=q.k*Math.pow(len/100,3),value=Math.max(8,Math.round(q.value*FISH_VALUE_MULT[si]*len/q.base));
  return{catchId:'FISH-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),id:q.id,name:q.name,size:FISH_SIZE_NAMES[si],sizeIndex:si,lengthCm:len,weightKg:+kg.toFixed(kg<10?1:0),value,
   spot:f.spot?f.spot.id:'F3-SEA',habitat:'sea',bait:f.cfg.bait,rod:f.cfg.rod,depthM:Math.round(f.depth),boat:S.aboard,caughtAt:isoNow()}}
 const kgTxt=kg=>kg<1?Math.round(kg*1000)+' ג׳':(kg<10?kg.toFixed(1):Math.round(kg))+' ק״ג';
 function startDrop(){const b=boatById(S.aboard);if(!b)return toast('צריך להיות על הסירה');if(inBasin(b.x,b.y))return toast('באגן המרינה לא דגים — יוצאים לים דרך הפתח');const cfg=S.cfg;if(!cfg)return;
  if(inv(cfg.bait)<=0)return toast('אין '+BAITS3[cfg.bait].label+' — קונים במועדון השייט');if(!b.rods.includes(cfg.rod))return toast('החכה הזו לא בסירה');
  const spot=nearSpot(b.x,b.y),bottom=depthAt(b.x,b.y),W=seaNow(),side=(Math.cos(b.h)>=0?1:-1);closeMenu();useBait(cfg.bait);
  S.f={phase:'drop',t0:NOW(),cfg:{...cfg},spot,bottom,W,depth:0,target:effDepth(cfg,bottom,W),side,line:0,T:0,run:0,runT:0,stam:1,hookT:0,biteAt:0};placePed(b);const anc=anchorDrop(b,true);
  toast((cfg.weight==='w0'?'הרפלה במים':'הפיתיון יורד — '+S.f.target+' מ׳')+(anc?' · העוגן במים — הסירה מחזיקה מקום'+(spot?' מעל "'+spot.name+'"':''):''));return true}
 function biteWait(f){const b=boatById(S.aboard),rows=weights(f.cfg,f.spot,f.bottom,f.W,clockNow().h,b),sum=rows.reduce((n,r)=>n+r.w,0);return{rows,sum,ms:(TUNE.w0+Math.random()*TUNE.w1)*1000/cl(sum/14,.35,1.7)*(b&&b.biteK||1)}}
 function fishStep(dt){const f=S.f;if(!f||f.phase==='idle')return;const t=NOW(),b=boatById(S.aboard);if(!b){S.f=null;return}
  if(f.phase==='drop'){const k=WEIGHTS3[f.cfg.weight].sink||3;if(t-f.t0>1100){f.depth=Math.min(f.target,f.depth+k*dt*1.6);if(f.depth>=f.target-.01){f.phase='wait';const w=biteWait(f);f.biteAt=t+w.ms;f.sum=w.sum}}return}
  if(f.phase==='wait'){if(f.cfg.weight==='w0')f.depth=cl(2+Math.abs(b.u)*.04,1,4);if(t>=f.biteAt){const w=biteWait(f);if(w.sum<.05){f.biteAt=t+9000;if(!f.toldNone){f.toldNone=1;toast('אין נשיכות — נסו עומק, פיתיון או נקודה אחרת')}return}
    let r=Math.random()*w.sum,q=w.rows[0].q;for(const x of w.rows){r-=x.w;if(r<=0){q=x.q;break}}const si=pickSize(RODS3[f.cfg.rod].cls,BAITS3[f.cfg.bait].key);f.row=makeRow(q,si,f);f.q=q;f.phase='bite';f.biteT=t;
    toast('נשיכה! F — להכות');try{SaveManager.log('fishing','sea_bite',{id:q.id,size:f.row.size,spot:f.spot&&f.spot.id,depth:Math.round(f.depth)})}catch(e){}}return}
  if(f.phase==='bite'){if(S.auto&&t-f.biteT>500)strike();else if(t-f.biteT>3200){f.phase='wait';f.biteAt=t+biteWait(f).ms;if(!BAITS3[f.cfg.bait].reuse&&Math.random()<.5){useBait(f.cfg.bait);toast('הדג לקח את הפיתיון — שמים פיתיון חדש')}else toast('הדג עזב — ממתינים שוב')}return}
  if(f.phase==='fight'){const rod=RODS3[f.cfg.rod],pow=f.row.weightKg*f.q.pow*.32,W=f.W;if(t>f.runT){const big=Math.random()<.45;f.run=big?(.45+Math.random()*.55)*f.stam:.12*f.stam;f.runT=t+(big?900+Math.random()*1900:700+Math.random()*1300)}
   const ratio=cl(pow*f.run/rod.line,0,2.2),noise=W.wave*.07*Math.sin(t/140)+(W.storm?.08*Math.sin(t/57):0),hold=S.auto?(f.T<.7):(S.hold||Input.down('KeyF'));
   let tt;if(hold){f.line=Math.max(0,f.line-rod.spd*TUNE.reel*(1-Math.min(.88,ratio*.75))*dt);tt=.24+ratio*.62+noise}else{if(f.run>.3)f.line+=ratio*4.2*dt;tt=.1+ratio*.36+noise*.5}
   f.T+=(tt-f.T)*Math.min(1,dt*4.5);f.stam=Math.max(.18,f.stam-dt*(hold?.045:.02)*(f.run>.3?1.6:1));
   if(f.q.id==='FS-SE-05'&&t-f.hookT<4500&&!hold&&Math.random()<.035*dt*30/30)return lose('הלוקוס נכנס לסלעים של השונית וקרע את החוט');
   if(f.T>=1)return lose('החוט נקרע — המתיחה גבוהה מדי');if(f.line>rod.cap)return lose('הסליל התרוקן — הדג לקח את כל החוט');if(Math.random()<(.004+W.wave*.004)*dt*(hold?1:.5))return lose('הקרס השתחרר');
   if(f.line<=1.6){const tool=TOOLS3[f.cfg.tool],ok=b.tools.includes(f.cfg.tool)&&f.row.weightKg<=tool.max;if(!ok&&Math.random()<.55)return lose(f.row.weightKg>15?'בלי גאף הדג הגדול נפל ליד הסירה':'הדג נפל ליד הסירה');f.phase='land';f.landT=t}return}
  if(f.phase==='land'){if(t-f.landT>900){f.phase='hold';f.holdT=t;finishCatch(f)}return}
  if(f.phase==='hold'){if(t-f.holdT>2800){S.f={phase:'idle',last:f.row,cfg:f.cfg};S.auto=false}return}
  if(f.phase==='lost'){if(t-f.lostT>1500)S.f={phase:'idle',cfg:f.cfg}}}
 function strike(){const f=S.f;if(!f||f.phase!=='bite')return;f.phase='fight';f.hookT=NOW();f.line=f.depth+6+Math.random()*6;f.T=.35;f.runT=0;f.stam=1;toast('הדג על הקרס! החזק F כדי לגלגל, ושחרר כשהמתיחה באדום')}
 function lose(msg){const f=S.f;f.phase='lost';S.auto=false;f.lostT=NOW();const fx=ensureFishingSchema();fx.totalEscaped=(fx.totalEscaped||0)+1;toast(msg);try{SaveManager.log('fishing','sea_lost',{id:f.row&&f.row.id,why:msg})}catch(e){}}
 function finishCatch(f){const fx=ensureFishingSchema(),row=f.row,prev=fx.records[row.id],rec=!prev||row.lengthCm>Number(prev.lengthCm||0);fx.inventory.push(row);if(fx.inventory.length>50)fx.inventory.shift();fx.totalCaught++;
  if(rec)fx.records[row.id]={...row,recordAt:isoNow()};if(!fx.bestValueCatch||Number(row.value||0)>Number(fx.bestValueCatch.value||0))fx.bestValueCatch={...row,bestValueAt:isoNow()};const p=P();p.caught=(p.caught||0)+1;
  try{recordTransaction('fish-caught',0,{fish:row.id,size:row.size,lengthCm:row.lengthCm,weightKg:row.weightKg,value:row.value,newRecord:rec,habitat:'sea'})}catch(e){}
  try{SaveManager.log('fishing','sea_caught',{id:row.id,lengthCm:row.lengthCm,weightKg:row.weightKg,spot:row.spot,depth:row.depthM})}catch(e){}try{syncAchievements(true)}catch(e){}
  try{fishx7Card(row,rec);const c=document.querySelector('#fishCatchCard .cf');if(c)c.insertAdjacentHTML('afterbegin','<span>'+kgTxt(row.weightKg)+'</span>')}catch(e){}
  try{if(S9STORY.step('F3-ST-FISH3')===3&&row.spot==='F3-SPOT-1')S9STORY.advance('F3-ST-FISH3')}catch(e){}try{SaveManager.save('fishing-catch',{backup:false,silent:true})}catch(e){}}
 function seaAction(){const b=boatById(S.aboard),f=S.f;if(S.menu){startDrop();return true}
  if(f&&f.phase==='bite'){strike();return true}if(f&&(f.phase==='fight'||f.phase==='land'||f.phase==='hold'))return true;
  if(f&&(f.phase==='drop'||f.phase==='wait')){S.f={phase:'idle',cfg:f.cfg};toast(anchorUp(b)?'מרימים את החכה ואת העוגן':'מרימים את החכה');return true}
  if(inBasin(b.x,b.y)){const d=Math.hypot(b.x-b.be.cx,b.y-b.be.cy);toast(d<70?'E — קושרים את הסירה במעגן '+b.be.n:'באגן לא דגים · E ליד מזח או מעגן — יורדים מהסירה');return true}
  if(b.owned&&HOOK.canFish){const w=HOOK.canFish(b);if(w){toast(w);return true}}
  openMenu();return true}
 const PAINTER={fn:F3_BOAT_PAINT.paint},light=F3_BOAT_PAINT.light;
 /* האנשים על הסירה: השחקן בהגה או הדייג בירכתיים (P34 + FISHX, כמו בשלבים 1 ו-2), והסקיפר של המועדון */
 const LOOK={};function lookOf(k){if(LOOK[k])return LOOK[k];try{if(k==='player'){const pl=p672Pl(),key=P672.k;if(LOOK._pk!==key){LOOK._pk=key;LOOK._pl=p672Fish(pl)}return LOOK._pl}return LOOK[k]=P34U.l('dock',k==='uri'?33:41,{})}catch(e){return null}}
 const RODOBJ={};function rodObj(id,heavyFight){const k=id+(heavyFight?'|f':'');if(RODOBJ[k])return RODOBJ[k];const r=RODS3[id],base=RODS[heavyFight?4:2];return RODOBJ[k]=Object.assign({},base,{len:r.len,blank:r.blank,tip:r.tip,dia:r.dia,name:r.name,power:r.line})}
 function personStand(c,p,look,h,t){if(!look||typeof P34==='undefined'){c.fillStyle='#2b3a48';c.beginPath();c.arc(p[0],p[1]-8,3,0,TAU);c.fill();return}P34.draw(c,p[0],p[1],look,{k:'stand'},h,(t*.2)%1,res())}
 function angler(c,b,p,o,t){const f=S.f,look=lookOf('player');if(!look||typeof P34==='undefined'||typeof FISHX==='undefined'){personStand(c,p,look,b.h,t);return}
  const side=f.side||1,sx=-Math.sin(b.h)*side,sy=Math.cos(b.h)*side,troll=f.cfg.weight==='w0';
  let wx,wy;if(troll){wx=b.x-Math.cos(b.h)*(b.L*.5+60);wy=b.y-Math.sin(b.h)*(b.L*.5+60)}else{const sw=Math.sin(t*.7)*3;wx=p[0]+sx*(b.B*.5+12)+Math.cos(b.h)*sw;wy=p[1]+sy*(b.B*.5+12)+Math.sin(b.h)*sw+(o.bob||0)*.3+b.fb*KZ}
  if(f.phase==='fight'&&f.line<9){const k=f.line/9;wx=lerp(p[0]+sx*(b.B*.5+4),wx,k);wy=lerp(p[1]+sy*(b.B*.5+4)+b.fb*KZ,wy,k)}
  const h=Math.atan2(wy-p[1],wx-p[0]),ph=f.phase,heavy=RODS3[f.cfg.rod].heavy;let fr=0,heavyFr=false;
  if(ph==='drop'){const u=(NOW()-f.t0)/1100;fr=u<.5?1:u<1?2:0}else if(ph==='wait')fr=0;else if(ph==='bite')fr=3;else if(ph==='fight'){fr=(S.auto?(f.T<.7):(S.hold||Input.down('KeyF')))?(Math.floor(t*2.6)%2?5:4):4;heavyFr=heavy}else if(ph==='land'){fr=6;heavyFr=heavy}else if(ph==='hold'){fr=7;heavyFr=heavy}else if(ph==='lost')fr=0;
  const rod=rodObj(f.cfg.rod,heavyFr),R=res(),N=night()>.5;
  P34.draw(c,p[0],p[1],look,{k:FISHX.kindOf(rod)},h,(fr+.5)/8,R);
  const line=(fr===7||fr===6)?null:[wx,wy],ti=FISHX.rodWorld(c,rod,p[0],p[1],h,fr,look,{res:R,line,bell:ph==='bite',t,night:N,slack:ph==='lost'?1.4:fr===0?.3:0,bend:ph==='fight'?cl(.3+f.T*.5,.3,.85):undefined});
  if(line){c.strokeStyle='rgba(255,255,255,'+(.25+.25*Math.sin(t*3))+')';c.lineWidth=.5;c.beginPath();c.ellipse(wx,wy,2.2+Math.sin(t*2)*.6,.9,0,0,TAU);c.stroke();
   if(ph==='fight'){c.fillStyle='rgba(255,255,255,'+(.35+f.run*.5).toFixed(2)+')';for(let k=0;k<3;k++){const a=t*6+k*2.1;c.beginPath();c.arc(wx+Math.cos(a)*3,wy+Math.sin(a)*1.2,.7+f.run,0,TAU);c.fill()}
    if(f.line<8){c.save();c.globalAlpha=cl(1-f.line/8,0,.85);FISHX.fishAt(c,f.row.id,f.row.lengthCm,wx,wy+.4,Math.atan2(p[1]-wy,p[0]-wx),P34.SCALE*.1,f.row.sizeIndex,2,t);c.restore()}}}
  const row=f.row||f.last;if(row&&fr===6&&ti&&ti.tip)FISHX.fishAt(c,row.id,row.lengthCm,ti.tip[0],ti.tip[1]+1.2,-Math.PI/2,P34.SCALE*.1,row.sizeIndex,3,t);
  if(row&&fr===7){let hand=[Math.cos(h)*.4,Math.sin(h)*.4,1];try{hand=P34.pose(look,{k:FISHX.kindOf(rod)},FISHX.dirOf(h),7).arms.find(a=>a.side>0).hand}catch(e){}const q=FISHX.P(p[0],p[1],hand);FISHX.fishAt(c,row.id,row.lengthCm,q[0]+.2,q[1]+.5,-Math.PI/2+.15,P34.SCALE*.1,row.sizeIndex,3,t)}}
 function peopleFor(b,t){const L=[];if(S.aboard===b.id){if(S.f&&S.f.phase!=='idle'){const [lx,ly]=aftLocal(b,S.f.side||1);L.push({lx,ly,draw:(p,o)=>angler(ctx,b,p,o,t)})}else{const [lx,ly]=helmLocal(b);L.push({lx,ly,z:b.helmZ,draw:p=>personStand(ctx,p,lookOf('player'),b.h,t)})}}
  else if(b.mode==='return'||b.mode==='moor'||b.mode==='yard'){const [lx,ly]=helmLocal(b);L.push({lx,ly,z:b.helmZ,draw:p=>personStand(ctx,p,lookOf('uri'),b.h,t)})}return L}
 function drawBoat(b,now){const t=now/1000,under=b.mode!=='moored';{const R=Math.max(90,b.L);if(!e3InView(b.x-R,b.y-R,2*R,2*R,30))return}PAINTER.fn(ctx,b,b.x,b.y,b.h,t,{u:b.u,trail:b.trail,wave:inBasin(b.x,b.y)?.15:seaNow().wave,night:night(),under,fishing:S.aboard===b.id&&S.f&&S.f.phase!=='idle',people:peopleFor(b,t)});
  if(b.mode==='moored'&&!b.owned&&!P().rental&&Camera.zoom>.9){try{s9Txt(ctx,'להשכרה · '+b.name,b.x,b.y-b.L*.62,6.5,'rgba(255,236,170,.95)')}catch(e){}}}
 /* נקודות הדיג: אדוות, דגים שקופצים, מצוף סימון, והציפורים מעל */
 function spotsWater(c,now){const t=now/1000;for(const s of SPOTS){if(!e3InView(s.x-80,s.y-60,160,120,30))continue;c.save();
   for(let k=0;k<4;k++){const u=((t*.35+k*.25)%1),r=8+u*46;c.strokeStyle='rgba(255,255,255,'+(.3*(1-u)).toFixed(3)+')';c.lineWidth=.9;c.beginPath();c.ellipse(s.x+Math.sin(k*2.3)*14,s.y+Math.cos(k*1.7)*9,r,r*.42,0,0,TAU);c.stroke()}
   const bo=Math.floor(t/2.6),bx=s.x+(hsh(bo+s.x)-.5)*70,by=s.y+(hsh(bo*1.3+s.y)-.5)*40,ba=(t%2.6)/2.6;if(ba<.45){c.fillStyle='rgba(255,255,255,'+(.6*(1-ba/.45)).toFixed(2)+')';for(let k=0;k<5;k++){const a=k*1.26+bo;c.beginPath();c.arc(bx+Math.cos(a)*(2+ba*9),by+Math.sin(a)*(1+ba*4)-ba*5,1.1,0,TAU);c.fill()}}
   for(let i=0;i<5;i++){const a=t*.5*(i%2?1:-1)+i*1.26,gx=s.x+Math.cos(a)*(30+i*9),gy=s.y+Math.sin(a)*(18+i*5);c.fillStyle='rgba(5,20,35,.18)';c.beginPath();c.ellipse(gx+4,gy+6,3,1.2,0,0,TAU);c.fill()}
   const mx=s.x+34,my=s.y-6+Math.sin(t*1.8)*.8;c.fillStyle='rgba(4,18,30,.25)';c.beginPath();c.ellipse(mx+2,my+2,3.4,1.6,0,0,TAU);c.fill();c.fillStyle='#f07a1e';c.beginPath();c.ellipse(mx,my,3,2,0,0,TAU);c.fill();c.fillStyle='#ffffff';c.fillRect(mx-2.4,my-1.2,4.8,.9);
   c.strokeStyle='#2b2f33';c.lineWidth=.7;c.beginPath();c.moveTo(mx,my-1);c.lineTo(mx,my-13);c.stroke();c.fillStyle='#ffd23a';c.beginPath();c.moveTo(mx,my-13);c.lineTo(mx+7+Math.sin(t*4)*1.5,my-11);c.lineTo(mx,my-8.5);c.fill();
   if(night()>.4){const A=(.6*night()).toFixed(2),on=(t%3)<.4;if(on)light(c,[mx,my-13],'rgba(255,220,90,A)',9,A)}
   if(Camera.zoom>.85)try{s9Txt(c,'נקודת דיג · '+s.name,s.x,s.y+30,6.5,'rgba(255,255,255,.92)')}catch(e){}
   c.restore()}}
 function spotsBirds(c,now){const t=now/1000,N=night()>.5;for(const s of SPOTS){if(!e3InView(s.x-80,s.y-90,160,120,30))continue;c.save();c.strokeStyle=N?'rgba(220,220,220,.55)':'rgba(40,40,40,.8)';c.lineWidth=1.1;c.lineCap='round';
   for(let i=0;i<5;i++){const a=t*.5*(i%2?1:-1)+i*1.26,x=s.x+Math.cos(a)*(30+i*9),y=s.y+Math.sin(a)*(18+i*5)-34-i*3,f=Math.sin(t*6+i)*3;c.beginPath();c.moveTo(x-6,y+f*.4);c.quadraticCurveTo(x-3,y-3+f*.3,x,y);c.quadraticCurveTo(x+3,y-3+f*.3,x+6,y+f*.4);c.stroke()}c.restore()}}
 /* הדייג הוותיק על הטיילת שליד האגן */
 function oldMan(c,now){const x=6546,y=2168;if(!e3InView(x-20,y-30,40,40,20))return;const t=now/1000;try{FISHX.tackleBox(c,x+6,y+3,res())}catch(e){}personStand(c,[x,y],lookOf('nissim'),Math.sin(t*.25)*.5,t);
  if(Camera.zoom>1.1)try{s9Txt(c,'נסים — הדייג הוותיק',x,y-24,6,'rgba(255,240,200,.95)')}catch(e){}}
 /* ======================= התפריט של שלב 3 (מסך מלא) ======================= */
 const CSS=`#f3Menu{position:fixed;z-index:61;inset:0;display:none;align-items:center;justify-content:center;background:rgba(2,7,11,.62);backdrop-filter:blur(5px);padding:12px}
#f3Menu.show{display:flex}#f3Panel{width:min(1180px,96vw);height:92vh;overflow:auto;background:linear-gradient(155deg,#142431,#081119);border:1px solid #ffffff2a;border-radius:22px;box-shadow:0 28px 90px #000d;padding:14px;direction:rtl;color:#eef7fb;overscroll-behavior:contain;font-family:Segoe UI,Arial,sans-serif}
#f3Panel h2{margin:0 0 4px;color:#ffe08a;font-size:20px}#f3Panel .sub{color:#9fb0bd;font-size:12px;margin-bottom:12px}#f3Panel .f3cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:10px}
#f3Panel .fishChoice canvas{width:100%;height:40px;border-radius:8px;background:#0a1a24;display:block}#f3Panel .fishOdd canvas{width:100%;height:64px;border-radius:8px;display:block;margin-bottom:5px}#f3Panel .f3low{display:inline-block;font-style:normal;font-size:10px;font-weight:600;color:#ffd27a;background:#ffd27a1f;border-radius:6px;padding:0 6px}
#f3Panel .fishOdd span{display:block}#f3Panel .f3act{display:flex;justify-content:flex-start;margin-top:10px}#f3Panel .f3act button{background:#ffffff14;color:#eef7fb;border:1px solid #ffffff30;border-radius:10px;padding:7px 16px;cursor:pointer;font:inherit}
#f3Hud{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:40;display:none;direction:rtl;background:#06202ee8;border:1px solid #ffffff2a;border-radius:14px;color:#e8f1f6;padding:8px 14px;font:13px Segoe UI,Arial,sans-serif;min-width:min(600px,92vw);box-shadow:0 10px 30px #0008}
#f3Hud.show{display:block}#f3Hud .l1{display:flex;gap:14px;flex-wrap:wrap;align-items:baseline}#f3Hud .l1 b{color:#ffe08a;font-size:15px}#f3Hud .k{color:#9fb6c4;font-size:11px;margin-top:3px}
#f3Hud .bar{height:11px;background:#0d2f43;border-radius:6px;overflow:hidden;margin-top:6px}#f3Hud .bar i{display:block;height:100%;transition:width .1s}
#f3Hud .hold{float:left;margin:2px 0 0 0;background:#f2c45a;color:#14202a;border:0;border-radius:10px;padding:6px 12px;font-weight:700;cursor:pointer;user-select:none}
.f3cb{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}.f3cb .bt{background:#0e3249;border:1px solid #ffffff22;border-radius:12px;padding:8px;color:#e8f1f6}
.f3cb canvas{width:100%;height:auto;border-radius:9px;background:#0b3550}.f3cb b{color:#ffe08a}.f3cb small{display:block;color:#a9c6d6}.f3cb ul{margin:6px 0;padding-inline-start:18px;font-size:12px;line-height:1.45}
.f3cb .pr{font-size:16px;font-weight:800;color:#fff}.f3cb .pr i{font-style:normal;font-size:11px;font-weight:400;color:#a9c6d6}.f3cb .st{font-size:12px;color:#9fe3b0;margin:4px 0}`;
 function ensureDom(){if(document.getElementById('f3Menu'))return;const st=document.createElement('style');st.id='f3Css';st.textContent=CSS;document.head.appendChild(st);
  const m=document.createElement('div');m.id='f3Menu';m.innerHTML='<div id="f3Panel"></div>';document.body.appendChild(m);const h=document.createElement('div');h.id='f3Hud';document.body.appendChild(h);
  m.addEventListener('click',e=>{const a=e.target.closest('[data-f3m]');if(!a)return;e.stopPropagation();const [k,v]=a.dataset.f3m.split('|');const c=S.cfg;if(!c)return;
   if(k==='close')closeMenu();else if(k==='go')startDrop();else{if(k==='rod')c.rod=v;else if(k==='bait')c.bait=v;else if(k==='weight')c.weight=v;else if(k==='tool')c.tool=v;else if(k==='bm')c.bottomMode=v==='1';renderMenu()}},true);
  m.addEventListener('input',e=>{if(e.target&&e.target.id==='f3Depth'&&S.cfg){S.cfg.depth=+e.target.value;S.cfg.bottomMode=false;renderMenu(true)}},true);
  const hold=v=>e=>{S.hold=v;e.preventDefault()};h.addEventListener('mousedown',e=>{if(e.target.closest('.hold'))hold(true)(e)});addEventListener('mouseup',()=>{S.hold=false});h.addEventListener('touchstart',e=>{if(e.target.closest('.hold'))hold(true)(e)},{passive:false});addEventListener('touchend',()=>{S.hold=false});
  addEventListener('keydown',e=>{if(e.code==='Escape'&&S.menu){e.stopPropagation();closeMenu()}},true)}
 function openMenu(){ensureDom();const b=boatById(S.aboard);if(!b)return;const bottom=depthAt(b.x,b.y),spot=nearSpot(b.x,b.y);if(!S.cfg||!b.rods.includes(S.cfg.rod))S.cfg=defaultCfg(b,spot,bottom);S.menu=true;renderMenu();document.getElementById('f3Menu').classList.add('show');return true}
 function closeMenu(){S.menu=false;const m=document.getElementById('f3Menu');if(m)m.classList.remove('show');try{focusGame()}catch(e){}}
 function rodCanvas(id){return '<canvas data-f3rod="'+id+'" width="150" height="34"></canvas>'}
 function renderMenu(onlyOdds){const m=document.getElementById('f3Menu'),b=boatById(S.aboard);if(!m||!b||!S.cfg)return;const pn=m.querySelector('#f3Panel')||m,c=S.cfg,W=seaNow(),ck=clockNow(),bottom=depthAt(b.x,b.y),spot=nearSpot(b.x,b.y),T=tod(ck.h),D=effDepth(c,bottom,W),O=odds(c,spot,bottom,W,ck.h,b),left=rentLeft(),cls=RODS3[c.rod].cls,so=SIZE_ODDS[cls],big=so[2]+so[3]+((BAITS3[c.bait].key==='live'||BAITS3[c.bait].key==='chunk')?8:0),wt=biteWait({cfg:c,spot,bottom,W});
  const oddsHtml=O.map(r=>{const q=r.q,mn=Math.round(q.base*FISH_SIZE_SCALE[0]*.88),mx=Math.round(q.base*FISH_SIZE_SCALE[3]*1.1),k0=q.k*Math.pow(mn/100,3),k1=q.k*Math.pow(mx/100,3),dr=(q.dn&&T==='night')?q.dn:q.d;
    return `<div class="fishOdd"><canvas data-f3fish="${q.id}" data-cm="${Math.round((mn+mx)/2)}"></canvas><b>${r.pct.toFixed(1)}%</b><span>${q.name}${r.pct<.5?' <em class="f3low">סיכוי נמוך מאוד</em>':r.pct<3?' <em class="f3low">סיכוי נמוך</em>':''}</span><span style="display:block">${mn}–${mx} ס״מ · ${kgTxt(k0)}–${kgTxt(k1)}</span><span style="display:block">עומק ${dr[0]}–${dr[1]} מ׳${q.bot?' · תחתית':''}${r.why?' · '+r.why:''}</span></div>`}).join('');
  if(onlyOdds){const o=pn.querySelector('#f3Odds');if(o){o.innerHTML=oddsHtml;paintFish(o)}const dv=pn.querySelector('#f3DepthV');if(dv)dv.textContent=D+' מ׳';return}
  const opt=(k,id,on,html,dis,x)=>`<button class="fishChoice ${x||''} ${on?'sel':''}" data-f3m="${k}|${id}" ${dis?'disabled':''}>${html}</button>`;
  const rods=Object.entries(RODS3).map(([id,r])=>opt('rod',id,c.rod===id,`<canvas data-f3rod="${id}" width="230" height="40"></canvas><span class="fr7"><b>${r.name}</b><small>${r.sub}</small><span class="nums7"><i>${r.len.toFixed(1)} מ׳</i><i>עד ${r.line} ק״ג</i><i>${r.cap} מ׳ חוט</i></span><em>${r.reel}</em>${b.rods.includes(id)?'':'<em class="no7">לא בסירה הזו</em>'}</span>`,!b.rods.includes(id),'fishRod7')).join('');
  const baits=Object.entries(BAITS3).map(([id,q])=>{const n=inv(id);return opt('bait',id,c.bait===id,`<b>${q.label}</b><small>${q.desc}</small><em>${q.reuse?(n?'בסירה · רב־פעמי':'אין בסירה'):'במלאי ×'+n}</em>`,n<=0)}).join('');
  const wts=Object.entries(WEIGHTS3).map(([id,q])=>opt('weight',id,c.weight===id,`<b>${q.label}</b><small>${q.desc}</small>`,!b.weights.includes(id))).join('');
  const tools=Object.entries(TOOLS3).map(([id,q])=>opt('tool',id,c.tool===id,`<b>${q.label}</b><small>${id==='net'?'לדגים עד 15 ק״ג':'לדגים גדולים — טונה ודג חרב'}</small>`,!b.tools.includes(id))).join('');
  const cond=[[bottom+' מ׳','עומק המים (מד העומק)'],[W.wave+' מ׳','גובה הגלים'],[W.wind+' קשר','רוח '+dirHe(W.dir)],[W.sky,'השמיים'],[W.temp+'°','המים'],[TOD_HE[T],'השעה '+ck.hhmm]].map(([v,l])=>`<div class="fishOdd"><b>${v}</b><span>${l}</span></div>`).join('');
  pn.innerHTML=`<h2>הכנת ציוד לדיג — הים העמוק (שלב 3)</h2><div class="sub">${spot?'נקודת דיג: '+spot.name+' · '+HAB_HE[spot.hab]:'מים פתוחים — אין כאן להקה מסומנת'} · הסירה "${b.name}"${P().rental?' · נותרו '+Math.max(0,Math.round(left))+' דק׳ להשכרה':''}. בחר חכה, פיתיון, משקולת ועומק. הסיכויים מתעדכנים לפי הציוד, הים והשעה.</div>
<div class="f3cols"><div class="pc"><h3>הים עכשיו</h3><div class="fishOdds" style="grid-template-columns:repeat(3,1fr)">${cond}</div><div class="fishQualityLine" style="display:block;line-height:1.5">${seaEffect(W)} ${T==='dawn'?'בשחר ובין הערביים הטונות והברקודות פעילות במיוחד.':T==='night'?'בלילה דג החרב עולה מהעומק, והמורנה יוצאת מהסלעים.':'ביום הלוקוס נוגס בשונית, ודג החרב נמצא עמוק מאוד.'}${spot?' '+spot.desc+'.':''}</div></div>
<div class="pc"><h3>1. בחר חכה וסליל</h3><div class="fishChoiceGrid" style="grid-template-columns:1fr">${rods}</div></div>
<div class="pc"><h3>2. בחר פיתיון</h3><div class="fishChoiceGrid">${baits}</div></div>
<div class="pc"><h3>3. משקולת ועומק</h3><div class="fishChoiceGrid">${wts}</div>${opt('bm','1',c.bottomMode,`<b>עד התחתית — ${bottom} מ׳</b><small>לדגי התחתית: לוקוס ומורנה</small>`)}<div class="fishQualityLine"><span>עומק הדיג</span><b id="f3DepthV">${D} מ׳</b></div><input id="f3Depth" type="range" min="2" max="${Math.max(3,bottom)}" step="1" value="${Math.min(c.depth,bottom)}" style="width:100%"><div class="fishQualityLine"><span>העומק בפועל — לפי המשקולת, הרוח והזרם</span><b>${WEIGHTS3[c.weight].label}</b></div></div>
<div class="pc"><h3>4. רשת וגאף</h3><div class="fishChoiceGrid">${tools}</div><div class="fishQualityLine" style="display:block">הדג עולה לסירה ברשת או בגאף. בלי הכלי הנכון — יותר דגים נופלים ליד הדופן.</div></div>
<div class="pc" style="grid-column:1/-1"><h3>5. סיכויים והתחלת הדיג — דגי הים מתוך 24 הסוגים</h3><div class="fishOdds" id="f3Odds">${oddsHtml}</div><div class="fishQualityLine"><span>סיכוי לדג גדול או שיא</span><b>${Math.min(60,big).toFixed(0)}%</b></div><div class="fishQualityLine"><span>זמן משוער עד נשיכה</span><b>${wt.sum<.05?'אין כאן נשיכות בציוד הזה':Math.round(wt.ms/1000)+' שנ׳'}</b></div>
<div class="fishQualityLine" style="display:block">F — מורידים את הפיתיון. נשיכה: F — מכים. במשיכה: מחזיקים F כדי לגלגל, ומשחררים כשהמתיחה באדום — אחרת החוט נקרע. ליד הסירה — רשת או גאף, והדייג מרים את הדג.</div><button class="primary fishStartInline" data-f3m="go|">להוריד את הפיתיון (F)</button></div></div>
<div class="f3act"><button data-f3m="close|">ביטול</button></div>`;
  requestAnimationFrame(()=>{try{renderFishThumbCanvases(pn);paintRods(pn);paintFish(pn)}catch(e){er('menuCv',e)}})}
 /* D‑567: כרטיסי הדגים — הדג בפרופורציה שלו (הקנבס בגודל של הכרטיס, בלי מתיחה), במרכז, בגודל לפי האורך היחסי, על מים רגועים ובצבעים מלאים */
 function paintFish(root){const L=[...root.querySelectorAll('canvas[data-f3fish]')];if(!L.length)return;const mx=Math.max(...L.map(c=>+c.dataset.cm||50)),dpr=Math.min(2,window.devicePixelRatio||1);
  L.forEach(cv=>{const W=Math.max(80,Math.round(cv.getBoundingClientRect().width||cv.clientWidth||170)),H=64,id=cv.dataset.f3fish,cm=+cv.dataset.cm||50;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
   const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#1f7096');gr.addColorStop(1,'#11455f');g.fillStyle=gr;g.fillRect(0,0,W,H);g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=1;for(let y=9;y<H;y+=11){g.beginPath();for(let x=0;x<=W;x+=8)g.lineTo(x,y+Math.sin(x*.06+y)*1.1);g.stroke()}
   try{const I=TurboCity.info(id,{scale:1,sz:2,variant:0}),fp=(I.fp&&I.fp[2]>0)?I.fp:[0,0,I.w,I.h],fr=.3+.6*Math.sqrt(cm/mx),sc=Math.min(W*fr/fp[2],(H-16)/fp[3]),J=TurboCity.info(id,{scale:sc,sz:2,variant:0}),f2=(J.fp&&J.fp[2]>0)?J.fp:[0,0,J.w,J.h],x=W/2-(f2[0]+f2[2]/2),y=H/2-3-(f2[1]+f2[3]/2);
    g.fillStyle='rgba(0,18,28,.28)';g.beginPath();g.ellipse(W/2,H/2-3+f2[3]*.55+3,f2[2]*.4,2.6,0,0,TAU);g.fill();TurboCity.draw(g,id,x,y,{mode:'runtime',scale:sc,sz:2,variant:0,time:0})}catch(e){er('fishCard',e)}
   g.fillStyle='rgba(223,247,255,.85)';g.font='600 10px Segoe UI,Arial';g.textAlign='left';g.fillText(cm+' ס״מ',5,H-5)})}
 function paintRods(root){root.querySelectorAll('canvas[data-f3rod]').forEach(cv=>{const r=rodObj(cv.dataset.f3rod,false),g=cv.getContext('2d'),W=cv.width,H=cv.height;g.clearRect(0,0,W,H);g.fillStyle='#0a2536';g.fillRect(0,0,W,H);try{FISHX.rodSide(g,r,W-6,H*.45,(W-14)/2.6,{min:.7})}catch(e){}g.fillStyle='#9fb0bd';g.font='600 9px Segoe UI,Arial';g.textAlign='left';g.fillText(r.len.toFixed(1)+' מ׳',3,H-3)})}
 /* ---- שורת הסירה בתחתית המסך ---- */
 function hud(){try{examHud()}catch(err){}const h=document.getElementById('f3Hud');if(!h)return;const b=boatById(S.aboard);if(!b||State.phoneOpen||S.menu){h.classList.remove('show');return}const t=NOW();if(t-S.hudT<160)return;S.hudT=t;
  const W=seaNow(),kn=(Math.abs(b.u)/10*1.944).toFixed(1),dep=depthAt(b.x,b.y),sp=nearSpot(b.x,b.y),f=S.f,left=rentLeft();let l2='';
  if(f&&f.phase!=='idle'){const ph={drop:'הפיתיון יורד — '+Math.round(f.depth)+' / '+f.target+' מ׳',wait:'ממתינים לנשיכה · '+Math.round(f.depth)+' מ׳',bite:'נשיכה! F — להכות',fight:'במשיכה · '+(f.row?f.row.name:'')+' · חוט בחוץ '+Math.round(f.line)+' מ׳',land:'הדג ליד הסירה — '+(TOOLS3[f.cfg.tool]||{}).label,hold:'נתפס '+(f.row?f.row.name+' · '+f.row.lengthCm+' ס״מ · '+kgTxt(f.row.weightKg):''),lost:'הדג ברח'}[f.phase]||'';
   l2=`<div class="l1"><b>${ph}</b></div>`+(f.phase==='fight'?`<button class="hold">החזק — גלגול (F)</button><div class="bar"><i style="width:${Math.round(cl(f.T,0,1)*100)}%;background:${f.T>.85?'#e2372b':f.T>.65?'#f2c230':'#3cb371'}"></i></div><div class="k">המתיחה של החוט · החזק F כדי לגלגל, ושחרר באדום</div>`:'<div class="k">F — להרים את החכה (והעוגן עולה)</div>')}
  else l2=b.anchor?`<div class="k">העוגן במים · F — התפריט של הדיג · W או S — מרימים את העוגן ושטים</div>`:`<div class="k">W ו-S — מצערת · A ו-D — הגה · רווח — עצירה · F — ${inBasin(b.x,b.y)?'(באגן לא דגים)':'התפריט של הדיג'} · E — ${b.owned?'קשירה במקום שלך במעגן':inBasin(b.x,b.y)?'קשירה במעגן '+b.be.n:'(יורדים רק במזח)'}</div>`;
  h.innerHTML=`<div class="l1"><b>"${b.name}"</b><span>${kn} קשר</span><span>עומק ${dep} מ׳</span><span>רוח ${W.wind} קשר · גלים ${W.wave} מ׳</span>${sp?'<span>נקודת דיג: '+sp.name+'</span>':''}${b.anchor?'<span style="color:#ffd27a">'+(b.anchor.st==='up'?'מרימים את העוגן':'העוגן במים')+'</span>':''}${P().rental?'<span>'+(left>=0?'נותרו '+Math.round(left)+' דק׳':'שעה נוספת')+'</span>':''}${b.owned&&HOOK.hud?HOOK.hud(b):''}${S.exam&&b.school?'<span>מבחן: שער '+Math.min(S.exam.next,EXAM.gates.length)+' / '+EXAM.gates.length+' · '+examClock()+'</span>':''}</div>`+l2;h.classList.add('show')}
 /* ======================= מסך המקום של מועדון השייט ======================= */
 const SHOP_BAITS=['sea-squid','sea-sardine','sea-live','sea-chunk','sea-jig','sea-plug'];
 function f3rHtml(){init();const p=P(),r=p.rental,W=seaNow(),ck=clockNow();let h='';let saleFirst='';
  const st=b=>b.mode==='moored'?(r&&r.boat===b.id?'שכורה לך — במעגן '+b.be.n:'במעגן '+b.be.n+' — פנויה'):S.aboard===b.id?'בים — איתך':'בדרך חזרה למעגן '+b.be.n+' עם אורי';
  h+=(typeof LIC570!=='undefined'?LIC570.clubCards():'')+pcard('השכרת סירת דיג — לים העמוק, עם סקיפר',`<div class="f3cb">${BOATS.filter(b=>!b.school&&!b.owned).map(b=>`<div class="bt"><canvas data-f3-boatcv="${b.id}" width="300" height="150"></canvas><b>"${b.name}" — ${b.type}</b><small>${b.len} מ׳ · ${b.engine} · עד ${b.speed} קשר · ${b.seats} אנשים</small>
<div class="pr">${money(b.price)} לשעה <i>הסקיפר של המועדון אחראי על הסירה — לדיג צריך רק רישיון דיג עמוק</i></div><ul>${b.gear.map(g=>'<li>'+g+'</li>').join('')}</ul><div class="st">${st(b)}</div>
<div class="phoneActions">${r?'':[1,2,4].map(hh=>`<button ${hh===2?'class="primary"':''} data-f3r="rent|${b.id}|${hh}" ${b.mode!=='moored'||!licenseOwned('LIC-12')?'disabled':''}>${hh===1?'שעה':hh===2?'שעתיים':'חצי יום — 4 שעות'} · ${money(b.price*hh+PERMIT)}</button>`).join('')}</div></div>`).join('')}</div>`+
   pnote('הסירה יוצאת מהמעגן שלה וחוזרת אליו. באגן — עד 5 קשר; היציאה לים דרך הפתח שליד הפנס הירוק. הזמן נספר בשעון של המשחק; כל שעה נוספת — במחיר של שעה. סירה שלא חזרה — אורי מהמועדון מחזיר אותה בשיט, בתוספת '+money(60)+'.'),'shop');
  if(r){const b=boatById(r.boat),left=rentLeft();h+=pcard('הסירה שלך',pkv([['הסירה','"'+b.name+'" · '+b.type],['המעגן',b.be.n+' · '+(b.be.pier==='PIER-1'?'המזח הראשון':'המזח השני')],['הזמן',left>=0?'נותרו '+Math.round(left)+' דקות':'עברו '+Math.round(-left)+' דקות מעבר לזמן'],['שולם',money(r.paid)]])+
    `<div class="phoneActions"><button class="primary" data-f3r="nav|${b.id}">ניווט לסירה</button>${r.boarded?'':'<button data-f3r="cancel|">לבטל את ההשכרה</button>'}</div>`,'shop')}
  h+=pcard('פיתיונות וציוד לים',`<div class="phoneActions" style="flex-wrap:wrap">${SHOP_BAITS.map(id=>{const q=BAITS3[id];return`<button data-f3r="buy|${id}">${q.label}${q.pack>1?' × '+q.pack:''} · ${money(q.price)} <small>(יש ${PlayerProfile.inventory[id]||0})</small></button>`}).join('')}</div>`+pnote('הפיתיונות של הסירה כלולים בהשכרה; מה שקונים כאן נשאר בתיק.'),'shop');
  const fx=ensureFishingSchema(),bag=(fx.inventory||[]).filter(q=>q.habitat==='sea'),tot=bag.reduce((n,q)=>n+fishSellValue(q),0);
  const saleCard=pcard('קניית דגים מהסירה',bag.length?`<div>${bag.slice().reverse().map(q=>`<div class="fishBagRow"><canvas class="fishThumb" data-fish-thumb="${q.id}" data-fish-size="${q.sizeIndex??1}"></canvas><div class="ftxt"><b>${q.name} · ${FISH_SIZE_HE[q.sizeIndex]||''}</b><small>${q.lengthCm} ס״מ · ${kgTxt(q.weightKg||0)} · ${(SPOT_ID[q.spot]||{}).name||'בים'} · עומק ${q.depthM||'?'} מ׳</small><span class="fishRecord">${fishRecordLabel(q.id)}</span></div><div class="fishBagActions"><div class="fval">${money(fishSellValue(q))}</div><button class="primary" data-f3r="sell|${q.catchId}">למכור</button></div></div>`).join('')}</div>
<div class="phoneActions"><button class="primary" data-f3r="sellall|">למכור את כל השלל · ${money(tot)}</button><button data-f3r="keep|">לשמור בקטלוג ובתיק</button></div>`:pnote('אין עדיין דגי ים בתיק. שוכרים סירה, יוצאים לנקודות הדיג וחוזרים — המועדון קונה את השלל.'),'shop');
  if(bag.length)h=saleCard+h;else h+=saleCard;
  h+=pcard('הקטלוג — דגי הים העמוק',`<div>${SEA.map(q=>{const rec=fx.records[q.id];return`<div class="fishBagRow"><canvas class="fishThumb" data-fish-thumb="${q.id}" data-fish-size="2"></canvas><div class="ftxt"><b>${q.name}</b><small>אורך בסיס ${q.base} ס״מ · ${kgTxt(q.k*Math.pow(q.base/100,3))} · עומק ${q.d[0]}–${q.d[1]} מ׳${q.dn?' (בלילה '+q.dn[0]+'–'+q.dn[1]+')':''}</small><span class="fishRecord">${rec?'שיא אישי: '+rec.lengthCm+' ס״מ'+(rec.weightKg?' · '+kgTxt(rec.weightKg):''):'טרם נתפס'}</span></div></div>`}).join('')}</div>`,'shop');
  const fc=[0,3,6].map(dh=>{const hh=(ck.h+dh)%24,dd=ck.day+Math.floor((ck.h+dh)/24),w=seaAt(dd,hh);return[dh?'בעוד '+dh+' שעות':'עכשיו',w.sky+' · רוח '+w.wind+' קשר '+dirHe(w.dir)+' · גלים '+w.wave+' מ׳']});
  h+=pcard('תחזית הים',pkv(fc)+pnote(seaEffect(W)),'shop');return h}
 function f3rAct(a,id,x){const p=P();if(a==='rent')rent(id,+x);else if(a==='exam')examStart();else if(a==='buylic'){try{LIC570.buy()}catch(e){}}else if(a==='cancel')cancelRental();else if(a==='nav'){try{setNavigationTarget('F3-BOARD-'+id,{silent:true});toast('הניווט — אל "'+boatById(id).name+'"')}catch(e){}}
  else if(a==='buy'){const q=BAITS3[id];if(PlayerProfile.money<q.price)return toast('אין מספיק כסף');PlayerProfile.money-=q.price;PlayerProfile.inventory[id]=(PlayerProfile.inventory[id]||0)+q.pack;try{recordTransaction('shop-purchase',-q.price,{item:id,shop:'F3-CLUB'})}catch(e){}toast('נקנה: '+q.label+(q.pack>1?' × '+q.pack:''))}
  else if(a==='sell'||a==='sellall'){const fx=ensureFishingSchema(),sold=[];for(let i=fx.inventory.length-1;i>=0;i--){const q=fx.inventory[i];if(q.habitat==='sea'&&(a==='sellall'||q.catchId===id))sold.push(...fx.inventory.splice(i,1))}if(!sold.length)return toast('אין דגים למכירה');
   const tot=sold.reduce((n,q)=>n+fishSellValue(q),0);PlayerProfile.money+=tot;fx.totalSold+=sold.length;fx.totalEarned+=tot;p.sold=(p.sold||0)+sold.length;p.earned=(p.earned||0)+tot;try{recordTransaction('fish-sale',tot,{count:sold.length,shop:'F3-CLUB',fish:sold.map(q=>q.id),catchIds:sold.map(q=>q.catchId)})}catch(e){}
   try{SaveManager.save('fish-sale',{backup:false,silent:true})}catch(e){}toast(sold.length===1?'נמכר '+sold[0].name+' · '+money(tot):'נמכרו '+sold.length+' דגים · '+money(tot))}
  else if(a==='keep'){toast('השלל נשמר בתיק — ובקטלוג נרשמו השיאים')}try{renderPhone()}catch(e){}}
 function f3rPaint(root){root.querySelectorAll('canvas[data-f3-boatcv]').forEach(cv=>{const b=boatById(cv.dataset.f3BoatCv||cv.dataset.f3Boatcv);if(!b)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height,gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#2f7fa8');gr.addColorStop(1,'#0d4566');g.fillStyle=gr;g.fillRect(0,0,W,H);
   g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=1;for(let i=0;i<9;i++){const y=12+i*16;g.beginPath();g.moveTo(10+(i*37)%40,y);g.quadraticCurveTo(W/2,y-4,W-10,y+2);g.stroke()}
   const sc=Math.min(W/(b.L*1.9),H/(b.L*1.05));g.save();g.translate(W/2,H*.6);g.scale(sc,sc);try{PAINTER.fn(g,b,0,0,-.42,0,{u:0,trail:[],wave:.3,night:0,thumb:true})}catch(e){er('thumb',e)}g.restore()});}
 /* ======================= הסצנות של הדף החי (הכול בתנועה אמיתית — לא מעבירים סירה ממקום למקום) ======================= */
 function ff(sec){const dt=1/30;for(let i=0;i<sec*30;i++){stepAll(dt);if(S.aboard)stepAboard(dt);const b=S.aboard&&boatById(S.aboard);if(b&&b.mode==='player'&&!b.legs.length&&!S.f)break}}
 function ensureRent(id){const p=P();if(p.rental&&p.rental.boat===id)return true;if(p.rental)return false;PlayerProfile.money=Math.max(PlayerProfile.money,5000);if(!licenseOwned('LIC-12')){PlayerProfile.licenses=PlayerProfile.licenses||{};PlayerProfile.licenses['LIC-12']={state:'owned',acquiredAt:isoNow(),demo:true}}return rent(id,4)}   /* הסצנות של הדף החי ושל הבדיקה — עם רישיון (בדמו) */
 function walkTo(x,y){try{if(PlayerProfile.mode!=='walk'&&typeof exitVehicle==='function')exitVehicle()}catch(e){}PlayerProfile.mode='walk';State.mapQa=false;PlayerPed.x=x;PlayerPed.y=y;Camera.x=x;Camera.y=y}
 function scene(n){init();ensureDom();if(n==='day'||n==='night'){try{c34Night(n==='night'?1:0);wtcInvalidate()}catch(e){}return n}try{setPhoneOpen(false)}catch(e){}closeMenu();const b=boatById('F3-RB-B');S.auto=false;
  if(n==='exam'){const sb=BOATS.find(q=>q.school);if(S.aboard||P().rental||sb.mode!=='moored'){ff(200);if(S.aboard||P().rental)return 'קודם מחזירים את הסירה'}if(licenseOwned('LIC-10'))delete PlayerProfile.licenses['LIC-10'];PlayerProfile.money=Math.max(PlayerProfile.money,500);
   examStart();walkTo(sb.be.board[0],sb.be.board[1]);board(sb);const G=EXAM.gates;S.exam.demo=1;setTimeout(()=>{const c=document.getElementById('f3ExamCard');if(c)c.style.display='none'},3500);sb.mode='auto';sb.legs=legsOut(sb).concat(G.map(g=>go((g.x0+g.x1)/2,g.y+30,sb.maxV*.6,{tol:12})));Camera.zoom=1.3;return 'exam'}   /* הדף החי: המדריך מראה את המסלול — אותו מבחן, בטייס */
  try{const c=document.getElementById('f3ExamCard');if(c&&n!=='examInfo')c.style.display='none'}catch(e){}
  if(S.exam&&S.exam.demo&&n!=='exam'){examFail('ההדגמה של המבחן הופסקה');ff(300)}   /* הדף החי: כפתור אחר באמצע ההדגמה — המדריך מחזיר את סירת המבחן */
  if(n==='examInfo'){walkTo(6380,2072);State.mapQa=true;Camera.x=6880;Camera.y=2300;Camera.zoom=.9;examCard('info');return 'examInfo'}
  if(n==='dock'){const a=boatById('F3-RB-A');if(S.aboard&&S.aboard!==a.id)ff(300);if(!S.aboard){if(a.mode!=='moored')ff(200);ensureRent(a.id);walkTo(a.be.board[0],a.be.board[1]);board(a)}a.mode='player';a.u=0;a.x=a.be.cx+3;a.y=a.be.cy+14;a.h=ang(a.be.h+Math.PI+.35);Camera.zoom=2.8;
   setTimeout(()=>{try{tryLeave()}catch(e){}},900);return 'dock'}   /* הדף החי: הסירה בתוך המעגן, החרטום החוצה ועקום — E: נצמדת בלי סיבוב */
  if(n==='bump'){const a=boatById('F3-RB-A');if(S.aboard&&S.aboard!==a.id){ff(300)}if(!S.aboard){if(a.mode!=='moored')ff(200);ensureRent(a.id);walkTo(a.be.board[0],a.be.board[1]);board(a)}a.mode='player';a.u=0;Camera.zoom=2.6;
   Input.held.add('KeyW');setTimeout(()=>{Input.held.delete('KeyW');toast(a.hitN?'הסירה נעצרה במזח — לא עוברת דרכו ('+(a.lastHit||'מזח')+')':'הסירה עצרה')},2600);return 'bump'}   /* הדף החי: סירה מול מזח — נעצרת */
  if(n==='club'){if(S.aboard)return 'על הסירה';walkTo(6380,2072);Camera.zoom=1.6;openPoiPhone('business','F3-CLUB');return 'club'}
  if(n==='berth'){if(S.aboard)return 'על הסירה';if(b.mode!=='moored'){ff(120)}ensureRent(b.id);walkTo(b.be.board[0],b.be.board[1]+6);Camera.zoom=2.3;return 'berth'}
  if(n==='out'){if(!S.aboard){scene('berth');board(b)}const s=SPOT_ID['F3-SPOT-2'];b.mode='auto';b.legs=legsOut(b,[s.x-40,s.y]);S.demo='out';Camera.zoom=1.5;return 'out'}
  if(n==='spot'||n==='hook'||n==='menu'){if(!S.aboard)scene('out');const s=SPOT_ID[n==='hook'?'F3-SPOT-4':'F3-SPOT-1'];if(S.aboard){S.f=null;b.mode='auto';b.legs=inBasin(b.x,b.y)?legsOut(b,[s.x-40,s.y+10]):[go(s.x-40,s.y+10,b.maxV*.6,{tol:14})]}ff(240);b.mode='player';b.legs=[];b.u=0;
   if(n==='menu'){openMenu();return 'menu'}if(n==='hook'){S.cfg=defaultCfg(b,s,depthAt(b.x,b.y));S.cfg.rod='SR-DEEP';S.cfg.bait='sea-live';S.cfg.tool='gaff';S.cfg.bottomMode=false;S.cfg.depth=60;startDrop();const f=S.f;f.depth=f.target;f.phase='bite';f.q=SEA_ID['FS-SE-06'];f.row=makeRow(f.q,2,f);f.biteT=NOW();strike();S.auto=true;return 'hook'}
   Camera.zoom=1.7;return 'spot'}
  if(n==='return'){if(S.aboard){S.f=null;b.mode='moor';b.legs=legsHome(b);ff(400)}const fx=ensureFishingSchema();if(!fx.inventory.some(q=>q.habitat==='sea')){const f={spot:SPOT_ID['F3-SPOT-4'],cfg:{bait:'sea-live',rod:'SR-DEEP'},depth:60};const row=makeRow(SEA_ID['FS-SE-06'],2,f);row.boat='F3-RB-B';fx.inventory.push(row)}
   walkTo(6380,2072);Camera.zoom=1.6;openPoiPhone('business','F3-CLUB');return 'return'}
  if(n==='day'||n==='night'){try{c34Night(n==='night'?1:0);wtcInvalidate()}catch(e){}return n}return 'לא ידוע'}
 /* D‑587 · הבדיקה: יציאה (E) מכל מעגן של המועדון, מכמה מקומות בתוך המעגן ומכל הכיוונים (כל 15°) — הסיבוב הכי גדול בעגינה, והסיבוב המצטבר */
 function dockAudit(){init();const rows=[];let worst=0,worstSum=0,bad=0;for(const b of BOATS){const r=b.be.rect,offs=[[0,0],[-4,-12],[4,12],[3,-20],[-3,20]];
   for(const [ox,oy] of offs)for(let k=0;k<24;k++){const c=Object.assign(Object.create(Object.getPrototypeOf(b)),b,{x:b.be.cx+ox,y:b.be.cy+oy,h:ang(b.be.h+k*Math.PI/12),u:0,r:0,vl:0,trail:[],mode:'moor',moorH:null});
    if(!inBerth(c))continue;c.legs=legsDock(c);let prev=c.h,sum=0,mx=0;const h0=c.h;for(let n=0;n<30*10&&c.legs.length;n++){autopilot(c,1/30);const d=ang(c.h-prev);sum+=Math.abs(d);mx=Math.max(mx,Math.abs(ang(c.h-h0)));prev=c.h}
    const deg=mx*180/Math.PI,sdeg=sum*180/Math.PI;worst=Math.max(worst,deg);worstSum=Math.max(worstSum,sdeg);if(deg>90.5||sdeg>90.5||c.legs.length||Math.hypot(c.x-b.be.cx,c.y-b.be.cy)>.5)bad++;rows.push(deg)}}
  return{ok:!bad,cases:rows.length,bad,maxTurnDeg:+worst.toFixed(1),maxSumDeg:+worstSum.toFixed(1)}}
 /* D‑586 · הבדיקה: 0 חפיפות — כל הסירות שבמעגנים מול המזחים ומול האחרות, וכל הדרכים של הטייס (יציאה מכל מעגן לים וחזרה מהים ומהאגן), צעד אחרי צעד */
 function overlapAudit(){init();const out={moored:[],pairs:[],paths:[]},D=F34_DECKS.map(rectP);
  const all=[...F34_BOATS.filter(o=>!o.fish).map(o=>({id:o.id,P:obb(o.x,o.y,o.h,o.len*.96,o.len*(BEAMR[o.asset]||.33)*.92)})),...(F34_FISH?[{id:F34_FISH.id,P:obb(F34_FISH.x,F34_FISH.y,F34_FISH.h,F34_FISH.len*.96,F34_FISH.len*.33*.92)}]:[]),
   ...BOATS.map(b=>({id:b.id,P:obb(b.be.cx,b.be.cy,b.be.h,b.L*.97,b.B*.92)}))];
  for(const a of all)D.forEach((d,i)=>{if(sat(a.P,d))out.moored.push(a.id+'×deck'+i)});
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(sat(all[i].P,all[j].P))out.pairs.push(all[i].id+'×'+all[j].id);
  for(const b of BOATS){const runs=[['out',{x:b.be.cx,y:b.be.cy,h:b.be.h},c=>legsOut(c,[SPOTS[1].x,SPOTS[1].y])],['home-sea',{x:SPOTS[3].x,y:SPOTS[3].y,h:0},c=>legsHome(c)],...(b.owned?(HOOK.runs?HOOK.runs(b):[]):[['home-basin',{x:6900,y:2244,h:Math.PI},c=>legsHome(c)]])];
   for(const [nm,st,mk] of runs){const c=Object.assign(Object.create(Object.getPrototypeOf(b)),b,st,{u:0,r:0,vl:0,trail:[],mode:'return',legs:[]});c.legs=mk(c);let n=0,hits=0,first=null;
    for(;n<30*500&&c.legs.length;n++){const L0=c.legs[0];autopilot(c,1/30);if(c.legs.length&&c.legs[0]===L0&&L0.k==='go'||L0.k==='pivot'){}const hh=(Math.hypot(c.x-b.be.cx,c.y-b.be.cy)<3)?null:hullHit(c,c.x,c.y,c.h);if(hh&&hh!=='החוף'){hits++;if(!first)first=hh+'@'+Math.round(c.x)+','+Math.round(c.y)}}
    out.paths.push({boat:b.id,run:nm,steps:n,done:!c.legs.length,hits,first})}}
  const bad=out.paths.filter(r=>r.hits||!r.done);return{ok:!out.moored.length&&!out.pairs.length&&!bad.length,mooredHits:out.moored,pairHits:out.pairs,paths:out.paths,lanes:BOATS.map(b=>({id:b.id,berth:b.be.n,lane:laneY(b)}))}}
 /* ======================= הבדיקה ======================= */
 function audit(){init();const issues=[],chk=(ok,w)=>{if(!ok)issues.push(w)};
  for(const b of BOATS){chk(w3IsSea(b.be.cx,b.be.cy),b.id+':berth-not-sea');chk(!F34_BOATS.some(o=>Math.hypot(o.x-b.be.cx,o.y-b.be.cy)<20),b.id+':berth-taken');chk(!f34CollisionAt(b.be.board[0],b.be.board[1],3),b.id+':board-not-deck');
   for(const L of[legsOut(Object.assign({},b,{x:b.be.cx,y:b.be.cy}),[SPOTS[1].x,SPOTS[1].y]),legsHome(Object.assign({},b,{x:SPOTS[3].x,y:SPOTS[3].y})),legsHome(Object.assign({},b,{x:SPOTS[4].x,y:SPOTS[4].y}))]){let px=b.be.cx,py=b.be.cy;const pts=L.filter(l=>l.k==='go');if(pts[0]&&pts[0].x!==b.be.cx)px=pts[0].x,py=pts[0].y;
    for(const l of pts){for(let i=1;i<=20;i++){const x=lerp(px,l.x,i/20),y=lerp(py,l.y,i/20);if(!w3IsSea(x,y)){issues.push(b.id+':path-land@'+Math.round(x)+','+Math.round(y));break}}px=l.x;py=l.y}}}
  for(const s of SPOTS){chk(w3IsSea(s.x,s.y),s.id+':not-sea');chk(!(s.x>BTHZ[0]-40&&s.x<BTHZ[2]+40&&s.y>BTHZ[1]-40&&s.y<BTHZ[3]+40),s.id+':swim');chk(!(s.x>6560&&s.x<7010&&s.y>3400),s.id+':ship-lane');chk(!inBasin(s.x,s.y),s.id+':basin');chk(!!navPoiRegistry()[s.id],s.id+':no-nav')}
  chk(SEA.length===7&&SEA.every(q=>!!TurboCity.get(q.id)),'species');chk(SEA.every(q=>[...LAKE_FISH,...COAST_FISH].every(x=>x.id!==q.id)||COAST_FISH.some(x=>x.id===q.id&&x.base===q.base&&x.value===q.value)),'species-table');
  let cont=null;try{const b=BOATS[0],sv={x:b.x,y:b.y,h:b.h,mode:b.mode,legs:b.legs.slice(),trail:b.trail};let mx=0;const t0={x:b.x,y:b.y};b.mode='return';b.x=7300;b.y=3300;b.legs=legsHome(b);let lx=b.x,ly=b.y,n=0;for(;n<30*400&&b.mode!=='moored';n++){autopilot(b,1/30);mx=Math.max(mx,Math.hypot(b.x-lx,b.y-ly));lx=b.x;ly=b.y}
   cont={steps:n,arrived:b.mode==='moored',maxStepPx:+mx.toFixed(2),limitPx:+(b.maxV/30*1.2).toFixed(2),atBerth:Math.round(Math.hypot(b.x-b.be.cx,b.y-b.be.cy))};chk(cont.arrived&&cont.maxStepPx<=cont.limitPx&&cont.atBerth<=3,'return-continuity');Object.assign(b,sv);b.trail=sv.trail}catch(e){issues.push('cont:'+String(e&&e.message||e))}
  let story=null;try{story=S9STORY.qa('F3-ST-FISH3');chk(story.ok,'story')}catch(e){issues.push('story:'+e)}
  let club=null;try{const h=f3rHtml();club={rent:(h.match(/data-f3r="rent\|/g)||[]).length,cards:(h.match(/pcard|class="pc/g)||[]).length,len:h.length};chk(club.rent>=6||!!P().rental,'club-rent')}catch(e){issues.push('club:'+e)}
  return{ok:!issues.length,issues:issues.slice(0,20),boats:BOATS.map(b=>({id:b.id,name:b.name,berth:b.be.n,mode:b.mode,x:Math.round(b.x),y:Math.round(b.y)})),spots:SPOTS.map(s=>({id:s.id,depth:depthAt(s.x,s.y)})),species:SEA.map(q=>q.name),cont,story,club,err:ERR.e,errs:ERR.n}}
 /* ======================= הסיפור — "הדייג הוותיק מהמרינה" (D‑512) ======================= */
 try{S9STORY.add('F3-ST-FISH3',{zone:'F3',name:'הדייג הוותיק מהמרינה',reward:600,badge:'דייג ים עמוק',start:'F3-CLUB',hours:[5,9.5],who:'נסים אלמליח',chars:{'f3-nissim':['נסים אלמליח','#2b6f8f'],'f3-uri':['אורי מהמועדון','#1d4f91']},
  intro:['f3-nissim','בוקר טוב! אני נסים, הדייג הכי ותיק במרינה. רוצה ללמוד לדוג בים העמוק? בוא למועדון השייט.'],
  steps:[
   {poi:'F3-CLUB',who:'נסים אלמליח',title:'הסיפורים של נסים',text:'נסים יושב במרפסת המועדון: "פעם הוצאתי מהשונית לוקוס של עשרים קילו. תשכור סירה — ואני אסמן לך את המקום."',btn:'יצאתי לסירה',wait:()=>!!P().rental,waitText:'קודם שוכרים סירה — בכרטיס "השכרת סירת דיג" שבמסך הזה.',msg:['f3-nissim','סימנתי לך את השונית הסלעית. צא דרך הפתח שליד הפנס הירוק — ובאגן לאט.']},
   {poi:'F3-SPOT-1',who:'נסים אלמליח',title:'השונית הסלעית',drive:[6905,3215,80],text:'שטים לשונית הסלעית — הציפורים שמעליה מראות את המקום.',btn:null,msg:['f3-nissim','יפה! עכשיו F: קלמרי או ג׳יג, משקולת 300 גרם, עד התחתית — 24 מטר.']},
   {poi:'F3-SPOT-1',who:'נסים אלמליח',title:'הדג של השונית',text:'דגים בשונית עד שעולה דג — לוקוס, מורנה או לברק. מחזיקים F כדי לגלגל, ומשחררים כשהחוט נמתח.',btn:null,msg:['f3-nissim','זה דג! עכשיו תחזיר את הסירה למעגן, ותביא לי לראות.']},
   {poi:'F3-CLUB',who:'נסים אלמליח',title:'נסים במרפסת',text:'קושרים את הסירה במעגן ומביאים את הדג לנסים. "ככה מתחיל דייג אמיתי," הוא אומר.',btn:'להראות לנסים את השלל',wait:()=>!P().rental&&!S.aboard,waitText:'נסים מחכה שהסירה תהיה קשורה במעגן שלה.',msg:['f3-nissim','מחר בבוקר — המים הכחולים. שם הטונות. אני כבר מחכה.']}]})}catch(e){er('story',e)}
 return{HOOK,anchorDrop,anchorUp,anchorDraw,anchorOf:b=>b&&b.anchor,hullPush,hullPushX,mtv,calmAt,physics,take,go,pivot,obb,sat,rectP,seaLine,clockNow,inBasin,autopilot,legsDock,inBerth,placePed,save,clearFishState,stepAshore,GAP:{IN:GAP_IN,OUT:GAP_OUT,FAIR_X,FAIR_S,LANES},dockAudit,examMapSvg,examCard,examRoute,examText,overlapAudit,hullHit,examStart,examRun,examRec,EXAM,rateSim,TUNE,leave:()=>{const b=boatById(S.aboard);if(b)leaveBoat(b,'away')},setPainter:fn=>{PAINTER.fn=typeof fn==='function'?fn:F3_BOAT_PAINT.paint},PAINTER,BOATS,SPOTS,SEA,RODS3,BAITS3,WEIGHTS3,TOOLS3,S,P,init,stepAll,stepAboard,rent,board,tryLeave,seaAction,openMenu,closeMenu,renderMenu,hud,f3rHtml,f3rAct,f3rPaint,drawBoat,spotsWater,spotsBirds,oldMan,audit,scene,ff,depthAt,seaNow,odds,legsHome,legsOut,ERR,boatById,nearSpot,ensureDom}})();
window.__TC_FISH3=FISH3;
/* ---- החיבורים למשחק ---- */
{const F=FISH3;
 for(const [id,q] of Object.entries(F.BAITS3)){if(!SHOP_CATALOG[id])SHOP_CATALOG[id]={name:q.label,price:q.price,store:'marina',once:!!q.reuse,desc:q.desc};BAIT_LABELS[id]=q.label}
 /* הדגים של הים בציור של FISHX (טונה ודג חרב אינם בטבלאות האגם והחוף): אותו חשבון של קנה המידה */
 {const fa0=FISHX.fishAt,FZ=[.6,.85,1,1.35];FISHX.fishAt=function(g,id,cm,mx,my,a,ppc,si,v,t){const sp=F.SEA.find(q=>q.id===id);if(!sp||COAST_FISH.some(q=>q.id===id))return fa0.apply(this,arguments);
  try{if(!TurboCity.get(id))return;const sz=si==null?2:si,scale=ppc*cm/(sp.base*FZ[sz]),I=TurboCity.info(id,{scale}),c=I.an.find(q=>q[0]==='Center')||['C',I.w/2,I.h/2];g.save();g.translate(mx,my);g.rotate(a);TurboCity.draw(g,id,-cm*ppc/2-c[1],-c[2],{mode:'runtime',scale,v:v==null?3:v,sz,time:t||0});g.restore()}catch(e){}}}
 try{PLACE_ID['F3-CLUB']=()=>({name:'מועדון השייט של המרינה',kind:'מרינה · השכרת סירות דיג · ציוד ימי · קניית דגים',slogan:'יוצאים לדוג בים העמוק — סירה, ציוד ופיתיון במקום אחד',c1:'#0f4c6e',c2:'#f2c45a',logo:placeMono('מועדון השייט','#0f4c6e','#f2c45a')})}catch(e){}
 const pS=simStep;simStep=function(dt){const r=pS.apply(this,arguments);F.stepAll(dt);return r};
 const pU=updatePed;updatePed=function(dt){try{F.init();if(F.S.aboard){if(Math.hypot(PlayerPed.x-F.S.pedX,PlayerPed.y-F.S.pedY)<=40){F.stepAboard(dt);return}}}catch(e){F.ERR.e=F.ERR.e||'ped '+e}return pU.apply(this,arguments)};
 const pD=drawPlayerPed;drawPlayerPed=function(now){try{F.ensureDom();for(const b of F.BOATS)if(b.id===F.S.aboard||Camera.zoom<=.3)F.drawBoat(b,now);F.hud()}catch(e){F.ERR.e=F.ERR.e||'draw '+String(e&&e.stack||e).slice(0,200)}if(F.S.aboard)return;return pD.apply(this,arguments)};
 S9_HOOKS.live.push((c,now,N)=>{F.init();F.spotsWater(c,now);for(const b of F.BOATS)if(b.id!==F.S.aboard)F.drawBoat(b,now);F.oldMan(c,now)});
 S9_HOOKS.live.push((c,now,N)=>{for(const b of F.BOATS)if(b.anchor)try{F.anchorDraw(c,b,now)}catch(e){F.ERR.e=F.ERR.e||'anchor '+e}});   /* 10.11: השרשרת, החבל והמצוף של העוגן — מתחת לסירה שהשחקן עליה */
 S9_HOOKS.over.push((c,now,N)=>F.spotsBirds(c,now));
 const pI=interactNearbyPoi;interactNearbyPoi=function(){try{F.init();if(F.S.aboard&&Math.hypot(PlayerPed.x-F.S.pedX,PlayerPed.y-F.S.pedY)<=40)return F.seaAction();if(PlayerProfile.mode==='walk'&&!(typeof G77_FF!=='undefined'&&G77_FF.open)){for(const b of F.BOATS){if(b.mode==='moored'&&Math.hypot(PlayerPed.x-b.be.board[0],PlayerPed.y-b.be.board[1])<34)return F.board(b)}}}catch(e){F.ERR.e=F.ERR.e||'F '+e}return pI.apply(this,arguments)};
 const pT=toggleVehicle;toggleVehicle=function(){try{F.init();if(F.S.aboard&&Math.hypot(PlayerPed.x-F.S.pedX,PlayerPed.y-F.S.pedY)<=40)return F.tryLeave();if(PlayerProfile.mode==='walk'){for(const b of F.BOATS){if(b.mode==='moored'&&Math.hypot(PlayerPed.x-b.be.board[0],PlayerPed.y-b.be.board[1])<34)return F.board(b)}}}catch(e){F.ERR.e=F.ERR.e||'E '+e}return pT.apply(this,arguments)};
 const pB=phoneBusinessBase;phoneBusinessBase=function(){const id=State.interactionId;if(id==='F3-CLUB'){let h='';try{h=F.f3rHtml()}catch(e){F.ERR.e=F.ERR.e||'club '+e}return h+pB.apply(this,arguments)}return pB.apply(this,arguments)};
 const pR=renderPhone;renderPhone=function(){const r=pR.apply(this,arguments);try{if(State.interactionId==='F3-CLUB'&&State.phoneOpen){const body=$('phoneBody');if(body)requestAnimationFrame(()=>{try{F.f3rPaint(body);renderFishThumbCanvases(body)}catch(e){}})}}catch(e){}return r};
 const pN=navPoiRegistry;navPoiRegistry=function(){const o=pN.apply(this,arguments);for(const s of F.SPOTS)if(!o[s.id])o[s.id]={id:s.id,label:'נקודת דיג — '+s.name,short:s.name,x:s.x,y:s.y,chunk:s.zone,app:'business',mode:'walk'};
  for(const b of F.BOATS){const k='F3-BOARD-'+b.id;if(!o[k])o[k]={id:k,label:'הסירה "'+b.name+'" — מעגן '+b.be.n,short:b.name,x:b.be.board[0],y:b.be.board[1],chunk:'F3',app:'business',mode:'walk'}}return o};
 const pH=hudGoalText;hudGoalText=function(){try{if(F.S.aboard){const b=F.boatById(F.S.aboard);return'בים · "'+b.name+'" · F — דיג · E — קשירה במזח'}if(PlayerProfile.mode==='walk')for(const b of F.BOATS)if(b.mode==='moored'&&Math.hypot(PlayerPed.x-b.be.board[0],PlayerPed.y-b.be.board[1])<34)return b.owned?'F · לעלות לסירה שלך "'+b.name+'"':F.P().rental&&F.P().rental.boat===b.id?'F · לעלות לסירה "'+b.name+'"':'הסירה "'+b.name+'" — להשכרה במועדון השייט'}catch(e){}return pH.apply(this,arguments)};
 document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-f3r]');if(!a)return;e.stopPropagation();const [k,id,x]=a.dataset.f3r.split('|');F.f3rAct(k,id,x)},true);
 try{TC_LIVE.zones.F3&&(TC_LIVE.zones.F3.fish3=1)}catch(e){}}

/* ==== D‑551 · דיג החוף (שלב 2) אחרי S9: עמדות על שובר הגלים של המרינה (F3), בטיילת קיר הים ובמרפסת התצפית LK-F5 (F5) ====================
   אותו חלון הכנה, אותו דייג ב-3/4, אותן חכות, פיתיונות ודגי חוף כמו ב-B6 (habitat 'coastal', אזור סלעים). */
var S9_COAST_SPOTS=[
 {id:'F3-FISH-1',label:'שובר הגלים של המרינה · עמדה 1',x:6800,y:2584,water:{x:6800,y:2662}},
 {id:'F3-FISH-2',label:'שובר הגלים של המרינה · עמדה 2',x:6872,y:2584,water:{x:6880,y:2662}},
 {id:'F5-FISH-1',label:'טיילת קיר הים',x:6226,y:3700,water:{x:6310,y:3712}},
 {id:'F5-FISH-2',label:'מרפסת התצפית LK-F5 · עמדה 1',x:6292,y:4012,water:{x:6362,y:4000}},
 {id:'F5-FISH-3',label:'מרפסת התצפית LK-F5 · עמדה 2',x:6292,y:4048,water:{x:6362,y:4062}}].map(q=>({...q,habitat:'coastal',zone:'rock',dir:4,s9:true}));
{const pNB=nearbyB2FishingSpot;nearbyB2FishingSpot=function(maxDist=68){const r=pNB.apply(this,arguments);if(r||PlayerProfile.mode!=='walk')return r;const ch=currentChunkId(PlayerPed.x,PlayerPed.y);if(!['F3','F4','F5'].includes(ch))return null;
  let best=null;for(const s of S9_COAST_SPOTS){const d=Math.hypot(PlayerPed.x-s.x,PlayerPed.y-s.y);if(d<=Math.min(maxDist,28)&&(!best||d<best.d))best={...s,d}}return best};
 const pAF=allFishingSpots;allFishingSpots=function(){return[...pAF.apply(this,arguments),...S9_COAST_SPOTS]};
 const pFS=fishingSpotById;fishingSpotById=function(id){return pFS.apply(this,arguments)||S9_COAST_SPOTS.find(s=>s.id===id)||null};
 const pI2=interactNearbyPoi;interactNearbyPoi=function(){try{if(PlayerProfile.mode==='walk'&&!(window.__TC_FISH3&&window.__TC_FISH3.S.aboard&&Math.hypot(PlayerPed.x-window.__TC_FISH3.S.pedX,PlayerPed.y-window.__TC_FISH3.S.pedY)<=40)){const ss=State.fishingSession;if(ss&&ss.busy&&S9_COAST_SPOTS.some(q=>q.id===ss.spot))return fishingActionAtSpot(fishingSpotById(ss.spot));
   const sp=nearbyB2FishingSpot(40);if(sp&&sp.s9)return fishingActionAtSpot(sp)}}catch(e){}return pI2.apply(this,arguments)};
 const pN2=navPoiRegistry;navPoiRegistry=function(){const o=pN2.apply(this,arguments);for(const s of S9_COAST_SPOTS)if(!o[s.id])o[s.id]={id:s.id,label:'דיג מהחוף — '+s.label,short:s.label,x:s.x,y:s.y,chunk:currentChunkId(s.x,s.y),app:'business',mode:'walk'};return o};
 /* הסימון של העמדות — כמו ב-B6 */
 S9_HOOKS.live.push((c,now,N)=>{if(WTC_LP===1)return;const near=nearbyB2FishingSpot(78),ss=State.fishingSession,act=ss&&ss.busy?ss.spot:null;for(const s of S9_COAST_SPOTS){if(!e3InView(s.x-20,s.y-30,40,50,20))continue;const active=act===s.id,hot=near&&near.id===s.id,bite=active&&['bite','reel'].includes(ss.phase);if(active&&!bite)continue;
   c.fillStyle=bite?'#ffcf45':hot?'#ffe08a':'#55bce7';c.beginPath();c.arc(s.x,s.y,active?13:hot?11:7,0,Math.PI*2);c.fill();c.strokeStyle='#07131b';c.lineWidth=1.5;c.stroke();c.fillStyle='#07131b';c.font='700 9px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(bite?'!':'F',s.x,s.y+.5);
   try{Targets.add({id:s.id,label:s.label,category:'fishing',x:s.x,y:s.y,shape:'circle',r:14})}catch(e){}if(hot&&!active)try{s9Txt(c,'F · '+s.label,s.x,s.y-24,8,'#ffe08a')}catch(e){}}});
 const pH2=hudGoalText;hudGoalText=function(){try{const sp=nearbyB2FishingSpot(40);if(sp&&sp.s9)return 'F · דיג מהחוף — '+sp.label}catch(e){}return pH2.apply(this,arguments)};
 window.__TC_S9_COAST_SPOTS=S9_COAST_SPOTS}
/* D‑567: הגלגלת מעל תפריט שנגלל (הדיג העמוק, הדיג בחוף והדיג באגם) מגלגלת את התפריט — לא את הזום של העולם */
window.addEventListener('wheel',e=>{const t=e.target;if(!t||!t.closest)return;const host=t.closest('#f3Menu,#fishingSetupPanel');if(!host)return;let el=t;
 while(el&&el!==host.parentElement){const cs=getComputedStyle(el);if(/(auto|scroll)/.test(cs.overflowY)&&el.scrollHeight>el.clientHeight+1)break;el=el.parentElement}
 if(!el||el===host.parentElement)el=host;el.scrollTop+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?el.clientHeight:1);e.preventDefault();e.stopImmediatePropagation()},{capture:true,passive:false});
/* D‑590 / D‑591: חכה "תקועה" — מצב דיג פעיל (State.fishingSession.busy) כשהשחקן כבר לא בעמדה: בלי עמדה, רחוק ממנה, ברכב או על סירה. אז המצב מתנקה,
   כדי שהשחקן לא יישאר "בדיג" על היבשה (זה מה שהחזיר את הציור הישן עם החכה הכתומה). נבדק פעם בשנייה. */
setInterval(()=>{try{const s=State.fishingSession;if(!s)return;const nowP=performance.now(),fut=[s.castEndsAt,s.biteDueAt,s.escapeAt,s.reelStartedAt,s.biteAt,s.lastAt].some(v=>Number.isFinite(v)&&v>nowP+60000);
 if(fut){State.fishingSession={busy:false,last:null,lastAt:0,hooked:null};try{SaveManager.log('fishing','stale_clock_cleared',{})}catch(e){}return}   /* זמנים מ-performance.now() של משחק קודם — מאפסים */
 if(!s.busy)return;const sp=fishingSpotById(s.spot),far=!sp||PlayerProfile.mode!=='walk'||(window.__TC_FISH3&&__TC_FISH3.S&&__TC_FISH3.S.aboard)||Math.hypot(PlayerPed.x-sp.x,PlayerPed.y-sp.y)>90;
 if(far){State.fishingSession={busy:false,last:null,lastAt:0,hooked:null};try{SaveManager.log('fishing','stale_session_cleared',{spot:s.spot||null})}catch(e){}}}catch(e){}},1000);

