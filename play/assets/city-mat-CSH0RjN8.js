import{a as e,c as t,i as n,l as r,n as i,o as a,s as o}from"./turbo_logo-Bjka0wUr.js";import{$r as s,An as c,B as l,Dr as u,Ds as d,Fn as f,Fo as p,Ft as m,Hn as h,I as g,Is as _,Ls as v,Mt as y,Nt as b,R as x,Rs as S,V as C,Vn as w,Wn as T,Yr as E,Zi as ee,Zr as te,Zt as D,ba as O,et as k,fn as ne,fo as A,jr as j,js as re,oi as ie,pi as ae,pn as oe,ti as M,ua as se,wo as ce,xa as le,ya as ue}from"./three-0mocSjL5.js";import{C as N,S as de,b as P,l as F,s as fe,u as pe,v as me,y as he}from"./season-J4YDYeFT.js";import{a as I}from"./street-goods-pET9f2lo.js";var ge=`
uniform highp sampler2D uLampTex; uniform vec4 uLampGrid; uniform vec3 uLampCol[4]; uniform float uLampSl\u006fts;
float lampHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// האור של הפנסים בנקודה (צבע × עוצמה, בלי albedo ובלי uNight). nrm — נורמל עולם מנורמל.
// הדעיכה: ליבה (s²/(d²+s²))², ‏s ≈ 0.85·גובה הראש — שלולית בהירה מתחת לראש; ועוד 20% זנב רך h²/(d²+h²);
// × (0.35 + 0.65·cosθ) × חלון (1−(d/r)²)² שמגיע לאפס ברדיוס עם נגזרת אפס (בלי טבעת בקצה); dither קל נגד banding.
vec3 lampLight(vec3 wpos, vec3 nrm){
  if (uLampSl\u006fts < 0.5) return vec3(0.0);
  vec2 c = (wpos.xz - uLampGrid.xy) * uLampGrid.z;
  ivec2 ts = textureSize(uLampTex, 0);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= float(ts.x / 6) || c.y >= float(ts.y)) return vec3(0.0);
  float fade = 1.0;
  if (uLampGrid.w > 0.0) {
    fade = 1.0 - smoothstep(uLampGrid.w * 0.65, uLampGrid.w, distance(cameraPosition.xz, wpos.xz));
    if (fade <= 0.0) return vec3(0.0);
  }
  ivec2 ci = ivec2(c);
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uLampSl\u006fts) break;
    vec4 L = texelFetch(uLampTex, ivec2(ci.x * 6 + i, ci.y), 0);
    if (L.w == 0.0) break;   // תאים ממולאים מההתחלה — ריק = סוף הרשימה
    if (L.w < 0.0) continue; // פנס שבור
    float sel = floor(L.w / 64.0);
    float r = L.w - sel * 64.0;
    vec3 toL = vec3(L.x - wpos.x, L.z - wpos.y, L.y - wpos.z);
    float h = max(toL.y, 0.6);
    float d2 = dot(toL.xz, toL.xz);
    float q = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
    float k2 = h * h / (d2 + h * h);
    float s2 = 0.72 * h * h;
    float kk = s2 / (d2 + s2);
    float cs = max(dot(nrm, vec3(toL.x, h, toL.z)) * inversesqrt(d2 + h * h), 0.0);
    acc += uLampCol[int(sel)] * ((0.8 * kk * kk + 0.2 * k2) * (0.35 + 0.65 * cs) * q * q);
  }
  return acc * fade * (1.0 + (lampHash(gl_FragCoord.xy) - 0.5) * 0.08);
}
`;function _e(e,t,n=16,r=6){let i=1/0,a=1/0,o=-1/0,s=-1/0;for(let t of e)i=Math.min(i,t.x-t.r),o=Math.max(o,t.x+t.r),a=Math.min(a,t.z-t.r),s=Math.max(s,t.z+t.r);e.length||(i=a=0,o=s=n);let c=Math.floor(i/n)*n,l=Math.floor(a/n)*n,u=Math.max(1,Math.ceil((o-c)/n)),d=Math.max(1,Math.ceil((s-l)/n)),f=0,p=new Int32Array(65536),m=new Float64Array(65536),h=new Int32Array(65536),g=new Int32Array(u*d+1);e.forEach((e,t)=>{let r=Math.floor((e.x-e.r-c)/n),i=Math.floor((e.x+e.r-c)/n),a=Math.floor((e.z-e.r-l)/n),o=Math.floor((e.z+e.r-l)/n),s=Math.max(1,e.h||6);for(let _=Math.max(0,r);_<=Math.min(u-1,i);_++)for(let r=Math.max(0,a);r<=Math.min(d-1,o);r++){let i=Math.max(c+_*n,Math.min(e.x,c+(_+1)*n)),a=Math.max(l+r*n,Math.min(e.z,l+(r+1)*n)),o=(i-e.x)**2+(a-e.z)**2;if(o>=e.r*e.r)continue;let d=1-o/(e.r*e.r),v=s*s/(o+s*s)*d*d*(e.w||1);if(f>=p.length){let e=e=>{let t=new e.constructor(f*2);return t.set(e),t};p=e(p),m=e(m),h=e(h)}p[f]=r*u+_,m[f]=v,h[f]=t,g[p[f++]+1]++}});let _=new Float32Array(u*r*d*4),v=e.map(()=>[]),y=0,x=0;for(let e=0;e<u*d;e++)g[e+1]+=g[e];let S=g.slice(),C=new Int32Array(f);for(let e=0;e<f;e++){let t=p[e],n=m[e],r=S[t]++;for(;r>g[t]&&m[C[r-1]]<n;)C[r]=C[r-1],r--;C[r]=e}for(let t=0;t<u*d;t++){let n=g[t+1]-g[t];if(n){x++,n>r&&y++;for(let i=0;i<Math.min(r,n);i++){let n=h[C[g[t]+i]],a=e[n],o=(t*r+i)*4;_[o]=a.x,_[o+1]=a.z,_[o+2]=a.y,_[o+3]=a.sel*64+Math.min(63.9,a.r),v[n].push(o+3)}}}p=m=h=null;let w=new b(_,u*r,d,O,oe);w.minFilter=w.magFilter=ae,w.generateMipmaps=!1,w.colorSpace=``,w.needsUpdate=!0,t&&(t.uLampTex.value=w,t.uLampGrid.value.set(c,l,1/n,t.uLampGrid.value.w));let T=e.map(()=>!0);return{tex:w,overflow:y,cells:x,NX:u,NZ:d,x0:c,z0:l,set(e,t){if(!v[e]||T[e]===t)return!1;T[e]=t;for(let n of v[e])_[n]=(t?1:-1)*Math.abs(_[n]);return!0},commit(e=-1,t=null){let n=t&&t.properties&&t.properties.has(w)?t.properties.get(w):null;if(!(n&&n.__webglTexture&&!t.getContext().isContextLost()&&(n.__version===w.version||w.updateRanges.length>0))||!v[e])w.clearUpdateRanges();else{let t=u*r*4,n=new Map;for(let r of v[e]){let e=Math.floor(r/t),i=n.get(e);i?(r<i[0]&&(i[0]=r),r>i[1]&&(i[1]=r)):n.set(e,[r,r])}for(let[e,t]of n.values())w.addUpdateRange(e-3,t-e+4)}w.needsUpdate=!0}}}function ve(e,t=1){let n=new k,r=(r,i,a)=>{n.set(i),e.uLampCol.value[r].set(n.r*a*t,n.g*a*t,n.b*a*t)};r(0,16761466,.8),r(1,16755022,3.1),r(2,16768174,1.9),r(3,15266047,.85)}var ye=`
uniform highp sampler2DArray uGndTex; uniform vec4 uHead; uniform vec4 uHeadDir;
`,be=`
float fKind = floor(vPar.x + 0.5);
float ex = vPar.w;
vec3 base = diffuseColor.rgb;
float rough = 0.92;
vec2 wp = vWPos.xz;
float camLeaf = distance(cameraPosition, vWPos);
bool isRoad = fKind == 20.0 || fKind == 28.0;
float roadW = isRoad ? abs(ex) : 0.0;
float walk = (fKind == 21.0 || fKind == 24.0) && vPar.y > 0.5 ? 1.0 : 0.0;
float gLay = 6.0, gM = 3.0;
vec2 guv = wp;
if (isRoad || fKind == 29.0) { gLay = 0.0; gM = 1.6; }
else if (fKind == 21.0) { gLay = ex > 1.5 ? floor(ex + 0.5) : 2.0; gM = gLay == 3.0 ? 1.6 : gLay == 5.0 ? 3.2 : 2.4; }
else if (fKind == 24.0) { gLay = ex > 8.5 ? 9.0 : 4.0; gM = gLay == 9.0 ? 4.8 : 3.2; }
else if (fKind == 23.0) { gLay = 7.0; gM = 4.2; }
else if (fKind == 26.0) { gLay = 8.0; gM = 4.0; }
else if (fKind == 22.0) { guv = vec2(vFac.x, vFac.y * 1.5 + 0.4); }
else if (fKind == 25.0) { guv = wp + vWPos.y * vec2(0.37, 0.61); }
vec4 g0 = texture(uGndTex, vec3(guv / gM, gLay));
// הבלאי: בכביש — לפי הכביש עצמו (הטלאים ישרים לכיוון הנסיעה), בשאר — לפי העולם
vec4 g1 = texture(uGndTex, vec3((roadW > 0.5 ? vFac + vec2(vPar.y * 37.0, vPar.y * 3.0) : wp) / 19.0, 1.0));
float puddle = 0.0, gloss = 0.0;
if (isRoad) {
  float fw = fwidth(vFac.y) + 1e-4;
  float mac = g1.r * 2.0;
  base *= g0.rgb * 2.0 * mix(1.0, mac, 0.9);
  base *= 1.0 - 0.52 * g1.g;                 // סדקים אטומים בזפת ושפות הטלאים
  float oil = g1.b;
  puddle = smoothstep(0.55, 0.85, g1.a);
  if (roadW > 0.5) {
    float lw = roadW / max(vPar.y, 1.0);
    float x = abs(mod(vFac.y, lw) - lw * 0.5);           // מרחק ממרכז הנתיב
    float trk = 1.0 - smoothstep(0.10, 0.46, abs(x - 0.80));
    float mid = 1.0 - smoothstep(0.05, 0.55, x);
    float vis = 1.0 - smoothstep(0.6, 2.4, fw);
    base *= 1.0 - (0.20 * trk + 0.13 * mid * (0.5 + g1.a)) * vis;
    gloss = trk * 0.35;
    oil = max(oil, mid * smoothstep(0.80, 0.95, g0.a) * 0.4);
    if (fw < 0.11) {                                      // מקרוב בלבד (~25 מ') — רחוק יותר הם קטנים מפיקסל
    // סימני בלימה: שני פסים כהים, בתא של 46 מ' לאורך הנתיב
    vec2 cid = vec2(floor(vFac.x / 46.0), floor(vFac.y / lw) + vPar.y * 7.0);
    float hs = h21(cid + 3.7), sl = fract(vFac.x / 46.0) * 46.0 - 6.0 - hs * 22.0, sL = 5.0 + 11.0 * fract(hs * 7.3);
    float sk = step(0.52, fract(hs * 13.1)) * smoothstep(0.0, 2.5, sl) * (1.0 - smoothstep(sL * 0.75, sL, sl));
    if (sk > 0.0) base *= 1.0 - 0.45 * sk * (1.0 - smoothstep(0.07, 0.13, abs(abs(mod(vFac.y, lw) - lw * 0.5 + (hs - 0.5) * 0.7 + sl * 0.02) - 0.78))) * (0.75 + 0.4 * g1.a) * vis;
    // מכסי ביוב (מרכז נתיב, אחד לכ-31 מ') — יצוק, טבעת ודוגמת פסים
    float mc = floor(vFac.x / 31.0), mh = h21(vec2(mc, vPar.y * 5.0 + roadW));
    vec2 mp = vec2(vFac.x - (mc + 0.2 + 0.6 * mh) * 31.0, vFac.y - lw * (floor(mh * 7.7 * vPar.y / 7.7) + 0.5) - 0.12);
    float md = length(mp), maa = max(fw, 0.012);
    if (md < 0.62) {
      float disc = 1.0 - smoothstep(0.35 - maa, 0.35 + maa, md);
      float ring = (1.0 - smoothstep(0.05, 0.05 + maa, abs(md - 0.46) - 0.02));
      vec2 gq = fract(mp * 9.0) - 0.5;
      float rib = smoothstep(0.12, 0.3, max(abs(gq.x), abs(gq.y))) * (1.0 - smoothstep(0.2, 0.6, fw * 9.0));
      vec3 iron = vec3(0.105, 0.098, 0.092) * (0.75 + 0.55 * rib) * (0.7 + 0.6 * g0.r);
      base = mix(base, vec3(0.13, 0.13, 0.125) * g0.rgb * 2.0, ring * 0.8);
      base = mix(base, iron, disc);
      base *= 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.02 + maa, abs(md - 0.365)));
      gloss = max(gloss, disc * 0.6);
    }
    }
    float ed = min(vFac.y, roadW - vFac.y);              // מרחק מהשפה
    if (ex > 0.0) {
      // תעלת בטון לאורך אבן השפה, חול ועלים שמצטברים, וצל רך של האבן
      float gut = 1.0 - smoothstep(0.34 - fw, 0.34 + fw, ed);
      vec3 gcol = vec3(0.30, 0.29, 0.27) * (0.55 + 0.9 * g0.g) * mix(1.0, mac, 0.5);
      gcol *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.03 + fw, abs(fract(vFac.x / 3.0) * 3.0 - 1.5)));
      base = mix(base, gcol, gut);
      base = mix(base, base * vec3(0.78, 0.74, 0.68), (1.0 - smoothstep(0.3, 1.3, ed)) * (0.35 + 0.65 * g1.a) * (1.0 - gut));
      base *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.16 + fw, ed));
      // קולטן מי גשם בתעלה, אחד לכ-27 מ' לכל צד
      float dc = floor(vFac.x / 27.0), dx = vFac.x - (dc + 0.5) * 27.0;
      if (abs(dx) < 0.55 && ed < 0.42 && fw < 0.2) {
        float bar = step(0.42, fract(dx * 9.0));
        float inR = step(abs(dx), 0.44) * step(ed, 0.37) * step(0.06, ed);
        base = mix(vec3(0.10, 0.095, 0.09), mix(vec3(0.008), vec3(0.085, 0.08, 0.075), bar), inR);
      }
      puddle = max(puddle, (1.0 - smoothstep(0.1, 0.9, ed)) * smoothstep(0.35, 0.6, g1.a + (g0.a - 0.5) * 0.3));
    } else base = mix(base, base * vec3(1.32, 1.27, 1.18), 1.0 - smoothstep(0.3, 1.6, ed)); // שול מהיר: אבק בהיר
  }
  base = mix(base, base * vec3(0.50, 0.49, 0.50), oil);
  gloss = max(gloss, oil * 0.8);
  rough = 0.92 - 0.30 * gloss;
}
else if (fKind == 21.0 || fKind == 24.0) {
  base *= g0.rgb * 2.0 * (0.80 + 0.42 * g1.r);
  rough = gLay == 2.0 || gLay == 9.0 ? 0.68 : 0.84;
  base = mix(base, base * vec3(0.66, 0.62, 0.57), g1.b * 0.7 + g1.g * 0.18);
  if (walk > 0.5) {
    float fw = fwidth(vFac.y) + 1e-4, v = vFac.y;
    // ראש אבן השפה: אבן בהירה באורך מטר, לפעמים צבועה; אחריה פס עזר כהה, ולכלוך לאורך קו הבניינים
    float cu = 1.0 - smoothstep(0.17 - fw, 0.17 + fw, v);
    vec3 cs = vec3(0.60, 0.575, 0.53) * (0.55 + 0.9 * g0.g);
    float jx = abs(fract(vFac.x) - 0.5) * 2.0;
    float pt = floor(vPar.y + 0.5) - 1.0;
    if (pt > 0.5) cs = mix(vec3(0.74, 0.74, 0.71), pt > 1.5 ? vec3(0.05, 0.17, 0.50) : vec3(0.52, 0.05, 0.04), step(0.5, fract(vFac.x * 0.5))) * mix(0.72, 1.12, g1.a) * (0.6 + 0.8 * g0.g);
    cs *= 1.0 - 0.45 * smoothstep(1.0 - 0.03 - fw * 2.0, 1.0, jx) * (1.0 - smoothstep(0.1, 0.5, fw));
    float band = (1.0 - smoothstep(0.52 - fw, 0.52 + fw, v)) * (1.0 - cu);
    if (vPar.z > 2.3) base = mix(base, base * vec3(0.70, 0.70, 0.72), band);
    base *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.018 + fw, abs(v - 0.18)));
    base *= 1.0 - 0.15 * smoothstep(vPar.z - 0.45, vPar.z, v);
    base = mix(base, cs, cu);
  }
  if (fKind == 24.0 && ex < -0.5) {
    // סמטה מרוצפת (‎-ex = הרוחב): תעלת ניקוז באמצע מאבנים קטנות כהות, ופס אבן צר לאורך הקירות — שהרחוב ייקרא כרחוב ולא כמשטח ריק
    float fa = fwidth(vFac.y) + 1e-4, cc = abs(vFac.y + ex * 0.5), ea = min(vFac.y, -ex - vFac.y);
    float ch = 1.0 - smoothstep(0.34 - fa, 0.34 + fa, cc), eb = smoothstep(0.35 - fa, 0.35 + fa, ea) * (1.0 - smoothstep(0.62 - fa, 0.62 + fa, ea));
    float jn = smoothstep(0.86, 1.0, abs(fract(vFac.x / 0.36) - 0.5) * 2.0) * (1.0 - smoothstep(0.1, 0.4, fwidth(vFac.x)));
    base = mix(base, vec3(0.33, 0.29, 0.24) * (0.55 + 0.9 * g0.g) * (1.0 - 0.4 * jn), max(ch * 0.8, eb * 0.5));
    base *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.05 + fa, cc));
  }
  puddle = smoothstep(0.72, 0.95, g1.a) * 0.7;
}
else if (fKind == 22.0) {
  // אבן שפה (הדופן): צבועה לפי ex, מישקים כל מטר, כהה למטה
  if (ex > 0.5 && ex < 2.5) {
    vec3 pc = ex > 1.5 ? vec3(0.05, 0.17, 0.50) : vec3(0.52, 0.05, 0.04);
    base = mix(vec3(0.74, 0.74, 0.71), pc, step(0.5, fract(vFac.x * 0.5))) * mix(0.72, 1.1, g1.a);
  }
  float fx = fwidth(vFac.x) + 1e-4;
  base *= (0.45 + 1.05 * g0.g) * mix(ex > 2.5 ? 0.8 : 0.55, 1.0, smoothstep(0.0, 0.13, vFac.y));
  base *= 1.0 - 0.45 * smoothstep(1.0 - 0.03 - fx * 2.0, 1.0, abs(fract(vFac.x) - 0.5) * 2.0) * (1.0 - smoothstep(0.1, 0.5, fx));
  rough = 0.8;
}
else if (fKind == 23.0) { base *= g0.rgb * 2.0 * (0.74 + 0.52 * g1.r); rough = 0.95; }
else if (fKind == 25.0) { base *= g0.rgb * 2.0 * (0.84 + 0.32 * g1.r); base *= 1.0 - 0.3 * g1.g; rough = 0.85; }
else if (fKind == 26.0) { base *= g0.rgb * 2.0 * (0.8 + 0.4 * g1.r); rough = 1.0; }
else if (fKind == 27.0) {
  float s = step(0.5, fract(vFac.x / 3.0));
  base = mix(vec3(0.85, 0.85, 0.83), vec3(0.75, 0.1, 0.08), s);
  rough = 0.6;
}
else if (fKind == 29.0 && ex < 0.5) {
  // סימונים: צבע שחוק — האגרגט מבצבץ דרכו (יותר בכתמים שנוסעים עליהם), ומעט לכלוך
  float lum = max(base.r, base.g);
  float wear = smoothstep(0.56, 0.78, g0.a * 0.55 + g1.a * 0.5 + g1.g * 0.4) * step(0.45, lum);
  base = mix(base * (0.86 + 0.16 * g1.r) * mix(1.0, g0.g * 2.0, 0.22), vec3(0.085, 0.084, 0.082) * g0.rgb * 2.0, wear * 0.72);
  rough = 0.62;
}
else if (fKind == 29.0) {
  float fw = max(fwidth(vFac.x), fwidth(vFac.y)) + 1e-4;
  if (ex < 1.5) {
    // גומת עץ: מסגרת אבן, אדמה עם עלים, ובחלק — סבכת ברזל עגולה
    float e = max(abs(vFac.x), abs(vFac.y)), r = length(vFac);
    base *= (0.45 + 1.1 * g0.r) * (0.55 + 0.6 * smoothstep(0.15, 0.7, r));
    base = mix(base, vec3(0.16, 0.20, 0.06), step(0.80, g0.a) * 0.5);
    if (mod(vPar.y, 2.0) > 0.5) {
      float bars = step(0.42, fract(r * 7.0)) * (1.0 - smoothstep(0.15, 0.5, fw * 7.0)) + 0.55 * smoothstep(0.15, 0.5, fw * 7.0);
      base = mix(base * 0.5, vec3(0.075, 0.07, 0.065), bars * step(0.32, r));
    }
    float fr = smoothstep(0.80 - fw, 0.80 + fw, e);
    base = mix(base * (1.0 - 0.4 * smoothstep(0.6, 0.8, e)), vec3(0.50, 0.47, 0.42) * (0.6 + 0.8 * g0.g), fr);
    rough = 0.95;
  } else if (ex < 2.5) {
    // אריחי אזהרה: כפתורים עגולים (20 ס"מ לאריח)
    vec2 q = fract(vFac / 0.075) - 0.5; float dA = 1.0 - smoothstep(0.2, 0.7, fw / 0.075);
    base *= mix(0.86, mix(0.72, 1.12, 1.0 - smoothstep(0.24, 0.34, length(q))), dA) * (0.72 + 0.5 * g0.g) * (0.75 + 0.5 * g1.r);
    rough = 0.8;
  } else { base *= (0.55 + 0.9 * g0.g) * (0.80 + 0.4 * g1.r) * mix(0.72, 1.0, smoothstep(0.0, 0.45, vFac.y)); rough = 0.85; }
}
// רטוב: כהה יותר, חלק יותר; שלוליות — כמעט מראה
float gWet = uWet;
puddle *= gWet;
if (gWet > 0.004) { base *= 1.0 - 0.28 * gWet; rough = mix(rough, mix(0.42, 0.08, puddle), gWet); }
${he}diffuseColor.rgb = base;
`,xe=`
vec3 wetGlow = vec3(0.0);
if (uNight > 0.004) {
  gPw = gridPw(vWPos.xz);
  vec3 lNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 lamp = lampLight(vWPos, lNw) * uNightE * (fKind == 22.0 && ex > 2.5 ? 0.4 : 1.0); // גב המדרכה: אבן בהירה ביום, ובלילה לא זוהרת
  // (r8-beauty) כיכרות (אבן PLAZA): אור עיר חם ורך על הריצוף, וזוהר סביב מזרקת כיכר העיר — חישוב בלבד, בלי פנס נוסף
  if (gLay == 9.0) { vec2 pf = vWPos.xz - vec2(1961.0, 1721.0); lamp += vec3(1.0, 0.66, 0.36) * uNightE * (0.06 + 0.08 * g1.a + 0.62 / (1.0 + dot(pf, pf) / 150.0)); }
  // albedo דחוס (שורש): מדרכה בהירה לא "נשרפת" ללבן, והאספלט הכהה עדיין מקבל שלולית ברורה
  vec3 lAlb = sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.21;
  totalEmissiveRadiance += lamp * (lAlb * (1.0 + 0.5 * uWet) + 0.012 * uWet);
  if (uHead.w > 0.002) {
    vec2 hd = vWPos.xz - uHead.xy;
    float hf = dot(hd, uHeadDir.xy), hs = dot(hd, vec2(-uHeadDir.y, uHeadDir.x));
    if (hf > 0.4 && hf < 46.0 && abs(vWPos.y - uHead.z) < 5.0) {
      float w = 0.55 + 0.17 * hf;
      vec2 q = (vec2(hs) + vec2(-0.62, 0.62)) / w;
      float lobe = exp(-q.x * q.x) + exp(-q.y * q.y);
      float I = lobe * smoothstep(0.4, 4.5, hf) * (1.0 - smoothstep(20.0, 46.0, hf)) * 17.0 / (17.0 + 0.10 * hf * hf);
      // הסף העליון של האלומה: בהיר לפני הקצה, ואז חיתוך רך
      totalEmissiveRadiance += vec3(1.0, 0.93, 0.80) * lAlb * I * uHead.w * uNight * 1.5;
    }
  }
  if (uWet > 0.02) wetGlow = lampStreak(vWPos) * uNightE * uWet;
}
`,Se=`
vec3 lampStreak(vec3 wpos){
  if (uLampSl\u006fts < 0.5) return vec3(0.0);
  vec2 c = (wpos.xz - uLampGrid.xy) * uLampGrid.z;
  ivec2 ts = textureSize(uLampTex, 0);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= float(ts.x / 6) || c.y >= float(ts.y)) return vec3(0.0);
  vec2 toP = wpos.xz - cameraPosition.xz;
  vec3 acc = vec3(0.0);
  ivec2 ci = ivec2(c);
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uLampSl\u006fts) break;
    vec4 L = texelFetch(uLampTex, ivec2(ci.x * 6 + i, ci.y), 0);
    if (L.w == 0.0) break;
    if (L.w < 0.0) continue;
    float sel = floor(L.w / 64.0), r = L.w - sel * 64.0;
    vec2 tl = L.xy - cameraPosition.xz; float dl = max(length(tl), 0.5); tl /= dl;
    float along = dot(toP, tl);
    if (along < 0.3 || along > dl) continue;                      // רק בין הצופה לפנס
    float lat = abs(toP.x * tl.y - toP.y * tl.x);
    vec2 dp = L.xy - wpos.xz; float q = clamp(1.0 - dot(dp, dp) / (r * r), 0.0, 1.0);
    float w = 0.22 + 0.012 * along;
    acc += uLampCol[int(sel)] * exp(-lat * lat / (w * w)) * q;
  }
  return acc;
}
`,Ce=`
if (gWet > 0.004) {
  vec3 Vg = normalize(vWPos - cameraPosition);
  vec2 rip = (g0.rg - 0.5) * (1.0 - puddle) * 0.35;
  if (puddle > 0.05 && tcRain > 0.05) rip += tcRings(vWPos.xz, camLeaf) * puddle;
  vec3 Ng = normalize(vec3(rip.x, 1.0, rip.y));
  float fc = 1.0 - max(dot(-Vg, Ng), 0.0); fc *= fc * fc * fc;
  float mirror = (0.03 + 0.97 * fc) * mix(0.34, 0.95, puddle) * gWet;
  outgoingLight = outgoingLight * (1.0 - mirror * 0.75) + tcStreetRefl(reflect(Vg, Ng), puddle) * mirror * (1.0 - 0.35 * uNight);
  outgoingLight += wetGlow * (0.10 + 0.30 * puddle) * (0.45 + 1.1 * g0.a);
}
#include <opaque_fragment>`,we=`
float gS = 0.0; vec3 sEmis = vec3(0.0);
if (fKind == 14.0) {
  float stoneS = mod(floor(ex + 0.5), 2.0), ty = floor(ex * 0.5 + 0.01);
  float bw = fract(vPar.y) * 16.0; if (bw < 0.5) bw = 4.5;   // רוחב המפרץ (מ') — בשבר של הזרע
  float shopH = h21(vec2(seed, 21.0)), sh2 = h21(vec2(seed, 47.0));
  float xm = (fu - 0.5) * bw, hb = bw * 0.5, y = f.y;
  float ax = aa.x * bw, ay = aa.y * flH;
  const float isDoor = 0.0; // (r8-doors) בלי דלת מצוירת במפרץ אקראי: הדלת היא רק זו שנכנסים בה, מתחת לשלט (inside/doorway.js)
  vec3 brand = base;
  vec3 frameC = stoneS > 0.5 ? (shopH < 0.4 ? vec3(0.10, 0.19, 0.15) : shopH < 0.7 ? vec3(0.21, 0.10, 0.05) : vec3(0.06, 0.12, 0.20))
    : shopH < 0.45 ? vec3(0.035, 0.037, 0.04) : shopH < 0.7 ? vec3(0.62, 0.62, 0.60) : vec3(0.23, 0.12, 0.06);
  float open;                                     // הפתח של החלון
  float hw2 = hb - (stoneS > 0.5 ? 0.55 : 0.22);
  if (stoneS > 0.5) {
    float R = min(hw2, 1.6), yc = 3.72 - R;
    float d = y < yc ? abs(xm) - R : length(vec2(xm, y - yc)) - R;
    open = 1.0 - smoothstep(-ax, ax, d);
    // אבני הקשת: בלוקים מסותתים סביב הפתח
    float an = y < yc ? y / 0.42 : (atan(y - yc, abs(xm)) * R + yc) / 0.42;
    float vou = (1.0 - smoothstep(0.30 - ax, 0.30 + ax, d)) * (1.0 - open);
    vec2 st = vec2(f.x * bw / 0.56, y / 0.31); st.x += floor(st.y) * 0.37;   // (r4-gfx-buildings) אותה מידת אבן כמו בקומות שמעל
    float jn = 1.0 - bmask(fract(st), vec2(0.03), vec2(0.97), vec2(ax / 0.56, ay / 0.31));
    float sv = h21(floor(st) + seed), sy = fract(st.y);
    vec3 wallS = base * (0.84 + 0.26 * sv) * mix(vec3(1.03, 0.98, 0.90), vec3(0.95, 0.97, 1.02), fract(sv * 7.7)) * (1.0 - 0.25 * jn * (1.0 - far));
    wallS *= 1.0 + (0.10 * smoothstep(0.78, 0.95, sy) - 0.16 * (1.0 - smoothstep(0.05, 0.24, sy))) * (1.0 - smoothstep(0.25, 0.6, ay / 0.31));
    base = mix(wallS, base * (1.10 + 0.12 * h21(vec2(floor(an), col))) * (1.0 - 0.3 * step(0.93, fract(an)) * (1.0 - far)), vou);
    base *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.10, abs(d - 0.0))) * (1.0 - open);
    base *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 1.2, y));
    hw2 = R;
  } else {
    // עמודונים בצבע המותג, מסד אריחים, קרניז בהיר, ופס השלט
    open = bmask(vec2(xm, y), vec2(-hw2, 0.0), vec2(hw2, 3.02), vec2(ax, ay));
    float pil = (1.0 - open) * (1.0 - step(3.02, y));
    float pan = bmask(vec2(abs(abs(xm) - hb), y), vec2(-0.1, 0.55), vec2(0.13, 2.8), vec2(ax, ay));
    base = mix(brand, brand * 1.35 + 0.02, pil * pan * (1.0 - far));
    base = mix(base, brand * 0.55, step(3.02, y) * (1.0 - step(3.22, y)));
    float corn = smoothstep(4.20 - ay, 4.20 + ay, y);
    base = mix(base, vec3(0.70, 0.67, 0.61), corn);
    base *= 1.0 - 0.40 * bmask(vec2(0.5, y), vec2(0.0, 4.05), vec2(1.0, 4.20), vec2(1e-4, ay + 0.02));
  }
  // מסגרת הזכוכית, משקוף עליון, חלוקה אנכית ומסד
  float ed = stoneS > 0.5 ? (y < 3.72 - hw2 ? hw2 - abs(xm) : hw2 - length(vec2(xm, y - (3.72 - hw2)))) : min(hw2 - abs(xm), 3.02 - y);
  float doorW = 0.62;
  float inDoor = isDoor * bmask(vec2(xm, y), vec2(-doorW, 0.0), vec2(doorW, 2.36), vec2(ax, ay));
  float fr = 1.0 - smoothstep(0.07 - ax, 0.07 + ax, ed);
  fr = max(fr, 1.0 - smoothstep(0.035, 0.035 + ay, abs(y - 2.42)));
  float third = hw2 * 0.67;
  fr = max(fr, (1.0 - isDoor) * (1.0 - smoothstep(0.03, 0.03 + ax, abs(abs(xm) - third * 0.5))) * step(y, 2.42));
  fr = max(fr, isDoor * (1.0 - smoothstep(0.045, 0.045 + ax, abs(abs(xm) - doorW))) * step(y, 2.42));
  fr = max(fr, isDoor * (1.0 - smoothstep(0.02, 0.02 + ax, abs(xm))) * step(y, 2.42));
  float base0 = (1.0 - inDoor) * (1.0 - smoothstep(0.42 - ay, 0.42 + ay, y));
  float kick = inDoor * (1.0 - smoothstep(0.24 - ay, 0.24 + ay, y));
  float handle = isDoor * bmask(vec2(abs(xm), y), vec2(0.09, 0.95), vec2(0.13, 1.45), vec2(ax, ay));
  vec2 tl = vec2(f.x * bw / 0.15, y / 0.15);
  float tj = (1.0 - bmask(fract(tl), vec2(0.06), vec2(0.94), vec2(ax, ay) / 0.15)) * (1.0 - smoothstep(0.2, 0.7, ax / 0.15));
  vec3 riser = (stoneS > 0.5 ? frameC * 1.3 : mix(brand * 0.8, vec3(0.05), 0.25)) * (0.85 + 0.25 * h21(floor(tl))) * (1.0 - 0.35 * tj);
  float solid = max(max(fr, base0), max(kick, handle));
  // תריס גלילה: בלילה כחמישית מהחנויות סגורות (כל החנות יחד)
  float shut = step(0.80, shopH) * step(0.5, uNight);
  float slatS = mix(0.86, 0.70 + 0.32 * smoothstep(0.1, 0.55, fract(y * 8.0)), 1.0 - smoothstep(0.2, 0.7, ay * 8.0));
  vec3 inC = mix(mix(frameC, riser, base0), frameC * 0.7, kick);
  inC = mix(inC, vec3(0.72, 0.62, 0.38), handle);
  inC = mix(inC, mix(vec3(0.36, 0.37, 0.38), brand, stoneS > 0.5 ? 0.0 : 0.35) * slatS, shut);
  base = mix(base, inC, open * max(solid, shut));
  gS = open * (1.0 - max(solid, shut));
  // ---- הפנים ----
  if (gS > 0.003) {
    vec3 Ng = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz), Vs = normalize(vWPos - cameraPosition);
    vec3 Tg = vec3(-Ng.z, 0.0, Ng.x);
    vec3 d = vec3(dot(Vs, Tg), Vs.y, max(-dot(Vs, Ng), 0.06));
    float px = f.x * bw;
    vec2 qB = vec2(px, y) + d.xy * (3.6 / d.z), qF = vec2(px, y) + d.xy * (0.65 / d.z);
    vec3 room;
    if (qB.y > 3.3) {
      float t = (3.3 - y) / d.y; vec2 c2 = vec2(px + d.x * t, d.z * t);
      vec2 lq = vec2(fract(c2.x / 1.5) - 0.5, fract(c2.y / 1.2) - 0.5);
      room = vec3(0.62, 0.60, 0.56) * (0.55 + 0.12 * c2.y) + vec3(1.5, 1.4, 1.2) * (1.0 - smoothstep(0.10, 0.16, length(lq * vec2(1.5, 1.2))));
    } else if (qB.y < 0.0) {
      float t = -y / d.y; vec2 c2 = vec2(px + d.x * t, d.z * t);
      vec2 ck = floor(c2 / 0.6);
      vec3 fl = ty == 1.0 || ty == 2.0 || ty == 3.0 || ty == 7.0 ? vec3(0.32, 0.19, 0.10) : vec3(0.52, 0.50, 0.46);
      room = fl * (0.82 + 0.18 * mod(ck.x + ck.y, 2.0)) * (0.55 + 0.12 * c2.y);
    } else room = texture(uGoodsTex, vec3(-qB.x / 4.5, 1.0 - qB.y / 3.3, ty * 2.0)).rgb;
    if (qF.y > 0.0 && qF.y < 3.3) {
      vec4 fg = texture(uGoodsTex, vec3(-qF.x / 4.5, 1.0 - qF.y / 3.3, ty * 2.0 + 1.0));
      room = mix(room * (1.0 - 0.25 * fg.a), fg.rgb * 1.12, smoothstep(0.25, 0.6, fg.a));
    }
    // אור החנות: חם או ניטרלי לכל חנות, חזק יותר ליד החלון למעלה
    vec3 lc = ty == 4.0 || ty == 5.0 || ty == 12.0 ? vec3(0.93, 1.0, 1.06) : mix(vec3(1.10, 0.90, 0.66), vec3(1.04, 0.97, 0.86), sh2);
    sEmis = room * lc * gS * mix(0.44, 0.70, uNight) * mix(1.0, 0.05 + 0.95 * gPw, uNight);
    base = mix(base, vec3(0.012), gS);
  }
  // בלילה: אור החנות נשפך על המסגרת ופס השלט
  sEmis += (1.0 - gS) * base * uNightE * (1.0 - shut) * vec3(1.0, 0.82, 0.58) * 0.07;
  if (f.y < 0.0) { gS = 0.0; sEmis = vec3(0.0); base = brand * 0.6; }
  rough = 0.72; lit = 0.0; glass = 0.0;
}
if (fKind == 15.0) {
  // סוכך בד: פסים בצבע המותג ובשמנת (ex = 1 — הצד התחתון / בלי פסים)
  float s = smoothstep(0.5 - aa.x, 0.5 + aa.x, abs(fract(f.x) - 0.5) * 2.0);
  vec3 cream = vec3(0.80, 0.75, 0.64);
  base = ex > 0.5 ? mix(base, cream, 0.25) * 0.42 : mix(base, cream, mix(s, 0.5, far));
  base *= 0.90 + 0.12 * sin(f.x * 12.566) * (1.0 - far);
  sEmis = base * uNightE * vec3(1.0, 0.80, 0.55) * (ex > 0.5 ? 0.55 : 0.10);
  rough = 0.95;
}
`,Te=`
if (fKind == 33.0) { glass = 0.24; rough = 0.34; }          // צבע רכב: ברק השמיים מעל הצבע
if (fKind == 34.0) { glass = 0.42; rough = 0.10; }          // שמשה של רכב חונה
if (fKind == 14.0) { glass = gS; rough = mix(rough, 0.08, gS); }
emis += sEmis;
`,L=512,R=511;function Ee(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var z=(e,t,n)=>{let r=Math.imul(e+374761,668265263)^Math.imul(t+1274126,374761393)^Math.imul(n+11,1103515245);return r=Math.imul(r^r>>>13,1274126177),((r^r>>>16)>>>0)/4294967296},B=(e,t=0,n=1)=>e<t?t:e>n?n:e,V=(e,t,n)=>(n=B((n-e)/(t-e)),n*n*(3-2*n));function De(e,t){let n=new Float32Array(L*L),r=new Float32Array(e*e);for(let n=0;n<e*e;n++)r[n]=z(n%e,n/e|0,t);let i=new Int32Array(L),a=new Int32Array(L),o=new Float32Array(L);for(let t=0;t<L;t++){let n=t/L*e,r=Math.floor(n),s=n-r;i[t]=r%e,a[t]=(r+1)%e,o[t]=s*s*(3-2*s)}for(let t=0;t<L;t++){let s=i[t]*e,c=a[t]*e,l=o[t];for(let e=0;e<L;e++){let u=i[e],d=a[e],f=o[e],p=r[s+u]+(r[s+d]-r[s+u])*f,m=r[c+u]+(r[c+d]-r[c+u])*f;n[t*L+e]=p+(m-p)*l}}return n}function Oe(e,t,n){let r=new Float32Array(L*L),i=.5,a=0;for(let o=0;o<t;o++){let t=De(e<<o,n+o*17);for(let e=0;e<r.length;e++)r[e]+=t[e]*i;a+=i,i*=.5}for(let e=0;e<r.length;e++)r[e]/=a;return r}var ke=new Map,H=(e,t,n)=>{let r=e+t+`_`+n,i=ke.get(r);return i||ke.set(r,i=e===`n`?De(t,3):Oe(t,n,9)),i},U=()=>H(`n`,256,1),W=()=>H(`f`,5,3);function Ae(e,t,n,r,i,a,o,s,c=1){for(let l=0;l<i;l++){t+=Math.cos(r),n+=Math.sin(r),r+=(o()-.5)*s;let i=Math.ceil(a+1);for(let r=-i;r<=i;r++)for(let o=-i;o<=i;o++){let i=Math.hypot(r,o),s=c*B(a+.5-i);if(s<=0)continue;let l=(Math.round(n)+r&R)*L+(Math.round(t)+o&R);s>e[l]&&(e[l]=s)}}return[t,n,r]}function G(e,t,n,r,i,a){e[t]=B(n)*255,e[t+1]=B(r)*255,e[t+2]=B(i)*255,e[t+3]=B(a)*255}function je(e,t,n,r){let{joint:i=1.2,bevel:a=3,tone:o,grain:s,gAmp:c=.1,jointC:l=.24,bev:u=.12,stain:d=null,sAmp:f=.12}=r;for(let r=0;r<L;r++)for(let p=0;p<L;p++){let[m,h,g,_,v]=n(p,r),y=r*L+p,b=t+y*4,x=Math.min(h,g,_-h,v-g),S=o(m,p,r),C=1+(s[y]-.5)*2*c+(d?(d[y]-.5)*2*f:0);if(x<a){let e=Math.min(h,g)<=Math.min(_-h,v-g)?1:-1;C+=e*u*(1-x/a)}let w=1-V(i*.5,i*.5+1,x),T=e=>e*C*(1-w)+l*(.9+.3*s[y])*w;G(e,b,T(S[0]),T(S[1]),T(S[2]),.55+.4*(1-w)-(s[y]-.5)*.3)}}var Me=[(e,t)=>{let n=U(),r=W(),i=L/100,a=new Float32Array(L*L),o=new Float32Array(L*L),s=new Float32Array(L*L),c=new Float32Array(1e4),l=new Float32Array(1e4),u=new Float32Array(1e4);for(let e=0;e<1e4;e++)c[e]=e%100+.12+.76*z(e,1,3),l[e]=(e/100|0)+.12+.76*z(e,2,3),u[e]=.3+.34*z(e,3,3);for(let e=0;e<L;e++)for(let t=0;t<L;t++){let n=t/i,r=e/i,d=n|0,f=r|0,p=9,m=0;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++){let i=(f+e+100)%100*100+(d+t+100)%100,a=Math.abs(n-c[i]),o=Math.abs(r-l[i]);a>50&&(a=100-a),o>50&&(o=100-o);let s=(a+o*.35>o+a*.35?a+o*.35:o+a*.35)/u[i];s<p&&(p=s,m=i)}let h=e*L+t,g=B(1.25-p);a[h]=g;let _=z(m,5,3);s[h]=z(m,6,3)-.5,o[h]=.34+V(.05,.45,g)*(_>.93?.42:_>.6?.21:_>.25?.14:.03)}for(let i=0;i<L*L;i++){let c=i&R,l=i>>9,u=a[(l+1&R)*L+c]-a[(l-1&R)*L+c]+a[l*L+(c+1&R)]-a[l*L+(c-1&R)],d=1.13*o[i]*(1+B(u,-.7,.7)*.3)*(.9+.2*r[i])*(.92+.16*n[i]),f=s[i]*.14*B(a[i]*2);G(e,t+i*4,d*(1+f),d,d*(1-f),.32+.42*a[i]+(n[i]-.5)*.35)}},(e,t)=>{let n=Oe(4,4,23),r=H(`f`,9,3),i=Oe(5,3,57),a=Ee(77),o=new Float32Array(L*L).fill(0),s=new Float32Array(L*L),c=new Float32Array(L*L);for(let e=0;e<4;e++){let e=34+a()*74,t=24+a()*46,n=a()*L,r=a()*L,i=a()<.65?-.06-a()*.05:.06,c=a()<.5,l=c?t:e,u=c?e:t;for(let e=0;e<u;e++)for(let t=0;t<l;t++){let a=(r+e&R)*L+(n+t&R),c=Math.min(t,e,l-t,u-e);o[a]=i,c<1.6&&(s[a]=Math.max(s[a],.4))}}let l=(e,t,n,r,i,o,c)=>{let u=n;for(let d=0;d<r;d+=7)[e,t]=Ae(s,e,t,u,7,i,a,.12,o*(.75+.25*a())),u=n+(a()-.5)*.95,c&&a()<.05&&l(e,t,n+(a()<.5?1:-1)*(.7+a()*.6),18+a()*40,i*.6,o*.75,!1)};for(let e=0;e<3;e++)l(a()*L,a()*L,.02,120+a()*170,.32,.72,!0);for(let e=0;e<4;e++)l(a()*L,a()*L,Math.PI/2,60+a()*110,.3,.66,!0);for(let e=0;e<22;e++){let e=a()*L,t=a()*L,n=3+a()*a()*12,i=.18+a()*.42;for(let a=-n*1.5;a<=n*1.5;a++)for(let o=-n*1.5;o<=n*1.5;o++){let s=(t+a&R)*L+(e+o&R),l=i*(1-V(.45,1,Math.hypot(o,a)/n+(r[s]-.5)*1.1));l>c[s]&&(c[s]=l)}}for(let a=0;a<L*L;a++)G(e,t+a*4,.5+(n[a]-.5)*.55+(r[a]-.5)*.16+o[a],s[a],c[a],V(.28,.76,i[a]))},(e,t)=>{let n=U(),r=W(),i=H(`f`,48,2),a=new Float32Array(L*L);for(let e=0;e<L*L;e++){let t=e&R,r=e>>9,o=z(t>>1,r>>1,31),s=z(t,r,33);a[e]=.5+(o>.9?.55:o<.13?-.62:0)+(s-.5)*.5+(i[e]-.5)*.7+(n[e]-.5)*.3}je(e,t,(e,t)=>{let n=L/6,r=L/4,i=Math.floor(t/n),a=(e+i%2*r*.5)%L,o=Math.floor(a/r);return[i*16+o,a-o*r,t-i*n,r,n]},{joint:2.6,bevel:5,bev:.15,jointC:.17,grain:a,gAmp:.105,stain:r,sAmp:.13,tone:e=>{let t=z(e,1,5),n=z(e,2,5),r=z(e,9,5),i=t<.24?.375:t>.86?.6:.46+.09*n;return[i*(1.015+.03*r),i,i*(.935+.05*n)]}});let o=Ee(63);for(let n=0;n<26;n++){let r=o()*L,i=o()*L,a=n<6?6+o()*8:2+o()*2.2,s=n<6?.16:.34;for(let n=-a-1;n<=a+1;n++)for(let o=-a-1;o<=a+1;o++){let c=1-s*(1-V(.6,1,Math.hypot(o,n)/a)),l=t+((i+n&R)*L+(r+o&R)<<2);e[l]*=c,e[l+1]*=c,e[l+2]*=c}}},(e,t)=>{let n=U(),r=W(),i=L/16;je(e,t,(e,t)=>{let n=Math.floor(e/i),r=Math.floor(t/i),a=((n-r)%4+4)%4,o=e-n*i,s=t-r*i;return a===0?[(n&15)<<5|r&15,o,s,64,i]:a===1?[(n-1&15)<<5|r&15,o+i,s,64,i]:a===2?[(n&15)<<5|r-1&15|1024,o,s+i,i,64]:[(n&15)<<5|r&15|1024,o,s,i,64]},{joint:1.8,bevel:5,bev:.15,jointC:.26,grain:n,gAmp:.14,stain:r,sAmp:.12,tone:e=>{let t=z(e,3,7),n=.44+.14*z(e,4,7);return t<.26?[n*1.18,n*.88,n*.76]:t<.55?[n*1.05,n,n*.9]:[n,n,n*.99]}})},(e,t)=>{let n=H(`f`,48,2),r=W(),i=[],a=Ee(9),o=[84,62,96,70,88,112],s=0;for(let e of o){let t=[0],n=0;for(;n<362;)n+=74+a()*84,t.push(Math.round(n));t.push(L),i.push([s,e,t,Math.floor(a()*L)]),s+=e}je(e,t,(e,t)=>{let n=0;for(;n<i.length-1&&t>=i[n+1][0];)n++;let[r,a,o,s]=i[n],c=e+s&R,l=0;for(;l<o.length-2&&c>=o[l+1];)l++;return[n*32+l,c-o[l],t-r,o[l+1]-o[l],a]},{joint:5,bevel:10,bev:.13,jointC:.25,grain:n,gAmp:.22,stain:r,sAmp:.13,tone:e=>{let t=z(e,5,3),n=z(e,6,3),r=.44+.14*t;return[r*1.03,r*(.97+.03*n),r*(.84+.14*n)]}})},(e,t)=>{let n=U(),r=W(),i=L/32;je(e,t,(e,t)=>{let n=Math.floor(t/i),r=(e+n%2*i*.5)%L,a=Math.floor(r/i);return[n*64+a,r-a*i,t-n*i,i,i]},{joint:1.4,bevel:3,bev:.1,jointC:.33,grain:n,gAmp:.1,stain:r,sAmp:.08,tone:e=>{let t=e%64,n=e/64|0,r=Math.sin(t/32*Math.PI*2)*3.2,i=z(e,7,1);return Math.abs(((n-r)%16+16)%16-8)<2.4?[.27+.06*i,.36+.06*i,.45+.07*i]:[.55+.07*i,.54+.07*i,.5+.07*i]}})},(e,t)=>{let n=U(),r=W(),i=H(`f`,48,2);for(let a=0;a<L*L;a++){let o=a&R,s=a>>9,c=Math.min(o%256,256-o%256,s%256,256-s%256),l=.5*(.8+.4*r[a])*(.93+.14*n[a])*(.94+.12*i[a]);z(o,s,3)>.988&&(l*=.72),c<1.5?l*=.62:c<4&&(l*=1.07),G(e,t+a*4,l*1.01,l,l*.98,.5+(n[a]-.5)*.4)}},(e,t)=>{let n=U(),r=H(`n`,128,1),i=H(`f`,9,3),a=W();for(let o=0;o<L*L;o++){let s=.5*(.62+.42*n[o]+.24*r[o])*(.86+.28*i[o]),c=V(.56,.78,a[o]);G(e,t+o*4,s*(1+.42*c),s*(1+.08*c),s*(1-.1*c),n[o])}},(e,t)=>{let n=U(),r=H(`f`,9,3);for(let i=0;i<L*L;i++){let a=z((i&R)>>1,i>>10,5),o=.5*(.66+.6*r[i])*(.88+.24*n[i]);a>.95&&(o*=1.35),G(e,t+i*4,o*1.02,o,o*.96,r[i])}},(e,t)=>{let n=H(`f`,48,2),r=W(),i=L/8;je(e,t,(e,t)=>{let n=Math.floor(e/i),r=Math.floor(t/i);return[r*8+n,e-n*i,t-r*i,i,i]},{joint:2.4,bevel:5,bev:.13,jointC:.22,grain:n,gAmp:.2,stain:r,sAmp:.16,tone:(e,t,n)=>{let r=z(e,8,2),i=Math.min(t,n,L-t,L-n),a=Math.abs(t-L/2)+Math.abs(n-L/2);if(i<20)return[.29,.285,.28];if(a>92&&a<112)return[.33,.3,.27];if(a<=92)return[.6+.03*r,.5+.03*r,.38];{let t=.45+.17*r,n=z(e,11,2);return[t*1.01,t*(.965+.02*n),t*(.86+.09*n)]}}})}],Ne=Me.length;function Pe(){let e=new Uint8Array(L*L*4*Me.length);return Me.forEach((t,n)=>t(e,n*L*L*4)),ke=new Map,e}var K=null,Fe=null;function Ie(){if(K)return K;K=new y(null,512,512,Ne),K.format=O,K.type=d,K.colorSpace=``,K.wrapS=K.wrapT=A,K.minFilter=j,K.magFilter=u,K.generateMipmaps=!0,K.anisotropy=2;let e=e=>{K.image.data=e,K.needsUpdate=!0};return Fe=new Promise(t=>{let n=!1,r=()=>{n||(n=!0,e(Pe()),t())},i=null;try{i=new Worker(new URL(new URL(`ground_worker-DFv5p7PO.js`,import.meta.url).href,``+import.meta.url),{type:`module`})}catch{r();return}let a=setTimeout(()=>{i.terminate(),r()},15e3);i.onmessage=r=>{clearTimeout(a),i.terminate(),n||(n=!0,e(r.data),t())},i.onerror=()=>{clearTimeout(a),i.terminate(),r()}}),K}var Le=()=>(Ie(),Fe),Re=new Set([1,2,3,4,5,7,11,16,17]),ze=new Set([1,2,3,4,7,11,16,17]),Be=[[/^\s*nf\s*>\s*0\.005\s*$/,e=>ze.has(e)],[/^\s*glass\s*>\s*0\.004\s*$/,e=>Re.has(e)],[/^\s*lit\s*>\s*0\.004\s*$/,e=>Re.has(e)]],Ve=e=>({fKind:e,openK:e>.5&&(e<4.5||e===7||e===11||e>15.5),tower:e===3||e===11});function He(e){let t=[],n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i];if(a===`(`)n++;else if(a===`)`)n--;else if(!n&&a===`|`&&e[i+1]===`|`)return[e];else!n&&a===`&`&&e[i+1]===`&`&&(t.push(e.slice(r,i)),r=i+2,i++)}return t.push(e.slice(r)),t}var Ue=/\s*(fKind|openK|tower|\d+\.?\d*|==|!=|<=|>=|<|>|&&|\|\||\(|\)|!)/y;function We(e,t){let n=[];Ue.lastIndex=0;let r=e.trim(),i=0;for(;i<r.length;){Ue.lastIndex=i;let e=Ue.exec(r);if(!e)return null;n.push(e[1]),i=Ue.lastIndex}let a=0,o=()=>{let r=n[a++];if(r===`(`){let t=l();if(n[a++]!==`)`)throw Error(`facade_lean: `+e);return t}return r===`!`?!o():r in t?t[r]:Number(r)},s=()=>{let e=o(),t=n[a];if(!/^(==|!=|<=|>=|<|>)$/.test(t||``))return e;a++;let r=o();return t===`==`?e===r:t===`!=`?e!==r:t===`<`?e<r:t===`>`?e>r:t===`<=`?e<=r:e>=r},c=()=>{let e=s();for(;n[a]===`&&`;){a++;let t=s();e&&=t}return e},l=()=>{let e=c();for(;n[a]===`||`;){a++;let t=c();e||=t}return e},u=l();if(a!==n.length)throw Error(`facade_lean: `+e);return u}function Ge(e,t){let n=He(e);return t.some(e=>n.every(t=>{for(let[n,r]of Be)if(n.test(t))return r(e);let n=We(t,Ve(e));return n===null||!!n}))}function Ke(e,t,n,r){let i=0;for(;t<e.length;t++)if(e[t]===n)i++;else if(e[t]===r&&--i===0)return t;throw Error(`facade_lean: סוגריים`)}function qe(e,t){let n=e.replace(/\/\/[^\n]*/g,``),r=``,i=0,a=/\bif\s*\(|[{]/g;for(;;){a.lastIndex=i;let e=a.exec(n);if(!e)return r+n.slice(i);if(e[0]===`{`){let t=Ke(n,e.index,`{`,`}`);r+=n.slice(i,t+1),i=t+1;continue}r+=n.slice(i,e.index);let o=e.index,s=``;for(;;){let e=/^\s*(else\s+)?if\s*(?=\()/.exec(n.slice(o)),r=o+e[0].length,i=Ke(n,r,`(`,`)`),a=n.slice(r+1,i),c=/^\s*\{/.exec(n.slice(i+1)),l=c?Ke(n,i+1+c[0].length-1,`{`,`}`)+1:n.indexOf(`;`,i)+1;Ge(a,t)&&(s+=`${s?`
else `:``}if (${a})${n.slice(i+1,l)}`),o=l;let u=/^\s*else\b(\s+if\b)?/.exec(n.slice(o));if(!u)break;if(!u[1]){let e=o+u[0].length,t=n.indexOf(`{`,e),r=Ke(n,t,`{`,`}`)+1;s+=s?`
else `+n.slice(t,r):n.slice(t,r),o=r;break}}r+=s,i=o}}var Je={PLAIN:0,PUNCHED:1,RIBBON:2,CURTAIN:3,SHOP:4,METAL:5,TILES:6,VILLA:7,CONTAINER:8,LAMP:9,ROOF:10,GLASS:11,GLOW:12,LOUVER:13,STORE:14,AWNING:15,ASHLAR:18,INDOOR:19,LOGGIA:16,INDUS:17,ROCK:30,MASON:31,FINE:32,CARPAINT:33,CARGLASS:34,ASPHALT:20,PAVERS:21,CURB:22,GRASS:23,STONE:24,CONCRETE:25,DIRT:26,KERB:27,DECK:28,MARK:29},Ye={uNight:{value:0},uLit:{value:.5},uSkyTop:{value:new k(4886745)},uSkyHor:{value:new k(12575733)},uSun:{value:new v(.3,.8,.2)},uSunCol:{value:new k(16774373)},uFakeEnv:{value:1},uTime:{value:0},uWet:{value:0},uIntDist:{value:420},uLampTex:{value:null},uLampGrid:{value:new S(0,0,1/16,0)},uLampCol:{value:[new v,new v,new v,new v]},uLampSl\u006fts:{value:0},uCheap:{value:new S(0,0,0,0)},uAmb:{value:1},uGndTex:{value:null},uGoodsTex:{value:null},uHead:{value:new S(0,0,0,0)},uHeadDir:{value:new S(0,-1,0,0)},uGrid:N.uGrid,uGridOn:N.uGridOn,tcSea:F.tcSea,tcSnow:F.tcSnow,tcHold:F.tcHold,tcRain:F.tcRain,tcVegG:F.tcVegG},Xe=`
${fe} uniform vec3 tcVegG;
${pe}
uniform float uNight; uniform float uLit; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uFakeEnv; uniform float uTime; uniform float uWet; uniform float uIntDist; uniform vec4 uCheap; uniform float uAmb;
${de}float gPw = 1.0; // יש חשמל בנקודה הזאת
#define uNightE (uNight * gPw)
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ if (uCheap.x > 0.5) return 0.5; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm2(vec2 p){ if (uCheap.x > 0.5) return 0.5; return vnoise(p) * 0.6 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.1; }
// aa > 0 תמיד (סבב 3): smoothstep עם קצוות זהים = חלוקה באפס בזמן קומפילציה (D3D11 X4008 ב-Windows)
// r4-gfx-buildings: מעבר לינארי ברוחב הפיקסל במקום ארבעה smoothstep (אותו מראה, כשליש מהחישוב)
float bmask(vec2 p, vec2 lo, vec2 hi, vec2 aa){ vec2 k = 0.5 / max(aa, vec2(1e-4)); vec2 a = clamp((p - lo) * k + 0.5, 0.0, 1.0) * clamp((hi - p) * k + 0.5, 0.0, 1.0); return a.x * a.y; }
vec3 skyRefl(vec3 r){
  float up = clamp(r.y, -1.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyTop, sqrt(max(up, 0.0)));
  vec3 gnd = mix(uSkyHor * 0.62, vec3(0.24, 0.23, 0.21) * (1.0 - uNight * 0.85), smoothstep(0.0, 0.45, -up));
  vec3 c = mix(gnd, sky, smoothstep(-0.10, 0.06, up));
  if (uNight < 0.99) {
    // sd^12 ו-sd^192 בכפל בלבד (במקום pow)
    float sd = max(dot(r, uSun), 0.0) / max(length(r) * length(uSun), 1e-4);
    float s4 = sd * sd; s4 *= s4; float s12 = s4 * s4 * s4, sp = s12 * s12; sp *= sp; sp *= sp; sp *= sp;
    c += uSunCol * (sp * 6.0 + s12 * 0.25) * (1.0 - uNight);
  }
  return c;
}
`,Ze=`
attribute vec2 aFac; attribute vec4 aPar;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
`,Qe=`
vFac = aFac; vPar = aPar;
vec4 cwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cwp = instanceMatrix * cwp;
#endif
vWPos = cwp.xyz;
`,$e=`
gPw = gridPw(vWPos.xz);
float fKind = floor(vPar.x + 0.5);
float seed = floor(vPar.y + 0.5); float flH = max(vPar.z, 0.5); float ex = vPar.w;
// r4-gfx-buildings: השבר של aPar.y — גובה ראש הקיר (מתחת לגג/לכרכוב): צל המרזב וכרכוב לכל בניין בלי משולשים. 0 = לא ידוע
float wallTop = (vPar.y - seed) > 0.004 ? (vPar.y - seed) * 142.2222 : 0.0;
float glass = 0.0;       // כמה זכוכית בפיקסל
float lit = 0.0;         // כמה אור מבפנים (לילה)
vec3 litCol = vec3(1.0, 0.85, 0.62);
float rough = 0.85; float metal = 0.0; vec3 emis = vec3(0.0);
vec3 base = diffuseColor.rgb;
vec2 f = vFac;
vec2 aa = vec2(fwidth(f.x), fwidth(f.y / flH)) * 0.75 + 1e-4;
float far = smoothstep(0.18, 0.55, max(aa.x, aa.y));
float nf = 1.0 - far;
float col = floor(f.x); float fu = fract(f.x);
float flr = floor(f.y / flH); float fv = fract(f.y / flH);
float rnd = h31(vec3(seed, col, flr));
float rnd2 = h31(vec3(seed + 7.0, col + 131.0, flr + 77.0));
vec3 glassTint = vec3(0.075, 0.10, 0.12);
float avgCov = 0.0;
float jit = 0.0;
float gF0 = 0.13; vec3 gTint = vec3(1.0);   // כמה הזכוכית מחזירה שמיים במבט ישר, ובאיזה גוון
float roomK = 1.0;                          // כמה רואים את החדר ביום
float lobG = 0.0;                           // זכוכית של לובי (הפנים שלו מצוירים בענף שלו)
// ---- המרחב של הקיר: כיוון המבט והשמש ביחס לקיר, במטרים — לעומק אמיתי בפתחים (parallax) בלי משולשים ----
vec3 dWx = dFdx(vWPos), dWy = dFdy(vWPos);
float dUx = dFdx(f.x), dUy = dFdy(f.x);
vec3 Vw = vWPos - cameraPosition; float camD = length(Vw); Vw /= max(camD, 1e-3);
bool openK = fKind > 0.5 && (fKind < 4.5 || fKind == 7.0 || fKind == 11.0 || fKind > 15.5);
vec3 Ng = openK || fKind == 14.0 || fKind == 5.0 ? normalize((vec4(vNormal, 0.0) * viewMatrix).xyz) : vec3(0.0, 0.0, 1.0);
vec3 Tg = vec3(1.0, 0.0, 0.0);
float bw = 3.0, sunF = 0.0, sunOn = 0.0;
vec2 m2 = vec2(3.0, flH), pk = vec2(0.0), sk = vec2(0.0);
vec3 vd = vec3(0.0, 0.0, 1.0), sN = uSun;
if (nf > 0.005 && openK) {   // רק בקיר עם פתחים, ורק כשרואים אותם
  Tg = normalize(vec3(-Ng.z, 0.0, Ng.x) + vec3(1e-5, 0.0, 0.0));
  bw = clamp(length(vec2(dot(dWx, Tg), dot(dWy, Tg))) / max(length(vec2(dUx, dUy)), 1e-5), 0.3, 12.0);
  m2.x = bw;
  vd = vec3(dot(Vw, Tg), Vw.y, max(-dot(Vw, Ng), 0.05));
  pk = clamp(vd.xy / vd.z, -5.0, 5.0) / m2;             // כמה תאים זזים לכל מטר עומק
  sunF = dot(sN, Ng);
  sk = clamp(vec2(dot(sN, Tg), sN.y) / max(sunF, 0.08), -6.0, 6.0) / m2;
  sunOn = smoothstep(0.02, 0.14, sunF) * (1.0 - uNight);
}
vec2 wuv = vec2(fu, fv);                                   // המקום על מישור הזכוכית (אחרי העומק)
vec4 winR = vec4(0.0, 0.0, 1.0, 1.0);
float wShade = 1.0;                                        // צל הפתח על הזכוכית והמסגרת
// הבדלי גוון רחבים בקיר (זול — פועל גם ב-low, במקום הרעש): לא לוח צבע אחיד
vec2 pw = vec2(vWPos.x + vWPos.z, vWPos.y);
float blot = (far > 0.995 || fKind == 3.0 || fKind == 11.0 || fKind == 14.0) ? 0.0 : sin(pw.x * 0.37 + pw.y * 0.19 + seed) * sin(pw.y * 0.43 - pw.x * 0.13);
if (fKind == 1.0 || fKind == 4.0 || fKind == 16.0) {
  // חלונות בודדים (מגורים, אבן, לבן, דייגים): רוחב לפי fract(ex), וריאנט לפי floor(ex): 0 חווה, 1 אבן/תריסים, 2 מגורים/תריס גלילה.
  // ex >= 10 — קטע קיר מעל חנויות (בלי יסוד/לכלוך תחתון; קומה 0 כאן היא כבר קומה א׳)
  // ex >= 20 — חיפוי אבן בקומת הקרקע · ex >= 40 — עמודות מפרצים בצבע מבטא
  // ex >= 80·m — חומר הקיר (r4): 1 לבנים, 2 לוחות בטון טרומי, 3 טיח עם חריצים אופקיים
  // fKind 16 — עמודת מרפסות (בליטה אמיתית): כל מפרץ הוא מרפסת עמוקה עם מעקה
  float stack = step(15.5, fKind);
  float mat = floor(ex / 80.0);
  float exM = ex - mat * 80.0;
  float accent = step(39.5, exM);
  float exA = exM - accent * 40.0;
  float clad = step(19.5, exA);
  float exC = exA - clad * 20.0;
  float upper = step(9.5, exC);
  float exb = exC - upper * 10.0;
  float ww = (fKind == 4.0) ? 0.5 : mix(0.30, 0.62, fract(exb));
  float variant = floor(exb);
  float island = (variant == 1.0 && flH < 3.0) ? 1.0 : 0.0;   // דייגים (קומה נמוכה)
  float bH = h31(floor(base * 255.0) + vec3(1.7, 3.1, 5.3));  // לבניין (צבע הקודקוד אחיד לכל הבניין)
  float sc = fract(bH * 292.37);
  vec3 shc = island > 0.5
    ? (sc < 0.55 ? vec3(0.11, 0.30, 0.52) : sc < 0.8 ? vec3(0.13, 0.40, 0.42) : vec3(0.18, 0.36, 0.22))
    : variant == 0.0 ? vec3(0.36, 0.24, 0.15)
    : (sc < 0.34 ? vec3(0.17, 0.32, 0.21) : sc < 0.52 ? vec3(0.13, 0.28, 0.40) : sc < 0.8 ? vec3(0.38, 0.25, 0.15) : vec3(0.78, 0.78, 0.74));
  float pn = 0.5 + 0.38 * blot;
  if (uCheap.x < 0.5) { pn = vnoise(pw * 0.45) * 0.65 + 0.175; if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf; }
  base *= 0.92 + 0.14 * pn;
  float low = 1.0 - upper;
  // ---- החומר ----
  float stoneW = (variant == 1.0 && flH > 3.05) ? 1.0 : (clad > 0.5 && flr < 0.5 && f.y >= 0.0) ? 2.0 : 0.0;
  if (stoneW > 0.5) {
    // אבן מסותתת: נדבכים בגבהים מתחלפים, מישקים דקים וגוון שונה לכל אבן
    if (stoneW > 1.5) base = vec3(0.80, 0.71, 0.55) * (0.9 + 0.16 * fract(bH * 119.89)) * (0.94 + 0.1 * pn);
    vec2 st2 = vec2(f.x * 4.6, f.y / 0.31); st2.x += floor(st2.y) * 0.37 + 0.5 * h21(vec2(floor(st2.y), seed));
    vec2 aa2 = vec2(aa.x * 4.6, aa.y * flH / 0.31) * 1.3;
    float fade = 1.0 - smoothstep(0.22, 0.6, max(aa2.x, aa2.y));
    if (fade > 0.01) {
      float joint = 1.0 - bmask(fract(st2), vec2(0.025, 0.05), vec2(0.975, 0.95), aa2);
      vec2 sid = floor(st2) + vec2(seed, 3.0), fs = fract(st2);
      float bv = h21(sid);
      // חלק מהאבנים כפולות (מישק באמצע), שפה עליונה מוארת ותחתונה מוצלת, וסיתות גס מקרוב
      if (bv > 0.58) { float hj = 1.0 - smoothstep(0.012, 0.012 + aa2.x, abs(fs.x - 0.5)); joint = max(joint, hj); bv = fract(bv * 9.7 + step(0.5, fs.x) * 0.43); }
      float rel = 0.10 * smoothstep(0.78, 0.95, fs.y) - 0.16 * (1.0 - smoothstep(0.05, 0.24, fs.y));
      if (aa2.x < 0.06) rel += 0.10 * (h21(floor(vec2(f.x * 46.0, f.y * 17.0))) - 0.5) * (1.0 - aa2.x * 16.6);
      base *= 1.0 + rel * fade;
      vec3 stT = mix(vec3(1.03, 0.98, 0.90), vec3(0.95, 0.97, 1.02), h21(sid + 11.0));
      base *= mix(vec3(1.0), stT * (0.86 + 0.24 * bv) * (1.0 - 0.26 * joint), fade);
    }
  } else if (mat == 1.0) {
    // לבנים: שורות 9 ס"מ, מישק בהיר, גוון לכל לבנה
    vec2 bk = vec2(f.x * 10.0, f.y / 0.095); bk.x += mod(floor(bk.y), 2.0) * 0.5;
    vec2 aa2 = vec2(aa.x * 10.0, aa.y * flH / 0.095) * 1.3;
    float fade = 1.0 - smoothstep(0.25, 0.7, max(aa2.x, aa2.y));
    float joint = 0.22;
    if (fade > 0.01) { joint = 1.0 - bmask(fract(bk), vec2(0.03, 0.08), vec2(0.97, 0.92), aa2); base *= mix(1.0, 0.80 + 0.34 * h21(floor(bk) + seed), fade); }
    base = mix(base, base * 0.55 + vec3(0.26, 0.23, 0.19), joint * 0.6 * mix(0.35, 1.0, fade) * step(0.01, fade));
    // נדבך לבנים עומדות מעל כל קומה
    base *= 1.0 - 0.12 * bmask(vec2(0.5, fv), vec2(0.0, 0.93), vec2(1.0, 0.99), aa);
  } else if (mat == 2.0) {
    // לוחות בטון טרומי: תפר לכל מפרץ וקומה, גוון שונה ללוח
    float jn = 1.0 - bmask(vec2(fu, fv), vec2(0.012, 0.01), vec2(0.988, 0.99), aa);
    base *= (0.93 + 0.10 * h31(vec3(seed + 5.0, col, flr))) * (1.0 - 0.30 * jn * nf);
  } else if (mat == 3.0) {
    // טיח עם חריצים אופקיים בקומת הקרקע (רוסטיקה)
    float g3 = fract(f.y / 0.48); float aa3 = aa.y * flH / 0.48;
    base *= 1.0 - 0.22 * low * step(flr, 0.5) * (1.0 - smoothstep(0.05, 0.05 + aa3 + 0.02, min(g3, 1.0 - g3))) * (1.0 - smoothstep(0.3, 0.7, aa3));
  }
  if (accent > 0.5) {
    float ac = fract(bH * 230.27);
    vec3 accC = ac < 0.3 ? vec3(0.62, 0.33, 0.22) : ac < 0.55 ? vec3(0.34, 0.44, 0.52) : ac < 0.8 ? vec3(0.45, 0.52, 0.34) : vec3(0.50, 0.44, 0.37);
    float period = 3.0 + floor(fract(bH * 49.01) * 3.0);
    float isAcc = step(mod(col + floor(bH * 7.0), period), 0.5);
    base = mix(base, accC * (0.92 + 0.14 * pn), isAcc);
  }
  vec3 wallC = base;
  // מגע עם הקרקע: יסוד כהה, לכלוך נתזים והצללה שדועכת כלפי מעלה
  base *= 1.0 - low * (0.26 * exp(-max(f.y, 0.0) * 1.1) + 0.05 * (1.0 - smoothstep(0.0, 5.0, f.y)));
  float plinth = low * (1.0 - smoothstep(0.50, 0.50 + aa.y * flH + 0.02, f.y));
  base = mix(base, base * vec3(0.56, 0.55, 0.54) + vec3(0.02), plinth);
  // פס קומה (שפת התקרה / נדבך): לחלק מהבניינים בלבד, עם צל מתחתיו (לפי השמש) — לא לכל בית
  float slabOn = (flr > 0.5 || upper > 0.5) ? 1.0 : 0.0;
  float bandB = (variant == 1.0 || fract(bH * 70.63) < 0.55) ? 1.0 : 0.0;
  float slabB = bmask(vec2(0.5, fv), vec2(0.0, -0.1), vec2(1.0, variant == 1.0 ? 0.065 : 0.05), aa) * slabOn * bandB;
  base = mix(base, min(base * 1.12 + 0.05, vec3(1.0)), slabB * mix(0.9, 0.45, far));
  base *= 1.0 - 0.24 * smoothstep(0.90, 0.995, fv) * nf * bandB;
  // ראש הקיר: כרכוב בהיר (גג שטוח) וצל המרזב מתחתיו — אורך הצל לפי גובה השמש
  if (wallTop > 0.0) {
    float dT = wallTop - f.y;
    float shL = 0.22 + 0.45 * sunOn * clamp(sk.y * flH, 0.0, 3.0);
    float eA = 1.0 - smoothstep(shL * 0.75, shL + 0.12 + aa.y * flH, dT);
    base *= 1.0 - 0.42 * eA;
    base *= 1.0 - 0.14 * exp(-max(dT, 0.0) * 0.9);
  }
  // מה בכל מפרץ (r8-doors: בלי דלת מצוירת בקירות צד — דלת יש רק בחזית, buildings.js · entrance): מרפסת שקועה (טור שלם), או חלון עם תריסים
  float bayH = h31(vec3(seed + 3.0, col, 1.0));
  float balP = island > 0.5 ? 0.16 : variant == 2.0 ? (fract(exb) > 0.47 ? 0.34 : 0.18) : 0.0;
  float isBal = ((slabOn > 0.5 && bayH < balP) || stack > 0.5) ? 1.0 : 0.0;
  float wx0 = 0.5 - ww * 0.5, wx1 = 0.5 + ww * 0.5;
  // סוג הפתח לבניין: חלון רגיל / חלון גבוה (כמעט עד הרצפה) / חלון רחב ונמוך — ולא אותה תבנית בכל בית
  float wt = fract(bH * 155.49);
  float wy0 = variant == 1.0 ? 0.26 : wt < 0.28 ? 0.13 : wt > 0.80 ? 0.36 : 0.27, wy1 = wt > 0.80 ? 0.78 : 0.81;
  winR = vec4(wx0, wy0, wx1, wy1);
  float m = 0.0, m0 = 0.0, clo = 0.0;
  float roll = 0.0;
  float slatA = 1.0 - smoothstep(0.3, 0.8, aa.y * flH * 9.0);
  float slat = mix(0.9, 0.80 + 0.20 * smoothstep(0.25, 0.75, fract(f.y * 9.0)), slatA);
  float shut = 0.0;   // כמה מהשטח תריסים (לממוצע במרחק)
  float sideB = variant == 1.0 ? step(rnd2, island > 0.5 ? 0.8 : 0.6) : variant == 0.0 ? 1.0 : step(bH, 0.42) * step(rnd2, 0.85);
  float railT = fract(bH * 169.31);      // סוג המעקה: טיח מלא / מוטות / זכוכית
  vec3 railCol = railT > 0.62 ? min(wallC * 1.08 + 0.03, vec3(1.0)) : railT > 0.30 ? (bH > 0.7 ? vec3(0.80, 0.80, 0.78) : vec3(0.10, 0.11, 0.12)) : vec3(0.42, 0.55, 0.58);
  float railAvg = railT > 0.62 ? 0.95 : railT > 0.30 ? 0.42 : 0.55;
  if (far > 0.995) {
    // מסלול מהיר כשהמפרץ קטן מפיקסל: רק הממוצעים (מרפסת כהה / גוון התריסים)
    base = isBal > 0.5 ? mix(base * 0.42, railCol, 0.38 * railAvg) : mix(base, shc, 0.22 * sideB);
    shut = sideB * ww;
  } else if (isBal > 0.5) {
    // מרפסת עמוקה (1.3 מ'): קיר אחורי עם דלת זכוכית, רצפה, תקרה וקירות צד — הקרן נכנסת פנימה, והשמש מציירת קו צל
    vec4 R = stack > 0.5 ? vec4(0.025, 0.055, 0.975, 0.955) : vec4(0.07, 0.03, 0.93, 0.92);
    float D = 1.3;
    m0 = bmask(vec2(fu, fv), R.xy, R.zw, aa);
    vec2 q = vec2(fu, fv) + pk * D;
    vec3 bk = wallC;
    float inB = step(R.x, q.x) * step(q.x, R.z) * step(R.y, q.y) * step(q.y, R.w);
    vec2 e = q + sk * D;
    float sl = sunOn * step(R.x, e.x) * step(e.x, R.z) * step(R.y, e.y) * step(e.y, R.w);
    float ao = 0.46 + 0.16 * (1.0 - smoothstep(0.0, 0.9, abs(q.x - 0.5) * 1.6)) - 0.12 * smoothstep(0.55, 0.95, q.y);
    bk *= inB > 0.5 ? mix(ao, 0.98, sl) : (q.y < R.y ? 0.62 : q.y > R.w ? 0.34 : 0.46);
    if (inB < 0.5 && q.y < R.y) bk = mix(bk, vec3(0.42, 0.38, 0.33), 0.5);
    vec4 dr = rnd < 0.5 ? vec4(0.16, 0.03, 0.62, 0.80) : vec4(0.36, 0.03, 0.86, 0.80);
    winR = dr; wuv = q;
    m = bmask(q, dr.xy, dr.zw, aa) * inB * m0;
    float drF = (bmask(q, dr.xy - vec2(0.02, 0.1), dr.zw + vec2(0.02), aa) * inB * m0 - m);
    bk = mix(bk, vec3(0.78), clamp(drF, 0.0, 1.0) * 0.7);
    wShade = mix(0.55, 1.0, sl);
    base = mix(base, bk, m0);
    // שפת הרצפה (הבליטה): בהירה, ומתחתיה התקרה של הקומה שמתחת
    base = mix(base, min(wallC * 1.10 + 0.04, vec3(1.0)), stack * (1.0 - m0) * 0.8);
    float railH = 0.38;
    float rail = bmask(vec2(fu, fv), vec2(R.x, -0.1), vec2(R.z, railH), aa) * step(R.y - 0.02, fv);
    float topRail = bmask(vec2(fu, fv), vec2(R.x, railH - 0.025), vec2(R.z, railH), aa);
    float barW = 26.0;
    float barA = 1.0 - smoothstep(0.25, 0.6, aa.x * barW);
    float bars = mix(0.34, 1.0 - smoothstep(0.14, 0.28, abs(fract(fu * barW) - 0.5)), barA);
    float railM = railT > 0.62 ? rail : railT > 0.30 ? clamp(topRail + (rail - topRail) * bars, 0.0, 1.0) : max(topRail, rail * 0.45);
    base = mix(base, railCol * (1.0 - 0.12 * rail * smoothstep(railH, 0.05, fv)), railM);
    base = mix(base, mix(wallC * 0.42, railCol, 0.38 * railAvg), far);
    m *= 1.0 - railM;
  } else {
    float streak = bmask(vec2(fu, fv), vec2(wx0 + 0.02, 0.0), vec2(wx1 - 0.02, wy0 - 0.05), aa) * smoothstep(0.0, wy0, fv);
    base *= 1.0 - 0.09 * streak * nf;
    float side = sideB;
    shut = side * ww;
    // רק באזור החלון והתריסים (הקיר שביניהם לא משלם על כל המסכות)
    if (abs(fu - 0.5) < ww + 0.05 + aa.x * 2.0 && fv > wy0 - 0.26 - aa.y * 2.0 && fv < wy1 + 0.08 + aa.y * 2.0) {
    // חלון שקוע בקיר: אדן בולט עם צל, מזוזות ומשקוף בעומק אמיתי, ובחלק מהבניינים — מסגרת אבן מסביב
    m0 = bmask(vec2(fu, fv), winR.xy, winR.zw, aa);
    float closed = side * step(rnd2, 0.2);
    float D = variant == 1.0 ? 0.34 : 0.20;
    vec2 q = vec2(fu, fv) + pk * D;
    wuv = q;
    float inB = bmask(q, winR.xy, winR.zw, aa);
    m = m0 * mix(inB, 1.0, max(far, closed));
    if (sunOn > 0.0) wShade = mix(1.0, mix(0.62, 1.0, bmask(q + sk * D, winR.xy, winR.zw, aa + 0.01)), sunOn * nf);
    float surr = (variant == 1.0 || fract(bH * 101.03) < 0.4) ? 1.0 : 0.0;
    float frm = (bmask(vec2(fu, fv), vec2(wx0 - 0.035, wy0 - 0.03), vec2(wx1 + 0.035, wy1 + 0.05), aa) - m0) * surr;
    float sill = bmask(vec2(fu, fv), vec2(wx0 - 0.05, wy0 - 0.05), vec2(wx1 + 0.05, wy0 - 0.01), aa);
    float sillSh = bmask(vec2(fu, fv), vec2(wx0 - 0.045, wy0 - 0.08 - 0.035 * sunOn), vec2(wx1 + 0.045, wy0 - 0.05), aa);
    vec3 light = min(wallC * 1.13 + 0.045, vec3(1.0));
    base = mix(base, light, clamp(frm, 0.0, 1.0) * nf);
    base = mix(base, base * 0.55, sillSh * nf);
    base = mix(base, light, sill * nf);
    // פני העומק: משקוף כהה מלמטה, אדן מואר, מזוזה מוצלת
    vec3 rev = wallC * (q.y > winR.w ? 0.36 : q.y < winR.y ? 0.98 : (vd.x * dot(sN, Tg) < 0.0 ? 0.80 : 0.52));
    base = mix(base, rev, m0 * (1.0 - inB) * (1.0 - closed) * nf);
    // תריסים צדדיים מעץ: באבן/באי (רוב החלונות) ובחלק מבתי המגורים; חלקם סגורים; צל דק לידם
    vec2 shY = vec2(winR.y, winR.w);
    float sh = side * (bmask(vec2(fu, fv), vec2(wx0 - ww * 0.5 - 0.01, shY.x), vec2(wx0 - 0.01, shY.y), aa)
                     + bmask(vec2(fu, fv), vec2(wx1 + 0.01, shY.x), vec2(wx1 + ww * 0.5 + 0.01, shY.y), aa)) * (1.0 - closed);
    float shSh = side * (1.0 - closed) * bmask(vec2(fu, fv), vec2(wx0 - ww * 0.5 - 0.02, shY.x - 0.035), vec2(wx1 + ww * 0.5 + 0.03, shY.y), aa);
    base *= 1.0 - 0.22 * shSh * (1.0 - m0) * nf;
    base = mix(base, shc * slat, clamp(sh + closed * m0, 0.0, 1.0) * nf);
    m *= 1.0 - closed; clo = closed;
    // (r7-look) לא כל חלון זהה: מתחת לחלק מהם מזגן עם צל, ועל אדנים אחרים אדנית פרחים
    float xk = fract(rnd * 7.13 + rnd2 * 3.71);
    if (nf > 0.02 && xk < 0.36 && slabOn > 0.5) {
      vec2 ap = vec2((fu - 0.5) * bw, (fv - wy0) * flH), aM = vec2(aa.x * bw, aa.y * flH);
      if (xk < 0.18 && wy0 > 0.2 && variant != 1.0) {
        ap.x -= (xk - 0.09) * 3.0;
        float bx = bmask(ap, vec2(-0.40, -0.72), vec2(0.40, -0.19), aM);
        float shA = bmask(ap, vec2(-0.36, -0.90), vec2(0.50, -0.25), aM + 0.03) * (1.0 - bx);
        float rr = length(ap - vec2(-0.10, -0.455)), fan = 1.0 - smoothstep(0.19 - aM.x, 0.19 + aM.x, rr);
        vec3 acC = vec3(0.70, 0.69, 0.66) * (0.86 + 0.5 * (ap.y + 0.72)) * mix(1.0, 0.36 + 0.22 * step(0.5, fract(rr * 22.0)), fan);
        base = mix(base * (1.0 - 0.45 * shA * nf), acC, bx * nf);
      } else if (xk > 0.18) {
        float gt = 0.20 + 0.10 * sin(ap.x * 17.0 + rnd * 9.0) + 0.05 * sin(ap.x * 41.0), hwF = ww * bw * 0.5 - 0.02;
        float pot = bmask(ap, vec2(-hwF, -0.10), vec2(hwF, 0.06), aM), pl = bmask(ap, vec2(-hwF, 0.0), vec2(hwF, gt), aM) * (1.0 - pot);
        float dt = h21(floor(ap * 15.0) + seed);
        vec3 flC = xk < 0.25 ? vec3(0.62, 0.08, 0.10) : xk < 0.31 ? vec3(0.72, 0.42, 0.08) : vec3(0.52, 0.14, 0.44);
        vec3 grC = mix(vec3(0.07, 0.17, 0.04) * (0.7 + 0.9 * dt), flC, step(0.68, dt) * step(aM.x, 0.05));
        base = mix(base, mix(vec3(0.42, 0.20, 0.12), grC, pl), max(pot, pl) * nf);
        m *= 1.0 - max(pot, pl) * nf;
      }
    }
    // תריס גלילה (מגורים בלי תריסים צדדיים): ארגז מעל החלון והתריס חצי סגור
    if (variant == 2.0 && side < 0.5) {
      float yT = winR.w - (rnd2 - 0.4) * 0.85;
      roll = rnd2 > 0.4 ? smoothstep(yT - aa.y, yT + aa.y, q.y) : 0.0;
      vec3 rc2 = mix(vec3(0.70, 0.69, 0.66), wallC, 0.35) * slat * wShade;
      base = mix(base, rc2, roll * m * nf);
    }
    }
    if (variant == 2.0 && side < 0.5) shut = (rnd2 - 0.4) * 0.6 * ww * step(0.4, rnd2);
    // במרחק: התריסים בממוצע (צבע מעט לכיוון התריס)
    base = mix(base, mix(base, shc, 0.22 * side), far);
  }
  avgCov = ww * (winR.w - winR.y) * 0.85 * (1.0 - 0.5 * clamp(shut / max(ww, 0.01), 0.0, 1.0)) * (1.0 - 0.4 * isBal);
  glass = mix(m * (1.0 - roll), avgCov, far);
  if (uNight > 0.004) {
  // לכל בניין שיעור אחר של חלונות דולקים; במרחק — אשכולות חלונות (לא זוהר אחיד על כל הקיר)
  float pL = clamp(uLit * ((variant == 1.0 && flH > 3.05) ? 1.1 : 1.05) * mix(0.5, 1.5, fract(bH * 84.61)), 0.0, 0.95);
  float cl = step(h31(vec3(seed + 41.0, floor(f.x * 0.5), flr)), pL);
  lit = mix(step(rnd, pL) * m * (1.0 - roll * 0.9), avgCov * mix(0.12, 0.95, cl), far);
  float onW = step(rnd, pL);
  litCol = rnd2 < 0.74 ? vec3(1.0, 0.66, 0.34) : rnd2 < 0.92 ? vec3(1.0, 0.84, 0.62) : vec3(0.72, 0.85, 1.0);
  // האור מהחדר נשפך על המרפסת ועל שולי החלון
  emis += wallC * litCol * onW * uNightE * nf * m0 * (1.0 - m) * (1.0 - roll) * (1.0 - clo) * (isBal > 0.5 ? 0.30 * exp(-1.6 * abs(wuv.x - 0.5 * (winR.x + winR.z))) : 0.10);
  }
}
else if (fKind == 2.0) {
  // סרט חלונות (משרדים): פס זכוכית שקוע לכל קומה, עמודונים, ולוחות חיפוי עם תפרים. ex: 0 חלק, 1 צלעות אנכיות,
  // 2 סרט גבוה עם גגון הצללה, 3 עמודים בולטים בין המפרצים
  float variant = floor(ex + 0.5);
  float y0R = variant == 2.0 ? 0.24 : 0.32, y1R = variant == 2.0 ? 0.90 : 0.86;
  float D = 0.32;
  float q = fv + pk.y * D, qx = f.x + pk.x * D;
  // (r7-look) גרעין אנכי (מדרגות ומעליות) שחוצה את הסרטים כל 6–10 מפרצים, בגוון משלו — הקיר לא רצף אחד של פסים זהים
  float bR = h31(floor(base * 255.0) + vec3(6.7, 1.9, 3.3)), perR = 6.0 + floor(bR * 5.0);
  float core = step(mod(col + floor(bR * 17.0), perR), 0.5) * step(3.5, flH * 2.0);
  vec3 coreC = bR < 0.35 ? vec3(0.42, 0.24, 0.16) : bR < 0.65 ? vec3(0.20, 0.23, 0.27) : vec3(0.60, 0.53, 0.42);
  float pier = variant == 3.0 ? 1.0 - bmask(vec2(fu, 0.5), vec2(0.11, 0.0), vec2(0.89, 1.0), aa) : 0.0;
  float slit = bmask(vec2(fu, 0.5), vec2(0.40, 0.0), vec2(0.60, 1.0), aa);   // חלון צר לכל הגובה בגרעין
  float m0 = bmask(vec2(0.5, fv), vec2(0.0, y0R), vec2(1.0, y1R), aa) * (1.0 - pier) * (1.0 - core * (1.0 - slit));
  float inB = bmask(vec2(0.5, q), vec2(0.0, y0R), vec2(1.0, y1R), aa);
  float m = m0 * mix(inB, 1.0, far);
  float mull = 1.0 - bmask(vec2(fract(qx * 2.0), 0.5), vec2(0.035, 0.0), vec2(0.965, 1.0), aa * 2.0);
  winR = vec4(0.0, y0R, 1.0, y1R); wuv = vec2(fract(qx), q);
  vec3 wallC = mix(base, coreC, core * 0.85) * (0.95 + 0.05 * blot);
  float jn = 1.0 - bmask(vec2(fu, 0.5), vec2(0.008, 0.0), vec2(0.992, 1.0), aa);
  wallC *= (0.95 + 0.08 * h31(vec3(seed, col, flr + 3.0))) * (1.0 - 0.28 * jn * nf);
  if (variant == 1.0) wallC *= mix(0.92, 0.80 + 0.24 * smoothstep(0.2, 0.8, abs(fract(f.x * 6.0) - 0.5) * 2.0), 1.0 - smoothstep(0.2, 0.6, aa.x * 6.0));
  // צל הרצועה הבולטת על הסרט, ונטיפים מתחתיו
  wallC *= 1.0 - 0.10 * smoothstep(y0R - 0.16, y0R, fv) * step(fv, y0R);
  wallC = mix(wallC, wallC * 1.10, bmask(vec2(0.5, fv), vec2(0.0, y1R), vec2(1.0, y1R + 0.035), aa) * nf);
  avgCov = (y1R - y0R) * (variant == 3.0 ? 0.78 : 1.0) * (1.0 - 0.8 * core);
  vec3 rev = wallC * (q > y1R ? 0.34 : 0.92);
  base = mix(wallC, rev, m0 * (1.0 - inB) * nf);
  wShade = mix(1.0, mix(0.58, 1.0, 1.0 - smoothstep(-0.02, 0.02, q + sk.y * D * (variant == 2.0 ? 2.5 : 1.0) - y1R)), sunOn * nf);
  glass = mix(m * (1.0 - mull * 0.85), avgCov, far);
  base = mix(base, vec3(0.30, 0.32, 0.34), m * mull * nf);
  if (uNight > 0.004) {
  // משרדים: קומות שלמות דולקות או חשוכות, וכמה חדרים בודדים
  float flOn = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.30);
  float rm = step(rnd, uLit * 0.36);
  lit = mix(max(flOn * step(0.2, rnd2), rm) * m, max(flOn * 0.5, rm * 0.8) * avgCov, far);
  litCol = h21(vec2(seed, flr)) < 0.62 ? vec3(1.0, 0.76, 0.48) : vec3(0.88, 0.94, 1.0);
  }
  gF0 = 0.20; gTint = vec3(0.80, 0.92, 1.0); roomK = 0.7;
  rough = 0.6;
}
else if (fKind == 3.0 || fKind == 11.0) {
  // קיר מסך: זכוכית מחזירה שמיים, עמודונים בעומק אמיתי ולוחות ספנדרל. ex: 0 — מסגרת כהה, 1 — מסגרת בהירה,
  // 2 — סנפירים אנכיים בהירים (עמוקים), 3 — פסים אופקיים אטומים לסירוגין, 4 — שבכת בטון עמוקה, 5 — עמודי אבן כל 3 מפרצים
  // ex >= 10 — מגדל גבוה: קומות טכניות (רפפות כהות) כל 19 קומות
  // ex >= 20 — לובי בקומת הקרקע: מואר בלילה תמיד (אור חם על המדרכה)
  float lobby = step(19.5, ex);
  float hiT = step(9.5, ex) * (1.0 - lobby);
  float variant = floor(ex - hiT * 10.0 - lobby * 20.0 + 0.5);
  vec3 tint0 = base;
  if (far > 0.99) {
    // רחוק: ממוצע המסגרת והזכוכית; בלילה — אשכולות חלונות
    avgCov = variant == 3.0 ? 0.55 : variant == 2.0 ? 0.78 : variant == 4.0 ? 0.60 : variant == 5.0 ? 0.72 : 0.92;
    vec3 fc = variant == 0.0 ? tint0 * 0.22 + vec3(0.035) : variant == 1.0 ? vec3(0.52, 0.56, 0.60) : vec3(0.70, 0.69, 0.66);
    float techF = hiT * step(6.0, flr) * step(mod(flr + floor(h31(floor(tint0 * 255.0) + vec3(1.7, 3.1, 5.3)) * 12.0), 19.0), 0.5);
    base = mix(mix(tint0 * 0.42, fc, 1.0 - avgCov), fc * 0.31, techF);
    glass = avgCov * (1.0 - 0.92 * techF);
    if (uNight > 0.004) {
      float clF = h31(vec3(seed + 5.0, floor(f.x * 0.5), flr)), flF = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.22);
      lit = lobby > 0.5 ? 0.68 : max(flF * 0.35, step(clF, uLit * 0.36)) * (0.25 + 0.45 * fract(clF * 37.0)) * (1.0 - techF);
      float lcF = fract(clF * 2.9 + 0.45 * flF);
      litCol = lobby > 0.5 ? vec3(1.0, 0.80, 0.54) : lcF < 0.62 ? vec3(1.0, 0.70, 0.38) : lcF < 0.85 ? vec3(1.0, 0.86, 0.66) : vec3(0.74, 0.87, 1.0);
    }
    glassTint = tint0 * 0.36;
    gTint = mix(vec3(0.74), clamp(tint0 * 2.2, 0.0, 1.10), 0.44);
    gF0 = variant == 1.0 ? 0.46 : 0.38; roomK = 0.45; metal = 0.25; rough = 0.35;
    if (fKind == 11.0) { gF0 = 0.14; gTint = vec3(1.0); roomK = 1.0; }
  } else {
  float cu = variant == 4.0 ? fract(f.x * 0.5) : variant == 5.0 ? fract(f.x / 3.0) : fu;
  float cs = variant == 4.0 ? 0.5 : variant == 5.0 ? 0.33333 : 1.0;    // תאים לכל מפרץ
  float mw = variant == 2.0 ? 0.10 : variant == 4.0 ? 0.10 : variant == 5.0 ? 0.12 : 0.028;
  float y0R = variant == 4.0 ? 0.12 : 0.06;
  float y1R = variant == 3.0 ? 0.62 : variant == 4.0 ? 0.88 : 0.965;
  float D = variant == 2.0 ? 0.42 : variant == 4.0 ? 0.65 : variant == 5.0 ? 0.40 : variant == 3.0 ? 0.22 : 0.10;
  vec2 aaC = vec2(aa.x * cs, aa.y);
  vec4 R = vec4(mw, y0R, 1.0 - mw, y1R);
  vec2 c0 = vec2(cu, fv), q = c0 + pk * vec2(cs, 1.0) * D;
  if (variant == 2.0 || variant == 5.0) { R.y = -1.0; R.w = 2.0; }
  float m0 = bmask(c0, R.xy, R.zw, aaC);
  float inB = bmask(q, R.xy, R.zw, aaC);
  float gm = m0 * mix(inB, 1.0, far);
  // קו רצפה דק בזכוכית (סנפירים/עמודים) ולוח ספנדרל אטום
  float sp = 1.0 - bmask(vec2(0.5, q.y - floor(q.y)), vec2(0.0, variant == 5.0 ? 0.26 : 0.20), vec2(1.0, 0.985), aa);
  float spOn = (variant == 0.0 || variant == 1.0 || variant == 2.0 || variant == 5.0) ? 1.0 : 0.0;
  avgCov = variant == 3.0 ? 0.55 : variant == 2.0 ? 0.78 : variant == 4.0 ? 0.60 : variant == 5.0 ? 0.72 : 0.92;
  vec3 stoneP = vec3(0.68, 0.63, 0.55);
  vec3 frameCol = variant == 0.0 ? tint0 * 0.22 + vec3(0.035) : variant == 3.0 ? vec3(0.76, 0.76, 0.74) : variant == 2.0 ? vec3(0.66, 0.69, 0.72)
                : variant == 4.0 ? vec3(0.74, 0.72, 0.68) : variant == 5.0 ? stoneP : vec3(0.52, 0.56, 0.60);
  // (r7-look) בטון ואבן מקרוב: מישקים בין הלוחות, גוון שונה לכל לוח ונזילות מתחת לאדן — לא צבע אחיד וחלק
  if (variant > 3.5 && nf > 0.02) {
    vec2 ej = vec2(min(cu, 1.0 - cu) / cs, min(fv, 1.0 - fv)), wj = vec2(0.012) + aa;
    float jq = max(1.0 - smoothstep(wj.x * 0.5, wj.x, ej.x), 1.0 - smoothstep(wj.y * 0.4, wj.y * 0.8, ej.y));
    float dr = h21(vec2(floor(f.x * 9.0), flr + seed));
    frameCol *= mix(1.0, (0.91 + 0.13 * h31(vec3(seed + 9.0, floor(f.x * cs + 0.5), floor(f.y / flH + 0.5)))) * (1.0 - 0.34 * jq) * (0.965 + 0.05 * blot)
      * (1.0 - 0.13 * step(0.55, dr) * smoothstep(0.0, y0R, fv) * step(fv, y0R)), nf);
  }
  vec3 rev = frameCol * (q.y > R.w ? 0.36 : q.y < R.y ? 0.95 : (vd.x * dot(sN, Tg) < 0.0 ? 0.82 : 0.50));
  float dark = 0.42;
  vec3 gBase = tint0 * dark;
  base = mix(frameCol, mix(rev, gBase, inB), m0);
  base = mix(base, mix(tint0 * 0.42, frameCol, 1.0 - avgCov), far);
  wuv = vec2(cu + (q.x - cu), q.y); winR = R;
  if (variant == 2.0 || variant == 5.0) winR = vec4(mw, 0.06, 1.0 - mw, 0.97);
  if (D > 0.15 && sunOn > 0.0) wShade = mix(1.0, mix(0.60, 1.0, bmask(q + sk * vec2(cs, 1.0) * D, R.xy, R.zw, aaC + 0.01)), sunOn * nf);
  glass = mix(gm, avgCov, far);
  // קומות טכניות: רפפות כהות כל כמה קומות במגדלים גבוהים
  float tech = hiT * step(6.0, flr) * step(mod(flr + floor(h31(floor(tint0 * 255.0) + vec3(1.7, 3.1, 5.3)) * 12.0), 19.0), 0.5);
  base = mix(base, frameCol * 0.35 * mix(1.0, 0.75 + 0.5 * step(0.5, fract(f.y * 3.0)), nf), tech);
  glass *= 1.0 - 0.92 * tech;
  // מסד גרניט כהה לאורך המדרכה
  if (lobby < 0.5) {
    float sk0 = (1.0 - smoothstep(0.42, 0.42 + aa.y * flH, f.y)) * step(-0.01, f.y);
    base = mix(base, vec3(0.15, 0.148, 0.145) * (0.85 + 0.3 * h21(vec2(floor(f.x * 1.5), seed))) * (1.0 + 0.5 * smoothstep(0.38, 0.41, f.y)), sk0); glass *= 1.0 - sk0;
  }
  float panel = h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr));   // גם גוון הלוח (בלי הגרלה נוספת)
  if (uNight > 0.004) {
  float flOn = step(h31(vec3(seed + 21.0, 4.0, flr)), uLit * 0.22);
  float litR = max(flOn * step(0.22, panel), step(panel, uLit * 0.34)) * (1.0 - tech);
  float cl = h31(vec3(seed + 5.0, floor(f.x * 0.5), flr));
  lit = mix(litR * gm * (1.0 - 0.8 * sp * spOn) * (0.65 + 0.35 * fv), max(flOn * 0.35, step(cl, uLit * 0.36)) * (0.25 + 0.45 * fract(cl * 37.0)) * (1.0 - tech), far);
  lit = mix(lit, glass * (0.55 + 0.25 * fv), lobby);
  float lc = mix(panel * 2.9, cl * 2.9, step(0.5, far)) + 0.45 * flOn;
  litCol = fract(lc) < 0.62 ? vec3(1.0, 0.70, 0.38) : fract(lc) < 0.85 ? vec3(1.0, 0.86, 0.66) : vec3(0.74, 0.87, 1.0);
  if (lobby > 0.5) litCol = vec3(1.0, 0.80, 0.54);
  }
  glassTint = tint0 * 0.36 * (0.85 + 0.3 * fract(panel * 7.3 + col * 0.31));
  // לכל לוח זכוכית זווית מעט אחרת — ההשתקפות נשברת בין הלוחות
  jit = (panel - 0.5) * 0.075;
  gTint = mix(vec3(0.74), clamp(tint0 * 2.2, 0.0, 1.10), 0.44) * mix(1.0, 0.72, sp * spOn * nf);
  gF0 = variant == 1.0 ? 0.46 : 0.38; roomK = 0.45 * (1.0 - sp * spOn);
  if (fKind == 11.0) { gF0 = 0.14; gTint = vec3(1.0); roomK = 1.0; }
  metal = 0.25; rough = 0.35;
  // (r7-look) במבט קרוב מהמדרכה הזכוכית פחות מראה ויותר חלון: רואים את החדרים ולא לוח כחול אחיד
  float nr = 1.0 - smoothstep(12.0, 60.0, camD);
  gF0 *= 1.0 - 0.42 * nr; roomK = min(roomK * (1.0 + 1.3 * nr), 1.0);
  // לא כל העמודות זהות: בכל בניין רצועה אנכית בגוון אחר כל 7–12 מפרצים
  if (lobby < 0.5 && variant < 1.5) {
    float bc = h31(floor(tint0 * 255.0) + vec3(4.1, 8.3, 2.9)), per = 7.0 + floor(bc * 6.0);
    float strip = step(mod(col + floor(bc * 23.0), per), 1.5);
    gTint *= 1.0 - 0.34 * strip; glassTint *= 1.0 - 0.45 * strip;
  }
  // לובי (r7-look): קומת הקרקע של המגדלים הייתה שורת לוחות ריקים. עכשיו עמודי חיפוי, דלתות כניסה עם ידיות, גגון כהה, ומאחורי
  // הזכוכית אולם בעומק אמיתי: קיר עץ ואבן, מעליות, דלפק קבלה, צמחים, רצפה מבריקה ותקרה עם גופי תאורה
  if (lobby > 0.5 && nf > 0.01 && f.y > 0.0) {
    float lh = h31(floor(tint0 * 255.0) + vec3(9.1, 2.3, 4.7));
    float xm = fu * bw, y = f.y, ax = aa.x * bw, ay = aa.y * flH, tp = flH - 0.92;
    float p3 = mod(col, 3.0), dB = step(abs(mod(col + floor(lh * 5.0), 6.0) - 1.0), 0.5);
    float xL = mix(0.035, 0.27, step(p3, 0.5)), xR = bw - mix(0.035, 0.27, step(1.5, p3));
    vec3 clad = lh < 0.35 ? vec3(0.56, 0.48, 0.37) : lh < 0.7 ? vec3(0.13, 0.135, 0.145) : vec3(0.50, 0.50, 0.49);
    float jt = min(abs(fract(y / 0.9) - 0.5), 0.5);
    clad *= (0.90 + 0.16 * h21(vec2(floor(y / 0.9), floor((col + 1.0) / 3.0) + seed))) * (1.0 - 0.35 * smoothstep(0.5 - 0.012 - ay, 0.5, jt));
    vec2 pX = vec2(xm, y), aX = vec2(ax, ay);
    float open = bmask(pX, vec2(xL, mix(0.20, 0.0, dB)), vec2(xR, tp), aX);
    float fr = 1.0 - bmask(vec2(0.5, y), vec2(0.0, 0.0), vec2(1.0, 2.52), aX) * 1.0;
    fr *= 1.0 - bmask(vec2(0.5, y), vec2(0.0, 2.60), vec2(1.0, 9.0), aX);                       // משקוף ב-2.56 מ'
    float mid = 0.5 * (xL + xR);
    fr = max(fr, dB * step(y, 2.55) * max(1.0 - smoothstep(0.022, 0.022 + ax, abs(xm - mid)), 1.0 - smoothstep(0.05, 0.05 + ax, min(xm - xL, xR - xm))));
    float hd = dB * bmask(vec2(abs(xm - mid), y), vec2(0.07, 0.75), vec2(0.105, 1.65), aX);
    vec3 fas = mix(vec3(0.055, 0.058, 0.064), clad, step(tp + 0.30, y)) * (1.0 - 0.35 * smoothstep(0.25, 0.0, y - tp - 0.30) * step(tp + 0.30, y));
    vec3 wl0 = mix(clad, fas, step(tp, y)) * (1.0 - 0.32 * exp(-y * 2.2));
    // הפנים
    float px = f.x * bw; vec3 room; vec2 qB = vec2(px, y) + pk * m2 * 6.0;
    if (qB.y > 3.7) {
      float t = (3.7 - y) / max(vd.y, 1e-3); vec2 c2 = vec2(px + vd.x * t, vd.z * t), lq = fract(c2 / vec2(2.4, 1.5)) - 0.5;
      room = vec3(0.50, 0.48, 0.45) * (0.6 + 0.08 * c2.y) + vec3(1.25, 1.12, 0.90) * (1.0 - smoothstep(0.05, 0.08, abs(lq.y))) * (1.0 - smoothstep(0.36, 0.40, abs(lq.x)));
    } else if (qB.y < 0.0) {
      float t = y / max(-vd.y, 1e-3); vec2 c2 = vec2(px + vd.x * t, vd.z * t), ck = abs(fract(c2 / 1.2) - 0.5);
      room = vec3(0.52, 0.49, 0.44) * (0.50 + 0.09 * c2.y) * (1.0 - 0.25 * smoothstep(0.485, 0.5, max(ck.x, ck.y)));
    } else {
      float cell = floor(qB.x / 4.6), cx = fract(qB.x / 4.6) * 4.6, ch = h21(vec2(cell, floor(lh * 91.0)));
      float wt = fract(lh * 5.3);                                                                  // הקיר לבניין: עץ / שיש בהיר / אבן אפורה
      room = wt < 0.34 ? vec3(0.33, 0.22, 0.13) * (0.62 + 0.38 * step(0.22, fract(qB.x * 5.0)))
        : (wt < 0.7 ? vec3(0.62, 0.59, 0.54) : vec3(0.27, 0.29, 0.31)) * (0.86 + 0.18 * h21(floor(qB / vec2(1.5, 1.23)) + 7.0)) * (1.0 - 0.3 * step(0.97, max(fract(qB.x / 1.5), fract(qB.y / 1.23))));
      if (ch < 0.36) {                                                                           // שתי מעליות בקיר אבן
        room = vec3(0.50, 0.46, 0.40);
        float ex2 = abs(abs(cx - 2.3) - 1.05);
        if (qB.y < 2.35 && ex2 < 0.62) room = vec3(0.46, 0.48, 0.50) * (0.8 + 0.25 * qB.y / 2.35) * step(0.02, ex2);
        room += vec3(0.9, 0.6, 0.2) * step(abs(qB.y - 2.55), 0.05) * step(ex2, 0.2);
      } else if (ch < 0.66) room = mix(room, mix(vec3(0.62, 0.36, 0.16), vec3(0.12, 0.30, 0.42), fract(ch * 31.0)) * (0.7 + 0.5 * step(0.5, fract(qB.x * 0.8 + qB.y * 0.6))), step(abs(cx - 2.3), 1.1) * step(abs(qB.y - 1.9), 0.62));   // תמונה גדולה
      if (ch > 0.74 && qB.y < 1.12 && abs(cx - 2.3) < 1.7) room = mix(vec3(0.24, 0.16, 0.10) * (0.8 + 0.3 * step(0.5, fract(qB.x * 2.5))), vec3(0.95, 0.80, 0.55), step(1.00, qB.y));   // דלפק
      room *= 0.55 + 0.20 * qB.y;
    }
    vec2 qF = vec2(px, y) + pk * m2 * 1.5; float pc = floor(qF.x / 5.2), ph = h21(vec2(pc, 17.0 + floor(lh * 50.0)));
    vec2 pq = vec2(fract(qF.x / 5.2) * 5.2 - 1.4 - 2.4 * ph, qF.y);
    if (ph < 0.62 && abs(pq.x) < 0.6 && pq.y > 0.0 && pq.y < 1.9) {
      float lf = length((pq - vec2(0.0, 1.22)) * vec2(1.6, 1.0)) + 0.13 * sin(pq.x * 23.0 + pq.y * 9.0) * sin(pq.y * 19.0 - pq.x * 11.0);
      room = pq.y < 0.52 && abs(pq.x) < 0.17 + 0.10 * pq.y ? vec3(0.56, 0.54, 0.50) * (0.8 - 0.9 * abs(pq.x)) : lf < 0.56 ? vec3(0.07, 0.20, 0.06) * (0.7 + 1.5 * fract(lf * 5.0 + pq.x * 3.0)) : room;
    }
    float gl2 = open * (1.0 - fr) * (1.0 - hd);
    vec3 b2 = mix(wl0, mix(mix(vec3(0.05, 0.053, 0.058), vec3(0.62, 0.62, 0.60), hd), vec3(0.012), gl2), open);
    base = mix(b2, base, far); glass *= far; lit *= far; lobG = gl2 * nf;
    emis += (room * gl2 * mix(0.40, 0.62, uNight) * mix(1.0, 0.06 + 0.94 * gPw, uNight) * mix(vec3(1.02, 0.97, 0.89), vec3(1.12, 0.92, 0.66), uNight)
           + (1.0 - gl2) * b2 * uNightE * vec3(1.0, 0.80, 0.55) * 0.16 * step(y, tp + 0.3)) * nf;
    gF0 = mix(0.16, gF0, far); gTint = mix(vec3(0.95), gTint, far);
  }
  }
}
else if (fKind == 7.0) {
  // וילה: חלונות ענק מהרצפה לתקרה במסגרת אלומיניום כהה ושקועים, שפת תקרה לבנה, מעקה זכוכית בקומה העליונה,
  // ומפרצים אטומים בחיפוי אבן ירושלמית; לכלוך בתחתית
  float pn = 0.5 + 0.38 * blot;
  if (uCheap.x < 0.5) { pn = vnoise(pw * 0.45) * 0.65 + 0.175; if (nf > 0.02) pn += (vnoise(pw * 2.3 + 5.7) - 0.5) * 0.35 * nf; }
  base *= 0.93 + 0.12 * pn;
  vec3 wallC = base;
  float solidBay = step(h31(vec3(seed, col, 3.0)), 0.3);   // טורים אטומים (חיפוי אבן)
  winR = vec4(0.10, 0.05, 0.90, 0.84);
  float D = 0.42;
  vec2 q = vec2(fu, fv) + pk * D; wuv = q;
  float m0 = bmask(vec2(fu, fv), winR.xy, winR.zw, aa);
  float inB = bmask(q, winR.xy, winR.zw, aa);
  float m = m0 * mix(inB, 1.0, far);
  float frm = m0 * inB - bmask(q, winR.xy + vec2(0.015, 0.02), winR.zw - vec2(0.015, 0.02), aa) * m0;
  // בלי צלב: או קורה אנכית (שתי כנפיים) או קורה אופקית (משקוף עליון) — לעולם לא שתיהן יחד (בקשת הבעלים)
  float mull = mix(bmask(q, vec2(0.49, 0.05), vec2(0.51, 0.84), aa), bmask(q, vec2(0.10, 0.62), vec2(0.90, 0.64), aa), step(0.5, rnd)) * step(flr, 0.5);   // בקומה עם מעקה — בלי מוט נוסף (שלא ייחתך עם קו המעקה)
  // חיפוי אבן במפרצים האטומים
  vec2 st2 = vec2(f.x * 5.0, f.y / 0.36); st2.x += floor(st2.y) * 0.5;
  vec2 aa2 = vec2(aa.x * 5.0, aa.y * flH / 0.36) * 1.3;
  float joint = 1.0 - bmask(fract(st2), vec2(0.02, 0.04), vec2(0.98, 0.96), aa2);
  float fade = 1.0 - smoothstep(0.25, 0.6, max(aa2.x, aa2.y));
  vec3 stoneC = vec3(0.78, 0.69, 0.54) * mix(1.0, (0.86 + 0.24 * h21(floor(st2) + seed)) * (1.0 - 0.24 * joint), fade);
  base = mix(base, stoneC, solidBay);
  // שפת תקרה בהירה וצל מתחתיה
  float slab = bmask(vec2(0.5, fv), vec2(0.0, 0.88), vec2(1.0, 1.1), aa);
  base = mix(base, vec3(0.90, 0.89, 0.86), slab * 0.85);
  base *= 1.0 - 0.28 * bmask(vec2(0.5, fv), vec2(0.0, 0.83), vec2(1.0, 0.88), aa + vec2(0.0, 0.02)) * nf;
  base *= 1.0 - 0.28 * exp(-max(f.y, 0.0) * 1.1);
  vec3 rev = wallC * (q.y > winR.w ? 0.36 : q.y < winR.y ? 0.95 : (vd.x * dot(sN, Tg) < 0.0 ? 0.80 : 0.50));
  base = mix(base, rev, m0 * (1.0 - inB) * (1.0 - solidBay) * nf);
  wShade = mix(1.0, mix(0.60, 1.0, bmask(q + sk * D, winR.xy, winR.zw, aa + 0.01)), sunOn * nf);
  float gl = m * (1.0 - solidBay);
  float fr2 = clamp((frm + mull * m) * (1.0 - solidBay), 0.0, 1.0);
  base = mix(base, vec3(0.10, 0.11, 0.12), fr2 * nf);
  // מעקה זכוכית בקומות העליונות (מוט עליון דק וזכוכית בהירה)
  float rail = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, -0.1), vec2(1.0, 0.33), aa) * (1.0 - solidBay);
  float rTop = step(0.5, flr) * bmask(vec2(fu, fv), vec2(0.0, 0.31), vec2(1.0, 0.335), aa) * (1.0 - solidBay);
  avgCov = 0.6;
  glass = mix(gl * (1.0 - fr2), avgCov * 0.62, far);
  lit = mix(step(rnd, uLit) * glass, uLit * avgCov * 0.62, far);
  base = mix(base, vec3(0.8, 0.82, 0.83), rTop * nf);
  glass *= 1.0 - 0.35 * rail * nf;
  base = mix(base, vec3(0.50, 0.62, 0.64), 0.35 * rail * nf * m0);
  litCol = vec3(1.0, 0.7, 0.4);
  gF0 = 0.16;
}
else if (fKind == 17.0) {
  // אולם / מחסן (r4): u במטרים, ex — גובה הקיר. שלושה חיפויים: פח גלי אנכי, לוחות סנדוויץ' אופקיים, לוחות בטון.
  // בכל 9 מ' מודול: שער גלילה / סרט חלונות עליון / דלת, מרזב ביניהם, יסוד בטון ורצועת צבע בראש הקיר
  float bId = h31(floor(base * 255.0) + vec3(1.7, 3.1, 5.3));   // לבניין — אותו חיפוי בכל הקירות
  float tp = floor(bId * 2.99);
  vec3 wallC = base;
  float metre = aa.y * flH;
  if (tp < 0.5) wallC *= mix(0.92, 0.80 + 0.22 * smoothstep(0.15, 0.6, abs(fract(f.x * 3.0) - 0.5) * 2.0), 1.0 - smoothstep(0.25, 0.7, aa.x * 3.0));
  else if (tp < 1.5) { float j = abs(fract(f.y / 1.1) - 0.5) * 2.0; wallC *= (0.95 + 0.07 * h21(vec2(floor(f.y / 1.1), floor(f.x / 6.0) + seed))) * (1.0 - 0.32 * smoothstep(1.0 - 0.05 - metre * 1.8, 1.0, j) * (1.0 - smoothstep(0.3, 0.8, metre))); }
  else { vec2 pq = abs(fract(vec2(f.x / 4.5, 0.25)) - 0.5) * 2.0; wallC = mix(vec3(0.60, 0.58, 0.54), wallC, step(ex * 0.62, f.y)) * (0.94 + 0.09 * h21(vec2(floor(f.x / 4.5), seed))) * (1.0 - 0.35 * smoothstep(1.0 - 0.02 - aa.x * 0.45, 1.0, pq.x) * nf); }
  wallC *= 0.94 + 0.07 * blot;
  // נזילות חלודה/אבק מהראש כלפי מטה
  float stk = h21(vec2(floor(f.x * 1.7), seed)); wallC *= 1.0 - 0.16 * step(0.72, stk) * smoothstep(ex * (0.25 + 0.5 * stk), ex, f.y) * (1.0 - smoothstep(0.4, 1.0, aa.x * 1.7));
  float dT = ex - f.y;
  // רצועת צבע בראש הקיר וצל המרזב
  float acH = fract(bId * 17.3);
  vec3 acc = acH < 0.3 ? vec3(0.62, 0.13, 0.07) : acH < 0.55 ? vec3(0.72, 0.38, 0.05) : acH < 0.8 ? vec3(0.06, 0.20, 0.42) : vec3(0.10, 0.12, 0.13);
  wallC = mix(wallC, acc, 1.0 - smoothstep(0.85, 0.85 + metre, dT));
  wallC *= 1.0 - 0.35 * (1.0 - smoothstep(0.15, 0.4 + metre, dT));
  // יסוד בטון
  float pl = 1.0 - smoothstep(0.85, 0.85 + metre, f.y);
  wallC = mix(wallC, vec3(0.42, 0.41, 0.39), pl);
  wallC *= 1.0 - 0.30 * exp(-max(f.y, 0.0) * 1.0);
  base = wallC;
  float mod9 = floor(f.x / 9.0), mu = f.x - mod9 * 9.0;
  float mh = h21(vec2(mod9, seed + 2.0));
  vec2 aM = vec2(aa.x, metre);
  float D = 0.35; vec2 q = vec2(mu, f.y) + pk * m2 * D;
  if (mh < 0.42) {
    // שער גלילה שקוע במסגרת, עם פסי אזהרה בצדדים
    vec4 R = vec4(2.4, -0.1, 6.6, min(4.6, ex - 2.6));
    float m0 = bmask(vec2(mu, f.y), R.xy, R.zw, aM), inB = bmask(q, R.xy, R.zw, aM);
    float fr = bmask(vec2(mu, f.y), R.xy - vec2(0.28, 0.0), R.zw + vec2(0.28, 0.28), aM) - m0;
    float hz = step(0.5, fract((mu + f.y) * 1.1));
    base = mix(base, mix(vec3(0.05), vec3(0.75, 0.50, 0.03), mix(hz, 0.5, smoothstep(0.3, 0.8, aa.x))), clamp(fr, 0.0, 1.0) * step(f.y, R.w));
    vec3 dc = mh < 0.2 ? vec3(0.55, 0.56, 0.56) : mix(acc, vec3(0.5), 0.35);
    float rib = mix(0.9, 0.78 + 0.24 * step(0.3, fract(q.y * 3.2)), 1.0 - smoothstep(0.3, 0.8, metre * 3.2));
    // השער סגור תמיד (r8-doors: מה שנראה פתוח — נכנסים אליו). למטה קורת נעילה כהה עם שתי ידיות ומנעול
    vec3 dIn = dc * rib;
    dIn = mix(dIn, dc * 0.55, bmask(q, vec2(2.4, -0.1), vec2(6.6, 0.22), aM));
    dIn = mix(dIn, vec3(0.07, 0.075, 0.08), bmask(vec2(abs(q.x - 4.5), q.y), vec2(0.75, 0.42), vec2(1.15, 0.52), aM));
    dIn = mix(dIn, vec3(0.72, 0.60, 0.22), bmask(q, vec2(4.4, 0.10), vec2(4.6, 0.36), aM));
    base = mix(base, mix(wallC * 0.42, dIn * mix(1.0, 0.62, sunOn * step(R.w, q.y + sk.y * flH * D)), inB), m0);
    // פנס קיר מעל השער: כתם אור חם על הפח בלילה
    vec2 lp = vec2(mu - 4.5, f.y - R.w - 0.9);
    emis += base * vec3(1.0, 0.80, 0.52) * uNightE * 0.75 * exp(-(lp.x * lp.x * 0.16 + lp.y * lp.y * (lp.y > 0.0 ? 1.6 : 0.09)));
  } else if (mh < 0.86) {
    // חלונות אולם: מלבן רחב עם חלוקה, גבוה מהקרקע
    vec4 R = vec4(1.2, ex - 3.3, 7.8, ex - 1.6);
    float m0 = bmask(vec2(mu, f.y), R.xy, R.zw, aM), inB = bmask(q, R.xy, R.zw, aM);
    float bar = 1.0 - bmask(vec2(fract((q.x - 1.2) / 1.1), 0.5), vec2(0.04, 0.0), vec2(0.96, 1.0), aM);
    base = mix(base, mix(wallC * 0.45, vec3(0.25), inB), m0);
    glass = m0 * inB * (1.0 - bar) * 0.95; lit = glass * step(0.35, h21(vec2(mod9, seed + 9.0))) * 0.8; litCol = vec3(0.92, 0.95, 1.0);
    // דלת אנשים קטנה ליד
    float pd = bmask(vec2(mu, f.y), vec2(0.8, -0.1), vec2(1.8, 2.15), aM) * step(0.62, mh);
    base = mix(base, vec3(0.30, 0.34, 0.36), pd);
    base = mix(base, vec3(0.78), bmask(vec2(mu, f.y), vec2(1.52, 0.98), vec2(1.68, 1.10), aM) * step(0.62, mh)); // ידית
  }
  // מרזב אנכי בין המודולים
  float dp = bmask(vec2(mu, 0.5), vec2(0.18, 0.0), vec2(0.32, 1.0), vec2(aa.x, 1.0));
  base = mix(base, vec3(0.62, 0.63, 0.63), dp * nf * step(f.y, ex - 0.5));
  base *= 1.0 - 0.18 * nf * bmask(vec2(mu, 0.5), vec2(0.32, 0.0), vec2(0.48, 1.0), vec2(aa.x + 0.03, 1.0));
  winR = vec4(0.0, 0.0, 1.0, 1.0); wuv = vec2(fract(mu), fract(f.y / 1.7)); roomK = 0.3; gF0 = 0.12;
  rough = 0.6; metal = tp < 1.5 ? 0.15 : 0.0;
}
else if (fKind == 5.0 || fKind == 8.0) {
  // גלי פח (מחסנים) / מכולה: צלעות אנכיות; במחסן — שורת חלונות עליונה
  float rib = sin(f.x * 6.2832) * 0.5 + 0.5;
  float ribAA = 1.0 - smoothstep(0.3, 0.8, aa.x * 2.0);
  // מכולה מפורטת (containers.js): מסגרת חלקה מסביב, ובקצה — דלתות עם מוטות נעילה, בלי צלעות
  float cFr = 0.0, cDoor = 0.0, cAx = aa.x * 1.4, cAy = aa.y * flH * 1.4;
  if (fKind == 8.0 && ex > 0.5) {
    cFr = 1.0 - smoothstep(0.42 - cAx, 0.42 + cAx, min(f.x, floor(ex) - f.x));
    cFr = max(cFr, 1.0 - smoothstep(0.15 - cAy, 0.15 + cAy, min(f.y, 2.59 - f.y)));
    cDoor = step(abs(ex - 8.0), 0.2);
    ribAA *= (1.0 - cFr) * (1.0 - cDoor);
  }
  base *= mix(1.0, 0.82 + 0.18 * rib, ribAA);
  rough = 0.55; metal = 0.25;
  if (fKind == 8.0) {
    float dirt = fbm2(vWPos.xz * 0.35 + vWPos.y * 0.5);
    base *= (0.85 + 0.25 * dirt) * (0.93 + 0.09 * blot);
    base *= 1.0 - 0.25 * exp(-max(f.y, 0.0) * 2.0);
    rough = 0.6; metal = 0.3;
    if (ex > 0.5) {
      base *= 1.0 - 0.26 * cFr;
      base = mix(base, vec3(0.20, 0.085, 0.035), 0.55 * smoothstep(0.52, 0.74, dirt) * (exp(-max(f.y, 0.0) * 3.2) + 0.35 * cFr)); // חלודה בקורה התחתונה ובמסגרת
      float cu = abs(f.x - 4.0);
      if (cDoor > 0.5) {
        base *= 1.0 - 0.55 * (1.0 - smoothstep(0.05, 0.05 + cAx * 2.0, cu)) - 0.12 * (1.0 - cFr) * step(0.5, fract(f.y * 1.35)); // המישק בין הדלתות, ופח אופקי
        float cb = 1.0 - smoothstep(0.06, 0.06 + cAx * 1.6, min(abs(cu - 0.95), abs(cu - 2.8)));
        float ch = (1.0 - smoothstep(0.045, 0.045 + cAy * 2.0, abs(f.y - 1.05))) * (step(0.95, cu) * step(cu, 1.5) + step(2.25, cu) * step(cu, 2.8)); // ידית קצרה לכל מוט
        float cg = (1.0 - smoothstep(0.13, 0.13 + cAx, abs(cu - 3.55))) * step(abs(fract(f.y * 1.55) - 0.5), 0.13); // צירים
        base = mix(base, vec3(0.40, 0.41, 0.42), max(max(cb, ch) * 0.62, cg * 0.75) * step(0.08, f.y));
      } else if (ex > 20.0) {
        // מספר המכולה: שתי שורות קטנות של תווים ליד הפינה העליונה, ומתחת לרכה — פס לכלוך
        vec2 cq = vec2((f.x - (ex - 9.0)) / 0.62, (f.y - 1.86) / 0.2); vec2 ci = floor(cq);
        float cn = step(0.0, cq.x) * step(ci.x, 10.0) * step(0.0, cq.y) * step(ci.y, 1.0) * step(ci.x, 10.0 - ci.y * 0.0 - (1.0 - ci.y) * 4.0);
        vec2 cc = fract(cq); cn *= step(0.18, cc.x) * step(cc.x, 0.86) * step(0.18, cc.y) * step(cc.y, 0.9) * step(0.28, h21(floor(cc * vec2(3.0, 4.0)) + ci * 7.0 + seed));
        base = mix(base, vec3(0.80), cn * nf * 0.9);
      }
    }
  } else if (ex > 0.5) {
    float m = bmask(vec2(0.5, f.y), vec2(0.0, ex - 2.0), vec2(1.0, ex - 0.8), vec2(1e-4, aa.y * flH));
    glass = m * 0.8;
    lit = m * uLit * 0.6;
    litCol = vec3(0.9, 0.95, 1.0);
  }
}
else if (fKind == 6.0) {
  // רעפים: שורות לפי השיפוע, רעף לפי הרוחב; גוון שונה לכל רעף וכתמי שמש/חזזית רחבים
  float row = floor(f.y / 0.34); float fr = fract(f.y / 0.34);
  float tx = f.x / 0.27 + row * 0.5; float tid = floor(tx); float ft = fract(tx);
  float tv = h21(vec2(tid, row + seed));
  vec3 tc = base * mix(vec3(0.74, 0.70, 0.68), vec3(1.16, 1.20, 1.18), tv);
  float shade = mix(0.55, 1.0, smoothstep(0.0, 0.40, fr)) * mix(1.0, 0.85, smoothstep(0.75, 1.0, fr));
  float groove = 1.0 - 0.38 * smoothstep(0.24, 0.5, abs(ft - 0.5));
  float aaT = smoothstep(0.10, 0.55, max(fwidth(f.y), fwidth(f.x)) * 3.3);
  // מרחוק: השורות נעלמות בהדרגה לפסים רחבים (לא משטח צבע אחד)
  base = mix(tc * shade * groove, base * (0.76 + 0.12 * fract(floor(f.y * 0.98) * 0.618 + seed * 0.37)), aaT);
  base *= (0.94 + 0.10 * sin(vWPos.x * 0.6 + vWPos.z * 0.35) * sin(vWPos.z * 0.5)) * (0.80 + 0.20 * clamp(f.y * 2.0, 0.0, 1.0));   // קצה המרזב כהה
  rough = 0.78;
}
else if (fKind == 10.0) {
  // גג שטוח (r4): לכל גג סוג משלו — סיד לבן, יריעות ביטומן, חצץ, ריצוף מרפסת — עם תפרים, שלוליות יבשות, קולטים ותעלות
  vec2 rp = vWPos.xz;
  float rt = h21(vec2(seed * 0.37 + 1.0, 5.0));
  vec3 rc0 = rt < 0.34 ? vec3(0.66, 0.65, 0.62) : rt < 0.62 ? vec3(0.22, 0.225, 0.23) : rt < 0.84 ? vec3(0.44, 0.41, 0.36) : vec3(0.50, 0.40, 0.32);
  float ra = max(fwidth(rp.x), fwidth(rp.y));
  float bl = sin(rp.x * 0.31 + rp.y * 0.17) * sin(rp.y * 0.41 + seed);
  base = mix(base * 0.45, rc0, 0.85) * (0.93 + 0.10 * bl);
  float sm = rt < 0.62 ? 1.1 : 0.6;
  float sj = abs(fract(rp.x / sm) - 0.5) * 2.0;
  float sj2 = abs(fract(rp.y / (rt < 0.62 ? 6.0 : 0.6)) - 0.5) * 2.0;
  float seam = max(smoothstep(0.94 - ra, 1.0, sj), smoothstep(rt < 0.62 ? 0.985 : 0.94 - ra, 1.0, sj2)) * (1.0 - smoothstep(0.25, 0.8, ra / sm * 2.0));
  base *= 1.0 - (rt < 0.62 || rt > 0.84 ? 0.22 : 0.0) * seam;
  rough = 0.95;
}
else if (fKind == 13.0) {
  // תריסי אוורור/חזית מתכת פסים אופקיים
  float l = sin(f.y * 6.2832 * 2.5) * 0.5 + 0.5;
  float lA = 1.0 - smoothstep(0.15, 0.45, aa.y * flH * 2.5);
  base *= mix(0.88, 0.66 + 0.40 * l, lA);
  base *= 1.0 - 0.25 * exp(-max(f.y, 0.0) * 1.6);
  rough = 0.5; metal = 0.25;
}
// חזית חנות בקומת הקרקע וסוכך (street/shader.js)
${we}
float sGlass = lobG;   // זכוכית בלי חדרים מאחוריה (ויטראז', זהב) — רק השתקפות השמיים
if (fKind == 18.0) {
  float nl = max(vPar.z - 1.0, 0.0);
  if (ex < 1.5) {
    vec2 bs = ex < 0.5 ? vec2(1.2, 0.6) : vec2(1.9, 0.95);
    vec2 t = f / bs; vec2 ta = fwidth(t) + 1e-4;
    t.x += floor(t.y) * 0.5 + 0.23 * h21(vec2(floor(t.y), seed));
    vec2 ft = fract(t); vec2 id = floor(t) + vec2(seed, seed * 0.37);
    float j = 1.0 - bmask(ft, vec2(0.018, 0.035), vec2(0.982, 0.965), ta);
    float fade = 1.0 - smoothstep(0.3, 0.8, max(ta.x, ta.y));
    float bv = h21(id), bw = h21(id + 17.3);
    float k = ex < 0.5 ? 1.0 : 0.45;
    vec3 tone = mix(vec3(1.05, 0.99, 0.90), vec3(0.97, 0.99, 1.02), bw) * (0.90 + 0.18 * bv);
    // סיתות: שפה עליונה בהירה ותחתונה מוצללת לכל אבן
    float chis = smoothstep(0.86, 0.965, ft.y) * 0.09 - smoothstep(0.16, 0.035, ft.y) * 0.10;
    base *= mix(vec3(1.0), tone * (1.0 - 0.30 * j) * (1.0 + chis * (1.0 - j)), fade * k);
    base *= 0.93 + 0.14 * vnoise(vec2(vWPos.x + vWPos.z, vWPos.y) * 0.23);
    rough = 0.88;
    // אור חוזר חם מהאבן שמסביב (הצל של אבן בהירה לא כחול) + תאורת ההצפה בלילה
    emis += base * ((1.0 - uNight) * vec3(0.075, 0.052, 0.026) + uNightE * nl * vec3(0.84, 0.62, 0.42));
  } else if (ex < 2.5) {
    // ויטראז': שבכת עופרת, שמשות בגוונים; ביום — כהה עם השתקפות, בלילה — אור חם של הנברשות מבפנים
    vec2 t = vec2(f.x / 0.62, f.y / 0.78); vec2 ta = fwidth(t) + 1e-4;
    float fade = 1.0 - smoothstep(0.25, 0.7, max(ta.x, ta.y));
    float lead = 1.0 - bmask(fract(t), vec2(0.07, 0.055), vec2(0.93, 0.945), ta);
    float pv = h21(floor(t) + seed);
    float dia = abs(fract(t.x) - 0.5) + abs(fract(t.y) - 0.5);
    vec3 tint = pv < 0.60 ? vec3(1.0, 0.86, 0.60) : pv < 0.80 ? vec3(1.0, 0.62, 0.30) : pv < 0.92 ? vec3(0.50, 0.66, 0.95) : vec3(0.85, 0.32, 0.24);
    tint = mix(vec3(0.98, 0.79, 0.52), mix(tint, vec3(1.0, 0.93, 0.75), step(dia, 0.24)), fade);
    base = mix(vec3(0.085, 0.10, 0.125), tint * 0.17, 0.55) * mix(1.0, 1.0 - 0.75 * lead, fade);
    sGlass = mix(0.78, 1.0 - lead, fade);
    rough = 0.2;
    emis += tint * vec3(1.0, 0.72, 0.40) * nl * uNightE * (0.75 + 0.55 * mix(0.5, pv, fade)) * mix(0.85, 1.0 - 0.85 * lead, fade);
  } else {
    // זהב: מתכתי, משקף את השמיים; בלילה — נצנוץ חם
    sGlass = 0.45; rough = 0.28; metal = 0.55;
    emis += base * (0.10 * (1.0 - uNight) + uNightE * nl * 0.55);
  }
}
// בסיס/יסודות מתחת לקומת הקרקע (בשיפוע): בלי חלונות
if (f.y < 0.0 && fKind > 0.5 && fKind < 18.0 && fKind != 6.0 && fKind != 9.0 && fKind != 10.0 && fKind != 12.0 && fKind != 14.0 && fKind != 15.0) {
  // מסד אבן גס עד הקרקע (קיר תמך בשיפוע), כהה יותר למטה
  glass = 0.0; lit = 0.0;
  float ky = f.y / 0.42; vec2 ks = vec2((vWPos.x * Ng.z - vWPos.z * Ng.x) / 0.74 + 0.6 * h21(vec2(floor(ky), seed)), ky);
  vec2 ka = vec2(fwidth(vWPos.x) + fwidth(vWPos.z), aa.y * flH / 0.42) * 1.3;
  float kf = 1.0 - smoothstep(0.25, 0.6, max(ka.x, ka.y));
  float kj = 1.0 - bmask(fract(ks), vec2(0.03, 0.06), vec2(0.97, 0.94), ka);
  // (r7-look) אבני לקט ברוחב משתנה, בגוונים חמים וקרים, עם שפה מוארת ותחתית מוצלת — במקום בלוקים אפורים וזהים
  float kv = h21(floor(ks) + seed), kx = fract(ks.x);
  if (kv > 0.5) { kj = max(kj, 1.0 - smoothstep(0.02, 0.02 + ka.x, abs(kx - 0.36))); kv = fract(kv * 7.3 + step(0.36, kx) * 0.39); }
  float ks2 = fract(ky), rl = 0.14 * smoothstep(0.70, 0.94, ks2) - 0.22 * (1.0 - smoothstep(0.06, 0.32, ks2));
  rl += 0.13 * (h21(floor(vec2(ks.x * 13.0, ky * 7.0)) + seed) - 0.5) * (1.0 - smoothstep(0.02, 0.08, ka.x));
  vec3 kT = mix(vec3(1.10, 0.97, 0.80), vec3(0.94, 0.98, 1.04), fract(kv * 5.7));
  base = mix(diffuseColor.rgb, vec3(0.50, 0.45, 0.37), 0.7) * 0.76 * mix(vec3(1.0), kT * (0.78 + 0.40 * kv) * (1.0 + rl) * (1.0 - 0.42 * kj), kf);
}
if (fKind == 9.0) {
  // פנס / נורה: זוהר בלילה
  emis = base * uNightE * 4.0;
  base = mix(base, vec3(dot(base, vec3(0.333))), 0.75) * 0.42;   // ביום כבוי: אפור, לא פס כחול
}
if (fKind == 12.0) {
  emis = base * (0.5 + uNight * 2.5) * mix(1.0, 0.03 + 0.97 * gPw, uNight);
  base *= 0.4;
}
// r4-fortress: צוק / אבן גזית / חלק — הדגם במטרים, בלי תלות במתג הרעש של low (זו כל היופי של האבן)
if (fKind > 29.5 && fKind < 32.5) {
  if (fKind < 30.5 && seed > 0.5) {
    // פני הרמה: עפר, חצץ וכתמים (ox — מיקום בעולם)
    vec2 g1 = vWPos.xz * 0.16, gi = floor(g1), gf = fract(g1); gf = gf * gf * (3.0 - 2.0 * gf);
    float gn = mix(mix(h21(gi), h21(gi + vec2(1.0, 0.0)), gf.x), mix(h21(gi + vec2(0.0, 1.0)), h21(gi + vec2(1.0, 1.0)), gf.x), gf.y);
    vec2 pb = vWPos.xz * 6.5; float pa = fwidth(pb.x) + fwidth(pb.y), pv = h21(floor(pb));
    base *= 0.84 + 0.30 * gn;
    base *= 1.0 + (step(0.88, pv) * 0.10 - step(pv, 0.10) * 0.10) * (1.0 - smoothstep(0.3, 1.2, pa));
    rough = 1.0;
  } else if (fKind < 30.5) {
    // צוק: שכבות אופקיות לא אחידות, חריצי סחיפה אנכיים וכתמי פטינה — בלי תאים (שלא ייראה כמו לבנים)
    float wx = vWPos.x * 0.83 + vWPos.z * 0.57;
    float yy = vWPos.y + sin(wx * 0.07) * 1.6 + sin(wx * 0.19 + 2.0) * 0.5;
    float px = fwidth(yy) + fwidth(wx);
    float st = h21(vec2(floor(yy / 1.7), 3.0)), st2 = h21(vec2(floor(yy / 0.55), 9.0));
    float fy = fract(yy / 1.7);
    vec2 q1 = vec2(wx * 0.62, yy * 0.10), i1 = floor(q1), f1 = fract(q1); f1 = f1 * f1 * (3.0 - 2.0 * f1);
    float er = mix(mix(h21(i1), h21(i1 + vec2(1.0, 0.0)), f1.x), mix(h21(i1 + vec2(0.0, 1.0)), h21(i1 + vec2(1.0, 1.0)), f1.x), f1.y);
    float k1 = 1.0 - smoothstep(0.5, 2.2, px), k2 = 1.0 - smoothstep(0.15, 0.7, px);
    base *= mix(1.0, 0.86 + 0.24 * st, k1);
    base *= mix(1.0, 0.93 + 0.12 * st2, k2);
    base *= 1.0 - 0.30 * k1 * (1.0 - smoothstep(0.0, 0.16, fy)) * step(0.35, st);  // הצל שמתחת למדף
    base *= 0.80 + 0.36 * smoothstep(0.12, 0.62, er);                               // חריצים
    base = mix(base, base * vec3(1.12, 0.88, 0.68), 0.5 * smoothstep(0.55, 0.9, h21(vec2(floor(yy / 5.1), 21.0)) * 0.6 + er * 0.5));
    rough = 0.95;
  } else if (fKind < 31.5) {
    // נדבכים: 0 אבן גדולה, 1 אבן קטנה, 2 מרצפות, 3 אבן שדה
    vec2 bs = seed < 0.5 ? vec2(0.95, 0.46) : seed < 1.5 ? vec2(0.55, 0.28) : seed < 2.5 ? vec2(1.1, 0.75) : vec2(0.42, 0.24);
    vec2 st = f / bs; float rw = floor(st.y);
    vec2 sa = fwidth(st) + 1e-4;                       // לפני ההסטה של הנדבך (אחרת קו מקווקו בין נדבכים)
    st.x += h21(vec2(rw, seed + 1.0));
    float fd = 1.0 - smoothstep(0.3, 0.85, max(sa.x, sa.y));
    vec2 fs = fract(st);
    float bv = h21(floor(st) + seed * 17.0), bv2 = h21(floor(st) + 41.0);
    vec2 e = seed > 2.5 ? vec2(0.045, 0.07) * (0.6 + bv) : seed > 1.5 ? vec2(0.022, 0.03) : vec2(0.02, 0.038);
    float inb = bmask(fs, e, 1.0 - e, sa * 0.7);
    vec3 bc = base * (0.84 + 0.26 * bv);
    bc = mix(bc, bc * vec3(1.06, 0.93, 0.78), bv2 * 0.6);
    // שפה עליונה מוארת ותחתונה מוצלת — נפח של אבן מסותתת
    if (seed < 1.5) bc *= 1.0 + 0.10 * (smoothstep(0.72, 0.95, fs.y) - smoothstep(0.30, 0.05, fs.y)) * fd;
    base = mix(base * 0.97, mix(base * 0.60, bc, inb), fd);
    rough = 0.9;
  } else { rough = seed > 0.5 ? 0.34 : 0.8; metal = seed > 0.5 ? 0.25 : 0.0; }
  if (vPar.z > 8.0) { emis = base * ex; base *= 0.05; metal = 0.0; }
  else emis = base * vec3(1.0, 0.70, 0.40) * ex * uNightE;
}
if (fKind == 19.0) { emis = base * 0.9; base *= 0.04; }
if (fKind == 0.0) base *= 0.975 + 0.03 * blot;
bool tower = fKind == 3.0 || fKind == 11.0;
float nightLit = 0.0;
// ---------- הזכוכית ומה שמאחוריה — רק בפיקסלים של זכוכית (קיר אטום לא משלם) ----------
if (glass > 0.004) {
  vec2 rc = vec2(tower ? fract(f.x * 0.5 + (wuv.x - fu) * 0.5) : wuv.x, wuv.y);
  vec2 wl = clamp((wuv - winR.xy) / max(winR.zw - winR.xy, vec2(1e-3)), 0.0, 1.0);
  // מסגרת חלון
  if (fKind == 1.0 || fKind == 4.0 || fKind == 16.0) {
    vec2 wpx = aa / max(winR.zw - winR.xy, vec2(1e-3)) * 1.4;
    float fT = h21(vec2(floor(seed / 13.0), 6.0));
    float fw2 = 0.022;
    // חלוקה לפי הבניין: שמשה אחת / שתי כנפיים / שני מוטות רוחביים. אף פעם לא אנכי ורוחבי יחד (תוכן: בלי צורת צלב)
    float mul = (1.0 - smoothstep(fw2, fw2 + wpx.x, abs(wl.x - 0.5))) * step(0.22, fT) * step(fT, 0.70) * step(0.04, winR.y);   // דלת מרפסת (winR.y = 0.03): בלי מוט אנכי, כי המעקה חוצה אותו
    float tr = (1.0 - smoothstep(fw2, fw2 + wpx.y, abs(abs(wl.y - 0.5) - 0.1667))) * step(0.70, fT);
    float edgeF = 1.0 - bmask(wl, vec2(0.045, 0.035), vec2(0.955, 0.965), wpx);
    float frmM = max(max(mul, tr), edgeF) * nf * step(0.02, glass);
    vec3 frameC = fT < 0.45 ? vec3(0.80, 0.79, 0.76) : fT < 0.75 ? vec3(0.11, 0.115, 0.12) : vec3(0.27, 0.17, 0.10);
    base = mix(base, frameC * wShade, frmM * glass);
    lit *= 1.0 - frmM * 0.9;
    glass *= 1.0 - frmM;
  }
  // זכוכית: גוון כהה ביום עם השתקפות (מתווספת אחרי התאורה), אור פנים בלילה
  base = mix(base, glassTint * (0.9 + 0.4 * rnd2) * 0.7 * wShade, glass);
  rough = mix(rough, 0.08, glass);
  metal = mix(metal, 0.0, glass);
  // מרחוק (far) החלונות הדולקים מתמצעים לפיקסל אחד — מגבירים, כדי שהעיר בלילה תנצנץ גם מהגבעות
  nightLit = lit * uNightE * (1.0 + 0.35 * far);
  if (far > 0.99 || ((tower || fKind == 2.0) && camD > uIntDist * 1.15)) {
    // רחוק: ממוצע אחד, בלי חדר, וילון והגרלות; העוצמה עדיין שונה מחלון לחלון
    emis += vec3(0.60, 0.56, 0.50) * wShade * glass * 0.16 * roomK * (1.0 - uNight);
    // חדר חשוך: אותו אור עמום כמו במסלול המלא — בלי קצה עיגול בגבול הטווח
    emis += vec3(0.60, 0.56, 0.50) * glass * (1.0 - step(0.02, lit)) * uNightE * 0.03;
    if (uNight > 0.004) emis += vec3(0.60, 0.56, 0.50) * litCol * nightLit * 0.85 * (0.45 + 0.95 * fract((tower ? h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr)) : rnd) * 3.9));
  } else {
  // ---------- חדרים אמיתיים מאחורי החלונות (interior mapping זול) ----------
  // כל מפרץ×קומה = חדר (במגדלי זכוכית: 2 מפרצים). קרן מהמצלמה נכנסת דרך החלון ופוגעת בקיר האחורי/צדדי/תקרה/רצפה.
  // מרחוק (far) או מעבר ל-uIntDist (נמוך ב-low) — הממוצע של החדר, בלי החישוב.
  float rId = tower ? h31(vec3(seed, floor(f.x * 0.5) + 19.0, flr)) : rnd;
  float rId2 = h31(vec3(seed + 3.0, floor(f.x * (tower ? 0.5 : 1.0)) + 7.0, flr + 13.0));
  // גוון החדר: בז' חם, לבן, ירקרק-אפור, תכלת
  vec3 roomTint = rId2 < 0.35 ? vec3(0.86, 0.76, 0.62) : rId2 < 0.6 ? vec3(0.88, 0.86, 0.82) : rId2 < 0.8 ? vec3(0.70, 0.76, 0.66) : vec3(0.66, 0.74, 0.82);
  float useIM = uCheap.z < 0.5 && fKind != 17.0 ? nf * (1.0 - smoothstep(uIntDist * 0.75, uIntDist, camD)) : 0.0;
  // מרחוק, בלי חישוב החדר: תקרה מוארת למעלה וחושך למטה — החלון לא לוח אחיד
  vec3 roomL = roomTint * vec3(0.78, 0.74, 0.70) * mix(mix(0.55, 1.25, smoothstep(0.0, 0.9, wl.y)), 0.95, far);
  if (useIM > 0.0) {
    float bwR = max(bw, 0.8) * (tower ? 2.0 : 1.0);
    float rh = flH;
    float rd = mix(0.8, 1.3, fract(rId2 * 5.3)) * max(bwR, 2.8);
    vec3 p = vec3(rc.x * bwR, rc.y * rh, 0.0);
    vec3 d = vd;
    d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
    float tx = (d.x > 0.0 ? bwR - p.x : -p.x) / d.x;
    float ty = (d.y > 0.0 ? rh - p.y : -p.y) / d.y;
    float tz = rd / d.z;
    float t = min(min(tx, ty), tz);
    vec3 hp = p + d * t;
    vec3 hn = clamp(hp / vec3(bwR, rh, rd), 0.0, 1.0);
    vec3 c;
    if (t == tz) {
      // הקיר האחורי: רהיט נמוך כהה (ספה/ארון), תמונה או מדף, דלת פתוחה כהה
      c = roomTint * 0.78;
      float fx0 = 0.12 + 0.45 * fract(rId * 5.7), fw = 0.25 + 0.25 * fract(rId * 9.1);
      float furn = bmask(hn.xy, vec2(fx0, 0.0), vec2(fx0 + fw, 0.22 + 0.2 * fract(rId * 13.1)), vec2(0.01));
      c = mix(c, vec3(0.22, 0.16, 0.12) * (0.7 + 0.6 * fract(rId * 3.7)), furn);
      float pic = bmask(hn.xy, vec2(0.62, 0.48), vec2(0.84, 0.70), vec2(0.01)) * step(0.45, fract(rId * 3.3));
      c = mix(c, mix(vec3(0.55, 0.35, 0.25), vec3(0.25, 0.4, 0.55), fract(rId * 17.0)), pic);
      float door = bmask(hn.xy, vec2(0.02, 0.0), vec2(0.18, 0.72), vec2(0.01)) * step(0.6, rId2);
      c = mix(c, c * 0.25, door);
    } else if (t == ty) {
      if (d.y > 0.0) {
        // תקרה: מנורה באמצע החדר
        vec2 q = (hn.xz - vec2(0.5, 0.55)) * vec2(1.0, 1.4);
        float qq = dot(q, q);
        // תקרה בגוון החדר, כהה יותר ליד החלון ובפינות; גוף התאורה — דיסקה קטנה בהירה עם הילה רכה
        c = mix(roomTint, vec3(0.92), 0.4) * (0.32 + 0.5 * exp(-qq * 5.0)) * (0.65 + 0.35 * hn.z);
        c += vec3(1.0) * (1.0 - smoothstep(0.004, 0.009, qq)) * 1.4 * step(0.25, fract(rId * 2.9));
      } else {
        // רצפה: עץ/אריחים, ושטיח
        c = mix(vec3(0.36, 0.25, 0.17), vec3(0.55, 0.52, 0.48), step(0.5, fract(rId2 * 3.1))) * 0.8;
        float rug = bmask(hn.xz, vec2(0.25, 0.3), vec2(0.75, 0.8), vec2(0.02)) * step(0.4, fract(rId * 7.3));
        c = mix(c, vec3(0.45, 0.18, 0.14), rug);
      }
    } else {
      c = roomTint * 0.6;
    }
    // אור המנורה בחדר: בהיר ליד גוף התאורה ודועך — נותן עומק גם כשרואים רק קיר צדדי בזווית חדה
    vec3 Lp = vec3(0.5 * bwR, rh - 0.35, 0.55 * rd);
    vec3 dl = (hp - Lp) / vec3(bwR, rh, rd);
    float fall = 0.32 + 1.05 * exp(-dot(dl, dl) * 2.6);
    // פס תקרה/קרניז כהה ושיפולים — קווי העומק של החדר
    float edge = (t == tz || t == tx) ? (1.0 - 0.35 * step(0.93, hn.y)) * (1.0 - 0.3 * step(hn.y, 0.035)) : 1.0;
    c *= fall * edge;
    roomL = mix(roomL, c, useIM);
  }
  // וילונות / תריסים פנימיים על מישור החלון
  float cType = fract(rId2 * 11.3);
  vec3 cloth = cType < 0.45 ? vec3(0.92, 0.88, 0.78) : cType < 0.62 ? vec3(0.72, 0.42, 0.30) : cType < 0.82 ? vec3(0.80, 0.80, 0.78) : vec3(0.42, 0.52, 0.64);
  float drape = 0.0;
  if (fKind == 2.0 || tower) {
    // משרדים: תריס ונציאני מורד חלקית
    float bl = step(0.62, rId2) * (0.12 + 0.55 * fract(rId2 * 7.7));
    float slat = 0.75 + 0.25 * step(0.35, fract(wl.y * flH * 9.0));
    drape = step(1.0 - bl, wl.y) * mix(slat, 0.85, smoothstep(0.2, 0.6, aa.y * flH * 9.0)) * (1.0 - far * 0.5);
    cloth = vec3(0.82, 0.82, 0.78);
  } else if (fKind != 14.0 && fKind != 17.0) {
    // וילון בצדדים ברוחב שונה, לפעמים סגור כמעט עד הסוף, לפעמים גליל מלמעלה
    float ca = 0.05 + 0.42 * pow(fract(rId2 * 23.1), 2.0);
    float side = 1.0 - smoothstep(ca - 0.02, ca + 0.02, min(wl.x, 1.0 - wl.x));
    float fold = 0.8 + 0.2 * sin(wl.x * 60.0);
    float cs = fract(rId2 * 17.3);
    drape = step(0.42, cs) * side * mix(fold, 0.85, smoothstep(0.02, 0.06, aa.x));
    drape = max(drape, step(cs, 0.16) * step(1.0 - 0.6 * fract(rId2 * 37.0), wl.y) * 0.95);
    // וילון שקוף על כל החלון לחלק מהחלונות
    drape = max(drape, step(0.9, rId2) * 0.45);
  }
  drape *= mix(1.0, 0.5, far);
  if (tower || fKind == 2.0) {
    // מתכנסים בהדרגה לערכי המסלול הקצר — בלי קו במקום שבו הוא מתחיל
    float kR = smoothstep(uIntDist * 0.70, uIntDist * 1.14, camD);
    roomL = mix(roomL, vec3(0.60, 0.56, 0.50), kR); drape *= 1.0 - kR;
  }
  // צבע האור: רובו חם, חלקו קר (15.1), והעוצמה שונה מאוד מחלון לחלון — מנורת לילה, סלון, משרד
  vec3 lampC = litCol * (0.45 + 0.95 * fract(rId * 3.9));
  vec3 roomLit = mix(roomL, cloth * 0.75, drape);   // הבד מואר מאחור
  vec3 roomDay = mix(roomL, cloth * 0.9, drape) * wShade;
  emis += roomLit * lampC * nightLit * 0.85;
  // חדר כבוי בלילה: כמעט חושך, ומדי פעם ריצוד כחלחל של מסך
  float dark = glass * (1.0 - step(0.02, lit)) * uNightE;
  float tv = step(0.95, fract(rId2 * 31.7)) * (0.55 + 0.45 * sin(uTime * 6.0 + rId * 40.0) * sin(uTime * 2.3 + rId2 * 9.0));
  emis += dark * (roomDay * 0.03 + vec3(0.25, 0.4, 0.8) * tv * 0.30 * (1.0 - drape * 0.5) * float(!tower && fKind != 2.0));
  // ביום — החדר נראה מעומעם דרך הזכוכית (אור יום מפוזר)
  emis += roomDay * glass * 0.16 * roomK * (1.0 - uNight);
  }
} else if (lit > 0.004) {
  nightLit = lit * uNightE;
  emis += litCol * nightLit * 0.35;
}
// קירות בלילה: אור סביבה ליילי עדין (שמיים + זוהר העיר) — לא שחור
emis += base * (1.0 - glass) * uNight * (fKind > 29.5 && vPar.z > 8.0 ? 0.0 : 1.0) * (vec3(0.030, 0.036, 0.055) + gPw * vec3(0.035, 0.024, 0.012) * exp(-max(vWPos.y - 2.0, 0.0) * 0.04));
${Te}
// r4-island: תאורת הצפה — משטח חלק (PLAIN) עם aPar.w > 0 מואר בלילה בצבע שלו (מגדלי הגשר האדום, פנס המפרץ)
if (fKind == 0.0) emis += base * max(vPar.w, 0.0) * uNightE;
${P}diffuseColor.rgb = base;
float cGlass = max(glass, sGlass); float cJit = jit; float cF0 = gF0; vec3 cTint = gTint * mix(1.0, wShade, 0.45); float cCam = camD;
`,et=`
if (uNight > 0.004 && vWPos.y < 40.0 && uCheap.w < 0.5) {
  vec3 fNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 fl = lampLight(vWPos, fNw) * uNightE;
  totalEmissiveRadiance += fl * sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.26 * (1.0 - 0.8 * cGlass);
}
`,tt=e=>rt(qe($e,e));function nt(e){return e.onBeforeCompile=rt($e),e.customProgramCacheKey=()=>`tc3d-facade-12`,e}function rt(e){return t=>{Object.assign(t.uniforms,Ye),t.vertexShader=Ze+t.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
`+Qe),t.fragmentShader=Xe+ge+`uniform highp sampler2DArray uGoodsTex;
`+t.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
`+e).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = rough;`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
metalnessFactor = metal;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance += emis;
`+et).replace(`#include <opaque_fragment>`,`
        {
          // אור שמיים מפוזר: פנים כלפי מעלה — שמיים, אנכי — חצי אופק וחצי החזר מהקרקע
          float ny = (vec4(normal, 0.0) * viewMatrix).y;
          vec3 sk = mix(uSkyHor, uSkyTop, 0.55);
          vec3 am = mix(uSkyHor * 0.36, sk, 0.5 + 0.5 * ny);
          // (r8-beauty) קירות בלילה: פחות ירח ושמיים על הטיח, ולמטה אור עמום וחם — כדי שהחלונות והפנסים יבלטו. ביום אין שינוי
          if (openK && uNight > 0.0) {
            vec3 cyn = mix(vec3(0.58, 0.53, 0.46), vec3(1.14), 1.0 - exp(-max(vFac.y, 0.0) * 0.11));
            am *= mix(vec3(1.0), cyn * 0.70, uNight);
            outgoingLight -= uNight * (reflectedLight.indirectDiffuse * (1.25 - min(cyn, vec3(1.0))) + reflectedLight.directDiffuse * 0.5);
          }
          outgoingLight += diffuseColor.rgb * am * uAmb;
        }
        if (uCheap.y < 0.5 && cGlass > 0.001) {
          vec3 Rf = reflect(Vw, Ng);
          Rf.xz += vec2(cJit, -cJit * 0.6); Rf.y += cJit * 0.35;
          float fr = cF0 + (1.0 - cF0) * pow(1.0 - max(dot(-Vw, Ng), 0.0), 4.0);
          vec3 refl = skyRefl(Rf);
          // קו הבניינים שמול הזכוכית: צלליות מדורגות בהשתקפות (hash לפי הכיוון) — זכוכית של עיר, לא לוח תכלת
          if (cCam < 700.0 && Rf.y < 0.38 && Rf.y > -0.30) {
          float az = Rf.x / (abs(Rf.x) + abs(Rf.z) + 1e-4); az = (Rf.z < 0.0 ? 2.0 - az : az) * 6.5;
          float hb = h21(vec2(floor(az), 3.0)), hb2 = h21(vec2(floor(az * 2.7), 9.0));
          float top = max(0.05 + 0.33 * hb * hb, 0.03 + 0.15 * hb2);
          float ind = (1.0 - smoothstep(top - 0.012, top + 0.012, Rf.y)) * smoothstep(-0.30, -0.05, Rf.y);
          // (r7-look) לכל בניין מוחזר גוון משלו ורשת חלונות, ולא כתם אפור אחד
          float wK = step(0.30, fract(az * 4.0)) * step(0.38, fract(Rf.y * 24.0 + hb * 3.0)) * (1.0 - smoothstep(60.0, 160.0, cCam));
          vec3 bT = mix(vec3(1.10, 0.98, 0.82), vec3(0.80, 0.94, 1.12), step(0.5, fract(hb * 7.7)));
          refl = mix(refl, uSkyHor * (0.24 + 0.24 * hb2) * bT * (1.0 - 0.42 * wK), ind * mix(0.88, 0.0, smoothstep(250.0, 700.0, cCam)));
          }
          refl *= (1.0 - uNight * 0.85) * cTint * (1.0 + mix(0.62, 0.45, uNight) * step(0.3, cF0));
          outgoingLight += refl * fr * cGlass * mix(uFakeEnv, 1.0, step(0.13, cF0)) * (1.0 - min(nightLit, 1.0) * 0.6);
        }
        if (vPar.z > 8.0 && vPar.x > 29.5 && vPar.x < 32.5) outgoingLight = totalEmissiveRadiance; // בפנים — רק האור האפוי (r4-fortress)
        #include <opaque_fragment>`)}}function it(e,t){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,Ye),e.vertexShader=Ze+e.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
`+Qe),e.fragmentShader=Xe+ge+ye+Se+me+e.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
`+be).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
`+xe).replace(`#include <opaque_fragment>`,Ce)},e.customProgramCacheKey=()=>`tc3d-`+t,e}var at=()=>nt(new M({vertexColors:!0})),ot=()=>it(new M({vertexColors:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),`ground-6`);function st(e=!1){Ye.uGndTex.value=Ie(),!Ye.uGoodsTex.value&&!e&&(Ye.uGoodsTex.value=I());let t=nt(new M({vertexColors:!0}));t.name=`city-facade`;let n=it(new M({vertexColors:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),`ground-6`);return n.name=`city-ground`,{facade:t,ground:n}}var q=e=>new k(e),ct=[[0,q(726052),q(1450554)],[5.2,q(1055280),q(2766160)],[6,q(5930933),q(15774858)],[7.5,q(4886745),q(12575733)],[16.5,q(4886745),q(12575733)],[18,q(6131663),q(16761994)],[18.9,q(7039648),q(15764061)],[19.6,q(3816042),q(7031946)],[20.5,q(726052),q(1713216)],[24,q(726052),q(1450554)]];function lt(e,t,n){for(let r=0;r+1<ct.length;r++){let i=ct[r],a=ct[r+1];if(e>=i[0]&&e<=a[0]){let r=(e-i[0])/Math.max(1e-6,a[0]-i[0]);t.copy(i[1]).lerp(a[1],r),n.copy(i[2]).lerp(a[2],r);return}}}function ut(e){return e>=18.7&&e<19.5?(e-18.7)/.8:e>=19.5||e<5.6?1:e>=5.6&&e<6.3?1-(e-5.6)/.7:0}function dt(e){let t=e<12?e+24:e;return t<19?.5:t<23?.55-(t-19)*.03:t<26?.43-(t-23)*.06:t<29.5?.25:.25+(t-29.5)*.08}var ft=33,pt=`
attribute float aRow;
uniform highp usampler2D uPullTex;
vec3 pPos; vec3 pNrm; vec3 pCol; vec2 pUv; vec2 aFac; vec4 aPar;
`,mt=`
{
  int pN0 = int(aRow + 0.5) + gl_VertexID, pI = (pN0 & 1023) * 2, pR = pN0 >> 10;
  uvec4 t0 = texelFetch(uPullTex, ivec2(pI, pR), 0), t1 = texelFetch(uPullTex, ivec2(pI + 1, pR), 0);
  pPos = uintBitsToFloat(t0.xyz);
  vec2 pO = unpackSnorm2x16(t0.w); pNrm = vec3(pO, 1.0 - abs(pO.x) - abs(pO.y));
  if (pNrm.z < 0.0) pNrm.xy = (1.0 - abs(pO.yx)) * vec2(pO.x < 0.0 ? -1.0 : 1.0, pO.y < 0.0 ? -1.0 : 1.0);
  pNrm = normalize(pNrm);
  aFac = unpackHalf2x16(t1.x); pCol = vec3(unpackHalf2x16(t1.y), unpackHalf2x16(t1.z & 65535u).x);
  aPar = vec4(float((t1.z >> 16u) & 255u), float(t1.z >> 24u), float(t1.w >> 24u) * 0.05, 0.0);
  pUv = vec2(float((t1.w >> 12u) & 4095u), float(t1.w & 4095u)) / 4095.0;
  #ifdef USE_INSTANCING_COLOR
  // (r8-bikes) aFac.x = 77 — לוחית של כלי חונה: מספר הלוחית ארוז בצבע המופע (b + 2·n), והתאים באטלס 4 בשורה
  if (abs(aFac.x - 77.0) < 0.5) { float pN = floor(instanceColor.z * 0.5); pUv += vec2(mod(pN, 4.0) * 0.25, -floor(pN / 4.0) * 0.03125); aFac = vec2(0.0); }
  #endif
}
`,ht=(e,t)=>Math.round(Math.max(0,Math.min(1,e))*4095)*4096+Math.round(Math.max(0,Math.min(1,t))*4095);function gt(e,t=null,n=[.25,.5]){let r=e.index?e.toNonIndexed():e,i=r.attributes.position,a=r.attributes.normal,o=r.attributes.color,s=r.attributes.aFac,c=r.attributes.aPar,l=i.count,u=new Float32Array(l*16);for(let e=0;e<l;e++){let r=e*16,l=i.getX(e),d=i.getY(e),f=i.getZ(e),p=t&&t(l,d,f)||n;u[r]=l,u[r+1]=d,u[r+2]=f,u[r+3]=s?s.getX(e):0,u[r+4]=a?a.getX(e):0,u[r+5]=a?a.getY(e):1,u[r+6]=a?a.getZ(e):0,u[r+7]=s?s.getY(e):0,u[r+8]=o?o.getX(e):1,u[r+9]=o?o.getY(e):1,u[r+10]=o?o.getZ(e):1,u[r+11]=c?c.getX(e):0,u[r+12]=c?c.getY(e):0,u[r+13]=c?c.getZ(e):3,u[r+14]=c?c.getW(e):0,u[r+15]=ht(p[0],p[1])}return r!==e&&r.dispose(),u}var _t=m.toHalfFloat,vt=e=>Math.round(Math.max(-1,Math.min(1,e))*32767)&65535,yt=!1;function bt(e,t,n,r,i){r[i]=e[t],r[i+1]=e[t+1],r[i+2]=e[t+2];let a=e[t+4],o=e[t+5],s=e[t+6],c=Math.abs(a)+Math.abs(o)+Math.abs(s)||1;if(a/=c,o/=c,s<0){let e=a;a=(1-Math.abs(o))*(e<0?-1:1),o=(1-Math.abs(e))*(o<0?-1:1)}n[i+3]=(vt(a)|vt(o)<<16)>>>0,n[i+4]=(_t(e[t+3])|_t(e[t+7])<<16)>>>0,n[i+5]=(_t(e[t+8])|_t(e[t+9])<<16)>>>0;let l=Math.round(e[t+11]),u=Math.round(e[t+12]),d=Math.round(e[t+13]*20);!yt&&(l<0||l>255||Math.abs(u-e[t+12])>.001||u<0||u>255||d<0||d>255||Math.abs(d/20-e[t+13])>.001||e[t+14]!==0)&&(yt=!0,console.error(`[city] pull.js: aPar שלא נכנס לאריזה: `+e.slice(t+11,t+15).join(`, `))),n[i+6]=(_t(e[t+10])|l<<16|u<<24)>>>0,n[i+7]=(e[t+15]&16777215|d<<24)>>>0}function xt(e,t){let n=[],r=0;for(let i of e){let e=0;for(let t of i)e+=t.length/16;let a=Math.max(1,Math.ceil(e/t));n.push({row:r,n:a,verts:e}),r+=a}let i=2048,a=Math.max(1,Math.ceil(r*t/1024)),o=new Uint32Array(i*a*4),s=new Float32Array(o.buffer);e.forEach((e,r)=>{let i=n[r].row*t*8;for(let t of e)for(let e=0;e<t.length;e+=16,i+=8)bt(t,e,o,s,i)});let c=new b(o,i,a,le,re);return c.internalFormat=`RGBA32UI`,c.minFilter=c.magFilter=ae,c.generateMipmaps=!1,c.colorSpace=``,c.needsUpdate=!0,{tex:c,lay:n,rows:r}}var St={main:[0,8,9,19,33,34,41],deep:[0,2,9,11,13]};function Ct(e,t,n,r,i=null){let a=new ie({vertexColors:!0,roughness:e.roughness??1,metalness:e.metalness??0,map:n||null});a.name=`city-pull-`+r;let o=i?tt(i):e.onBeforeCompile;return a.onBeforeCompile=function(e,n){typeof o==`function`&&o.call(this,e,n),e.uniforms.uPullTex=t;let r=e.vertexShader;r=r.replace(/attribute\s+vec2\s+aFac\s*;/,``).replace(/attribute\s+vec4\s+aPar\s*;/,``),e.vertexShader=pt+`varying vec3 vTint;
`+r.replace(`#include <uv_vertex>`,mt+`
#ifdef USE_MAP
vMapUv = pUv;
#endif`).replace(`#include <color_vertex>`,`vTint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
vTint = vec3(instanceColor.xy, aPar.x > 32.5 && aPar.x < 33.5 ? mod(instanceColor.z, 2.0) : instanceColor.z);
#endif
vColor = vec4(pCol * (abs(aPar.x - 9.0) < 0.5 || abs(aPar.x - ${ft}.0) < 0.5 ? vTint : vec3(1.0)), 1.0);`).replace(`#include <beginnormal_vertex>`,`vec3 objectNormal = pNrm;`).replace(`#include <begin_vertex>`,`vec3 transformed = pPos;`),e.fragmentShader=`varying vec3 vTint;
`+e.fragmentShader.replace(`#include <alphamap_fragment>`,`vec3 pEmis = vec3(0.0);
if (abs(vPar.x - 41.0) < 0.5) {
  float pSl\u006ft = floor(vPar.y + 0.5);
  float pOn = pSl\u006ft < 0.5 ? vTint.r : (pSl\u006ft < 1.5 ? vTint.g : vTint.b);
  pEmis = vColor.rgb * 3.2 * pOn;
  diffuseColor.rgb = mix(vec3(0.010, 0.011, 0.012), vColor.rgb * 0.15, pOn);
}
#include <alphamap_fragment>`).replace(`#include <aomap_fragment>`,`totalEmissiveRadiance += pEmis;
#include <aomap_fragment>`)},a.customProgramCacheKey=()=>`tc3d-pull-`+r+(i?`-`+i.join(`.`):``),a}function wt(e,t){let n=new s({depthPacking:ue});return n.onBeforeCompile=t=>{t.uniforms.uPullTex=e,t.vertexShader=pt+t.vertexShader.replace(`#include <begin_vertex>`,mt+`vec3 transformed = pPos;`)},n.customProgramCacheKey=()=>`tc3d-pull-depth-`+t,n}function Tt(e,t,n,r,i){let a=new C;a.setAttribute(`position`,new l(new Float32Array(e*3),3)),a.setAttribute(`normal`,new l(new Float32Array(e*3),3));let o=new w(new Float32Array(t),1);o.setUsage(D),a.setAttribute(`aRow`,o),a.boundingSphere=new p(new v(0,4,0),10);let s=new T(a,n,t);return s.instanceMatrix.setUsage(D),s.setColorAt(0,new k(1,1,1)),s.instanceColor.setUsage(D),s.count=0,s.visible=!1,s.frustumCulled=!1,s.customDepthMaterial=r,s.userData.tcShadowSet=!0,s.name=i,{mesh:s,row:o}}var Et=new WeakMap;function Dt(e,t,n){let r=Et.get(e);r||Et.set(e,r={lo:0,hi:0,range:{start:0,count:0}});let i=e.updateRanges;if(i.length===1&&i[0]===r.range)t<r.lo&&(r.lo=t),n>r.hi&&(r.hi=n);else{if(i.length)for(let e=0;e<i.length;e++){let r=i[e];r.start<t&&(t=r.start),r.start+r.count>n&&(n=r.start+r.count)}r.lo=t,r.hi=n}r.range.start=r.lo,r.range.count=r.hi-r.lo,i.length=0,i.push(r.range),e.needsUpdate=!0}var Ot=(()=>{let e=null;return()=>(e||(e=new b(new Uint8Array([255,255,255,255]),1,1),e.needsUpdate=!0),e)})(),J=64,Y=[520,320,0,0,0,260,90,200,430],kt=(e,t=new Set)=>{for(let n of e)for(let e=11;e<n.length;e+=16)t.add(Math.floor(n[e]+.5));return t},At=class e{constructor(t=!1){this.spare=0,this.deep=t?null:new e(!0),this.toDeep=[],this.deepItem=[],this.kinds=[],this.kindKey=new Map,this.n=0,this.kind=[],this.M=[],this.tint=[],this.cls=[],this.sh=[],this.x=[],this.z=[],this.sl\u006ft=[],this.mesh=null,this.row=null,this.lay=null,this.cap=0,this.PC=0,this.cx=1e9,this.cz=1e9,this.dirty=!0,this.count=0,this.shadowCount=0,this.radii=[500,300,1500,1500,1500,260,90,200,430],this.grid=null,this.gridN=-1,this.free=[],this.cand=[],this.placed=[],this.lod=[],this.act=[],this.lodR=[],this.off=[],this.near=[],this.shadowR=120,this.fine=[],this.watch=[],this.tick=0}kindOf(e,t){if(!this.kindKey.has(e)){let n=this.kinds.length,r=t();this.kindKey.set(e,n),this.deep&&[...kt(r)].some(e=>ze.has(e))?(this.toDeep[n]=this.deep.kindOf(e,()=>r),this.kinds.push([])):this.kinds.push(r)}return this.kindKey.get(e)}add(e,t,n,r,i){let a=this.n++,o=Float32Array.from(t.elements||t);return this.kind.push(e),this.M.push(o),this.tint.push(n?[n[0],n[1],n[2]]:[1,1,1]),this.cls.push(r),this.sh.push(i===`near`?2:+!!i),this.x.push(o[12]),this.z.push(o[14]),this.sl\u006ft.push(-1),this.dirty=!0,this.toDeep[e]!=null&&(this.deepItem[a]=this.deep.add(this.toDeep[e],o,n,r,i)),a}reuse(e,t,n,r,i,a){let o=Float32Array.from(n.elements||n);this.kind[e]=t,this.M[e]=o,this.tint[e]=[r[0],r[1],r[2]],this.cls[e]=i,this.sh[e]=+!!a,this.x[e]=o[12],this.z[e]=o[14],this.off[e]=!1,this.gridN=-1,this.dirty=!0}finish(e,t,n){if(this.mesh)return this.mesh;let r=new Float64Array(this.kinds.length);for(let e=0;e<this.n;e++){let t=(Y[this.cls[e]]||520)/520,n=this.kind[e];for(;this.lod[n]!=null;n=this.lod[n])r[n]+=this.fine[n]?.01:.05;r[n]+=t*t}let i=96,a=1/0;for(let e of[36,48,60,72,96,120,144]){let t=0;this.kinds.forEach((n,i)=>{let a=0;for(let e of n)a+=e.length/16;let o=Math.ceil(a/e);t+=r[i]*(o*e+o*4)}),t<a&&(a=t,i=e)}let o=xt(this.kinds,i);this.PC=i,this.lay=o.lay,this.rows=o.rows,this.cap=Math.max(1,this._capacity())+this.spare;let s={value:o.tex},c=new Set;for(let e of this.kinds)kt(e,c);let l=this.deep?St.main:St.deep;this.extra=[...c].filter(e=>!l.includes(e)),this.extra.length&&console.warn(`[city] pull.js: סוגי משטח שלא ב-SURF: `+this.extra.join(`, `)),this.surfaces=[...l,...this.extra].sort((e,t)=>e-t);let u=typeof location<`u`&&new URLSearchParams(location.search).get(`leanpull`)===`0`;this.material=Ct(e,s,t||Ot(),`city`,u?null:this.surfaces),this.fullMaterial=()=>Ct(e,s,t||Ot(),`city`);let d=Tt(i,this.cap,this.material,wt(s,`city`),n||`city-pull`);this.mesh=d.mesh,this.row=d.row,Object.defineProperty(this.mesh.userData,"pull",{value:this,enumerable:!1});let f=this;if(this.mesh.onBeforeShadow=function(){this.count=f.shadowCount},this.mesh.onAfterShadow=function(){this.count=f.count},this.dirty=!0,this.deep&&this.deep.n){let n=this.deep.finish(e,t,`props-deep`);n.castShadow=n.receiveShadow=!0,n.userData.shadowMaxDist=50,this.mesh.add(n)}return this.mesh}_capacity(){let e=e=>{let t=this.kind[e];for(;this.fine[t];)t=this.lod[t];return this.lay[t].n},t=0,n=0,r=0,i=1/0,a=1/0,o=-1/0,s=-1/0;for(let c=0;c<this.n;c++){let l=e(c);t+=l,n+=this.lay[this.kind[c]].n-l,Y[this.cls[c]]?(i=Math.min(i,this.x[c]),o=Math.max(o,this.x[c]),a=Math.min(a,this.z[c]),s=Math.max(s,this.z[c])):r+=l}if(t===r)return t;n=Math.min(n,4500);let c=Math.floor((o-i)/J)+1,l=Math.floor((s-a)/J)+1,u=c+1,d=new Float64Array(c*l);for(let t=0;t<Y.length;t++){if(!Y[t])continue;let n=new Float64Array(u*(l+1));for(let r=0;r<this.n;r++)this.cls[r]===t&&(n[(Math.floor((this.z[r]-a)/J)+1)*u+Math.floor((this.x[r]-i)/J)+1]+=e(r));for(let e=1;e<=l;e++)for(let t=1;t<=c;t++)n[e*u+t]+=n[(e-1)*u+t]+n[e*u+t-1]-n[(e-1)*u+t-1];let r=Math.ceil(Y[t]/J);for(let e=0;e<l;e++)for(let t=0;t<c;t++){let i=Math.max(0,t-r),a=Math.min(c,t+r+1),o=Math.max(0,e-r),s=Math.min(l,e+r+1);d[e*c+t]+=n[s*u+a]-n[o*u+a]-n[s*u+i]+n[o*u+i]}}let f=0;for(let e of d)e>f&&(f=e);return Math.min(t,r+f)+n}_index(){this.grid=new Map,this.free=[],this.gridN=this.n;for(let e=0;e<this.n;e++){if(!Y[this.cls[e]]){this.free.push(e);continue}let t=Math.floor(this.x[e]/J)*4096+Math.floor(this.z[e]/J),n=this.grid.get(t);n?n.push(e):this.grid.set(t,[e])}}setLod(e,t,n=90,r=!1){this.lod[e]=t,this.lodR[e]=n*n,r&&(this.fine[e]=!0)}_tier(e,t){let n=this.kind[e];for(this.near[e]&&(t*=this.near[e]);this.lod[n]!=null&&t>this.lodR[n];)n=this.lod[n];return n}tiers(e,t){if(this.dirty||++this.tick%8)return;let n=this.watch;for(let r=0;r<n.length;r++){let i=n[r],a=this.x[i]-e,o=this.z[i]-t,s=a*a+o*o,c=this.act[i];if(c!==this._tier(i,s*.88)&&c!==this._tier(i,s*1.13)){this.dirty=!0;return}}}setOff(e,t){if(this.deepItem[e]!=null&&this.deep.setOff(this.deepItem[e],t),!!this.off[e]!==t){this.off[e]=t;let n=Y[this.cls[e]]+40;Math.abs(this.x[e]-this.cx)<n&&Math.abs(this.z[e]-this.cz)<n&&(this.dirty=!0)}}setMatrix(e,t){this.deepItem[e]!=null&&this.deep.setMatrix(this.deepItem[e],t);let n=this.M[e];for(let e=0;e<16;e++)n[e]=t[e];this.x[e]=n[12],this.z[e]=n[14];let r=this.sl\u006ft[e];if(r<0||!this.mesh)return;let i=this.mesh.instanceMatrix,a=i.array,o=this.lay[this.act[e]].n;for(let e=0;e<o;e++)a.set(n,(r+e)*16);Dt(i,r*16,(r+o)*16)}setTint(e,t,n,r){this.deepItem[e]!=null&&this.deep.setTint(this.deepItem[e],t,n,r);let i=this.tint[e];if(i[0]===t&&i[1]===n&&i[2]===r)return;i[0]=t,i[1]=n,i[2]=r;let a=this.sl\u006ft[e];if(a<0||!this.mesh)return;let o=this.mesh.instanceColor,s=o.array,c=this.lay[this.act[e]].n;for(let e=0;e<c;e++){let i=(a+e)*3;s[i]=t,s[i+1]=n,s[i+2]=r}Dt(o,a*3,(a+c)*3)}_put(e,t,n=0){let r=this._tier(e,n),i=this.lay[r];if(this.fine[this.kind[e]]&&n<6400&&this.watch.push(e),this.act[e]=r,t+i.n>this.cap)return t;let a=this.mesh.instanceMatrix.array,o=this.mesh.instanceColor.array,s=this.row.array,c=this.M[e],l=this.tint[e];this.sl\u006ft[e]=t;for(let e=0;e<i.n;e++,t++)a.set(c,t*16),o[t*3]=l[0],o[t*3+1]=l[1],o[t*3+2]=l[2],s[t]=(i.row+e)*this.PC;return t}refresh(e,t,n=null,r=null){if(!this.mesh||!this.dirty&&(n?!n.stale(r):Math.abs(e-this.cx)+Math.abs(t-this.cz)<30))return;n&&n.take(r),this.dirty=!1,this.cx=e,this.cz=t,this.gridN!==this.n&&this._index();let i=this.shadowR*this.shadowR,a=this.placed,o=this.cand;for(let e=0;e<a.length;e++)this.sl\u006ft[a[e]]=-1;a.length=0,o.length=0,this.watch.length=0;let s=this.shadowR;for(let e=0;e<Y.length;e++)Y[e]&&this.radii[e]>s&&(s=this.radii[e]);s+=4;for(let n=Math.floor((e-s)/J);n<=Math.floor((e+s)/J);n++)for(let e=Math.floor((t-s)/J);e<=Math.floor((t+s)/J);e++){let t=this.grid.get(n*4096+e);if(t)for(let e=0;e<t.length;e++)this.off[t[e]]||o.push(t[e])}for(let e=0;e<this.free.length;e++)this.off[this.free[e]]||o.push(this.free[e]);let c=0;for(let n=0;n<o.length;n++){let r=o[n];if(!this.sh[r])continue;let s=this.x[r]-e,l=this.z[r]-t,u=s*s+l*l;u<=i&&(this.sh[r]!==2||u<196)&&(c=this._put(r,c,u),a.push(r))}this.shadowCount=c;for(let r=0;r<o.length;r++){let i=o[r];if(this.sl\u006ft[i]>=0)continue;let s=this.radii[this.cls[i]],l=this.x[i]-e,u=this.z[i]-t,d=l*l+u*u;d>s*s||this.near[i]&&d*this.near[i]>s*s||n&&n.out(this.x[i],this.z[i],this.cls[i]>=2?60:12)||(c=this._put(i,c,d),a.push(i))}this.count=c,this.mesh.count=c,this.mesh.visible=c>0;let l=(e,t)=>{e.updateRanges.length=0,Dt(e,0,Math.max(1,t))};l(this.mesh.instanceMatrix,c*16),l(this.mesh.instanceColor,c*3),l(this.row,c);let u=this.deep;u&&u.mesh&&(u.radii=this.radii,u.shadowR=this.shadowR,u.dirty=!0,u.refresh(e,t,n,r))}},jt=[[`p`,3],[`nor`,3],[`col`,3],[`f`,2],[`q`,4]],Mt=24e3,Nt=.2;function*Pt(e,t){let n=e.filter(e=>e[t]&&e[t].col instanceof Uint16Array);if(n.length<2)return null;let r=0,i=0;for(let e of n)r+=e[t].p.length/3,i+=e[t].i.length;let a={i:new Uint32Array(i)},o=0,s=0;for(let e of n){let n=e[t].i,r=a.i;for(let e=0;e<n.length;e++)r[s+e]=n[e]+o;let i=e=>{if(e)for(let t=0;t<e.length;t+=2)e[t]+=s};for(let n of e.sides)i(t===`w`?n.wr:n.gr),t===`w`&&i(n.pz);if(e.pair)for(let n of t===`w`?[`r2`,`r3`]:[`g2`,`g3`])i(e.pair[n]);o+=e[t].p.length/3,s+=n.length,yield}for(let[e,i]of jt){let o=n[0][t][e].constructor,s=a[e]=new o(r*i),c=0;for(let r of n)s.set(r[t][e],c),c+=r[t][e].length,r[t][e]=null;yield}for(let e of n)e[t]=a;return a}function Ft({attrs:e,name:t,material:n,tag:r}){let i=e.index.array,a=r+`i`,o=0,s=null,c=null,u=0,d=[],f=new C;for(let t in e)t!==`index`&&f.setAttribute(t,e[t]);let m=e=>{o=e,s=new Uint32Array(o),c=new l(s,1),f.setIndex(c)};m(3e5),f.boundingSphere=new p(new v,1e5),f.boundingBox=new g(new v(-1e5,-1e3,-1e5),new v(1e5,1e4,1e5)),f.setDrawRange(0,0);let h=new te(f,n);h.name=t,h.matrixAutoUpdate=!1,h.frustumCulled=!1,h.receiveShadow=!0,h.castShadow=!1,h.renderOrder=1,h.userData.tcShadowSet=!0,h.visible=!1;let _={builds:0,adds:0,mb:0};function y(e,t,n){let i=e[a];s.set(i.a.subarray(t-i.s,t-i.s+n),u);let o=e[r]||(e[r]={t:e,s:0,c:0,live:!1,ok:!1});o.s=t,o.c=n,o.live=!0,d.push(o),u+=n}function b(e){f.setDrawRange(0,u),u>e&&(c.clearUpdateRanges(),c.addUpdateRange(e,u-e),c.needsUpdate=!0)}function x(e,t,n){if(!t){h.visible=!1;return}let i=0,a=0,s=0,c=!1;for(let e=0;e<d.length;e++)d[e].ok=!1;for(let o=0;o<t;o++){let t=e[o],l=t.lod*2,u=t[n][l],d=t[n][l+1],f=t[r];a+=d,!f||!f.live?i+=d:u<f.s||u+d>f.s+f.c?c=!0:(f.ok=!0,s+=f.c-d)}for(let e=0;e<d.length;e++){let t=d[e];t.ok||(s+=t.c,t.t.lod<2&&(c=!0))}if((u+i>o||s>Math.max(Mt,a*Nt))&&(c=!0),c){for(let e=0;e<d.length;e++)d[e].live=!1;d.length=0,u=0,a>o&&m(Math.ceil(a*1.3));for(let n=1;n<t;n++){let t=e[n],r=n-1;for(;r>=0&&e[r].dd>t.dd;r--)e[r+1]=e[r];e[r+1]=t}for(let r=0;r<t;r++){let t=e[r],i=t.lod*2;y(t,t[n][i],t[n][i+1])}b(0),_.builds++}else if(i){let i=u;for(let i=0;i<t;i++){let t=e[i],a=t.lod*2,o=t[r];o&&o.live||y(t,t[n][a],t[n][a+1])}b(i),_.adds++}h.visible=u>0}function S(t,n,r){if(r.index!==e.index)return;let o=t[n],s=Math.min(o[4],o[6]),c=Math.max(o[4]+o[5],o[6]+o[7]);t[a]={a:i.slice(s,c),s},_.mb+=(c-s)/262144}return{mesh:h,update:x,take:S,taken:()=>{i=null,_.mb=Math.round(_.mb*10)/10},hide(){h.visible=!1},reset(){for(let e of d)e.live=!1;d.length=0,u=0},stats:()=>({..._,idx:u,cap:o,tiles:d.length})}}var It=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPos;   // מרכז (עולם), רדיוס (מ'); 0 — כבוי
attribute vec3 iCol;
attribute vec2 iDir;   // הכיוון שממנו רואים את האור (רמזור); 0 — לכל הכיוונים
uniform vec4 uView;    // חצי גובה המסך (פיקסלים), camera.far, צפיפות הערפל, אובך (0..1)
uniform float uGain;
${de}varying vec2 vQ; varying vec3 vC; varying float vHaze;
void main() {
	vQ = position.xy; vC = vec3( 0.0 ); vHaze = uView.w;
	gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
	if ( iPos.w > 0.0 ) {
		vec3 toCam = cameraPosition - iPos.xyz;
		float d = length( toCam );
		vec4 mv = viewMatrix * vec4( iPos.xyz, 1.0 );
		float R = iPos.w * ( 1.0 + 0.8 * uView.w );
		float a = smoothstep( 2.0, 9.0, d ) * ( 1.0 - smoothstep( uView.y * 0.6, uView.y * 0.96, d ) );
		if ( dot( iDir, iDir ) > 0.0 ) a *= smoothstep( 0.05, 0.6, dot( normalize( toCam.xz ), iDir ) ); // רמזורים: סוללה, גם בהפסקת חשמל
		else a *= gridPw( iPos.xz );
		// האובך בולע חלק מהאור, אבל מקור אור נראה דרכו הרבה יותר רחוק מקיר
		float fd = d * uView.z;
		a *= exp( - fd * fd * 0.35 );
		if ( a > 0.004 && mv.z < -0.5 ) {
			float pxM = projectionMatrix[1][1] * uView.x / -mv.z;   // פיקסלים למטר
			float px = R * pxM, mn = uView.x * 0.0115, mx = uView.x * 0.34;
			a *= mix( 1.0, clamp( px / mn, 0.0, 1.0 ), 0.45 );
			px = clamp( px, mn, mx );
			vC = iCol * ( a * uGain );
			// הזזה קלה אל המצלמה: ראש הפנס עצמו לא חותך את ההילה
			mv.xyz *= 1.0 - min( 0.7, d * 0.25 ) / d;
			pxM = projectionMatrix[1][1] * uView.x / -mv.z;
			mv.xy += position.xy * ( px / pxM );
			gl_Position = projectionMatrix * mv;
		}
	}
	#include <logdepthbuf_vertex>
}
`,Lt=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vQ; varying vec3 vC; varying float vHaze;
void main() {
	#include <logdepthbuf_fragment>
	float r2 = dot( vQ, vQ );
	float w = max( 1.0 - r2, 0.0 );
	// ליבה קטנה, הילה רכה, ובאובך — שוליים רחבים יותר; מגיע לאפס בקצה בלי טבעת. dither — נגד פסים
	float k = 0.62 * exp( - r2 * 38.0 ) + 0.34 * exp( - r2 * 7.0 ) * w * w + ( 0.12 + 0.10 * vHaze ) * w * w;
	// לקנבס (low) הערבוב בערכי sRGB — הפרופיל כמו שהוא; למאגר ליניארי (medium/high) — בחזקה, אותו מראה
	bool enc = linearToOutputTexel( vec4( 0.5 ) ).r > 0.6;
	vec3 c = vC * k;
	if ( ! enc ) c = vC * sqrt( vC ) * ( k * k * 1.1 );
	c += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.008 * step( 0.004, k );
	gl_FragColor = vec4( max( c, vec3( 0.0 ) ), 1.0 );
}
`,Rt={1:[1,.66,.3],2:[1,.82,.58],3:[.82,.9,1]},zt={red:[1,.16,.1],yellow:[1,.66,.1],green:[.12,.95,.52]},Bt={red:.36,yellow:0,green:-.36};function Vt(e,t){let n=e.length,r=n+t.length,i=new Float32Array(r*4),a=new Float32Array(r*3),o=new Float32Array(r*2),s=new Float32Array(n);e.forEach((e,t)=>{s[t]=e.noHalo?0:e.sel===3?Math.min(5.5,2+e.h*.11):e.h>7?3.4:e.r<11?1.15:1.9,i.set([e.x,e.y-.05,e.z,s[t]],t*4),a.set(Rt[e.sel]||Rt[2],t*3)}),t.forEach((e,t)=>{i.set([e.x,e.y,e.z,0],(n+t)*4),o.set([e.dx,e.dz],(n+t)*2)});let c=e=>e>=n||s[e]>0,u=new Float32Array(r*4),d=new Float32Array(r*3),f=new Float32Array(r*2),m=new Int32Array(r).fill(-1),g=new h;g.setAttribute(`position`,new l(new Float32Array([-1.7321,-1,0,1.7321,-1,0,0,2,0]),3));let y=new w(u,4),b=new w(d,3),x=new w(f,2);g.setAttribute(`iPos`,y),g.setAttribute(`iCol`,b),g.setAttribute(`iDir`,x),g.instanceCount=0,g.boundingSphere=new p(new v,1e9);let C={uView:{value:new S(270,1e3,0,0)},uGain:{value:0},uGrid:N.uGrid,uGridOn:N.uGridOn},T=new ce({name:`city-halos`,uniforms:C,vertexShader:It,fragmentShader:Lt,transparent:!0,depthWrite:!1,fog:!1,toneMapped:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:203,blendSrcAlpha:200,blendDstAlpha:201}),E=new te(g,T);E.name=`city-halos`,E.frustumCulled=!1,E.castShadow=E.receiveShadow=!1,E.userData.shadow=!1,E.renderOrder=40,E.visible=!1;let ee=new _;E.onBeforeRender=(e,t,n,r,i)=>{let a=C.uView.value,o=t.fog&&t.fog.density||0,s=e.getRenderTarget();a.set((s?s.height:e.getDrawingBufferSize(ee).y)/2,n.far,o,Math.min(1,Math.max(0,(o-4e-4)/.0016))),i.blendDst=s?201:203,i.uniformsNeedUpdate=!0};let D=(e,t,n)=>{e.addUpdateRange(t*e.itemSize,n*e.itemSize),e.needsUpdate=!0};function O(e,t){for(let n=0;n<4;n++)u[t*4+n]=i[e*4+n];for(let n=0;n<3;n++)d[t*3+n]=a[e*3+n];f[t*2]=o[e*2],f[t*2+1]=o[e*2+1]}function k(e){m[e]<0||(O(e,m[e]),D(y,m[e],1),D(b,m[e],1))}let ne=1e9,A=1e9,j=0;function re(e,t){let n=C.uView.value.y+60;if(Math.abs(e-ne)+Math.abs(t-A)<60&&Math.abs(n-j)<120)return;ne=e,A=t,j=n;let a=0;for(let o=0;o<r;o++){let r=i[o*4]-e,s=i[o*4+2]-t;c(o)&&r*r+s*s<n*n?(O(o,a),m[o]=a++):m[o]=-1}g.instanceCount=a;for(let e of[y,b,x])e.clearUpdateRanges(),D(e,0,Math.max(1,a))}return{mesh:E,setLamp(e,t){i[e*4+3]=t?s[e]:0,k(e)},setSignal(e,r){let o=zt[r],s=n+e;i[s*4+3]=o?1.2:0,o&&(i[s*4+1]=t[e].y+Bt[r],a.set(o,s*3)),k(s)},frame(e,t){E.visible=e>.03,E.visible&&(C.uGain.value=Math.min(1,e*1.15),t&&re(t.x,t.z))}}}var X=50,Ht=3e4,Ut=4e4;function Wt(){let e=null,t=new c;t.name=`city-fallback`;let n=[],r=new Map,i={nodes:[],edges:[]},a=n=>{n.id===`render`&&e.api(`render`).add(t)};function o(e){let t=Math.floor(e.minX/X),n=Math.floor(e.maxX/X),i=Math.floor(e.minZ/X),a=Math.floor(e.maxZ/X);for(let o=t;o<=n;o++)for(let t=i;t<=a;t++){let n=o*1e5+t;r.has(n)||r.set(n,[]),r.get(n).push(e)}}function s(e){let t=1100,n=[],r=[],a=(e,t)=>`g${e}_${t}`;for(let e=0;e<=15;e++)for(let i=0;i<=15;i++)n.push({id:a(e,i),x:t+e*120,z:t+i*120,kind:`junction`,signal:!1}),e<15&&r.push({id:`e${e}_${i}h`,a:a(e,i),b:a(e+1,i),cls:`street`,pts:[[t+e*120,t+i*120],[t+(e+1)*120,t+i*120]],lanesF:1,lanesB:1}),i<15&&r.push({id:`e${e}_${i}v`,a:a(e,i),b:a(e,i+1),cls:`street`,pts:[[t+e*120,t+i*120],[t+e*120,t+(i+1)*120]],lanesF:1,lanesB:1});i={nodes:n,edges:r,classes:{street:{width:14,lanes:2,speed:50}}};let o=[];for(let n=0;n<15;n++)for(let r=0;r<15;r++){let i=t+n*120+14,a=t+r*120+14,s=Math.hypot(i-2e3,a-2e3),c=s<400?60:s<800?25:10;for(let t=0;t<2;t++)for(let s=0;s<2;s++){if(e.chance(.15))continue;let l=i+t*46+3,u=a+s*46+3;o.push({id:`fb${n}_${r}_${t}${s}`,minX:l,maxX:l+40,minZ:u,maxZ:u+40,h:e.range(.4,1.2)*c+6})}}return o}function l(e){let t=[];for(let n of e.buildings||[]){if(!n.poly||n.poly.length<3)continue;let e=1/0,r=-1/0,i=1/0,a=-1/0;for(let[t,o]of n.poly)t<e&&(e=t),t>r&&(r=t),o<i&&(i=o),o>a&&(a=o);if(t.push({id:n.id,minX:e,maxX:r,minZ:i,maxZ:a,h:n.h||8}),t.length>=Ht)break}return t}function u(){let e=new E,r=new x(1,1,1).translate(0,.5,0),a=new M({color:14209732}),o=new T(r,a,Math.max(1,n.length));n.forEach((t,n)=>{e.makeScale(t.maxX-t.minX,t.h,t.maxZ-t.minZ).setPosition((t.minX+t.maxX)/2,0,(t.minZ+t.maxZ)/2),o.setMatrixAt(n,e)}),o.count=n.length,t.add(o);let s=[],c=i.classes||{};for(let e of i.edges){let t=c[e.cls]&&c[e.cls].width||10,n=e.pts||[];for(let e=0;e+1<n.length&&s.length<Ut;e++)s.push([n[e][0],n[e][1],n[e+1][0],n[e+1][1],t])}let l=new ee(1,1).rotateX(-Math.PI/2),u=new M({color:3816770}),d=new T(l,u,Math.max(1,s.length)),f=new se,p=new v(0,1,0),m=new v,h=new v;s.forEach(([t,n,r,i,a],o)=>{let s=Math.hypot(r-t,i-n);f.setFromAxisAngle(p,Math.atan2(r-t,i-n)),e.compose(h.set((t+r)/2,.08,(n+i)/2),f,m.set(a,1,s+a*.5)),d.setMatrixAt(o,e)}),d.count=s.length,t.add(d)}function d(e,t,n,r,i,a){let o=i-n,s=a-r,c=o*o+s*s||1e-9,l=Math.max(0,Math.min(1,((e-n)*o+(t-r)*s)/c)),u=n+o*l,d=r+s*l;return{d:Math.hypot(e-u,t-d),x:u,z:d,heading:Math.atan2(o,-s)}}let f={roadGraph:()=>i,nearestRoad(e,t,n=200){let r=null;for(let a of i.edges){let i=a.pts||[];for(let o=0;o+1<i.length;o++){let s=d(e,t,i[o][0],i[o][1],i[o+1][0],i[o+1][1]);s.d<=n&&(!r||s.d<r.dist)&&(r={edgeId:a.id,x:s.x,z:s.z,dist:s.d,heading:s.heading})}}return r},route:(e,t)=>[[e.x,e.z],[t.x,t.z]],collidersNear(e,t,n=10){let i=[],a=new Set,o=Math.floor((e-n)/X),s=Math.floor((e+n)/X),c=Math.floor((t-n)/X),l=Math.floor((t+n)/X);for(let e=o;e<=s;e++)for(let t=c;t<=l;t++){let n=r.get(e*1e5+t);if(n)for(let e of n)a.has(e)||(a.add(e),i.push(e))}return i},buildingCount:()=>n.length,onRoad(e,t){let n=f.nearestRoad(e,t,20);if(!n)return!1;let r=i.edges.find(e=>e.id===n.edgeId),a=i.classes&&r&&i.classes[r.cls]&&i.classes[r.cls].width||10;return n.dist<=a/2},routeLength(e){let t=0;for(let n=1;n<(e||[]).length;n++)t+=Math.hypot(e[n][0]-e[n-1][0],e[n][1]-e[n-1][1]);return t},raycast:()=>null,heightOnRoad:()=>null,signals:()=>(i.nodes||[]).filter(e=>e.signal).map(e=>({nodeId:e.id,x:e.x,z:e.z})),breakProp:()=>!1,signalState:()=>`green`,setCheap:()=>({noise:!1,env:!1,interior:!1,lamps:!1}),cheap:()=>({noise:!1,env:!1,interior:!1,lamps:!1}),setPrepass:()=>!1,prepass:()=>({mode:`off`,active:!1}),rockslide:()=>null};return{id:`city`,needs:[`world`],async init(r){e=r;let c=e.api(`world`).data(),d=!!(c&&c.roads&&Array.isArray(c.roads.edges)&&c.roads.edges.length),f=!!(c&&Array.isArray(c.buildings)&&c.buildings.length),p;d||f?(d&&(i=c.roads),p=f?l(c):[]):p=s(e.rng(`layout`));for(let e of p)n.push(e),o(e);u(),e.api(`render`).add(t),e.on(`core:system-fallback`,a)},update(){},save:()=>({}),load(){},snapshot:()=>({buildings:n.length,edges:i.edges.length}),dispose(){e&&e.api(`render`).remove(t),t.traverse(e=>{e.geometry&&e.geometry.dispose()})},api:f}}var Gt={rocks:{x:3409,z:667.5,dir:Math.PI,len:8.5,wid:22,n:26,seed:7},ramp:{x:3428,z:668.5,dir:Math.PI+.06,len:10,rise:2.1,wid:5}};function Kt(e,t=Gt){let n=new c;n.name=`city-rockslide`,n.visible=!1,e.root.add(n);let r=[],i=[],a=(e,t,n,a)=>{r.push(...e,...t,...n);for(let e=0;e<3;e++)i.push(a[0],a[1],a[2])},o=(e,t,n,r,i)=>{a(e,t,n,i),a(e,n,r,i)},s=t.rocks.seed>>>0,l=()=>(s=s*1664525+1013904223>>>0,s/4294967296),u=new f(1,1).attributes.position,d=[],p=[];{let e=new Map;for(let t=0;t<u.count;t++){let n=[u.getX(t),u.getY(t),u.getZ(t)],r=n.map(e=>Math.round(e*1e3)).join();e.has(r)||(e.set(r,d.length),d.push(n)),p.push(e.get(r))}}let m=(e,t,n,r,i,o)=>{let s=l()*6.283,c=(l()-.5)*.7,u=Math.cos(s),f=Math.sin(s),m=Math.cos(c),h=Math.sin(c),g=[0,1].map(()=>{let e=l()*6.283,t=l()*.9;return[Math.cos(e)*Math.cos(t),Math.sin(t),Math.sin(e)*Math.cos(t),.62+l()*.2]}),_=d.map(a=>{let s=.86+l()*.24,[c,d,p]=[a[0]*s,a[1]*s,a[2]*s];for(let e of g){let t=c*e[0]+d*e[1]+p*e[2]-e[3];t>0&&(c-=e[0]*t,d-=e[1]*t,p-=e[2]*t)}c*=r,d*=i,p*=o;let _=d*m-c*h,v=c*m+d*h;return[e+v*u-p*f,t+_,n+v*f+p*u]}),v=.2+l()*.12,y=.03+l()*.05;for(let e=0;e<p.length;e+=3){let n=_[p[e]],r=_[p[e+1]],o=_[p[e+2]],s=v*(.86+((n[1]+r[1]+o[1])/3-t)/i*.3+l()*.2);a(n,r,o,[s+y,s+y*.55,s-.02])}},h=t.rocks,g=Math.cos(h.dir),_=Math.sin(h.dir),v=-_,y=g;for(let t=0;t<h.n;t++){let t=(l()-.5)*h.len,n=(l()-.5)*h.wid,r=h.x+g*t+v*n,i=h.z+_*t+y*n,a=Math.abs(n)/(h.wid/2),o=(.9+l()*1.4)*(1.15-.45*a),s=e.H(r,i),c=o*(.75+l()*.4);m(r,s+c*.28,i,o*(.8+l()*.25),c*.5,o*(.7+l()*.3))}for(let t=0;t<26;t++){let t=(l()-.5)*(h.len+5),n=(l()-.5)*h.wid,r=h.x+g*t+v*n,i=h.z+_*t+y*n,a=.16+l()*.28;m(r,e.H(r,i)+a*.3,i,a,a*.7,a*.9)}let b=t.ramp,x=Math.cos(b.dir),S=Math.sin(b.dir),w=-S,T=x,E=b.wid/2,ee=e.H(b.x,b.z),D=b.x+x*b.len,O=b.z+S*b.len,k=e.H(D,O),A=ee+.02,j=k+b.rise,re=[b.x+w*E,A,b.z+T*E],ae=[b.x-w*E,A,b.z-T*E],oe=[D-w*E,j,O-T*E],M=[D+w*E,j,O+T*E],se=[oe[0],k-.3,oe[2]],ce=[M[0],k-.3,M[2]],le=[.27,.185,.11],ue=(e,t)=>[0,1,2].map(n=>(re[n]*(1-t)+ae[n]*t)*(1-e)+(M[n]*(1-t)+oe[n]*t)*e);for(let e=0;e<16;e++)for(let t=0;t<10;t++){let n=(t+.5)/10,r=Math.min(Math.abs(n-.35),Math.abs(n-.65))<.06?.72:1,i=ue(e/16,t/10),o=ue((e+1)/16,t/10),s=ue((e+1)/16,(t+1)/10),c=ue(e/16,(t+1)/10);for(let e of[[i,o,s],[i,s,c]]){let t=r*(.86+l()*.28);a(...e,[.38*t,.265*t,.16*t])}}a(re,ce,M,le),a(ae,oe,se,le),o(M,ce,se,oe,le);let N=new C;N.setAttribute(`position`,new ne(r,3)),N.setAttribute(`color`,new ne(i,3)),N.computeVertexNormals(),N.computeBoundingSphere();let de=new ie({vertexColors:!0,roughness:.95,metalness:0,flatShading:!0});de.name=`city-rockslide`;let P=new te(N,de);P.name=`city-rockslide-mesh`,P.matrixAutoUpdate=!1,P.castShadow=!0,P.receiveShadow=!0,P.userData.tcShadowSet=!0,P.userData.shadowMaxDist=150,n.add(P);let F=[],fe=e.H(h.x,h.z),pe=fe+1.3;for(let e=0;e<3;e++){let t=-h.wid/2+e*h.wid/3,n=t+h.wid/3,r=[[-h.len*.42,t],[h.len*.42,t],[h.len*.42,n],[-h.len*.42,n]].map(([e,t])=>[h.x+g*e+v*t,h.z+_*e+y*t]),i=r.map(e=>e[0]),a=r.map(e=>e[1]),o={id:`rockslide-`+e,kind:`rocks`,rail:!0,minX:Math.min(...i),maxX:Math.max(...i),minZ:Math.min(...a),maxZ:Math.max(...a),y0:fe-1.5,y1:pe,h:pe-(fe-1.5)};F.push(o)}let me={ax:b.x,az:b.z,bx:D,bz:O,ya:A,yb:j,w:E,ext:!1,ramp:!0},he={ax:D+x*.05,az:O+S*.05,bx:D+x*6,bz:O+S*6,ya:k-1,yb:e.H(D+x*6,O+S*6)-1,w:E+1,ext:!0,ramp:!0},I=!1;function ge(t){if(t=!!t,t===I)return I;I=t,n.visible=I;for(let t of F)(I?e.addBox:e.removeBox)(t);return(I?e.addDeck:e.removeDeck)(me),(I?e.addDeck:e.removeDeck)(he),I}return{group:n,set:ge,on:()=>I,snapshot:()=>({on:I,at:{x:h.x,z:h.z,r:h.wid/2+3},rocks:h.n,tris:r.length/9,ramp:{x:b.x,z:b.z,endX:Math.round(D*10)/10,endZ:Math.round(O*10)/10,rise:b.rise}})}}var qt=`"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif`,Z=`#14161a`,Q=`#FFC21A`,Jt=`#e8402a`,Yt=(e,t,n)=>{let r=e.createLinearGradient(0,0,0,n);return r.addColorStop(0,`#FFD54A`),r.addColorStop(1,`#F7B500`),r};function $(e,t,n,r,i,a,o,s={}){e.font=`${s.b||900} ${i}px ${qt}`,e.direction=`rtl`,e.textAlign=s.al||`center`,e.textBaseline=`middle`;let c=Math.min(1,a/(e.measureText(t).width||1));e.save(),e.translate(n,r),s.sk&&e.transform(1,0,-s.sk,1,0,0),e.scale(c,c),s.st&&(e.strokeStyle=s.st,e.lineWidth=i*.12,e.lineJoin=`round`,e.strokeText(t,0,0)),e.fillStyle=o,e.fillText(t,0,0),e.restore()}var Xt=e=>{let t=new Map;return(...n)=>{let r=JSON.stringify(n);return t.has(r)||t.set(r,e(...n)),t.get(r)}},Zt=Xt((t,r=``,s={})=>(c,l,u)=>{let d=Math.max(2,u*.04),f=/^(.*?)\s*טורבו(?:\s*·\s*(.*))?$/.exec(t),p=r?u*.72:u-d*2.6,m=d*1.3,h=u*.2;c.fillStyle=Yt(c,l,u),c.fillRect(0,0,l,u);let g=c.createLinearGradient(0,0,0,u);g.addColorStop(0,`#24272d`),g.addColorStop(1,i.dark),c.fillStyle=g,c.fillRect(d,d,l-d*2,u-d*2);let _=[],v=s.full||l/u<2.9,y=l-d*2-u*.24,b=(e,t,n)=>{c.font=`900 ${t}px ${qt}`,c.direction=`rtl`;let r=c.measureText(e).width;_.push([r,(i,a)=>$(c,e,i+r*a/2,m+p*.53,t*a,r*a*1.02,n,{sk:.14})])};if(f){f[1]&&b(f[1],p*.56,`#ffffff`);let e=p*(v?1.56:n(p*.8));_.push([e,(t,n)=>(v?a:o)(c,t,m+p*(1-n)/2,e*n,p*n)]),f[2]&&b(f[2],p*.4,`#ffffff`)}else s.mark!==!1&&_.push([p,(t,n)=>e(c,t+p*n/2,m+p/2,p*n/2)]),b(t,p*.62,Q);let x=_.reduce((e,t)=>e+t[0],0)+h*(_.length-1),S=Math.min(1,y/x),C=l/2+x*S/2;for(let[e,t]of _)C-=e*S,t(C,S),C-=h*S;r&&$(c,r,l/2,u*.845,u*.17,l-u*.3,`#ffffff`,{b:700})}),Qt=Xt((e,t={})=>(n,r,i)=>{n.fillStyle=t.bg||`#14161a`,n.fillRect(0,0,r,i),n.strokeStyle=t.fr||`#FFC21A`,n.lineWidth=i*.08,n.strokeRect(i*.08,i*.08,r-i*.16,i-i*.16),$(n,e,r/2,i*.54,i*.6,r-i*.5,t.fg||`#FFC21A`)});function $t(e,t,n,r){let i=r/100;e.save(),e.translate(t,n),e.scale(i,i),e.fillStyle=`rgba(0,0,0,.28)`,e.beginPath(),e.ellipse(50,1,54,3.4,0,0,7),e.fill(),e.fillStyle=`#23272c`,e.fillRect(2,-11,94,5);let a=e.createLinearGradient(0,-46,0,-10);a.addColorStop(0,`#FFD34A`),a.addColorStop(1,`#E9A400`),e.fillStyle=a,e.fillRect(28,-46,70,36),e.beginPath(),e.moveTo(26,-10),e.lineTo(0,-10),e.lineTo(0,-21),e.lineTo(6,-36),e.lineTo(10,-38),e.lineTo(26,-38),e.closePath(),e.fill(),e.fillStyle=`#1c2a38`,e.beginPath(),e.moveTo(3.5,-22),e.lineTo(8.5,-34.5),e.lineTo(20,-34.5),e.lineTo(20,-22),e.closePath(),e.fill(),e.fillStyle=`rgba(255,255,255,.35)`,e.beginPath(),e.moveTo(6,-24),e.lineTo(10,-34),e.lineTo(13,-34),e.lineTo(9,-24),e.closePath(),e.fill(),e.fillStyle=Z,e.fillRect(32,-42,62,27),o(e,34,-41,58,25),e.fillStyle=`#fff6d8`,e.fillRect(0,-18,2.6,4),e.fillStyle=`#c4161c`,e.fillRect(96.6,-16,1.6,4);for(let t of[14,72,86])e.fillStyle=`#121417`,e.beginPath(),e.arc(t,-6,6.4,0,7),e.fill(),e.fillStyle=`#c9ced2`,e.beginPath(),e.arc(t,-6,3.1,0,7),e.fill(),e.fillStyle=`#7d858c`,e.beginPath(),e.arc(t,-6,1.1,0,7),e.fill();e.restore()}function en(e,t,n,r,i){e.fillStyle=i;for(let i=0,a=0;a<t;i++){let o=t*(.03+.03*(i*7%5)/5),s=n*(.1+.26*(i*11%7)/7);e.fillRect(a,r-s,o-2,s),a+=o}}var tn=(e,t,n,r,i,a)=>{e.fillStyle=a;for(let n=0;n<16;n++){let a=n/16*6.283,o=a+.19;e.beginPath(),e.moveTo(r,i),e.lineTo(r+Math.cos(a)*t*2,i+Math.sin(a)*t*2),e.lineTo(r+Math.cos(o)*t*2,i+Math.sin(o)*t*2),e.fill()}},nn=Xt((e=0)=>(n,i,a)=>{n.save(),n.beginPath(),n.rect(0,0,i,a),n.clip();let s=n.createLinearGradient(0,0,0,a);e===0?(s.addColorStop(0,`#2f8fd8`),s.addColorStop(.72,`#bfe6fb`)):(s.addColorStop(0,`#FFD23F`),s.addColorStop(1,`#FFB000`)),n.fillStyle=s,n.fillRect(0,0,i,a),tn(n,i,a,i*.27,a*.86,e===0?`rgba(255,255,255,.16)`:`rgba(255,255,255,.22)`),e===0&&en(n,i,a,a*.82,`rgba(46,92,140,.45)`),n.fillStyle=e===0?`#33404b`:`#22282e`,n.fillRect(0,a*.82,i,a*.18),n.fillStyle=Q;for(let e=0;e<12;e++)n.fillRect(e*i/12+8,a*.905,i/20,a*.022);$t(n,i*.03,a*.9,i*.45);let c=i*.735,l=i*.47;e===0?(t(n,c-l/2,a*.04,l,a*.32),o(n,c-l/2,a*.06,l,a*.28),n.fillStyle=Q,n.fillRect(c-l/2,a*.38,l,a*.2),$(n,`המוסך הגדול בעיר`,c,a*.485,a*.15,l*.94,Z),$(n,`תיקון · גרירה · משלוחים`,c,a*.69,a*.11,l,`#10293d`,{b:800})):($(n,`נתקעתם?`,c,a*.2,a*.24,l,Z,{sk:.14}),r(n,c+l*.02,a*.32,l*.46,a*.23,`#c41f12`),$(n,`בדרך!`,c-l*.24,a*.44,a*.21,l*.46,`#c41f12`,{sk:.14}),n.fillStyle=Z,n.fillRect(c-l/2,a*.58,l,a*.17),$(n,`גרירה 24/6`,c,a*.67,a*.12,l*.9,Q)),n.restore()}),rn=(e,n,r)=>{e.save(),e.beginPath(),e.rect(0,0,n,r),e.clip(),e.fillStyle=Yt(e,n,r),e.fillRect(0,0,n,r),e.fillStyle=Z,e.beginPath(),e.moveTo(0,0),e.lineTo(n*.4,0),e.lineTo(n*.31,r),e.lineTo(0,r),e.fill(),e.fillStyle=Jt,e.beginPath(),e.moveTo(n*.41,0),e.lineTo(n*.425,0),e.lineTo(n*.335,r),e.lineTo(n*.32,r),e.fill(),e.fillStyle=`#2b3138`,e.fillRect(0,r*.86,n*.33,r*.14),$t(e,n*.02,r*.94,n*.3),t(e,n*.585,r*.05,n*.4,r*.6),o(e,n*.6,r*.08,n*.37,r*.54),$(e,`שירות מהיר`,n*.485,r*.34,r*.26,n*.17,`#b3200f`,{sk:.14}),[`צמיגים`,`שמן`,`בלמים`,`מזגן`,`שמשות`,`שטיפה`].forEach((t,i)=>{let a=n*(.945-i*.1);e.fillStyle=Z,e.fillRect(a-n*.046,r*.72,n*.092,r*.19),$(e,t,a,r*.82,r*.13,n*.08,Q,{b:800})}),e.restore()},an=e=>(n,r,i)=>{if(e){n.fillStyle=`#fff`,n.fillRect(0,0,r,i),n.fillStyle=`#0038b8`,n.fillRect(0,i*.1,r,i*.15),n.fillRect(0,i*.75,r,i*.15),n.strokeStyle=`#0038b8`,n.lineWidth=i*.045;for(let e of[-Math.PI/2,Math.PI/2]){n.beginPath();for(let t=0;t<3;t++){let a=e+t*2.0944;n.lineTo(r/2+Math.cos(a)*i*.18,i/2+Math.sin(a)*i*.18)}n.closePath(),n.stroke()}}else n.fillStyle=Yt(n,r,i),n.fillRect(0,0,r,i),n.fillStyle=Z,n.fillRect(0,i*.86,r,i*.14),t(n,r*.05,i*.05,r*.9,i*.9),a(n,r*.08,i*.08,r*.84,i*.84)},on=t=>(n,r,i)=>{n.fillStyle=`#132231`,n.fillRect(0,0,r,i),n.fillStyle=Q,n.fillRect(0,0,r*.045,i),n.fillRect(r*.955,0,r*.045,i),e(n,r/2,r*.52,r*.42);let a=t.length,o=r*1,s=(i-o-r*.1)/a;for(let e=0;e<a;e++)$(n,t[e],r/2,o+s*(e+.5),Math.min(s*1.12,r*1.02),r*.8,Q)},sn=(e,t,n)=>{e.clearRect(0,0,t,n),e.fillStyle=Q,e.beginPath(),e.ellipse(t/2,n/2,t*.495,n*.49,0,0,7),e.fill(),e.fillStyle=`#1a2129`,e.beginPath(),e.ellipse(t/2,n/2,t*.465,n*.44,0,0,7),e.fill(),a(e,t*.16,n*.11,t*.68,n*.78)},cn=(e,n,r)=>{e.clearRect(0,0,n,r),e.fillStyle=Yt(e,n,r),e.fillRect(0,0,n,r),t(e,r*.04,r*.04,n-r*.08,r*.92),o(e,r*.1,r*.09,n-r*.2,r*.82)},ln=(e,t=`#ffffff`)=>(n,r,i)=>{n.clearRect(0,0,r,i),$(n,e,r/2,i*.55,i*.86,r*.96,t)},un=(e=`#ffffff`)=>(t,n,r)=>{t.clearRect(0,0,n,r),t.fillStyle=e,t.beginPath();for(let[e,i]of[[.5,.02],[.95,.4],[.62,.4],[.62,.98],[.38,.98],[.38,.4],[.05,.4]])t.lineTo(e*n,i*r);t.fill()},dn=(e=0)=>(t,n,r)=>{let i=n*.2,a=n*.8,o=r*.2,s=r*.66,c=(e,...n)=>{t.fillStyle=e,t.beginPath();for(let e=0;e<n.length;e+=2)t.lineTo(n[e],n[e+1]);t.closePath(),t.fill()};c(`#6d7a83`,0,0,n,0,a,o,i,o),c(`#d9d3c4`,0,0,i,o,i,s,0,r),c(`#cfc9ba`,n,0,a,o,a,s,n,r),c(`#e9e3d4`,i,o,a,o,a,s,i,s),c(`#8b949a`,0,r,i,s,a,s,n,r);for(let e of[.36,.64])c(`#fff6dc`,n*e-n*.05,r*.03,n*e+n*.05,r*.03,n*(.5+(e-.5)*.7)+n*.018,o*.9,n*(.5+(e-.5)*.7)-n*.018,o*.9);c(`#2f4a63`,0,r*.62,i,r*.5,i,s,0,r),c(`#2f4a63`,n,r*.62,a,r*.5,a,s,n,r);for(let e of[.08,.92])c(`#f2c230`,n*e-n*.02,r,n*e+n*.02,r,n*(.5+(e-.5)*.62)+n*.006,s,n*(.5+(e-.5)*.62)-n*.006,s);t.fillStyle=`#6b4a2c`;for(let e=0;e<3;e++)t.fillRect(i+n*.02,o+r*(.08+e*.1),n*.18,r*.014);for(let e=0;e<9;e++)t.fillStyle=[`#c8312b`,`#1f5fa8`,`#e0a020`][e%3],t.fillRect(i+n*(.03+e%3*.055),o+r*(.035+Math.floor(e/3)*.1),n*.035,r*.045);t.fillStyle=`#c8312b`,t.fillRect(a-n*.13,s-r*.17,n*.11,r*.17),t.fillStyle=`#f1f1ee`;for(let e=1;e<4;e++)t.fillRect(a-n*.12,s-r*.17+e*r*.042,n*.09,r*.006);let l=e?`#2f7fd1`:`#d9dde0`,u=e?r*.74:r*.5;t.fillStyle=`rgba(0,0,0,.35)`,t.beginPath(),t.ellipse(n*.5,r*.78,n*.17,r*.03,0,0,7),t.fill(),e||(t.fillStyle=`#e0a71a`,t.fillRect(n*.31,r*.3,n*.035,r*.48),t.fillRect(n*.655,r*.3,n*.035,r*.48),t.fillStyle=`#3a3f44`,t.fillRect(n*.34,u+r*.035,n*.32,r*.02)),t.fillStyle=`#15171a`,t.fillRect(n*.385,u-r*.03,n*.05,r*.075),t.fillRect(n*.565,u-r*.03,n*.05,r*.075),c(l,n*.375,u+r*.015,n*.375,u-r*.075,n*.4,u-r*.1,n*.6,u-r*.1,n*.625,u-r*.075,n*.625,u+r*.015),c(`#27394a`,n*.405,u-r*.1,n*.425,u-r*.17,n*.575,u-r*.17,n*.595,u-r*.1),t.fillStyle=`#fff3c8`,t.fillRect(n*.385,u-r*.065,n*.045,r*.025),t.fillRect(n*.57,u-r*.065,n*.045,r*.025),t.fillStyle=`#20252a`,t.fillRect(n*.44,u-r*.06,n*.12,r*.03)},fn=(e,t,n)=>{let r=t*.17,i=t*.83,a=n*.17,s=n*.69,c=(t,...n)=>{e.fillStyle=t,e.beginPath();for(let t=0;t<n.length;t+=2)e.lineTo(n[t],n[t+1]);e.closePath(),e.fill()};c(`#f3e8cf`,0,0,t,0,i,a,r,a),c(`#d9c49c`,0,0,r,a,r,s,0,n),c(`#cdb78e`,t,0,i,a,i,s,t,n),c(`#e6d3ab`,r,a,i,a,i,s,r,s);{let a=e.createLinearGradient(0,s,0,n);a.addColorStop(0,`#b89a6e`),a.addColorStop(1,`#8d7652`),c(a,0,n,r,s,i,s,t,n)}e.strokeStyle=`rgba(255,240,210,.28)`,e.lineWidth=n*.006;for(let a=1;a<6;a++)e.beginPath(),e.moveTo(t*a/6,n),e.lineTo(r+(i-r)*a/6,s),e.stroke();for(let e of[.22,.5,.78]){let r=t*(.5+(e-.5)*.68);c(`#fffdf2`,t*e-t*.045,n*.015,t*e+t*.045,n*.015,r+t*.02,a*.9,r-t*.02,a*.9)}e.fillStyle=`#9a6b40`,e.fillRect(t*.27,a,t*.46,s-a),e.fillStyle=`#82572f`;for(let n=0;n<12;n++)e.fillRect(t*(.27+n*.0383),a,t*.006,s-a);e.fillStyle=`#1b2a38`,e.fillRect(t*.31,n*.235,t*.38,n*.155),o(e,t*.32,n*.242,t*.36,n*.141),e.fillStyle=`#f4ecdc`,e.fillRect(t*.31,n*.53,t*.38,n*.18),e.fillStyle=`#5b3d24`,e.fillRect(t*.295,n*.512,t*.41,n*.025),e.fillStyle=`#ffd66b`,e.fillRect(t*.32,n*.675,t*.36,n*.012),e.fillStyle=`#20303d`,e.fillRect(t*.43,n*.455,t*.075,n*.055),c(`#2c5f80`,t*.03,n*.9,t*.03,n*.7,r,n*.6,r,n*.73),c(`#356f94`,t*.03,n*.78,r,n*.65,r+t*.04,n*.67,t*.09,n*.84);for(let[r,i,a]of[[.235,.7,1],[.765,.7,1],[.9,.86,1.5]]){e.fillStyle=`#e9e2d2`,e.fillRect(t*r-t*.02*a,n*i-n*.07*a,t*.04*a,n*.07*a);for(let o=0;o<7;o++)e.fillStyle=o%2?`#4f8a3c`:`#3b7030`,e.beginPath(),e.ellipse(t*r+(o-3)*t*.009*a,n*i-n*(.13+o%3*.02)*a,t*.011*a,n*.07*a,(o-3)*.22,0,7),e.fill()}c(`rgba(255,255,255,.13)`,t*.06,n,t*.3,0,t*.4,0,t*.16,n),c(`rgba(255,255,255,.10)`,t*.6,n,t*.84,0,t*.89,0,t*.65,n),e.fillStyle=`#1d2a35`;for(let r of[0,.486,.972])e.fillRect(t*r,0,t*.028,n);e.fillStyle=Q;for(let r of[.455,.53])e.fillRect(t*r,n*.42,t*.014,n*.26)};export{st as A,Ct as C,ot as D,at as E,ve as F,lt as M,Le as N,tt as O,_e as P,gt as S,Ye as T,Vt as _,an as a,At as b,sn as c,$ as d,on as f,Wt as g,Kt as h,dn as i,ut as j,dt as k,Qt as l,Gt as m,nn as n,fn as o,ln as p,Zt as r,rn as s,un as t,cn as u,Ft as v,Je as w,St as x,Pt as y};