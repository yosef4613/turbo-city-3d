/* ===== src/ui/logo.js — הלוגו החי (העתק של quarry/ui/logo.js, בלי שינוי בקוד; נטען בעצלתיים — import() — כדי שיישב בקובץ משלו) =====
   המקור (קריאה בלבד): 009b_opening_logo.js — מ-TCNV64_A עד לפני window.TCLOGO (בלי מסך הפתיחה של המשחק הישן). מועתק כמו שהוא; השינויים:
   ES module (TCLOGO_Z מיובא מ-logo_data.js, בלי window), והפתיחה של הנתונים עצלה (ready() — בפעם הראשונה שמבקשים).
   הלוגו: 1536×1024 יחידות; כל שכבה מצוירת פעם אחת לקנבס שמור, והתנועה — האנימציות של המקור (העיר נושמת, המטוסים, האונייה, הקטר,
   שלוש המכוניות, המאווררים, הברק על TURBO ועל CITY, שובלי המהירות והניצוצות). אין תמונות ואין קבצים מבחוץ.
   השימוש: const M = mountLogo(el, {fps: () => 30, dpr: 1.5});  …  M.stop();   או: await logoReady(); const R = makeLogo(k); R.draw(ctx, t).
   tcNv64(s) — '^' + base64 באלף־בית בלי תנועות ('~' + hex) → base64 רגיל; לכל נתון מקודד ב-tools/nv_encode.py. ===== */
import { TCLOGO_Z } from './logo_data.js';
export const TCNV64_A='bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+';
export function tcNv64(s){if(typeof s!=='string')return s;var c0=s.charCodeAt(0),i;
 if(c0===126){var H=tcNv64.H;if(!H){H=tcNv64.H=new Int8Array(128);for(i=0;i<16;i++)H['0123456789abcdef'.charCodeAt(i)]=i}   /* '~' + hex (the released build, release_strip.js) → base64 */
  var m=(s.length-1)>>1,u=new Uint8Array(m);for(i=0;i<m;i++)u[i]=H[s.charCodeAt(1+2*i)]<<4|H[s.charCodeAt(2+2*i)];var q=[];for(i=0;i<m;i+=8192)q.push(String.fromCharCode.apply(null,u.subarray(i,i+8192)));return btoa(q.join(''))}
 if(c0!==94)return s;var T=tcNv64.T;if(!T){T=tcNv64.T=new Array(128);var B='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';for(i=0;i<64;i++)T[TCNV64_A.charCodeAt(i)]=B.charAt(i)}
 var n=s.length-1,o=new Array(n);for(i=0;i<n;i++)o[i]=T[s.charCodeAt(i+1)];var r=o.join('');return r+(r.length%4?'===='.slice(r.length%4):'')}
 let D=null;const W=1536,HH=1024;let ERR=null;
 /* the data (009a) is deflate-raw in base64: opened once, in the browser (DecompressionStream), before the first drawing */
 let READY=null;const ready=()=>READY||(READY=new Promise(function(res){try{if(D)return res(D);var z=TCLOGO_Z;if(!z||typeof DecompressionStream!=='function'||typeof Response!=='function'){ERR='no-data';return res(null)}
  var bin=atob(tcNv64(z)),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text().then(function(t){D=JSON.parse(t);res(D)},function(e){ERR=String(e&&e.message||e);res(null)})}catch(e){ERR=String(e&&e.message||e);res(null)}}));
 var ORDER=['skyline','smallPlane','jet','shipFar','ship','tracks','train','front','red','blue','orange'];
 function ez(x){var a=0,b=1;for(var i=0;i<18;i++){var m=(a+b)/2,bx=3*m*(1-m)*(1-m)*.42+3*m*m*(1-m)*.58+m*m*m;if(bx<x)a=m;else b=m}var u=(a+b)/2;return 3*u*u*(1-u)+u*u*u}   /* cubic-bezier(.42,0,.58,1) */
 function ph(t,dur,dl,mode){t-=dl||0;if(t<0)return mode==='ar'?1:0;var n=Math.floor(t/dur),f=t/dur-n,rev=(mode==='a'&&n%2===1)||(mode==='ar'&&n%2===0);return ez(rev?1-f:f)}
 function lerp(a,b,u){return a+(b-a)*u}
 /* the decoder: one path = colour index + points (m — a new sub-path, c — a curve, z — close, else a line), small numbers in one symbol, '!' — two */
 function paint(g,L,AL){var N=AL.length,H=Math.floor(N/2),ix={},i;for(i=0;i<N;i++)ix[AL.charAt(i)]=i;
  for(var p=0;p<L.d.length;p++){var s=L.d[p],j=0,px=0,py=0;var num=function(){var c=s.charAt(j++);if(c==='!'){var v=ix[s.charAt(j)]*N+ix[s.charAt(j+1)];j+=2;return v-Math.floor(N*N/2)}return ix[c]-H};
   g.fillStyle='#'+L.p[num()];g.beginPath();
   while(j<s.length){var c=s.charAt(j);if(c==='m'){j++;px+=num();py+=num();g.moveTo(px,py)}else if(c==='c'){j++;var ax=px+num(),ay=py+num(),bx=px+num(),by=py+num(),ex=px+num(),ey=py+num();g.bezierCurveTo(ax,ay,bx,by,ex,ey);px=ex;py=ey}else if(c==='z'){j++;g.closePath()}else{px+=num();py+=num();g.lineTo(px,py)}}
   g.fill()}}
 function cv(w,h){if(typeof document==='undefined')return new OffscreenCanvas(Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h)));   /* in a Worker (logo_worker.js) */
  var c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
 /* the small original vectors */
 var CLIP_T="M271 586l3 3 14 0 5 -3 2 0 3 3 14 0 3 -2 5 2 45 0 1 -1 12 1 2 -2 3 2 3 0 21 -16 17 16 19 -20 11 -7 -1 -1 3 -3 24 -11 15 -4 26 -4 71 -6 0 -4 -21 -1 -12 -5 -6 -6 7 -6 1 1 2 -1 11 5 22 0 88 -12 21 -12 16 -16 8 9 -5 7 -12 12 -15 8 0 13 12 0 29 -4 7 6 2 -5 5 -2 88 -8 9 -2 32 -2 49 -6 6 3 2 -4 22 -1 41 -5 20 50 3 1 17 -17 -1 -2 30 -30 1 2 14 -14 32 -2 47 -6 13 0 4 -2 0 -9 -35 2 -14 -3 -11 -6 -10 -10 -5 -12 -1 -21 2 -5 2 0 3 3 0 10 8 16 9 8 12 5 7 1 22 -1 28 -4 15 0 2 -2 4 0 15 -5 12 -6 10 -7 14 -16 7 -14 11 -37 11 -49 6 -3 0 -10 -8 -15 -12 -10 -18 -6 -19 -1 -21 2 -27 5 -22 6 -13 6 -8 5 -17 18 -12 23 -8 -2 -1 -15 -4 -8 -10 -9 -13 -5 -24 -1 -105 12 9 14 0 5 -10 27 -9 1 -1 -1 0 -15 -5 -12 -8 -7 -15 -6 -21 -1 -86 11 -9 0 -1 -4 -4 -1 -26 3 -2 -6 -3 -2 1 -49 -14 -5 -14 -2 -19 0 -36 7 -10 3 -2 2 -2 0 -2 -3 -4 2 -1 -5 -8 -2 -11 4 1 3 -3 4 -4 -2 0 2 -3 1 2 3 -2 2 -3 -1 -5 7 -4 1 -8 -1 -12 1 -2 -2 -4 1 -4 -6 -4 2 -10 -10 -7 -3 -2 3 -4 0 -4 5 -6 2 0 4 -6 5 0 3 -2 2 -5 0 -1 -1 1 -3 -4 0 -1 -3 -5 -1 -1 -7 -4 0 -14 -7 -4 0 -1 8 1 22 -9 2 2 4 -3 2 1 1 -1 2 -7 0 3 3 -3 4 -36 4 1 5 -3 2 -63 7 -31 59 -7 18 -5 2 -1 6 -4 7 0 4 -3 3 10 -1 6 1 2 -2 4 2 3 -3 17 -1 7 -2 12 0 1 -1 2 1 5 -2 21 -1 6 5 -2 7 -14 29 -24 57 -10 6 -23 7 -5 3 -25 9 -23 12 -5 1 -24 14 -2 0 -5 5 -9 5z";
 var CLIP_C="M352 633l34 -10 5 0 1 2 2 0 5 4 18 -31 9 -12 13 -13 4 4 0 3 -14 15 -10 15 -16 29 -5 13 -10 19 -5 15 0 7 -2 2 0 12 2 6 3 5 6 -2 17 -1 4 3 29 0 32 3 2 -2 9 0 4 1 11 8 3 0 16 15 4 -2 33 -5 11 -3 18 -3 1 1 81 -13 8 0 4 4 51 -4 4 -8 1 1 11 -13 43 -7 8 0 6 -2 8 0 1 2 2 0 6 -17 2 -2 10 0 2 4 24 1 11 -3 12 -1 21 -5 21 -3 1 3 -4 9 -1 6 3 0 6 6 5 1 -2 9 3 -1 8 -8 3 2 0 3 2 1 3 -3 6 0 17 -5 11 -1 19 -5 6 0 2 3 -1 -8 11 -29 13 -42 106 -101 0 -2 4 -4 0 -7 -4 0 -1 -8 -4 0 -1 -2 -37 4 -12 0 -1 -7 -10 -10 -7 5 -11 5 -13 3 -123 12 -3 -1 -4 2 -62 6 -1 -2 3 -6 0 -6 -15 -27 -26 0 -1 1 -3 -1 -13 34 6 10 -3 3 -10 0 -40 6 -11 0 -6 2 -1 -2 2 -2 3 -12 6 -14 -1 -3 -9 0 -7 10 -12 12 -24 12 -44 7 -53 6 -14 0 -6 -1 -12 -5 -9 -9 -4 -7 -2 -9 0 -10 9 -28 -23 0 -28 65 -20 6 -28 12 -19 11 -25 17 -33 26 -2 0 -3 4 -7 -1z";
 var RIG=[['M266 276V251M266 256L258 259M266 257L276 253','#edf9fc',3],['M319 260L319 228M309 249L323 243L333 251M310 237L326 231M319 226L315 218M319 228L324 217','#ecf9ff',3.2],['M302 253H341M310 248H331','#829cb3',3],['M369 282L370 257M363 262L377 262','#f1f9ff',2.5],['M207 285Q291 262 389 282M221 323Q287 309 383 323','#eaf8ff',2.1,.8]];
 var RIGC=[[266,248,7.5,'#a9cce0','#f7ffff',2],[318,222,5.2,'#e8fcff','#6e97b5',2],[370,252,7.5,'#b2cfdf','#fff',1.7]];
 var SPK=[[680,166,10,0],[1047,492,8,.65],[420,542,10,1.25],[892,825,7,2.1]];
 var P2=typeof Path2D==='function';
 function make(k){if(!D||!D.L)return null;var AL=D.al,R={k:k,L:{},ok:false,ms:0},t0=performance.now();
  try{for(var n in D.L){var L=D.L[n],b=L.b,c=cv(b[2]*k,b[3]*k),g=c.getContext('2d');g.scale(k,k);paint(g,L,AL);R.L[n]={c:c,b:b}}
   /* the road: its two fades (the original masks), then road + TURBO + CITY in one picture */
   var rd=R.L.road;if(rd){var g2=rd.c.getContext('2d'),b2=rd.b;g2.setTransform(k,0,0,k,-b2[0]*k,-b2[1]*k);g2.globalCompositeOperation='destination-in';
    var gh=g2.createLinearGradient(85,0,1395,0);gh.addColorStop(0,'rgba(0,0,0,0)');gh.addColorStop(.07,'#000');gh.addColorStop(.91,'#000');gh.addColorStop(1,'rgba(0,0,0,0)');g2.fillStyle=gh;g2.fillRect(80,660,1320,380);
    var gv=g2.createLinearGradient(0,670,0,1020);gv.addColorStop(0,'rgba(0,0,0,0)');gv.addColorStop(.09,'#000');gv.addColorStop(.83,'#000');gv.addColorStop(1,'rgba(0,0,0,0)');g2.fillStyle=gv;g2.fillRect(80,660,1320,380)}
   var parts=['road','turbo','city'].map(function(q){return R.L[q]}).filter(Boolean);if(parts.length){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;parts.forEach(function(q){x0=Math.min(x0,q.b[0]);y0=Math.min(y0,q.b[1]);x1=Math.max(x1,q.b[0]+q.b[2]);y1=Math.max(y1,q.b[1]+q.b[3])});
    var fc=cv((x1-x0)*k,(y1-y0)*k),fg=fc.getContext('2d');parts.forEach(function(q){fg.drawImage(q.c,(q.b[0]-x0)*k,(q.b[1]-y0)*k)});R.L.front={c:fc,b:[x0,y0,x1-x0,y1-y0]};parts.forEach(function(q){q.c.width=q.c.height=0});delete R.L.road;delete R.L.turbo;delete R.L.city}
   /* the skyline "breathes" (brightness .91 → 1.07): two pictures, crossfaded */
   var sk=R.L.skyline;if(sk){var a=cv(sk.c.width,sk.c.height),b3=cv(sk.c.width,sk.c.height);var ga=a.getContext('2d'),gb=b3.getContext('2d');if('filter' in ga){ga.filter='brightness(.91)';gb.filter='brightness(1.07)'}ga.drawImage(sk.c,0,0);gb.drawImage(sk.c,0,0);sk.c.width=sk.c.height=0;sk.c=a;sk.c2=b3}
   if(P2){R.ct=new Path2D(CLIP_T);R.cc=new Path2D(CLIP_C);R.rig=RIG.map(function(q){return[new Path2D(q[0]),q[1],q[2],q[3]]})}
   R.ok=true}catch(e){R.err=String(e&&e.message||e)}R.ms=Math.round(performance.now()-t0);
  R.draw=function(g,t){draw(R,g,t)};R.free=function(){for(var n in R.L){var q=R.L[n];q.c.width=q.c.height=0;if(q.c2)q.c2.width=q.c2.height=0}R.L={};R.ok=false};return R}
 function img(R,g,n,dx,dy){var q=R.L[n];if(!q)return;g.drawImage(q.c,q.b[0]+(dx||0),q.b[1]+(dy||0),q.b[2],q.b[3])}
 function moved(R,g,n,ox,oy,tx,ty,rot,extra){var q=R.L[n];if(!q&&!extra)return;g.save();g.translate(ox+tx,oy+ty);if(rot)g.rotate(rot*Math.PI/180);g.translate(-ox,-oy);if(q)g.drawImage(q.c,q.b[0],q.b[1],q.b[2],q.b[3]);if(extra)extra(g);g.restore()}
 function fan(g,x,y,q,w,ang){g.save();g.translate(x,y);g.rotate(ang);g.globalAlpha*=.13;g.strokeStyle='#d1e8f4';g.lineWidth=w;g.beginPath();for(var i=0;i<8;i++){var a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a),P=function(v){return[v[0]*c-v[1]*s,v[0]*s+v[1]*c]},A=P(q[0]),B=P(q[1]),C=P(q[2]);g.moveTo(A[0],A[1]);g.quadraticCurveTo(B[0],B[1],C[0],C[1])}g.stroke();g.restore()}
 function draw(R,g,t){if(!R.ok)return;g.save();
  /* the halos (blue and gold) */
  var hb=[[780,385,680,415,[[0,'rgba(31,133,204,.19)'],[.5,'rgba(25,61,121,.1)'],[1,'rgba(2,12,28,0)']]],[1220,414,320,310,[[0,'rgba(245,157,44,.16)'],[.4,'rgba(197,107,25,.08)'],[1,'rgba(170,93,26,0)']]]];
  for(var i=0;i<2;i++){var h=hb[i];g.save();g.translate(h[0],h[1]);g.scale(1,h[3]/h[2]);var gr=g.createRadialGradient(0,0,0,0,0,h[2]);h[4].forEach(function(s){gr.addColorStop(s[0],s[1])});g.fillStyle=gr;g.beginPath();g.arc(0,0,h[2],0,7);g.fill();g.restore()}
  /* the speed trails behind (routeGlow: .3→.8, width 3→5) */
  var tr=[['M340 672 C210 657 219 585 348 506',[340,672,210,657,219,585,348,506],'#12dafa',4,'a'],['M1300 361 C1468 426 1434 501 1277 544',[1300,361,1468,426,1434,501,1277,544],'#ff970c',4.8,'ar']];
  g.lineCap='round';for(i=0;i<2;i++){var q=tr[i],u=ph(t,q[3],0,q[4]),p=q[1];g.globalAlpha=lerp(.3,.8,u);g.strokeStyle=q[2];g.lineWidth=lerp(3,5,u);g.beginPath();g.moveTo(p[0],p[1]);g.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7]);g.stroke()}g.globalAlpha=1;
  /* the skyline breathes */
  var sk=R.L.skyline;if(sk){var ub=ph(t,6.5,0,'a');g.drawImage(sk.c,sk.b[0],sk.b[1],sk.b[2],sk.b[3]);if(sk.c2&&ub>0){g.globalAlpha=ub;g.drawImage(sk.c2,sk.b[0],sk.b[1],sk.b[2],sk.b[3]);g.globalAlpha=1}}
  var u=ph(t,7,0,'a');moved(R,g,'smallPlane',484,166,lerp(-7,10,u),lerp(4,-8,u),lerp(-.6,.7,u));
  u=ph(t,10,0,'a');var fa=t*2*Math.PI/3.5;moved(R,g,'jet',1126,145,lerp(-6,13,u),lerp(4,-7,u),lerp(-.3,.35,u),function(gg){fan(gg,1120,154,[[0,-5],[-4,-17],[2,-29]],2,fa);fan(gg,1381,193,[[0,-4],[-3,-13],[2,-26]],1.8,fa)});
  u=ph(t,7.5,0,'ar');moved(R,g,'shipFar',0,0,lerp(0,2,u),lerp(2,-4,u),lerp(-.22,.3,u));
  u=ph(t,5.5,0,'a');moved(R,g,'ship',248,430,lerp(0,2,u),lerp(2,-4,u),lerp(-.22,.3,u),R.rig?function(gg){gg.lineCap='round';gg.lineJoin='round';R.rig.forEach(function(q){gg.globalAlpha=q[3]||1;gg.strokeStyle=q[1];gg.lineWidth=q[2];gg.stroke(q[0])});gg.globalAlpha=1;RIGC.forEach(function(c){gg.beginPath();gg.arc(c[0],c[1],c[2],0,7);gg.fillStyle=c[3];gg.fill();gg.strokeStyle=c[4];gg.lineWidth=c[5];gg.stroke()})}:null);
  img(R,g,'tracks');
  u=ph(t,5.4,0,'a');moved(R,g,'train',1300,600,lerp(-3,7,u),lerp(-1,1,u),0);
  img(R,g,'front');
  /* the sheen over TURBO and CITY (0–11% before, 38–100% after; screen) */
  if(R.ct){var sh=[[R.ct,0,100,230,520,400,.18],[R.cc,1.9,80,440,470,370,.22]];for(i=0;i<2;i++){var s=sh[i],tt=t-s[1];if(tt<0)continue;var f=(tt%8)/8,x;if(f<=.11)x=-1250;else if(f>=.38)x=1650;else x=lerp(-1250,1650,ez((f-.11)/.27));
    g.save();g.clip(s[0]);g.globalCompositeOperation='screen';g.globalAlpha=s[6];g.translate(x,0);var gx=g.createLinearGradient(s[2],s[3],s[2]+s[4],s[3]+s[5]);gx.addColorStop(0,'rgba(255,255,255,0)');gx.addColorStop(.34,'rgba(255,255,255,0)');gx.addColorStop(.48,'rgba(255,255,255,.7)');gx.addColorStop(.55,'rgba(194,250,255,.19)');gx.addColorStop(.75,'rgba(255,255,255,0)');gx.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gx;g.fillRect(s[2],s[3],s[4],s[5]);g.restore()}}
  u=ph(t,6,0,'a');moved(R,g,'red',0,0,lerp(-5,10,u),lerp(-2,2,u),0);
  u=ph(t,5.2,0,'a');moved(R,g,'blue',0,0,lerp(-4,9,u),lerp(-1,1,u),0);
  u=ph(t,6.8,0,'a');moved(R,g,'orange',0,0,lerp(-3,11,u),lerp(-2,3,u),0);
  /* the sparks (twinkle 3 s) */
  g.fillStyle='#fffceb';g.strokeStyle='#fff2bb';g.lineWidth=.6;for(i=0;i<4;i++){var sp=SPK[i],w=ph(t,3,sp[3],'a'),r=sp[2];g.save();g.globalAlpha=.8*lerp(.35,1,w);g.translate(sp[0],sp[1]);var sc=lerp(.7,1.24,w);g.scale(sc,sc);
   g.beginPath();g.moveTo(0,-r);g.quadraticCurveTo(2,-2,r,0);g.quadraticCurveTo(2,2,0,r);g.quadraticCurveTo(-2,2,-r,0);g.quadraticCurveTo(-2,-2,0,-r);g.fill();g.stroke();g.restore()}
  g.restore()}
 /* a canvas in an element: the size of the element, its own loop, a frame cap; stop() frees everything */
 function mount(el,o){o=o||{};var c=document.createElement('canvas');c.className='tcLogoCv';c.setAttribute('role','img');c.setAttribute('aria-label','טורבו סיטי');c.style.cssText='display:block;width:100%;height:auto;aspect-ratio:1536/1024';el.appendChild(c);
  var M={c:c,R:null,k:0,raf:0,last:0,t0:performance.now(),frames:0,paused:false,stopped:false};
  function size(){var w=el.clientWidth||600,dpr=Math.min(o.dpr||1.5,(typeof devicePixelRatio!=="undefined"?devicePixelRatio:1)||1),k=w*dpr/W;k=Math.round(k*20)/20;if(Math.abs(k-M.k)>.04||!M.R){if(M.R)M.R.free();M.R=make(k);M.k=k;c.width=Math.ceil(W*k);c.height=Math.ceil(HH*k)}}
  function tick(now){if(M.stopped)return;M.raf=requestAnimationFrame(tick);var fps=o.fps?o.fps():30;if(M.paused||!fps)return;if(now-M.last<1000/fps-3)return;M.last=now;frame((now-M.t0)/1000)}
  function frame(t){if(!D)return;if(!M.R)size();var g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);g.setTransform(M.k,0,0,M.k,0,0);M.R.draw(g,t);M.frames++}
  ready().then(function(){if(M.stopped)return;size();frame((performance.now()-M.t0)/1000);M.raf=requestAnimationFrame(tick)});
  var ro=null;try{ro=new ResizeObserver(function(){if(!M.stopped&&D){size();frame((performance.now()-M.t0)/1000)}});ro.observe(el)}catch(e){}
  M.stop=function(){M.stopped=true;cancelAnimationFrame(M.raf);try{ro&&ro.disconnect()}catch(e){}if(M.R)M.R.free();M.R=null;c.width=c.height=0;try{c.remove()}catch(e){}};
  M.setPaused=function(b){M.paused=!!b};M.redraw=function(){frame((performance.now()-M.t0)/1000)};return M}
export const LOGO_W = W, LOGO_H = HH;
export { make as makeLogo, mount as mountLogo, draw as drawLogo };
export const logoReady = () => ready();
export const logoState = () => ({ ok: !!(D && D.L), err: ERR });
