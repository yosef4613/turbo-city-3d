var e=`// ---- העונות (r8-seasons) ----
if (tcSea.z > 0.02 && camLeaf < 70.0 && fKind != 22.0 && fKind != 27.0) {
  // סתיו: עלים על המדרכה ולאורך אבן השפה. בכביש — רק בשוליים; הרכבים מפזרים את השאר
  float ed2 = roadW > 0.5 ? min(vFac.y, roadW - vFac.y) : 9.0;
  float dens = tcSea.z * (roadW > 0.5 ? 0.75 * (1.0 - smoothstep(0.2, 1.7, ed2)) : isRoad ? 0.05 : walk > 0.5 ? 0.17 + 0.35 * (1.0 - smoothstep(0.3, 1.4, vFac.y)) : 0.18) * smoothstep(0.30, 0.62, g1.a + 0.12);
  if (dens > 0.01) {
    float fwL = fwidth(wp.x) + fwidth(wp.y), acc = 0.0; vec3 lc = vec3(0.0);
    for (int k = 0; k < 2; k++) {
      vec2 lp = wp * (k == 0 ? 3.1 : 4.3) + float(k) * 7.7, id = floor(lp), q = fract(lp) - 0.5;
      float h = h21(id), an = h * 40.0; q -= (vec2(fract(h * 17.3), fract(h * 31.7)) - 0.5) * 0.4;
      q = mat2(cos(an), sin(an), -sin(an), cos(an)) * q;
      float on = step(fract(h * 71.3), dens), m = on * (1.0 - smoothstep(0.75, 1.0 + fwL * 3.0, length(q * vec2(3.4, 6.2) + vec2(0.0, q.x * q.x * 9.0))));
      vec3 c1 = h < 0.34 ? vec3(0.62, 0.33, 0.04) : h < 0.67 ? vec3(0.50, 0.17, 0.03) : vec3(0.34, 0.13, 0.05);
      lc = mix(lc, c1 * (0.8 + 0.5 * q.x + 0.25), m); acc = max(acc, m);
    }
    base = mix(mix(base, lc, acc * 0.95), mix(base, vec3(0.42, 0.20, 0.05), dens * 0.22), smoothstep(0.12, 0.5, fwL));
    rough = mix(rough, 0.85, acc); puddle *= 1.0 - acc;
  }
}
if (fKind == 23.0) base *= tcVegG * (0.62 + 0.5 * g1.a + 0.26 * g0.a);
if (tcSnow.z > 0.004) {
  float sk = tcSnowK(vWPos);
  if (sk > 0.01) {
    float n = g1.a * 0.55 + g0.a * 0.45, w = 1.0;
    if (roadW > 0.5) { float ed3 = min(vFac.y, roadW - vFac.y); w = max(1.0 - smoothstep(0.25, 1.9, ed3 + (g1.r - 0.5) * 1.4), 0.30 * (1.0 - smoothstep(0.1, 0.7, abs(vFac.y - roadW * 0.5)))); } // הכביש מפונה: שלג בשוליים ופס דק באמצע
    else if (isRoad) w = 0.22;
    else if (fKind == 29.0) w = ex < 0.5 ? 0.12 : 0.8;
    else if (fKind == 22.0) w = 0.55;
    else if (walk > 0.5) w = 0.78;
    float sn = smoothstep(0.26, 0.52, sk * w + (n - 0.5) * 0.45);
    base = mix(base, TC_SNOW * (0.86 + 0.22 * g0.g), sn * 0.96);
    base *= 1.0 - 0.22 * (1.0 - sn) * sk * (isRoad ? 1.0 : 0.4);   // סביב השלג — אספלט רטוב
    rough = mix(rough, 0.9, sn); gWet *= 1.0 - sn; puddle *= 1.0 - sn;
  }
}
`,t=`// שלג על גגות, מרפסות וכרכובים (r8-seasons): רק מה שפונה למעלה, ולא בתוך מבנים
if (tcSnow.z > 0.004 && fKind != 19.0 && fKind != 12.0 && vPar.z < 60.0) {
  float snK = tcSnowK(vWPos);
  if (snK > 0.01) {
    float snY = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz).y;
    if (fKind > 29.5 && fKind < 32.5 && vPar.z > 8.0) snY = 0.0;
    float sn = smoothstep(0.16, 0.34, snK * smoothstep(0.35, 0.75, snY) + 0.05 * sin(vWPos.x * 1.7 + sin(vWPos.z * 1.3) * 1.4) * sin(vWPos.z * 2.1));
    base = mix(base, TC_SNOW, sn * 0.96); glass *= 1.0 - sn; rough = mix(rough, 0.9, sn); metal *= 1.0 - sn;
  }
}
`,n=`
uniform float tcRain;
vec3 tcStreetRefl(vec3 r, float pud) {
  vec3 c = skyRefl(r);
  if (pud < 0.05 || r.y < 0.02) return c;
  float az = r.x / (abs(r.x) + abs(r.z) + 1e-4); az = (r.z < 0.0 ? 2.0 - az : az) * 5.0;
  float hb = h21(vec2(floor(az), 5.0)), hb2 = h21(vec2(floor(az * 2.3), 8.0)), el = r.y / max(length(r.xz), 0.05);
  float top = max(0.08 + 0.55 * hb * hb, 0.05 + 0.30 * hb2), ind = 1.0 - smoothstep(top - 0.03, top + 0.03, el);
  vec2 w = vec2(fract(az * 5.0), fract(el * 16.0 + hb * 3.0));
  float win = step(0.35, w.x) * step(0.45, w.y);
  vec3 b = uSkyHor * (0.30 + 0.26 * hb2) * (1.0 - 0.35 * win);
  b += vec3(1.0, 0.70, 0.38) * win * step(0.62, h21(floor(vec2(az * 5.0, el * 16.0 + hb * 3.0)) + 3.0)) * uNight * 0.5;
  return mix(c, b, ind * min(1.0, pud * 1.6) * mix(0.42, 0.85, uNight));
}
vec2 tcRings(vec2 p, float d) {
  float k = 1.0 - smoothstep(10.0, 26.0, d);
  if (k <= 0.0) return vec2(0.0);
  vec2 n = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (i == 0 ? 2.3 : 3.4) + float(i) * 5.3, id = floor(q);
    float h = h21(id), t = fract(uTime * (0.9 + 0.5 * h) + h * 7.0);
    vec2 o = fract(q) - 0.5 - (vec2(fract(h * 13.7), fract(h * 41.3)) - 0.5) * 0.45;
    float r = length(o), w = r - t * 0.48;
    n += o / max(r, 0.02) * sin(w * 42.0) * (1.0 - smoothstep(0.0, 0.10, abs(w))) * (1.0 - t) * step(h, 0.35 + 0.6 * tcRain);
  }
  return n * k * 0.17;
}
`,r=[`spring`,`summer`,`autumn`,`winter`],i={spring:`אביב`,summer:`קיץ`,autumn:`סתיו`,winter:`חורף`},a=1.25,o=e=>e-Math.floor(e),s=e=>e<0?0:e>1?1:e,c=(e,t,n)=>{let r=s((n-e)/(t-e));return r*r*(3-2*r)};function l(e,t=0){let n=Math.imul((e|0)+1,2654435761)^Math.imul(t+7,374761393);return n=Math.imul(n^n>>>15,2246822507),n=Math.imul(n^n>>>13,3266489909),((n^n>>>16)>>>0)/4294967296}var u=null;function d(e){u=r.includes(e)?e:null}function f(e,t=12){if(u){let e=r.indexOf(u);return{id:u,name:i[u],w:r.map((t,n)=>+(n===e)),dayOf:2,left:6,next:r[(e+1)%4],year:1}}let n=Math.max(0,(Math.max(1,e)-1+t/24)/7),s=Math.floor(n)%4,l=o(n),d=a/7,f=[0,0,0,0];if(l<d&&n>=1){let e=c(0,d,l);f[s]=e,f[(s+3)%4]=1-e}else f[s]=1;let p=Math.floor((Math.floor(Math.max(1,e))-1)/28)+1,m=(Math.floor(Math.max(1,e))-1)%7+1;return{id:r[s],name:i[r[s]],w:f,dayOf:m,left:7-m+1,next:r[(s+1)%4],year:p}}var p={tcSea:{value:{x:1,y:0,z:0,w:0}},tcSnow:{value:{x:0,y:0,z:0,w:110}},tcHold:{value:0},tcRain:{value:0},tcNight:{value:0},tcVegG:{value:{x:1,y:1,z:1}}},m=[[.98,.93,.98],[1.07,.88,.9],[1.08,.87,.9],[.84,.8,.9]],h={w:[1,0,0,0],rev:0,snow:0,dust:0},g=``;function _(e,t,n,r=0){let i=p.tcSea.value,a=p.tcSnow.value,o=p.tcVegG.value;i.x=e[0],i.y=e[1],i.z=e[2],i.w=e[3],a.x=t,a.y=n,a.z=Math.max(t,n,r),p.tcHold.value=r,a.w=112-88*t;let s=t=>m[0][t]*e[0]+m[1][t]*e[1]+m[2][t]*e[2]+m[3][t]*e[3];o.x=s(0),o.y=s(1),o.z=s(2),h.snow=t,h.dust=n;let c=e.map(e=>Math.round(e*40)).join();c!==g&&(g=c,h.w=e.slice(),h.rev++)}var v=[.73,-.68,1420,1620];function y(e,t){return c(v[2],v[3],v[0]*e+v[1]*t)}var b=[60,200];function x(e,t,n){let r=p.tcSnow.value;return Math.max(r.x*y(e,n)*c(r.w,r.w+26,t),r.y*.5,p.tcHold.value*(1-c(b[0],b[1],n)))}var S=`uniform vec4 tcSea; uniform vec4 tcSnow; uniform float tcHold;`,C=`
float tcSnowK(vec3 w) {
  float hill = smoothstep(${v[2].toFixed(1)}, ${v[3].toFixed(1)}, dot(w.xz, vec2(${v[0]}, ${v[1]}))) * smoothstep(tcSnow.w, tcSnow.w + 26.0, w.y);
  return max(max(hill * tcSnow.x, tcSnow.y * 0.5), tcHold * (1.0 - smoothstep(${b[0].toFixed(1)}, ${b[1].toFixed(1)}, w.z)));
}
const vec3 TC_SNOW = vec3(0.70, 0.76, 0.84);
`,w={grass:[`#86AC4C`,`#A9A05A`,`#A8954E`,`#7E9C4E`],grassDeep:[`#587E3A`,`#7F7C44`,`#71683A`,`#506C3A`],grassCool:[`#5F9048`,`#92914F`,`#8C7F45`,`#5B7E49`],dry:[`#A9B65C`,`#DDBE78`,`#C79F62`,`#A79C66`],dryDeep:[`#7E9148`,`#AC8D50`,`#94713F`,`#7D774A`],olive:[`#7E9448`,`#94904E`,`#8E7C42`,`#75803F`],maquis:[`#46683A`,`#4C5E38`,`#5C5A34`,`#3E5636`],clover:[`#4F8240`,`#6E7E44`,`#80743E`,`#4C7040`],lawn:[`#6CA046`,`#87A04C`,`#98964A`,`#648C46`],lawn2:[`#8FBC58`,`#ACB45E`,`#B8A152`,`#80A454`],wheat:[`#8CB24A`,`#DDB65E`,`#A98757`,`#7FA24E`],crop:[`#6BA046`,`#6B9446`,`#948646`,`#668A48`],stubble:[`#9FB05A`,`#D2B87C`,`#B8955E`,`#94905C`],plough:[`#8C6C4A`,`#94704F`,`#8A6645`,`#73563E`],dirt:[`#94785A`,`#9C7F5E`,`#8E6F50`,`#7C6550`]};function T(e){let t=parseInt(e.slice(1),16),n=[t>>16,t>>8&255,t&255],r=s((n[1]-n[0])/34)*.32,i=n[0]*.3+n[1]*.6+n[2]*.1,a=[i*1.03,i*.97,i*.74];return`#`+n.map((e,t)=>Math.round((e+(a[t]-e)*r)*(1-.16*r)).toString(16).padStart(2,`0`)).join(``)}var E=Object.fromEntries(Object.entries(w).map(([e,t])=>[e,t.map(T)])),D={clear:`בהיר`,cloudy:`מעונן`,rain:`גשם`,fog:`ערפל`,storm:`סערה`,snow:`שלג קל`},O=[`clear`,`cloudy`,`fog`,`rain`,`snow`,`storm`],k=[[`לפנות בוקר`,0,6],[`בבוקר`,6,12],[`בצהריים`,12,18],[`בערב`,18,24]],A=[19,29,21,11],j={clear:0,cloudy:-1,fog:-3,rain:-3,storm:-4,snow:-7};function M(e,t,n){let r=f(e,t).w,i=A[0]*r[0]+A[1]*r[1]+A[2]*r[2]+A[3]*r[3];return Math.max(n===`snow`?0:3,Math.round(i+4.5*Math.cos((t-15)/24*Math.PI*2)+(l(e,11)-.5)*4+(j[n]||0)))}function N(e,t){let n=e.filter(e=>e.day===t);if(!n.length)return null;let r=[];for(let[e,i,a]of k){let o=n.filter(e=>e.hour>=i&&e.hour<a);if(!o.length)continue;let s=o.map(e=>e.kind).sort((e,t)=>O.indexOf(t)-O.indexOf(e))[0];r.push({name:e,kind:s,temp:M(t,Math.min(23,(i+a)/2),s)})}let i=n.map(e=>M(t,e.hour+1.5,e.kind)),a=r.filter(e=>e.name!==k[0][0]),o=a.length?a:r,s=o.map(e=>e.kind).sort((e,t)=>O.indexOf(t)-O.indexOf(e))[0];return{day:t,kind:s,parts:r,lo:Math.min(...i),hi:Math.max(...i),text:P(o,s)}}function P(e,t){let n=e.filter(e=>e.kind===t),r=e.filter(e=>e.kind!==t),i=D[t];return r.length?`${i} ${n.map(e=>e.name).join(` ו`)}, ובשאר היום ${D[r.map(e=>e.kind).sort((e,t)=>O.indexOf(e)-O.indexOf(t))[0]]}`:e.length>1?`${i} כל היום`:`${i} ${e[0].name}`}function F(e,t,n){let r=N(e,t);if(!r)return null;let i={storm:` מי שלא חייב, שלא ייסע.`,rain:` הכבישים יהיו חלקים.`,fog:` סעו לאט ליד הנחל והים.`,snow:` בגבעות לבן, ובעיר חלקלק.`}[r.kind]||``;return`תחזית ל${n}: ${r.text}. ${r.lo} עד ${r.hi} מעלות.${i}`}export{x as _,E as a,t as b,i as c,l as d,d as f,c as g,_ as h,M as i,p as l,f as m,N as n,h as o,y as p,F as r,S as s,D as t,C as u,n as v,e as y};