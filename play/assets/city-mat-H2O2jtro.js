import{$r as e,An as t,B as n,Dr as r,Ds as i,Fn as a,Fo as o,Ft as s,Hn as c,I as l,Is as u,Ls as d,Mt as f,Nt as p,R as m,Rs as h,V as g,Vn as _,Wn as v,Yr as y,Zi as b,Zr as x,Zt as S,ba as C,et as w,fn as T,fo as E,jr as D,js as O,oi as ee,pi as te,pn as k,ti as A,ua as j,wo as ne,xa as re,ya as ie}from"./three-0mocSjL5.js";import{b as ae,l as M,s as N,u as oe,v as se,y as ce}from"./season-D_B-I-Tz.js";import{a as le}from"./street-goods-C5BlcDxN.js";var P=`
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
`;function ue(e,t,n=16,r=6){let i=1/0,a=1/0,o=-1/0,s=-1/0;for(let t of e)i=Math.min(i,t.x-t.r),o=Math.max(o,t.x+t.r),a=Math.min(a,t.z-t.r),s=Math.max(s,t.z+t.r);e.length||(i=a=0,o=s=n);let c=Math.floor(i/n)*n,l=Math.floor(a/n)*n,u=Math.max(1,Math.ceil((o-c)/n)),d=Math.max(1,Math.ceil((s-l)/n)),f=0,m=new Int32Array(65536),h=new Float64Array(65536),g=new Int32Array(65536),_=new Int32Array(u*d+1);e.forEach((e,t)=>{let r=Math.floor((e.x-e.r-c)/n),i=Math.floor((e.x+e.r-c)/n),a=Math.floor((e.z-e.r-l)/n),o=Math.floor((e.z+e.r-l)/n),s=Math.max(1,e.h||6);for(let p=Math.max(0,r);p<=Math.min(u-1,i);p++)for(let r=Math.max(0,a);r<=Math.min(d-1,o);r++){let i=Math.max(c+p*n,Math.min(e.x,c+(p+1)*n)),a=Math.max(l+r*n,Math.min(e.z,l+(r+1)*n)),o=(i-e.x)**2+(a-e.z)**2;if(o>=e.r*e.r)continue;let d=1-o/(e.r*e.r),v=s*s/(o+s*s)*d*d*(e.w||1);if(f>=m.length){let e=e=>{let t=new e.constructor(f*2);return t.set(e),t};m=e(m),h=e(h),g=e(g)}m[f]=r*u+p,h[f]=v,g[f]=t,_[m[f++]+1]++}});let v=new Float32Array(u*r*d*4),y=e.map(()=>[]),b=0,x=0;for(let e=0;e<u*d;e++)_[e+1]+=_[e];let S=_.slice(),w=new Int32Array(f);for(let e=0;e<f;e++){let t=m[e],n=h[e],r=S[t]++;for(;r>_[t]&&h[w[r-1]]<n;)w[r]=w[r-1],r--;w[r]=e}for(let t=0;t<u*d;t++){let n=_[t+1]-_[t];if(n){x++,n>r&&b++;for(let i=0;i<Math.min(r,n);i++){let n=g[w[_[t]+i]],a=e[n],o=(t*r+i)*4;v[o]=a.x,v[o+1]=a.z,v[o+2]=a.y,v[o+3]=a.sel*64+Math.min(63.9,a.r),y[n].push(o+3)}}}m=h=g=null;let T=new p(v,u*r,d,C,k);T.minFilter=T.magFilter=te,T.generateMipmaps=!1,T.colorSpace=``,T.needsUpdate=!0,t&&(t.uLampTex.value=T,t.uLampGrid.value.set(c,l,1/n,t.uLampGrid.value.w));let E=e.map(()=>!0);return{tex:T,overflow:b,cells:x,NX:u,NZ:d,x0:c,z0:l,set(e,t){if(!y[e]||E[e]===t)return!1;E[e]=t;for(let n of y[e])v[n]=(t?1:-1)*Math.abs(v[n]);return!0},commit(e=-1,t=null){let n=t&&t.properties&&t.properties.has(T)?t.properties.get(T):null;if(!(n&&n.__webglTexture&&!t.getContext().isContextLost()&&(n.__version===T.version||T.updateRanges.length>0))||!y[e])T.clearUpdateRanges();else{let t=u*r*4,n=new Map;for(let r of y[e]){let e=Math.floor(r/t),i=n.get(e);i?(r<i[0]&&(i[0]=r),r>i[1]&&(i[1]=r)):n.set(e,[r,r])}for(let[e,t]of n.values())T.addUpdateRange(e-3,t-e+4)}T.needsUpdate=!0}}}function F(e,t=1){let n=new w,r=(r,i,a)=>{n.set(i),e.uLampCol.value[r].set(n.r*a*t,n.g*a*t,n.b*a*t)};r(0,16761466,.8),r(1,16755022,3.1),r(2,16768174,1.9),r(3,15266047,.85)}var de=`
uniform highp sampler2DArray uGndTex; uniform vec4 uHead; uniform vec4 uHeadDir;
`,fe=`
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
${ce}diffuseColor.rgb = base;
`,pe=`
vec3 wetGlow = vec3(0.0);
if (uNight > 0.004) {
  vec3 lNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 lamp = lampLight(vWPos, lNw) * uNight * (fKind == 22.0 && ex > 2.5 ? 0.4 : 1.0); // גב המדרכה: אבן בהירה ביום, ובלילה לא זוהרת
  // (r8-beauty) כיכרות (אבן PLAZA): אור עיר חם ורך על הריצוף, וזוהר סביב מזרקת כיכר העיר — חישוב בלבד, בלי פנס נוסף
  if (gLay == 9.0) { vec2 pf = vWPos.xz - vec2(1961.0, 1721.0); lamp += vec3(1.0, 0.66, 0.36) * uNight * (0.06 + 0.08 * g1.a + 0.62 / (1.0 + dot(pf, pf) / 150.0)); }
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
  if (uWet > 0.02) wetGlow = lampStreak(vWPos) * uNight * uWet;
}
`,me=`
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
`,he=`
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
#include <opaque_fragment>`,I=`
float gS = 0.0; vec3 sEmis = vec3(0.0);
if (fKind == 14.0) {
  float stoneS = mod(floor(ex + 0.5), 2.0), ty = floor(ex * 0.5 + 0.01);
  float bw = fract(vPar.y) * 16.0; if (bw < 0.5) bw = 4.5;   // רוחב המפרץ (מ') — בשבר של הזרע
  float shopH = h21(vec2(seed, 21.0)), sh2 = h21(vec2(seed, 47.0));
  float xm = (fu - 0.5) * bw, hb = bw * 0.5, y = f.y;
  float ax = aa.x * bw, ay = aa.y * flH;
  float isDoor = step(abs(col - floor(sh2 * 2.0)), 0.5) * step(0.5, f.y + 1.0);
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
    sEmis = room * lc * gS * mix(0.44, 0.70, uNight);
    base = mix(base, vec3(0.012), gS);
  }
  // בלילה: אור החנות נשפך על המסגרת ופס השלט
  sEmis += (1.0 - gS) * base * uNight * (1.0 - shut) * vec3(1.0, 0.82, 0.58) * 0.07;
  if (f.y < 0.0) { gS = 0.0; sEmis = vec3(0.0); base = brand * 0.6; }
  rough = 0.72; lit = 0.0; glass = 0.0;
}
if (fKind == 15.0) {
  // סוכך בד: פסים בצבע המותג ובשמנת (ex = 1 — הצד התחתון / בלי פסים)
  float s = smoothstep(0.5 - aa.x, 0.5 + aa.x, abs(fract(f.x) - 0.5) * 2.0);
  vec3 cream = vec3(0.80, 0.75, 0.64);
  base = ex > 0.5 ? mix(base, cream, 0.25) * 0.42 : mix(base, cream, mix(s, 0.5, far));
  base *= 0.90 + 0.12 * sin(f.x * 12.566) * (1.0 - far);
  sEmis = base * uNight * vec3(1.0, 0.80, 0.55) * (ex > 0.5 ? 0.55 : 0.10);
  rough = 0.95;
}
`,ge=`
if (fKind == 33.0) { glass = 0.24; rough = 0.34; }          // צבע רכב: ברק השמיים מעל הצבע
if (fKind == 34.0) { glass = 0.42; rough = 0.10; }          // שמשה של רכב חונה
if (fKind == 14.0) { glass = gS; rough = mix(rough, 0.08, gS); }
emis += sEmis;
`,L=512,R=511;function _e(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}var z=(e,t,n)=>{let r=Math.imul(e+374761,668265263)^Math.imul(t+1274126,374761393)^Math.imul(n+11,1103515245);return r=Math.imul(r^r>>>13,1274126177),((r^r>>>16)>>>0)/4294967296},B=(e,t=0,n=1)=>e<t?t:e>n?n:e,ve=(e,t,n)=>(n=B((n-e)/(t-e)),n*n*(3-2*n));function ye(e,t){let n=new Float32Array(L*L),r=new Float32Array(e*e);for(let n=0;n<e*e;n++)r[n]=z(n%e,n/e|0,t);let i=new Int32Array(L),a=new Int32Array(L),o=new Float32Array(L);for(let t=0;t<L;t++){let n=t/L*e,r=Math.floor(n),s=n-r;i[t]=r%e,a[t]=(r+1)%e,o[t]=s*s*(3-2*s)}for(let t=0;t<L;t++){let s=i[t]*e,c=a[t]*e,l=o[t];for(let e=0;e<L;e++){let u=i[e],d=a[e],f=o[e],p=r[s+u]+(r[s+d]-r[s+u])*f,m=r[c+u]+(r[c+d]-r[c+u])*f;n[t*L+e]=p+(m-p)*l}}return n}function be(e,t,n){let r=new Float32Array(L*L),i=.5,a=0;for(let o=0;o<t;o++){let t=ye(e<<o,n+o*17);for(let e=0;e<r.length;e++)r[e]+=t[e]*i;a+=i,i*=.5}for(let e=0;e<r.length;e++)r[e]/=a;return r}var xe=new Map,V=(e,t,n)=>{let r=e+t+`_`+n,i=xe.get(r);return i||xe.set(r,i=e===`n`?ye(t,3):be(t,n,9)),i},H=()=>V(`n`,256,1),U=()=>V(`f`,5,3);function Se(e,t,n,r,i,a,o,s,c=1){for(let l=0;l<i;l++){t+=Math.cos(r),n+=Math.sin(r),r+=(o()-.5)*s;let i=Math.ceil(a+1);for(let r=-i;r<=i;r++)for(let o=-i;o<=i;o++){let i=Math.hypot(r,o),s=c*B(a+.5-i);if(s<=0)continue;let l=(Math.round(n)+r&R)*L+(Math.round(t)+o&R);s>e[l]&&(e[l]=s)}}return[t,n,r]}function Ce(e,t,n,r,i,a){e[t]=B(n)*255,e[t+1]=B(r)*255,e[t+2]=B(i)*255,e[t+3]=B(a)*255}function we(e,t,n,r){let{joint:i=1.2,bevel:a=3,tone:o,grain:s,gAmp:c=.1,jointC:l=.24,bev:u=.12,stain:d=null,sAmp:f=.12}=r;for(let r=0;r<L;r++)for(let p=0;p<L;p++){let[m,h,g,_,v]=n(p,r),y=r*L+p,b=t+y*4,x=Math.min(h,g,_-h,v-g),S=o(m,p,r),C=1+(s[y]-.5)*2*c+(d?(d[y]-.5)*2*f:0);if(x<a){let e=Math.min(h,g)<=Math.min(_-h,v-g)?1:-1;C+=e*u*(1-x/a)}let w=1-ve(i*.5,i*.5+1,x),T=e=>e*C*(1-w)+l*(.9+.3*s[y])*w;Ce(e,b,T(S[0]),T(S[1]),T(S[2]),.55+.4*(1-w)-(s[y]-.5)*.3)}}var Te=[(e,t)=>{let n=H(),r=U(),i=L/100,a=new Float32Array(L*L),o=new Float32Array(L*L),s=new Float32Array(L*L),c=new Float32Array(1e4),l=new Float32Array(1e4),u=new Float32Array(1e4);for(let e=0;e<1e4;e++)c[e]=e%100+.12+.76*z(e,1,3),l[e]=(e/100|0)+.12+.76*z(e,2,3),u[e]=.3+.34*z(e,3,3);for(let e=0;e<L;e++)for(let t=0;t<L;t++){let n=t/i,r=e/i,d=n|0,f=r|0,p=9,m=0;for(let e=-1;e<=1;e++)for(let t=-1;t<=1;t++){let i=(f+e+100)%100*100+(d+t+100)%100,a=Math.abs(n-c[i]),o=Math.abs(r-l[i]);a>50&&(a=100-a),o>50&&(o=100-o);let s=(a+o*.35>o+a*.35?a+o*.35:o+a*.35)/u[i];s<p&&(p=s,m=i)}let h=e*L+t,g=B(1.25-p);a[h]=g;let _=z(m,5,3);s[h]=z(m,6,3)-.5,o[h]=.34+ve(.05,.45,g)*(_>.93?.42:_>.6?.21:_>.25?.14:.03)}for(let i=0;i<L*L;i++){let c=i&R,l=i>>9,u=a[(l+1&R)*L+c]-a[(l-1&R)*L+c]+a[l*L+(c+1&R)]-a[l*L+(c-1&R)],d=1.13*o[i]*(1+B(u,-.7,.7)*.3)*(.9+.2*r[i])*(.92+.16*n[i]),f=s[i]*.14*B(a[i]*2);Ce(e,t+i*4,d*(1+f),d,d*(1-f),.32+.42*a[i]+(n[i]-.5)*.35)}},(e,t)=>{let n=be(4,4,23),r=V(`f`,9,3),i=be(5,3,57),a=_e(77),o=new Float32Array(L*L).fill(0),s=new Float32Array(L*L),c=new Float32Array(L*L);for(let e=0;e<4;e++){let e=34+a()*74,t=24+a()*46,n=a()*L,r=a()*L,i=a()<.65?-.06-a()*.05:.06,c=a()<.5,l=c?t:e,u=c?e:t;for(let e=0;e<u;e++)for(let t=0;t<l;t++){let a=(r+e&R)*L+(n+t&R),c=Math.min(t,e,l-t,u-e);o[a]=i,c<1.6&&(s[a]=Math.max(s[a],.4))}}let l=(e,t,n,r,i,o,c)=>{let u=n;for(let d=0;d<r;d+=7)[e,t]=Se(s,e,t,u,7,i,a,.12,o*(.75+.25*a())),u=n+(a()-.5)*.95,c&&a()<.05&&l(e,t,n+(a()<.5?1:-1)*(.7+a()*.6),18+a()*40,i*.6,o*.75,!1)};for(let e=0;e<3;e++)l(a()*L,a()*L,.02,120+a()*170,.32,.72,!0);for(let e=0;e<4;e++)l(a()*L,a()*L,Math.PI/2,60+a()*110,.3,.66,!0);for(let e=0;e<22;e++){let e=a()*L,t=a()*L,n=3+a()*a()*12,i=.18+a()*.42;for(let a=-n*1.5;a<=n*1.5;a++)for(let o=-n*1.5;o<=n*1.5;o++){let s=(t+a&R)*L+(e+o&R),l=i*(1-ve(.45,1,Math.hypot(o,a)/n+(r[s]-.5)*1.1));l>c[s]&&(c[s]=l)}}for(let a=0;a<L*L;a++)Ce(e,t+a*4,.5+(n[a]-.5)*.55+(r[a]-.5)*.16+o[a],s[a],c[a],ve(.28,.76,i[a]))},(e,t)=>{let n=H(),r=U(),i=V(`f`,48,2),a=new Float32Array(L*L);for(let e=0;e<L*L;e++){let t=e&R,r=e>>9,o=z(t>>1,r>>1,31),s=z(t,r,33);a[e]=.5+(o>.9?.55:o<.13?-.62:0)+(s-.5)*.5+(i[e]-.5)*.7+(n[e]-.5)*.3}we(e,t,(e,t)=>{let n=L/6,r=L/4,i=Math.floor(t/n),a=(e+i%2*r*.5)%L,o=Math.floor(a/r);return[i*16+o,a-o*r,t-i*n,r,n]},{joint:2.6,bevel:5,bev:.15,jointC:.17,grain:a,gAmp:.105,stain:r,sAmp:.13,tone:e=>{let t=z(e,1,5),n=z(e,2,5),r=z(e,9,5),i=t<.24?.375:t>.86?.6:.46+.09*n;return[i*(1.015+.03*r),i,i*(.935+.05*n)]}});let o=_e(63);for(let n=0;n<26;n++){let r=o()*L,i=o()*L,a=n<6?6+o()*8:2+o()*2.2,s=n<6?.16:.34;for(let n=-a-1;n<=a+1;n++)for(let o=-a-1;o<=a+1;o++){let c=1-s*(1-ve(.6,1,Math.hypot(o,n)/a)),l=t+((i+n&R)*L+(r+o&R)<<2);e[l]*=c,e[l+1]*=c,e[l+2]*=c}}},(e,t)=>{let n=H(),r=U(),i=L/16;we(e,t,(e,t)=>{let n=Math.floor(e/i),r=Math.floor(t/i),a=((n-r)%4+4)%4,o=e-n*i,s=t-r*i;return a===0?[(n&15)<<5|r&15,o,s,64,i]:a===1?[(n-1&15)<<5|r&15,o+i,s,64,i]:a===2?[(n&15)<<5|r-1&15|1024,o,s+i,i,64]:[(n&15)<<5|r&15|1024,o,s,i,64]},{joint:1.8,bevel:5,bev:.15,jointC:.26,grain:n,gAmp:.14,stain:r,sAmp:.12,tone:e=>{let t=z(e,3,7),n=.44+.14*z(e,4,7);return t<.26?[n*1.18,n*.88,n*.76]:t<.55?[n*1.05,n,n*.9]:[n,n,n*.99]}})},(e,t)=>{let n=V(`f`,48,2),r=U(),i=[],a=_e(9),o=[84,62,96,70,88,112],s=0;for(let e of o){let t=[0],n=0;for(;n<362;)n+=74+a()*84,t.push(Math.round(n));t.push(L),i.push([s,e,t,Math.floor(a()*L)]),s+=e}we(e,t,(e,t)=>{let n=0;for(;n<i.length-1&&t>=i[n+1][0];)n++;let[r,a,o,s]=i[n],c=e+s&R,l=0;for(;l<o.length-2&&c>=o[l+1];)l++;return[n*32+l,c-o[l],t-r,o[l+1]-o[l],a]},{joint:5,bevel:10,bev:.13,jointC:.25,grain:n,gAmp:.22,stain:r,sAmp:.13,tone:e=>{let t=z(e,5,3),n=z(e,6,3),r=.44+.14*t;return[r*1.03,r*(.97+.03*n),r*(.84+.14*n)]}})},(e,t)=>{let n=H(),r=U(),i=L/32;we(e,t,(e,t)=>{let n=Math.floor(t/i),r=(e+n%2*i*.5)%L,a=Math.floor(r/i);return[n*64+a,r-a*i,t-n*i,i,i]},{joint:1.4,bevel:3,bev:.1,jointC:.33,grain:n,gAmp:.1,stain:r,sAmp:.08,tone:e=>{let t=e%64,n=e/64|0,r=Math.sin(t/32*Math.PI*2)*3.2,i=z(e,7,1);return Math.abs(((n-r)%16+16)%16-8)<2.4?[.27+.06*i,.36+.06*i,.45+.07*i]:[.55+.07*i,.54+.07*i,.5+.07*i]}})},(e,t)=>{let n=H(),r=U(),i=V(`f`,48,2);for(let a=0;a<L*L;a++){let o=a&R,s=a>>9,c=Math.min(o%256,256-o%256,s%256,256-s%256),l=.5*(.8+.4*r[a])*(.93+.14*n[a])*(.94+.12*i[a]);z(o,s,3)>.988&&(l*=.72),c<1.5?l*=.62:c<4&&(l*=1.07),Ce(e,t+a*4,l*1.01,l,l*.98,.5+(n[a]-.5)*.4)}},(e,t)=>{let n=H(),r=V(`n`,128,1),i=V(`f`,9,3),a=U();for(let o=0;o<L*L;o++){let s=.5*(.62+.42*n[o]+.24*r[o])*(.86+.28*i[o]),c=ve(.56,.78,a[o]);Ce(e,t+o*4,s*(1+.42*c),s*(1+.08*c),s*(1-.1*c),n[o])}},(e,t)=>{let n=H(),r=V(`f`,9,3);for(let i=0;i<L*L;i++){let a=z((i&R)>>1,i>>10,5),o=.5*(.66+.6*r[i])*(.88+.24*n[i]);a>.95&&(o*=1.35),Ce(e,t+i*4,o*1.02,o,o*.96,r[i])}},(e,t)=>{let n=V(`f`,48,2),r=U(),i=L/8;we(e,t,(e,t)=>{let n=Math.floor(e/i),r=Math.floor(t/i);return[r*8+n,e-n*i,t-r*i,i,i]},{joint:2.4,bevel:5,bev:.13,jointC:.22,grain:n,gAmp:.2,stain:r,sAmp:.16,tone:(e,t,n)=>{let r=z(e,8,2),i=Math.min(t,n,L-t,L-n),a=Math.abs(t-L/2)+Math.abs(n-L/2);if(i<20)return[.29,.285,.28];if(a>92&&a<112)return[.33,.3,.27];if(a<=92)return[.6+.03*r,.5+.03*r,.38];{let t=.45+.17*r,n=z(e,11,2);return[t*1.01,t*(.965+.02*n),t*(.86+.09*n)]}}})}],Ee=Te.length;function De(){let e=new Uint8Array(L*L*4*Te.length);return Te.forEach((t,n)=>t(e,n*L*L*4)),xe=new Map,e}var W=null,Oe=null;function ke(){if(W)return W;W=new f(null,512,512,Ee),W.format=C,W.type=i,W.colorSpace=``,W.wrapS=W.wrapT=E,W.minFilter=D,W.magFilter=r,W.generateMipmaps=!0,W.anisotropy=2;let e=e=>{W.image.data=e,W.needsUpdate=!0};return Oe=new Promise(t=>{let n=!1,r=()=>{n||(n=!0,e(De()),t())},i=null;try{i=new Worker(new URL(new URL(`ground_worker-DFv5p7PO.js`,import.meta.url).href,``+import.meta.url),{type:`module`})}catch{r();return}let a=setTimeout(()=>{i.terminate(),r()},15e3);i.onmessage=r=>{clearTimeout(a),i.terminate(),n||(n=!0,e(r.data),t())},i.onerror=()=>{clearTimeout(a),i.terminate(),r()}}),W}var Ae=()=>(ke(),Oe),je=new Set([1,2,3,4,5,7,11,16,17]),Me=new Set([1,2,3,4,7,11,16,17]),Ne=[[/^\s*nf\s*>\s*0\.005\s*$/,e=>Me.has(e)],[/^\s*glass\s*>\s*0\.004\s*$/,e=>je.has(e)],[/^\s*lit\s*>\s*0\.004\s*$/,e=>je.has(e)]],Pe=e=>({fKind:e,openK:e>.5&&(e<4.5||e===7||e===11||e>15.5),tower:e===3||e===11});function Fe(e){let t=[],n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i];if(a===`(`)n++;else if(a===`)`)n--;else if(!n&&a===`|`&&e[i+1]===`|`)return[e];else!n&&a===`&`&&e[i+1]===`&`&&(t.push(e.slice(r,i)),r=i+2,i++)}return t.push(e.slice(r)),t}var Ie=/\s*(fKind|openK|tower|\d+\.?\d*|==|!=|<=|>=|<|>|&&|\|\||\(|\)|!)/y;function Le(e,t){let n=[];Ie.lastIndex=0;let r=e.trim(),i=0;for(;i<r.length;){Ie.lastIndex=i;let e=Ie.exec(r);if(!e)return null;n.push(e[1]),i=Ie.lastIndex}let a=0,o=()=>{let r=n[a++];if(r===`(`){let t=l();if(n[a++]!==`)`)throw Error(`facade_lean: `+e);return t}return r===`!`?!o():r in t?t[r]:Number(r)},s=()=>{let e=o(),t=n[a];if(!/^(==|!=|<=|>=|<|>)$/.test(t||``))return e;a++;let r=o();return t===`==`?e===r:t===`!=`?e!==r:t===`<`?e<r:t===`>`?e>r:t===`<=`?e<=r:e>=r},c=()=>{let e=s();for(;n[a]===`&&`;){a++;let t=s();e&&=t}return e},l=()=>{let e=c();for(;n[a]===`||`;){a++;let t=c();e||=t}return e},u=l();if(a!==n.length)throw Error(`facade_lean: `+e);return u}function Re(e,t){let n=Fe(e);return t.some(e=>n.every(t=>{for(let[n,r]of Ne)if(n.test(t))return r(e);let n=Le(t,Pe(e));return n===null||!!n}))}function ze(e,t,n,r){let i=0;for(;t<e.length;t++)if(e[t]===n)i++;else if(e[t]===r&&--i===0)return t;throw Error(`facade_lean: סוגריים`)}function Be(e,t){let n=e.replace(/\/\/[^\n]*/g,``),r=``,i=0,a=/\bif\s*\(|[{]/g;for(;;){a.lastIndex=i;let e=a.exec(n);if(!e)return r+n.slice(i);if(e[0]===`{`){let t=ze(n,e.index,`{`,`}`);r+=n.slice(i,t+1),i=t+1;continue}r+=n.slice(i,e.index);let o=e.index,s=``;for(;;){let e=/^\s*(else\s+)?if\s*(?=\()/.exec(n.slice(o)),r=o+e[0].length,i=ze(n,r,`(`,`)`),a=n.slice(r+1,i),c=/^\s*\{/.exec(n.slice(i+1)),l=c?ze(n,i+1+c[0].length-1,`{`,`}`)+1:n.indexOf(`;`,i)+1;Re(a,t)&&(s+=`${s?`
else `:``}if (${a})${n.slice(i+1,l)}`),o=l;let u=/^\s*else\b(\s+if\b)?/.exec(n.slice(o));if(!u)break;if(!u[1]){let e=o+u[0].length,t=n.indexOf(`{`,e),r=ze(n,t,`{`,`}`)+1;s+=s?`
else `+n.slice(t,r):n.slice(t,r),o=r;break}}r+=s,i=o}}var Ve={PLAIN:0,PUNCHED:1,RIBBON:2,CURTAIN:3,SHOP:4,METAL:5,TILES:6,VILLA:7,CONTAINER:8,LAMP:9,ROOF:10,GLASS:11,GLOW:12,LOUVER:13,STORE:14,AWNING:15,ASHLAR:18,INDOOR:19,LOGGIA:16,INDUS:17,ROCK:30,MASON:31,FINE:32,CARPAINT:33,CARGLASS:34,ASPHALT:20,PAVERS:21,CURB:22,GRASS:23,STONE:24,CONCRETE:25,DIRT:26,KERB:27,DECK:28,MARK:29},G={uNight:{value:0},uLit:{value:.5},uSkyTop:{value:new w(4886745)},uSkyHor:{value:new w(12575733)},uSun:{value:new d(.3,.8,.2)},uSunCol:{value:new w(16774373)},uFakeEnv:{value:1},uTime:{value:0},uWet:{value:0},uIntDist:{value:420},uLampTex:{value:null},uLampGrid:{value:new h(0,0,1/16,0)},uLampCol:{value:[new d,new d,new d,new d]},uLampSl\u006fts:{value:0},uCheap:{value:new h(0,0,0,0)},uAmb:{value:1},uGndTex:{value:null},uGoodsTex:{value:null},uHead:{value:new h(0,0,0,0)},uHeadDir:{value:new h(0,-1,0,0)},tcSea:M.tcSea,tcSnow:M.tcSnow,tcHold:M.tcHold,tcRain:M.tcRain,tcVegG:M.tcVegG},He=`
${N} uniform vec3 tcVegG;
${oe}
uniform float uNight; uniform float uLit; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uFakeEnv; uniform float uTime; uniform float uWet; uniform float uIntDist; uniform vec4 uCheap; uniform float uAmb;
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
`,Ue=`
attribute vec2 aFac; attribute vec4 aPar;
varying vec2 vFac; varying vec4 vPar; varying vec3 vWPos;
`,We=`
vFac = aFac; vPar = aPar;
vec4 cwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cwp = instanceMatrix * cwp;
#endif
vWPos = cwp.xyz;
`,Ge=`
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
  // מה בכל מפרץ: דלת כניסה (קומת קרקע), מרפסת שקועה (טור שלם), או חלון עם תריסים
  float bayH = h31(vec3(seed + 3.0, col, 1.0));
  float isDoor = 0.0;
  if (stack < 0.5 && low > 0.5 && flr < 0.5) isDoor = step(abs(col - floor(h21(vec2(seed, 9.0)) * 2.0)), 0.5) * step(0.3, h21(vec2(seed, 4.0)));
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
    base = isBal > 0.5 ? mix(base * 0.42, railCol, 0.38 * railAvg) : mix(base, shc, 0.22 * sideB * (1.0 - isDoor));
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
  } else if (isDoor > 0.5) {
    // דלת כניסה: עץ צבוע/כהה במסגרת בהירה, שקועה, עם צוהר זכוכית קטן
    vec4 R = vec4(0.33, -0.1, 0.67, 0.76);
    m0 = bmask(vec2(fu, fv), R.xy, R.zw, aa);
    vec2 q = vec2(fu, fv) + pk * 0.22;
    float inB = bmask(q, R.xy, R.zw, aa);
    float dfr = bmask(vec2(fu, fv), vec2(0.29, -0.1), vec2(0.71, 0.81), aa) - m0;
    float pnl = 1.0 - 0.3 * bmask(vec2(fract((q.x - 0.33) * 5.88), q.y), vec2(0.18, 0.08), vec2(0.82, 0.48), vec2(aa.x * 6.0, aa.y)) * nf;
    vec3 dcol = (variant == 1.0 && island < 0.5) ? vec3(0.26, 0.16, 0.09) : shc * 0.9;
    base = mix(base, min(wallC * 1.15 + 0.05, vec3(1.0)), dfr * nf);
    base = mix(base, mix(wallC * 0.5, dcol * pnl, inB), m0 * mix(1.0, 0.6, far));
    winR = vec4(0.37, 0.60, 0.63, 0.71); wuv = q;
    m = bmask(q, winR.xy, winR.zw, aa) * inB;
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
  emis += wallC * litCol * onW * uNight * nf * m0 * (1.0 - m) * (1.0 - roll) * (1.0 - clo) * (isBal > 0.5 ? 0.30 * exp(-1.6 * abs(wuv.x - 0.5 * (winR.x + winR.z))) : 0.10);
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
    emis += (room * gl2 * mix(0.40, 0.62, uNight) * mix(vec3(1.02, 0.97, 0.89), vec3(1.12, 0.92, 0.66), uNight)
           + (1.0 - gl2) * b2 * uNight * vec3(1.0, 0.80, 0.55) * 0.16 * step(y, tp + 0.3)) * nf;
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
    float open = step(0.32, mh);   // שער פתוח למחצה: חלל כהה
    float yO = open * 2.4;
    float rib = mix(0.9, 0.78 + 0.24 * step(0.3, fract(q.y * 3.2)), 1.0 - smoothstep(0.3, 0.8, metre * 3.2));
    vec3 dIn = q.y < yO ? vec3(0.025, 0.027, 0.03) + vec3(0.05, 0.045, 0.03) * smoothstep(0.0, 2.4, q.y) : dc * rib;
    base = mix(base, mix(wallC * 0.42, dIn * mix(1.0, 0.62, sunOn * step(R.w, q.y + sk.y * flH * D)), inB), m0);
    lit = m0 * inB * step(q.y, yO) * 0.5; litCol = vec3(1.0, 0.86, 0.62);
    // פנס קיר מעל השער: כתם אור חם על הפח בלילה
    vec2 lp = vec2(mu - 4.5, f.y - R.w - 0.9);
    emis += base * vec3(1.0, 0.80, 0.52) * uNight * 0.75 * exp(-(lp.x * lp.x * 0.16 + lp.y * lp.y * (lp.y > 0.0 ? 1.6 : 0.09)));
  } else if (mh < 0.86) {
    // חלונות אולם: מלבן רחב עם חלוקה, גבוה מהקרקע
    vec4 R = vec4(1.2, ex - 3.3, 7.8, ex - 1.6);
    float m0 = bmask(vec2(mu, f.y), R.xy, R.zw, aM), inB = bmask(q, R.xy, R.zw, aM);
    float bar = 1.0 - bmask(vec2(fract((q.x - 1.2) / 1.1), 0.5), vec2(0.04, 0.0), vec2(0.96, 1.0), aM);
    base = mix(base, mix(wallC * 0.45, vec3(0.25), inB), m0);
    glass = m0 * inB * (1.0 - bar) * 0.95; lit = glass * step(0.35, h21(vec2(mod9, seed + 9.0))) * 0.8; litCol = vec3(0.92, 0.95, 1.0);
    // דלת אנשים קטנה ליד
    float pd = bmask(vec2(mu, f.y), vec2(0.8, -0.1), vec2(1.8, 2.15), aM) * step(0.62, mh);
    base = mix(base, vec3(0.16, 0.20, 0.22), pd);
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
${I}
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
    emis += base * ((1.0 - uNight) * vec3(0.075, 0.052, 0.026) + uNight * nl * vec3(0.84, 0.62, 0.42));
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
    emis += tint * vec3(1.0, 0.72, 0.40) * nl * uNight * (0.75 + 0.55 * mix(0.5, pv, fade)) * mix(0.85, 1.0 - 0.85 * lead, fade);
  } else {
    // זהב: מתכתי, משקף את השמיים; בלילה — נצנוץ חם
    sGlass = 0.45; rough = 0.28; metal = 0.55;
    emis += base * (0.10 * (1.0 - uNight) + uNight * nl * 0.55);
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
  emis = base * uNight * 4.0;
  base = mix(base, vec3(dot(base, vec3(0.333))), 0.75) * 0.42;   // ביום כבוי: אפור, לא פס כחול
}
if (fKind == 12.0) {
  emis = base * (0.5 + uNight * 2.5);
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
  else emis = base * vec3(1.0, 0.70, 0.40) * ex * uNight;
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
  nightLit = lit * uNight * (1.0 + 0.35 * far);
  if (far > 0.99 || ((tower || fKind == 2.0) && camD > uIntDist * 1.15)) {
    // רחוק: ממוצע אחד, בלי חדר, וילון והגרלות; העוצמה עדיין שונה מחלון לחלון
    emis += vec3(0.60, 0.56, 0.50) * wShade * glass * 0.16 * roomK * (1.0 - uNight);
    // חדר חשוך: אותו אור עמום כמו במסלול המלא — בלי קצה עיגול בגבול הטווח
    emis += vec3(0.60, 0.56, 0.50) * glass * (1.0 - step(0.02, lit)) * uNight * 0.03;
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
  float dark = glass * (1.0 - step(0.02, lit)) * uNight;
  float tv = step(0.95, fract(rId2 * 31.7)) * (0.55 + 0.45 * sin(uTime * 6.0 + rId * 40.0) * sin(uTime * 2.3 + rId2 * 9.0));
  emis += dark * (roomDay * 0.03 + vec3(0.25, 0.4, 0.8) * tv * 0.30 * (1.0 - drape * 0.5) * float(!tower && fKind != 2.0));
  // ביום — החדר נראה מעומעם דרך הזכוכית (אור יום מפוזר)
  emis += roomDay * glass * 0.16 * roomK * (1.0 - uNight);
  }
} else if (lit > 0.004) {
  nightLit = lit * uNight;
  emis += litCol * nightLit * 0.35;
}
// קירות בלילה: אור סביבה ליילי עדין (שמיים + זוהר העיר) — לא שחור
emis += base * (1.0 - glass) * uNight * (fKind > 29.5 && vPar.z > 8.0 ? 0.0 : 1.0) * (vec3(0.030, 0.036, 0.055) + vec3(0.035, 0.024, 0.012) * exp(-max(vWPos.y - 2.0, 0.0) * 0.04));
${ge}
// r4-island: תאורת הצפה — משטח חלק (PLAIN) עם aPar.w > 0 מואר בלילה בצבע שלו (מגדלי הגשר האדום, פנס המפרץ)
if (fKind == 0.0) emis += base * max(vPar.w, 0.0) * uNight;
${ae}diffuseColor.rgb = base;
float cGlass = max(glass, sGlass); float cJit = jit; float cF0 = gF0; vec3 cTint = gTint * mix(1.0, wShade, 0.45); float cCam = camD;
`,Ke=`
if (uNight > 0.004 && vWPos.y < 40.0 && uCheap.w < 0.5) {
  vec3 fNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 fl = lampLight(vWPos, fNw) * uNight;
  totalEmissiveRadiance += fl * sqrt(max(diffuseColor.rgb, vec3(0.0))) * 0.26 * (1.0 - 0.8 * cGlass);
}
`,qe=e=>Ye(Be(Ge,e));function Je(e){return e.onBeforeCompile=Ye(Ge),e.customProgramCacheKey=()=>`tc3d-facade-11`,e}function Ye(e){return t=>{Object.assign(t.uniforms,G),t.vertexShader=Ue+t.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
`+We),t.fragmentShader=He+P+`uniform highp sampler2DArray uGoodsTex;
`+t.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
`+e).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = rough;`).replace(`#include <metalnessmap_fragment>`,`#include <metalnessmap_fragment>
metalnessFactor = metal;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance += emis;
`+Ke).replace(`#include <opaque_fragment>`,`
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
        #include <opaque_fragment>`)}}function Xe(e,t){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,G),e.vertexShader=Ue+e.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
`+We),e.fragmentShader=He+P+de+me+se+e.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
`+fe).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
`+pe).replace(`#include <opaque_fragment>`,he)},e.customProgramCacheKey=()=>`tc3d-`+t,e}var Ze=()=>Je(new A({vertexColors:!0})),Qe=()=>Xe(new A({vertexColors:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),`ground-5`);function $e(e=!1){G.uGndTex.value=ke(),!G.uGoodsTex.value&&!e&&(G.uGoodsTex.value=le());let t=Je(new A({vertexColors:!0}));t.name=`city-facade`;let n=Xe(new A({vertexColors:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-4}),`ground-5`);return n.name=`city-ground`,{facade:t,ground:n}}var K=e=>new w(e),et=[[0,K(726052),K(1450554)],[5.2,K(1055280),K(2766160)],[6,K(5930933),K(15774858)],[7.5,K(4886745),K(12575733)],[16.5,K(4886745),K(12575733)],[18,K(6131663),K(16761994)],[18.9,K(7039648),K(15764061)],[19.6,K(3816042),K(7031946)],[20.5,K(726052),K(1713216)],[24,K(726052),K(1450554)]];function tt(e,t,n){for(let r=0;r+1<et.length;r++){let i=et[r],a=et[r+1];if(e>=i[0]&&e<=a[0]){let r=(e-i[0])/Math.max(1e-6,a[0]-i[0]);t.copy(i[1]).lerp(a[1],r),n.copy(i[2]).lerp(a[2],r);return}}}function nt(e){return e>=18.7&&e<19.5?(e-18.7)/.8:e>=19.5||e<5.6?1:e>=5.6&&e<6.3?1-(e-5.6)/.7:0}function rt(e){let t=e<12?e+24:e;return t<19?.5:t<23?.55-(t-19)*.03:t<26?.43-(t-23)*.06:t<29.5?.25:.25+(t-29.5)*.08}var it=33,at=`
attribute float aRow;
uniform highp usampler2D uPullTex;
vec3 pPos; vec3 pNrm; vec3 pCol; vec2 pUv; vec2 aFac; vec4 aPar;
`,ot=`
{
  int pI = gl_VertexID * 2; int pR = int(aRow + 0.5);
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
`,st=(e,t)=>Math.round(Math.max(0,Math.min(1,e))*4095)*4096+Math.round(Math.max(0,Math.min(1,t))*4095);function ct(e,t=null,n=[.25,.5]){let r=e.index?e.toNonIndexed():e,i=r.attributes.position,a=r.attributes.normal,o=r.attributes.color,s=r.attributes.aFac,c=r.attributes.aPar,l=i.count,u=new Float32Array(l*16);for(let e=0;e<l;e++){let r=e*16,l=i.getX(e),d=i.getY(e),f=i.getZ(e),p=t&&t(l,d,f)||n;u[r]=l,u[r+1]=d,u[r+2]=f,u[r+3]=s?s.getX(e):0,u[r+4]=a?a.getX(e):0,u[r+5]=a?a.getY(e):1,u[r+6]=a?a.getZ(e):0,u[r+7]=s?s.getY(e):0,u[r+8]=o?o.getX(e):1,u[r+9]=o?o.getY(e):1,u[r+10]=o?o.getZ(e):1,u[r+11]=c?c.getX(e):0,u[r+12]=c?c.getY(e):0,u[r+13]=c?c.getZ(e):3,u[r+14]=c?c.getW(e):0,u[r+15]=st(p[0],p[1])}return r!==e&&r.dispose(),u}var lt=s.toHalfFloat,ut=e=>Math.round(Math.max(-1,Math.min(1,e))*32767)&65535,dt=!1;function ft(e,t,n,r,i){r[i]=e[t],r[i+1]=e[t+1],r[i+2]=e[t+2];let a=e[t+4],o=e[t+5],s=e[t+6],c=Math.abs(a)+Math.abs(o)+Math.abs(s)||1;if(a/=c,o/=c,s<0){let e=a;a=(1-Math.abs(o))*(e<0?-1:1),o=(1-Math.abs(e))*(o<0?-1:1)}n[i+3]=(ut(a)|ut(o)<<16)>>>0,n[i+4]=(lt(e[t+3])|lt(e[t+7])<<16)>>>0,n[i+5]=(lt(e[t+8])|lt(e[t+9])<<16)>>>0;let l=Math.round(e[t+11]),u=Math.round(e[t+12]),d=Math.round(e[t+13]*20);!dt&&(l<0||l>255||Math.abs(u-e[t+12])>.001||u<0||u>255||d<0||d>255||Math.abs(d/20-e[t+13])>.001||e[t+14]!==0)&&(dt=!0,console.error(`[city] pull.js: aPar שלא נכנס לאריזה: `+e.slice(t+11,t+15).join(`, `))),n[i+6]=(lt(e[t+10])|l<<16|u<<24)>>>0,n[i+7]=(e[t+15]&16777215|d<<24)>>>0}function pt(e,t){let n=[],r=0;for(let i of e){let e=0;for(let t of i)e+=t.length/16;let a=Math.max(1,Math.ceil(e/t));n.push({row:r,n:a,verts:e}),r+=a}let i=t*2,a=new Uint32Array(i*r*4),o=new Float32Array(a.buffer);e.forEach((e,t)=>{let r=n[t].row*i*4;for(let t of e)for(let e=0;e<t.length;e+=16,r+=8)ft(t,e,a,o,r)});let s=new p(a,i,r,re,O);return s.internalFormat=`RGBA32UI`,s.minFilter=s.magFilter=te,s.generateMipmaps=!1,s.colorSpace=``,s.needsUpdate=!0,{tex:s,lay:n,rows:r}}var mt={main:[0,8,9,19,33,34,41],deep:[0,2,9,11,13]};function ht(e,t,n,r,i=null){let a=new ee({vertexColors:!0,roughness:e.roughness??1,metalness:e.metalness??0,map:n||null});a.name=`city-pull-`+r;let o=i?qe(i):e.onBeforeCompile;return a.onBeforeCompile=function(e,n){typeof o==`function`&&o.call(this,e,n),e.uniforms.uPullTex=t;let r=e.vertexShader;r=r.replace(/attribute\s+vec2\s+aFac\s*;/,``).replace(/attribute\s+vec4\s+aPar\s*;/,``),e.vertexShader=at+`varying vec3 vTint;
`+r.replace(`#include <uv_vertex>`,ot+`
#ifdef USE_MAP
vMapUv = pUv;
#endif`).replace(`#include <color_vertex>`,`vTint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
vTint = vec3(instanceColor.xy, aPar.x > 32.5 && aPar.x < 33.5 ? mod(instanceColor.z, 2.0) : instanceColor.z);
#endif
vColor = vec4(pCol * (abs(aPar.x - 9.0) < 0.5 || abs(aPar.x - ${it}.0) < 0.5 ? vTint : vec3(1.0)), 1.0);`).replace(`#include <beginnormal_vertex>`,`vec3 objectNormal = pNrm;`).replace(`#include <begin_vertex>`,`vec3 transformed = pPos;`),e.fragmentShader=`varying vec3 vTint;
`+e.fragmentShader.replace(`#include <alphamap_fragment>`,`vec3 pEmis = vec3(0.0);
if (abs(vPar.x - 41.0) < 0.5) {
  float pSl\u006ft = floor(vPar.y + 0.5);
  float pOn = pSl\u006ft < 0.5 ? vTint.r : (pSl\u006ft < 1.5 ? vTint.g : vTint.b);
  pEmis = vColor.rgb * 3.2 * pOn;
  diffuseColor.rgb = mix(vec3(0.010, 0.011, 0.012), vColor.rgb * 0.15, pOn);
}
#include <alphamap_fragment>`).replace(`#include <aomap_fragment>`,`totalEmissiveRadiance += pEmis;
#include <aomap_fragment>`)},a.customProgramCacheKey=()=>`tc3d-pull-`+r+(i?`-`+i.join(`.`):``),a}function gt(t,n){let r=new e({depthPacking:ie});return r.onBeforeCompile=e=>{e.uniforms.uPullTex=t,e.vertexShader=at+e.vertexShader.replace(`#include <begin_vertex>`,ot+`vec3 transformed = pPos;`)},r.customProgramCacheKey=()=>`tc3d-pull-depth-`+n,r}function _t(e,t,r,i,a){let s=new g;s.setAttribute(`position`,new n(new Float32Array(e*3),3)),s.setAttribute(`normal`,new n(new Float32Array(e*3),3));let c=new _(new Float32Array(t),1);c.setUsage(S),s.setAttribute(`aRow`,c),s.boundingSphere=new o(new d(0,4,0),10);let l=new v(s,r,t);return l.instanceMatrix.setUsage(S),l.setColorAt(0,new w(1,1,1)),l.instanceColor.setUsage(S),l.count=0,l.visible=!1,l.frustumCulled=!1,l.customDepthMaterial=i,l.userData.tcShadowSet=!0,l.name=a,{mesh:l,row:c}}var vt=new WeakMap;function yt(e,t,n){let r=vt.get(e);r||vt.set(e,r={lo:0,hi:0,range:{start:0,count:0}});let i=e.updateRanges;if(i.length===1&&i[0]===r.range)t<r.lo&&(r.lo=t),n>r.hi&&(r.hi=n);else{if(i.length)for(let e=0;e<i.length;e++){let r=i[e];r.start<t&&(t=r.start),r.start+r.count>n&&(n=r.start+r.count)}r.lo=t,r.hi=n}r.range.start=r.lo,r.range.count=r.hi-r.lo,i.length=0,i.push(r.range),e.needsUpdate=!0}var bt=(()=>{let e=null;return()=>(e||(e=new p(new Uint8Array([255,255,255,255]),1,1),e.needsUpdate=!0),e)})(),q=64,J=[520,320,0,0,0,260,90,200],xt=(e,t=new Set)=>{for(let n of e)for(let e=11;e<n.length;e+=16)t.add(Math.floor(n[e]+.5));return t},St=class e{constructor(t=!1){this.deep=t?null:new e(!0),this.toDeep=[],this.deepItem=[],this.kinds=[],this.kindKey=new Map,this.n=0,this.kind=[],this.M=[],this.tint=[],this.cls=[],this.sh=[],this.x=[],this.z=[],this.sl\u006ft=[],this.mesh=null,this.row=null,this.lay=null,this.cap=0,this.PC=0,this.cx=1e9,this.cz=1e9,this.dirty=!0,this.count=0,this.shadowCount=0,this.radii=[500,300,1500,1500,1500,260,90,200],this.grid=null,this.gridN=-1,this.free=[],this.cand=[],this.placed=[],this.lod=[],this.act=[],this.lodR=[],this.off=[],this.shadowR=120,this.fine=[],this.watch=[],this.tick=0}kindOf(e,t){if(!this.kindKey.has(e)){let n=this.kinds.length,r=t();this.kindKey.set(e,n),this.deep&&[...xt(r)].some(e=>Me.has(e))?(this.toDeep[n]=this.deep.kindOf(e,()=>r),this.kinds.push([])):this.kinds.push(r)}return this.kindKey.get(e)}add(e,t,n,r,i){let a=this.n++,o=Float32Array.from(t.elements||t);return this.kind.push(e),this.M.push(o),this.tint.push(n?[n[0],n[1],n[2]]:[1,1,1]),this.cls.push(r),this.sh.push(i===`near`?2:+!!i),this.x.push(o[12]),this.z.push(o[14]),this.sl\u006ft.push(-1),this.dirty=!0,this.toDeep[e]!=null&&(this.deepItem[a]=this.deep.add(this.toDeep[e],o,n,r,i)),a}finish(e,t,n){if(this.mesh)return this.mesh;let r=new Float64Array(this.kinds.length);for(let e=0;e<this.n;e++){let t=(J[this.cls[e]]||520)/520,n=this.kind[e];for(;this.lod[n]!=null;n=this.lod[n])r[n]+=this.fine[n]?.01:.05;r[n]+=t*t}let i=96,a=1/0;for(let e of[36,48,60,72,96,120,144]){let t=0;this.kinds.forEach((n,i)=>{let a=0;for(let e of n)a+=e.length/16;let o=Math.ceil(a/e);t+=r[i]*(o*e+o*4)}),t<a&&(a=t,i=e)}let o=pt(this.kinds,i);this.PC=i,this.lay=o.lay,this.rows=o.rows,this.cap=Math.max(1,this._capacity());let s={value:o.tex},c=new Set;for(let e of this.kinds)xt(e,c);let l=this.deep?mt.main:mt.deep;this.extra=[...c].filter(e=>!l.includes(e)),this.extra.length&&console.warn(`[city] pull.js: סוגי משטח שלא ב-SURF: `+this.extra.join(`, `)),this.surfaces=[...l,...this.extra].sort((e,t)=>e-t);let u=typeof location<`u`&&new URLSearchParams(location.search).get(`leanpull`)===`0`;this.material=ht(e,s,t||bt(),`city`,u?null:this.surfaces),this.fullMaterial=()=>ht(e,s,t||bt(),`city`);let d=_t(i,this.cap,this.material,gt(s,`city`),n||`city-pull`);this.mesh=d.mesh,this.row=d.row,Object.defineProperty(this.mesh.userData,"pull",{value:this,enumerable:!1});let f=this;if(this.mesh.onBeforeShadow=function(){this.count=f.shadowCount},this.mesh.onAfterShadow=function(){this.count=f.count},this.dirty=!0,this.deep&&this.deep.n){let n=this.deep.finish(e,t,`props-deep`);n.castShadow=n.receiveShadow=!0,n.userData.shadowMaxDist=50,this.mesh.add(n)}return this.mesh}_capacity(){let e=e=>{let t=this.kind[e];for(;this.fine[t];)t=this.lod[t];return this.lay[t].n},t=0,n=0,r=0,i=1/0,a=1/0,o=-1/0,s=-1/0;for(let c=0;c<this.n;c++){let l=e(c);t+=l,n+=this.lay[this.kind[c]].n-l,J[this.cls[c]]?(i=Math.min(i,this.x[c]),o=Math.max(o,this.x[c]),a=Math.min(a,this.z[c]),s=Math.max(s,this.z[c])):r+=l}if(t===r)return t;n=Math.min(n,4500);let c=Math.floor((o-i)/q)+1,l=Math.floor((s-a)/q)+1,u=c+1,d=new Float64Array(c*l);for(let t=0;t<J.length;t++){if(!J[t])continue;let n=new Float64Array(u*(l+1));for(let r=0;r<this.n;r++)this.cls[r]===t&&(n[(Math.floor((this.z[r]-a)/q)+1)*u+Math.floor((this.x[r]-i)/q)+1]+=e(r));for(let e=1;e<=l;e++)for(let t=1;t<=c;t++)n[e*u+t]+=n[(e-1)*u+t]+n[e*u+t-1]-n[(e-1)*u+t-1];let r=Math.ceil(J[t]/q);for(let e=0;e<l;e++)for(let t=0;t<c;t++){let i=Math.max(0,t-r),a=Math.min(c,t+r+1),o=Math.max(0,e-r),s=Math.min(l,e+r+1);d[e*c+t]+=n[s*u+a]-n[o*u+a]-n[s*u+i]+n[o*u+i]}}let f=0;for(let e of d)e>f&&(f=e);return Math.min(t,r+f)+n}_index(){this.grid=new Map,this.free=[],this.gridN=this.n;for(let e=0;e<this.n;e++){if(!J[this.cls[e]]){this.free.push(e);continue}let t=Math.floor(this.x[e]/q)*4096+Math.floor(this.z[e]/q),n=this.grid.get(t);n?n.push(e):this.grid.set(t,[e])}}setLod(e,t,n=90,r=!1){this.lod[e]=t,this.lodR[e]=n*n,r&&(this.fine[e]=!0)}_tier(e,t){let n=this.kind[e];for(;this.lod[n]!=null&&t>this.lodR[n];)n=this.lod[n];return n}tiers(e,t){if(this.dirty||++this.tick%8)return;let n=this.watch;for(let r=0;r<n.length;r++){let i=n[r],a=this.x[i]-e,o=this.z[i]-t,s=a*a+o*o,c=this.act[i];if(c!==this._tier(i,s*.88)&&c!==this._tier(i,s*1.13)){this.dirty=!0;return}}}setOff(e,t){if(this.deepItem[e]!=null&&this.deep.setOff(this.deepItem[e],t),!!this.off[e]!==t){this.off[e]=t;let n=J[this.cls[e]]+40;Math.abs(this.x[e]-this.cx)<n&&Math.abs(this.z[e]-this.cz)<n&&(this.dirty=!0)}}setMatrix(e,t){this.deepItem[e]!=null&&this.deep.setMatrix(this.deepItem[e],t);let n=this.M[e];for(let e=0;e<16;e++)n[e]=t[e];this.x[e]=n[12],this.z[e]=n[14];let r=this.sl\u006ft[e];if(r<0||!this.mesh)return;let i=this.mesh.instanceMatrix,a=i.array,o=this.lay[this.act[e]].n;for(let e=0;e<o;e++)a.set(n,(r+e)*16);yt(i,r*16,(r+o)*16)}setTint(e,t,n,r){this.deepItem[e]!=null&&this.deep.setTint(this.deepItem[e],t,n,r);let i=this.tint[e];if(i[0]===t&&i[1]===n&&i[2]===r)return;i[0]=t,i[1]=n,i[2]=r;let a=this.sl\u006ft[e];if(a<0||!this.mesh)return;let o=this.mesh.instanceColor,s=o.array,c=this.lay[this.act[e]].n;for(let e=0;e<c;e++){let i=(a+e)*3;s[i]=t,s[i+1]=n,s[i+2]=r}yt(o,a*3,(a+c)*3)}_put(e,t,n=0){let r=this._tier(e,n),i=this.lay[r];if(this.fine[this.kind[e]]&&n<6400&&this.watch.push(e),this.act[e]=r,t+i.n>this.cap)return t;let a=this.mesh.instanceMatrix.array,o=this.mesh.instanceColor.array,s=this.row.array,c=this.M[e],l=this.tint[e];this.sl\u006ft[e]=t;for(let e=0;e<i.n;e++,t++)a.set(c,t*16),o[t*3]=l[0],o[t*3+1]=l[1],o[t*3+2]=l[2],s[t]=i.row+e;return t}refresh(e,t,n=null,r=null){if(!this.mesh||!this.dirty&&(n?!n.stale(r):Math.abs(e-this.cx)+Math.abs(t-this.cz)<30))return;n&&n.take(r),this.dirty=!1,this.cx=e,this.cz=t,this.gridN!==this.n&&this._index();let i=this.shadowR*this.shadowR,a=this.placed,o=this.cand;for(let e=0;e<a.length;e++)this.sl\u006ft[a[e]]=-1;a.length=0,o.length=0,this.watch.length=0;let s=this.shadowR;for(let e=0;e<J.length;e++)J[e]&&this.radii[e]>s&&(s=this.radii[e]);s+=4;for(let n=Math.floor((e-s)/q);n<=Math.floor((e+s)/q);n++)for(let e=Math.floor((t-s)/q);e<=Math.floor((t+s)/q);e++){let t=this.grid.get(n*4096+e);if(t)for(let e=0;e<t.length;e++)this.off[t[e]]||o.push(t[e])}for(let e=0;e<this.free.length;e++)o.push(this.free[e]);let c=0;for(let n=0;n<o.length;n++){let r=o[n];if(!this.sh[r])continue;let s=this.x[r]-e,l=this.z[r]-t,u=s*s+l*l;u<=i&&(this.sh[r]!==2||u<196)&&(c=this._put(r,c,u),a.push(r))}this.shadowCount=c;for(let r=0;r<o.length;r++){let i=o[r];if(this.sl\u006ft[i]>=0)continue;let s=this.radii[this.cls[i]],l=this.x[i]-e,u=this.z[i]-t,d=l*l+u*u;d>s*s||n&&n.out(this.x[i],this.z[i],this.cls[i]>=2?60:12)||(c=this._put(i,c,d),a.push(i))}this.count=c,this.mesh.count=c,this.mesh.visible=c>0;let l=(e,t)=>{e.updateRanges.length=0,yt(e,0,Math.max(1,t))};l(this.mesh.instanceMatrix,c*16),l(this.mesh.instanceColor,c*3),l(this.row,c);let u=this.deep;u&&u.mesh&&(u.radii=this.radii,u.shadowR=this.shadowR,u.dirty=!0,u.refresh(e,t,n,r))}},Ct=[[`p`,3],[`nor`,3],[`col`,3],[`f`,2],[`q`,4]],wt=24e3,Tt=.2;function*Et(e,t){let n=e.filter(e=>e[t]&&e[t].col instanceof Uint16Array);if(n.length<2)return null;let r=0,i=0;for(let e of n)r+=e[t].p.length/3,i+=e[t].i.length;let a={i:new Uint32Array(i)},o=0,s=0;for(let e of n){let n=e[t].i,r=a.i;for(let e=0;e<n.length;e++)r[s+e]=n[e]+o;let i=e=>{if(e)for(let t=0;t<e.length;t+=2)e[t]+=s};for(let n of e.sides)i(t===`w`?n.wr:n.gr),t===`w`&&i(n.pz);if(e.pair)for(let n of t===`w`?[`r2`,`r3`]:[`g2`,`g3`])i(e.pair[n]);o+=e[t].p.length/3,s+=n.length,yield}for(let[e,i]of Ct){let o=n[0][t][e].constructor,s=a[e]=new o(r*i),c=0;for(let r of n)s.set(r[t][e],c),c+=r[t][e].length,r[t][e]=null;yield}for(let e of n)e[t]=a;return a}function Dt({attrs:e,name:t,material:r,tag:i}){let a=e.index.array,s=i+`i`,c=0,u=null,f=null,p=0,m=[],h=new g;for(let t in e)t!==`index`&&h.setAttribute(t,e[t]);let _=e=>{c=e,u=new Uint32Array(c),f=new n(u,1),h.setIndex(f)};_(3e5),h.boundingSphere=new o(new d,1e5),h.boundingBox=new l(new d(-1e5,-1e3,-1e5),new d(1e5,1e4,1e5)),h.setDrawRange(0,0);let v=new x(h,r);v.name=t,v.matrixAutoUpdate=!1,v.frustumCulled=!1,v.receiveShadow=!0,v.castShadow=!1,v.renderOrder=1,v.userData.tcShadowSet=!0,v.visible=!1;let y={builds:0,adds:0,mb:0};function b(e,t,n){let r=e[s];u.set(r.a.subarray(t-r.s,t-r.s+n),p);let a=e[i]||(e[i]={t:e,s:0,c:0,live:!1,ok:!1});a.s=t,a.c=n,a.live=!0,m.push(a),p+=n}function S(e){h.setDrawRange(0,p),p>e&&(f.clearUpdateRanges(),f.addUpdateRange(e,p-e),f.needsUpdate=!0)}function C(e,t,n){if(!t){v.visible=!1;return}let r=0,a=0,o=0,s=!1;for(let e=0;e<m.length;e++)m[e].ok=!1;for(let c=0;c<t;c++){let t=e[c],l=t.lod*2,u=t[n][l],d=t[n][l+1],f=t[i];a+=d,!f||!f.live?r+=d:u<f.s||u+d>f.s+f.c?s=!0:(f.ok=!0,o+=f.c-d)}for(let e=0;e<m.length;e++){let t=m[e];t.ok||(o+=t.c,t.t.lod<2&&(s=!0))}if((p+r>c||o>Math.max(wt,a*Tt))&&(s=!0),s){for(let e=0;e<m.length;e++)m[e].live=!1;m.length=0,p=0,a>c&&_(Math.ceil(a*1.3));for(let n=1;n<t;n++){let t=e[n],r=n-1;for(;r>=0&&e[r].dd>t.dd;r--)e[r+1]=e[r];e[r+1]=t}for(let r=0;r<t;r++){let t=e[r],i=t.lod*2;b(t,t[n][i],t[n][i+1])}S(0),y.builds++}else if(r){let r=p;for(let r=0;r<t;r++){let t=e[r],a=t.lod*2,o=t[i];o&&o.live||b(t,t[n][a],t[n][a+1])}S(r),y.adds++}v.visible=p>0}function w(t,n,r){if(r.index!==e.index)return;let i=t[n],o=Math.min(i[4],i[6]),c=Math.max(i[4]+i[5],i[6]+i[7]);t[s]={a:a.slice(o,c),s:o},y.mb+=(c-o)/262144}return{mesh:v,update:C,take:w,taken:()=>{a=null,y.mb=Math.round(y.mb*10)/10},hide(){v.visible=!1},reset(){for(let e of m)e.live=!1;m.length=0,p=0},stats:()=>({...y,idx:p,cap:c,tiles:m.length})}}var Ot={sedan:{L:4.8,W:1.85,H:1.45,wb:2.8,r:.335,col:[`#F1F1EE`,`#AEB4BA`,`#15181C`,`#4A4F55`,`#C8312B`,`#2F7FD1`,`#F1F1EE`,`#AEB4BA`,`#2AA6B8`,`#6E1F2B`,`#E9DFC8`,`#1F8A70`],sec:[[-2.4,.165,.537,.537,.537,.677,.677,.677],[-2.25,.165,.762,.762,.762,.904,.904,.904],[-1.05,.165,1.036,1.036,1.036,.919,.919,.919],[-.95,.165,1.086,1.086,1.086,.914,.914,.914],[-.85,.165,.974,1.144,1.144,.912,.912,.912],[-.35,.165,.978,1.445,1.445,.912,.756,.704],[-.25,.165,.98,1.447,1.447,.912,.755,.703],[1.05,.165,1.001,1.447,1.447,.922,.772,.722],[1.15,.165,1.002,1.443,1.443,.925,.78,.732],[1.35,.165,1.004,1.349,1.349,.925,.872,.855],[1.45,.165,1.217,1.217,1.217,.925,.925,.925],[1.55,.165,1.118,1.118,1.118,.925,.925,.925],[1.65,.165,1.07,1.07,1.07,.925,.925,.925],[2.25,.165,1.065,1.065,1.065,.923,.923,.923],[2.4,.165,.839,.839,.839,.755,.755,.755]],wh:[[-.798,.335,-1.45],[.799,.335,-1.45],[-.798,.335,1.35],[.799,.335,1.35]]},hatch:{L:4,W:1.73,H:1.43,wb:2.57,r:.315,col:[`#C8312B`,`#F5B700`,`#2AA6B8`,`#F1F1EE`,`#2F7FD1`,`#E9DFC8`],sec:[[-2,.155,.451,.593,.593,.647,.496,.445],[-1.875,.155,.562,.674,.805,.852,.818,.807],[-1.792,.155,.823,.823,.823,.855,.855,.855],[-1.125,.155,1.038,1.038,1.038,.865,.865,.865],[-1.042,.155,1.075,1.075,1.075,.865,.865,.865],[-.958,.155,.984,1.117,1.117,.865,.812,.794],[-.375,.155,.989,1.424,1.424,.852,.705,.657],[-.292,.155,.99,1.425,1.425,.852,.704,.655],[1.292,.155,1.014,1.425,1.425,.865,.807,.787],[1.375,.155,1.423,1.423,1.423,.865,.865,.865],[1.625,.155,1.189,1.189,1.189,.865,.865,.865],[1.708,.155,1.124,1.124,1.124,.865,.865,.865],[1.875,.155,1.053,1.053,1.053,.864,.864,.864],[2,.155,.807,.807,.807,.723,.723,.723]],wh:[[-.738,.315,-1.22],[.738,.315,-1.22],[-.738,.315,1.35],[.738,.315,1.35]]},polo:{L:4.07,W:1.75,H:1.46,wb:2.56,r:.315,col:[`#AEB4BA`,`#F1F1EE`,`#2F7FD1`,`#C8312B`,`#4A4F55`,`#E9DFC8`],sec:[[-2.035,.163,.53,.53,.53,.635,.635,.635],[-1.908,.163,.71,.71,.71,.852,.852,.852],[-1.653,.163,.87,.87,.87,.875,.875,.875],[-1.06,.163,1.017,1.017,1.017,.875,.875,.875],[-.975,.163,1.07,1.07,1.07,.875,.875,.875],[-.89,.163,.961,1.148,1.148,.873,.873,.873],[-.382,.163,.965,1.452,1.452,.862,.718,.67],[-.297,.163,.966,1.454,1.454,.862,.713,.663],[-.212,.163,.968,1.457,1.457,.862,.713,.663],[1.314,.163,.991,1.454,1.454,.875,.816,.797],[1.399,.163,1.448,1.448,1.448,.875,.875,.875],[1.653,.163,1.173,1.173,1.173,.875,.875,.875],[1.738,.163,1.062,1.062,1.062,.875,.875,.875],[2.035,.163,.798,.798,.798,.731,.731,.731]],wh:[[-.748,.315,-1.202],[.749,.315,-1.202],[-.748,.315,1.358],[.749,.315,1.358]]},crossover:{L:4.5,W:1.87,H:1.65,wb:2.68,r:.37,col:[`#F1F1EE`,`#AEB4BA`,`#15181C`,`#4A4F55`,`#C8312B`,`#2F7FD1`,`#F1F1EE`,`#AEB4BA`,`#2AA6B8`,`#6E1F2B`,`#E9DFC8`,`#1F8A70`],sec:[[-2.25,.254,.747,.747,.747,.763,.763,.763],[-2.109,.254,.986,.986,.986,.933,.933,.933],[-1.172,.254,1.162,1.162,1.162,.935,.935,.935],[-1.078,.254,1.084,1.24,1.24,.935,.892,.877],[-.516,.254,1.088,1.643,1.643,.923,.788,.743],[-.422,.254,1.089,1.644,1.644,.923,.784,.738],[1.172,.254,1.115,1.652,1.652,.935,.884,.867],[1.266,.254,1.649,1.649,1.649,.935,.935,.935],[1.453,.254,1.644,1.644,1.644,.935,.935,.935],[1.547,.254,1.643,1.643,1.643,.935,.935,.935],[1.641,.254,1.515,1.592,1.592,.935,.784,.734],[1.734,.254,1.411,1.487,1.487,.935,.806,.764],[1.828,.254,1.295,1.295,1.295,.935,.935,.935],[1.922,.254,1.201,1.201,1.201,.935,.935,.935],[2.109,.254,1.169,1.169,1.169,.935,.935,.935],[2.25,.254,.999,.999,.999,.784,.784,.784]],wh:[[-.796,.37,-1.413],[.796,.37,-1.413],[-.796,.37,1.267],[.796,.37,1.267]]},suv:{L:4.81,W:1.9,H:1.7,wb:2.826,r:.37,col:[`#F1F1EE`,`#AEB4BA`,`#15181C`,`#4A4F55`,`#C8312B`,`#2F7FD1`,`#F1F1EE`,`#AEB4BA`,`#2AA6B8`,`#6E1F2B`,`#E9DFC8`,`#1F8A70`],sec:[[-2.405,.26,.774,.774,.774,.776,.776,.776],[-2.255,.26,1.015,1.015,1.015,.948,.948,.948],[-1.253,.26,1.172,1.172,1.172,.95,.95,.95],[-1.152,.26,1.091,1.258,1.258,.95,.907,.892],[-.551,.26,1.094,1.694,1.694,.938,.791,.742],[-.451,.26,1.096,1.695,1.695,.938,.79,.741],[1.253,.26,1.121,1.705,1.705,.95,.896,.879],[1.353,.26,1.703,1.703,1.703,.95,.95,.95],[1.754,.26,1.695,1.695,1.695,.95,.95,.95],[1.854,.26,1.693,1.693,1.693,.95,.95,.95],[1.954,.26,1.556,1.556,1.556,.95,.95,.95],[2.054,.26,1.322,1.388,1.388,.95,.936,.912],[2.154,.26,1.198,1.198,1.198,.95,.936,.912],[2.405,.26,.997,.997,.997,.796,.784,.764]],wh:[[-.801,.37,-1.483],[.801,.37,-1.483],[-.801,.37,1.343],[.801,.37,1.343]]},minivan:{L:4.53,W:1.83,H:1.66,wb:2.754,r:.34,col:[`#F1F1EE`,`#AEB4BA`,`#15181C`,`#4A4F55`,`#C8312B`,`#2F7FD1`,`#F1F1EE`,`#AEB4BA`,`#2AA6B8`,`#6E1F2B`,`#E9DFC8`,`#1F8A70`],sec:[[-2.265,.165,.699,.699,.699,.718,.718,.718],[-2.123,.165,.947,.947,.947,.911,.911,.911],[-1.463,.165,1.09,1.09,1.09,.915,.915,.915],[-1.368,.165,1.012,1.159,1.159,.915,.868,.853],[-.519,.165,1.017,1.654,1.654,.902,.761,.714],[1.274,.165,1.038,1.663,1.663,.915,.855,.835],[1.368,.165,1.661,1.661,1.661,.915,.915,.915],[1.652,.165,1.655,1.655,1.655,.915,.915,.915],[1.746,.165,1.654,1.654,1.654,.915,.915,.915],[1.84,.165,1.653,1.653,1.653,.915,.915,.915],[1.935,.165,1.29,1.41,1.41,.915,.901,.878],[2.029,.165,1.121,1.121,1.121,.915,.901,.878],[2.265,.165,.918,.918,.918,.767,.755,.736]],wh:[[-.788,.34,-1.395],[.789,.34,-1.395],[-.788,.34,1.359],[.789,.34,1.359]]},pickup:{L:5.33,W:1.86,H:1.82,wb:3.08,r:.39,col:[`#F1F1EE`,`#AEB4BA`,`#4A4F55`,`#6E1F2B`,`#2F7FD1`],sec:[[-2.665,.29,.858,.858,.858,.763,.763,.763],[-2.498,.29,1.11,1.11,1.11,.929,.929,.929],[-1.388,.29,1.289,1.289,1.289,.93,.93,.93],[-1.277,.29,1.345,1.345,1.345,.928,.928,.928],[-1.166,.29,1.224,1.412,1.412,.922,.922,.922],[-.722,.29,1.229,1.814,1.814,.919,.8,.761],[-.611,.29,1.232,1.817,1.817,.919,.8,.76],[.722,.29,1.262,1.816,1.816,.921,.868,.85],[.833,.29,1.813,1.813,1.813,.927,.927,.927],[.944,.29,1.458,1.458,1.458,.93,.93,.93],[1.055,.29,1.309,1.309,1.309,.93,.93,.93],[2.345,.29,1.241,1.241,1.241,.93,.93,.93],[2.665,.29,1.154,1.154,1.154,.781,.781,.781]],wh:[[-.781,.39,-1.747],[.781,.39,-1.747],[-.781,.39,1.333],[.781,.39,1.333]]},ev:{L:4.72,W:1.85,H:1.44,wb:2.871,r:.335,col:[`#F1F1EE`,`#15181C`,`#AEB4BA`,`#2F7FD1`,`#C8312B`],sec:[[-2.36,.155,.493,.493,.493,.626,.626,.626],[-2.212,.155,.714,.714,.714,.874,.874,.874],[-2.016,.155,.833,.833,.833,.923,.923,.923],[-1.327,.155,1.035,1.035,1.035,.925,.925,.925],[-1.229,.155,.954,1.07,1.07,.924,.868,.849],[-.344,.155,.961,1.433,1.433,.912,.754,.701],[.934,.155,.979,1.436,1.436,.916,.863,.845],[1.032,.155,1.433,1.433,1.433,.924,.924,.924],[1.623,.155,1.134,1.134,1.134,.925,.925,.925],[1.721,.155,1.05,1.05,1.05,.925,.925,.925],[2.213,.155,1.045,1.045,1.045,.923,.923,.923],[2.36,.155,.82,.82,.82,.747,.747,.747]],wh:[[-.798,.335,-1.505],[.799,.335,-1.505],[-.798,.335,1.366],[.799,.335,1.366]]},luxury:{L:5.15,W:1.92,H:1.48,wb:3.13,r:.35,col:[`#15181C`,`#AEB4BA`,`#4A4F55`,`#F1F1EE`,`#6E1F2B`],sec:[[-2.575,.155,.541,.541,.541,.678,.678,.678],[-2.414,.155,.81,.81,.81,.931,.931,.931],[-1.127,.155,1.051,1.051,1.051,.949,.949,.949],[-1.019,.155,1.095,1.095,1.095,.947,.947,.947],[-.912,.155,.994,1.139,1.139,.947,.947,.947],[-.376,.155,.998,1.473,1.473,.947,.789,.737],[-.268,.155,.999,1.476,1.476,.947,.788,.735],[-.161,.155,1,1.479,1.479,.947,.788,.735],[1.341,.155,1.023,1.473,1.473,.96,.813,.764],[1.448,.155,1.024,1.44,1.44,.96,.904,.886],[1.556,.155,1.354,1.354,1.354,.96,.96,.96],[1.77,.155,1.142,1.142,1.142,.96,.96,.96],[1.878,.155,1.092,1.092,1.092,.96,.96,.96],[2.414,.155,1.095,1.095,1.095,.957,.957,.957],[2.575,.155,.864,.864,.864,.768,.768,.768]],wh:[[-.833,.35,-1.616],[.833,.35,-1.616],[-.833,.35,1.514],[.833,.35,1.514]]},jeep:{L:4.64,W:1.79,H:2,wb:2.794,r:.405,col:[`#1F8A70`,`#E9DFC8`,`#4A4F55`,`#E06A1A`,`#F1F1EE`],sec:[[-2.32,.31,.786,1.03,1.03,.751,.751,.751],[-2.175,.31,1.195,1.195,1.195,.895,.895,.895],[-1.208,.31,1.396,1.396,1.396,.894,.894,.894],[-1.112,.31,1.304,1.585,1.585,.892,.892,.892],[-1.015,.31,1.304,1.722,1.722,.89,.89,.89],[-.918,.31,1.304,1.984,1.984,.89,.815,.79],[-.822,.31,1.304,1.994,1.994,.89,.807,.78],[2.042,.31,1.519,1.985,1.985,.895,.881,.859],[2.32,.31,1.47,1.914,1.914,.752,.74,.722]],wh:[[-.746,.405,-1.624],[.746,.405,-1.624],[-.746,.405,1.17],[.746,.405,1.17]]},micro:{L:2.7,W:1.66,H:1.55,wb:1.87,r:.3,col:[`#C8312B`,`#F1F1EE`,`#E06A1A`,`#15181C`,`#2F7FD1`],sec:[[-1.35,.165,.489,.639,.639,.561,.148,.01],[-1.266,.165,.571,.777,.777,.785,.711,.686],[-1.209,.165,.84,.84,.84,.791,.791,.791],[-1.153,.165,.948,.948,.948,.814,.814,.814],[-.928,.165,1.046,1.046,1.046,.83,.83,.83],[-.872,.165,1.118,1.118,1.118,.83,.83,.83],[-.816,.165,1.004,1.155,1.155,.83,.788,.775],[-.422,.165,1.008,1.423,1.423,.818,.705,.668],[-.197,.165,1.012,1.543,1.543,.817,.68,.634],[-.141,.165,1.012,1.545,1.545,.817,.679,.633],[.197,.165,1.019,1.557,1.557,.817,.754,.733],[.253,.165,1.558,1.558,1.558,.817,.817,.817],[.309,.165,1.022,1.558,1.558,.817,.754,.733],[.928,.165,1.032,1.536,1.536,.83,.7,.657],[.984,.165,1.032,1.529,1.529,.83,.818,.797],[1.097,.165,1.309,1.376,1.376,.83,.818,.797],[1.153,.165,1.21,1.21,1.21,.83,.818,.797],[1.209,.165,1.129,1.129,1.129,.83,.818,.797],[1.266,.165,.988,.988,.988,.83,.818,.797],[1.35,.165,.722,.722,.722,.682,.671,.654]],wh:[[-.703,.3,-.9],[.703,.3,-.9],[-.703,.3,.97],[.703,.3,.97]]},workpickup:{L:5.27,W:1.8,H:1.7,wb:3.09,r:.38,col:[`#F1F1EE`,`#AEB4BA`,`#4A4F55`,`#2F7FD1`],sec:[[-2.635,.23,.797,.797,.797,.739,.739,.739],[-2.47,.23,1.041,1.041,1.041,.899,.899,.899],[-1.372,.23,1.213,1.213,1.213,.9,.9,.9],[-1.263,.23,1.263,1.263,1.263,.9,.9,.9],[-1.153,.23,1.144,1.324,1.324,.894,.894,.894],[-.714,.23,1.154,1.695,1.695,.889,.778,.74],[-.604,.23,1.16,1.699,1.699,.889,.777,.74],[.055,.23,1.181,1.696,1.696,.889,.781,.746],[.165,.23,1.182,1.693,1.693,.889,.857,.846],[.274,.23,1.258,1.258,1.258,.889,.889,.889],[.384,.23,1.231,1.231,1.231,.889,.889,.889],[2.319,.23,1.158,1.158,1.158,.9,.898,.898],[2.635,.23,1.076,1.076,1.076,.756,.756,.756]],wh:[[-.766,.38,-1.692],[.766,.38,-1.692],[-.766,.38,1.398],[.766,.38,1.398]]},oldpickup:{L:4.98,W:2,H:1.78,wb:2.97,r:.36,col:[`#2c62a6`],sec:[[-2.49,.235,.717,1.008,1.008,.826,.801,.792],[-2.334,.235,1.154,1.154,1.154,1,1,1],[-.986,.235,1.281,1.281,1.281,.99,.99,.99],[-.882,.235,1.205,1.456,1.456,.99,.99,.99],[-.674,.235,1.208,1.773,1.773,.99,.893,.861],[-.571,.235,1.211,1.777,1.777,.99,.89,.857],[-.363,.235,1.22,1.787,1.787,.989,.89,.856],[.156,.235,1.238,1.773,1.773,.989,.943,.928],[.259,.235,1.314,1.314,1.314,.989,.989,.989],[.363,.235,1.284,1.284,1.284,.99,.99,.99],[2.334,.235,1.171,1.171,1.171,1,1,1],[2.49,.235,.823,.946,1.095,.838,.838,.838]],wh:[[-.851,.36,-1.63],[.851,.36,-1.63],[-.851,.36,1.34],[.851,.36,1.34]]},sport:{L:4.47,W:1.94,H:1.27,wb:2.682,r:.35,col:[`#C8312B`,`#F5B700`,`#4A4F55`,`#15181C`,`#2F7FD1`,`#1F8A70`],sec:[[-2.235,.125,.467,.467,.467,.593,.593,.593],[-2.002,.125,.732,.732,.732,.925,.925,.925],[-1.723,.125,.834,.834,.834,.97,.97,.97],[-.605,.125,.973,.973,.973,.957,.957,.957],[-.512,.125,1.005,1.005,1.005,.957,.957,.957],[-.419,.125,.917,1.058,1.058,.957,.957,.957],[.233,.125,.928,1.268,1.268,.957,.806,.756],[.326,.125,.93,1.272,1.272,.957,.806,.755],[.792,.125,.943,1.27,1.27,.959,.895,.873],[.885,.125,1.263,1.263,1.263,.97,.97,.97],[1.63,.125,1.035,1.035,1.035,.97,.97,.97],[1.723,.125,1.015,1.015,1.015,.97,.97,.97],[1.967,.125,1.028,1.028,1.028,.97,.934,.934],[2.235,.125,.971,.971,.971,.751,.751,.751]],wh:[[-.811,.35,-1.381],[.811,.35,-1.381],[-.811,.35,1.301],[.811,.35,1.301]]},turbo_taxi:{L:4.8,W:1.85,H:1.45,wb:2.8,r:.335,col:[`#F5B700`],sec:[[-2.4,.165,.537,.537,.537,.677,.677,.677],[-2.25,.165,.762,.762,.762,.904,.904,.904],[-1.05,.165,1.036,1.036,1.036,.919,.919,.919],[-.95,.165,1.086,1.086,1.086,.914,.914,.914],[-.85,.165,.974,1.144,1.144,.912,.912,.912],[-.35,.165,.978,1.445,1.445,.912,.756,.704],[-.25,.165,.98,1.447,1.447,.912,.755,.703],[1.05,.165,1.001,1.447,1.447,.922,.772,.722],[1.15,.165,1.002,1.443,1.443,.925,.78,.732],[1.35,.165,1.004,1.349,1.349,.925,.872,.855],[1.45,.165,1.217,1.217,1.217,.925,.925,.925],[1.55,.165,1.118,1.118,1.118,.925,.925,.925],[1.65,.165,1.07,1.07,1.07,.925,.925,.925],[2.25,.165,1.065,1.065,1.065,.923,.923,.923],[2.4,.165,.839,.839,.839,.755,.755,.755]],wh:[[-.798,.335,-1.45],[.799,.335,-1.45],[-.798,.335,1.35],[.799,.335,1.35]]},turbo_van:{L:5.5,W:2,H:2.35,wb:3.4,r:.35,col:[`#F5B700`],sec:[[-2.75,.205,.91,.91,.91,.838,.838,.838],[-2.43,.205,1.069,1.069,1.069,1,.999,.999],[-2.005,.205,1.186,1.186,1.186,1,1,1],[-1.891,.205,1.124,1.338,1.612,1,1,1],[-1.318,.205,1.124,2.342,2.342,1,.893,.857],[-1.203,.205,1.124,2.344,2.344,1,.89,.854],[.286,.205,1.124,2.357,2.357,1,.968,.958],[.401,.205,2.358,2.358,2.358,1,1,1],[2.578,.205,2.337,2.337,2.337,1,.985,.96],[2.75,.205,1.2,1.93,2.264,.84,.827,.806]],wh:[[-.871,.35,-1.8],[.871,.35,-1.8],[-.871,.35,1.6],[.871,.35,1.6]]},turbo_pickup:{L:5.27,W:1.8,H:1.7,wb:3.09,r:.38,col:[`#F5B700`],sec:[[-2.635,.23,.797,.797,.797,.739,.739,.739],[-2.47,.23,1.041,1.041,1.041,.899,.899,.899],[-1.372,.23,1.213,1.213,1.213,.9,.9,.9],[-1.263,.23,1.263,1.263,1.263,.9,.9,.9],[-1.153,.23,1.144,1.324,1.324,.894,.894,.894],[-.714,.23,1.154,1.695,1.695,.889,.778,.74],[-.604,.23,1.16,1.699,1.699,.889,.777,.74],[.055,.23,1.181,1.696,1.696,.889,.781,.746],[.165,.23,1.182,1.693,1.693,.889,.857,.846],[.274,.23,1.258,1.258,1.258,.889,.889,.889],[.384,.23,1.231,1.231,1.231,.889,.889,.889],[2.319,.23,1.158,1.158,1.158,.9,.898,.898],[2.635,.23,1.076,1.076,1.076,.756,.756,.756]],wh:[[-.766,.38,-1.692],[.766,.38,-1.692],[-.766,.38,1.398],[.766,.38,1.398]]},firetruck:{L:9.5,W:2.5,H:3.3,wb:4.8,r:.475,col:[`#C41E1E`],sec:[[-4.75,.295,.794,.952,1.483,1.161,1.143,1.114],[-4.453,.295,1.554,1.801,2.124,1.25,1.231,1.2],[-4.255,.295,1.554,3.106,3.106,1.25,1.25,1.25],[-4.057,.295,1.554,3.298,3.298,1.25,1.128,1.087],[-1.88,.295,1.554,3.29,3.29,1.25,1.209,1.196],[-1.682,.295,3.25,3.25,3.25,1.25,1.25,1.25],[4.43,.295,3.298,3.298,3.298,1.25,1.25,1.25],[4.75,.295,3.26,3.26,3.26,1.163,1.163,1.163]],wh:[[-1.086,.475,-3.35],[1.086,.475,-3.35],[-1.086,.475,1.45],[1.086,.475,1.45]]},roadster:{L:4.2,W:1.8,H:1.25,wb:2.333,r:.33,col:[`#C8312B`,`#F1F1EE`,`#2F7FD1`,`#4A4F55`,`#1F8A70`],sec:[[-2.1,.135,.485,.485,.485,.572,.572,.572],[-1.881,.135,.754,.754,.754,.863,.863,.863],[-.744,.135,.969,.969,.969,.889,.889,.889],[-.656,.135,1.012,1.012,1.012,.887,.887,.887],[-.569,.135,1.067,1.067,1.067,.9,.9,.9],[-.481,.135,1.07,1.131,1.131,.887,.745,.698],[-.394,.135,1.158,1.158,1.158,.887,.887,.887],[-.219,.135,1.243,1.243,1.243,.887,.887,.887],[-.131,.135,1.245,1.245,1.245,.887,.887,.887],[-.044,.135,.928,.928,.928,.887,.887,.887],[.306,.135,1.069,1.069,1.069,.887,.887,.887],[.481,.135,.946,.946,.946,.887,.887,.887],[.831,.135,.952,.952,.952,.9,.9,.9],[.919,.135,1.042,1.042,1.042,.9,.9,.9],[1.969,.135,1.01,1.01,1.01,.884,.884,.884],[2.1,.135,.792,.792,.792,.702,.702,.702]],wh:[[-.761,.33,-1.241],[.761,.33,-1.241],[-.761,.33,1.092],[.761,.33,1.092]]},evsuv:{L:4.64,W:1.89,H:1.61,wb:3,r:.37,col:[`#AEB4BA`,`#F1F1EE`,`#15181C`,`#4A4F55`,`#2AA6B8`],sec:[[-2.32,.175,.748,.748,.748,.791,.791,.791],[-2.175,.175,.915,.915,.915,.945,.945,.945],[-1.402,.175,1.068,1.068,1.068,.945,.945,.945],[-1.305,.175,1.117,1.117,1.117,.945,.945,.945],[-1.208,.175,1.004,1.168,1.168,.945,.903,.888],[-.435,.175,1.01,1.603,1.603,.934,.806,.763],[-.338,.175,1.011,1.605,1.605,.934,.805,.762],[.918,.175,1.029,1.616,1.616,.936,.879,.86],[1.015,.175,1.615,1.615,1.615,.941,.941,.941],[1.498,.175,1.604,1.604,1.604,.945,.945,.945],[1.595,.175,1.587,1.587,1.587,.945,.945,.945],[1.885,.175,1.214,1.214,1.214,.945,.945,.945],[1.982,.175,1.112,1.112,1.112,.945,.945,.945],[2.32,.175,.98,.98,.98,.792,.792,.792]],wh:[[-.806,.37,-1.515],[.806,.37,-1.515],[-.806,.37,1.485],[.806,.37,1.485]]},coupesuv:{L:4.75,W:1.92,H:1.62,wb:2.86,r:.37,col:[`#4A4F55`,`#F1F1EE`,`#2F7FD1`,`#15181C`,`#AEB4BA`],sec:[[-2.375,.25,.734,.734,.734,.784,.784,.784],[-2.227,.25,.968,.968,.968,.958,.958,.958],[-1.237,.25,1.133,1.133,1.133,.96,.96,.96],[-1.138,.25,1.182,1.182,1.182,.96,.96,.96],[-1.039,.25,1.064,1.243,1.243,.956,.956,.956],[-.544,.25,1.068,1.581,1.581,.948,.803,.755],[-.445,.25,1.069,1.615,1.615,.948,.796,.746],[-.346,.25,1.071,1.617,1.617,.948,.796,.745],[-.148,.25,1.074,1.624,1.624,.948,.884,.862],[1.039,.25,1.094,1.614,1.614,.96,.815,.767],[1.138,.25,1.095,1.608,1.608,.96,.827,.782],[1.336,.25,1.098,1.535,1.535,.96,.913,.897],[1.435,.25,1.458,1.458,1.458,.96,.96,.96],[1.534,.25,1.397,1.397,1.397,.96,.96,.96],[1.633,.25,1.283,1.358,1.358,.96,.848,.811],[1.732,.25,1.263,1.263,1.263,.96,.96,.96],[1.831,.25,1.221,1.221,1.221,.96,.96,.96],[1.93,.25,1.165,1.165,1.165,.96,.96,.96],[2.227,.25,1.118,1.118,1.118,.958,.958,.958],[2.375,.25,.864,.864,.864,.78,.78,.78]],wh:[[-.816,.37,-1.506],[.816,.37,-1.506],[-.816,.37,1.354],[.816,.37,1.354]]},exec:{L:4.94,W:1.87,H:1.48,wb:2.98,r:.35,col:[`#15181C`,`#AEB4BA`,`#4A4F55`,`#F1F1EE`,`#2F7FD1`],sec:[[-2.47,.156,.537,.537,.537,.665,.665,.665],[-2.316,.156,.782,.782,.782,.907,.907,.907],[-2.213,.156,.828,.828,.828,.921,.921,.921],[-1.081,.156,1.048,1.048,1.048,.924,.924,.924],[-.978,.156,1.093,1.093,1.093,.922,.922,.922],[-.875,.156,.991,1.136,1.136,.922,.922,.922],[-.36,.156,.995,1.473,1.473,.922,.77,.719],[-.257,.156,.996,1.476,1.476,.922,.769,.718],[-.154,.156,.998,1.486,1.486,.922,.855,.833],[.566,.156,1.011,1.495,1.495,.922,.769,.718],[.669,.156,1.013,1.486,1.486,.922,.77,.72],[1.081,.156,1.018,1.477,1.477,.932,.785,.736],[1.184,.156,1.02,1.472,1.472,.935,.798,.752],[1.389,.156,1.021,1.365,1.365,.935,.884,.868],[1.492,.156,1.24,1.24,1.24,.935,.935,.935],[1.595,.156,1.135,1.135,1.135,.935,.935,.935],[1.698,.156,1.089,1.089,1.089,.935,.935,.935],[2.316,.156,1.092,1.092,1.092,.932,.932,.932],[2.47,.156,.861,.861,.861,.751,.751,.751]],wh:[[-.808,.35,-1.583],[.809,.35,-1.583],[-.808,.35,1.397],[.809,.35,1.397]]},sportsedan:{L:4.79,W:1.9,H:1.43,wb:2.86,r:.34,col:[`#2F7FD1`,`#F1F1EE`,`#15181C`,`#4A4F55`,`#1F8A70`],sec:[[-2.395,.135,.514,.514,.514,.713,.713,.713],[-2.245,.135,.772,.772,.772,.939,.939,.939],[-1.048,.135,1.005,1.005,1.005,.938,.938,.938],[-.948,.135,1.051,1.051,1.051,.937,.937,.937],[-.848,.135,.944,1.103,1.103,.937,.937,.937],[-.249,.135,.95,1.425,1.425,.937,.759,.7],[-.15,.135,.952,1.427,1.427,.937,.759,.699],[.948,.135,.972,1.427,1.427,.948,.776,.718],[1.048,.135,.974,1.423,1.423,.95,.787,.733],[1.247,.135,.976,1.362,1.362,.95,.901,.885],[1.347,.135,1.304,1.304,1.304,.95,.95,.95],[1.447,.135,1.23,1.23,1.23,.95,.95,.95],[1.547,.135,1.084,1.158,1.158,.95,.842,.806],[1.647,.135,1.078,1.078,1.078,.95,.95,.95],[1.746,.135,1.043,1.043,1.043,.95,.95,.95],[2.245,.135,1.043,1.043,1.043,.948,.948,.948],[2.395,.135,.817,.817,.817,.772,.772,.772]],wh:[[-.801,.34,-1.559],[.801,.34,-1.559],[-.801,.34,1.301],[.801,.34,1.301]]},luxsuv:{L:4.93,W:1.98,H:1.7,wb:2.9,r:.38,col:[`#15181C`,`#F1F1EE`,`#AEB4BA`,`#4A4F55`,`#2F7FD1`],sec:[[-2.465,.225,.768,.768,.768,.799,.799,.799],[-2.311,.225,1.01,1.01,1.01,.987,.987,.987],[-1.284,.225,1.176,1.176,1.176,.99,.99,.99],[-1.181,.225,1.104,1.264,1.264,.989,.942,.926],[-.565,.225,1.108,1.693,1.693,.977,.821,.77],[-.462,.225,1.108,1.695,1.695,.977,.821,.769],[-.359,.225,1.11,1.704,1.704,.977,.821,.769],[.462,.225,1.122,1.715,1.715,.977,.821,.769],[.565,.225,1.124,1.709,1.709,.977,.821,.77],[1.284,.225,1.134,1.701,1.701,.99,.931,.912],[1.387,.225,1.7,1.7,1.7,.99,.99,.99],[1.592,.225,1.695,1.695,1.695,.99,.99,.99],[1.695,.225,1.693,1.693,1.693,.99,.99,.99],[1.797,.225,1.593,1.656,1.656,.99,.817,.76],[1.9,.225,1.49,1.49,1.49,.99,.99,.99],[2.003,.225,1.332,1.332,1.332,.99,.99,.99],[2.106,.225,1.216,1.216,1.216,.99,.99,.99],[2.311,.225,1.183,1.183,1.183,.99,.99,.99],[2.465,.225,.966,.966,.966,.828,.828,.828]],wh:[[-.841,.38,-1.547],[.841,.38,-1.547],[-.841,.38,1.353],[.841,.38,1.353]]},gt:{L:4.85,W:1.9,H:1.34,wb:2.82,r:.35,col:[`#4A4F55`,`#15181C`,`#AEB4BA`,`#6E1F2B`,`#2F7FD1`],sec:[[-2.425,.137,.494,.494,.494,.621,.621,.621],[-2.273,.137,.717,.717,.717,.874,.874,.874],[-2.172,.137,.761,.761,.761,.92,.92,.92],[-.859,.137,.975,.975,.975,.937,.937,.937],[-.758,.137,1.018,1.018,1.018,.937,.937,.937],[-.657,.137,.918,1.059,1.059,.937,.937,.937],[-.152,.137,.923,1.332,1.332,.937,.787,.737],[-.051,.137,.924,1.335,1.335,.937,.779,.727],[.051,.137,.926,1.339,1.339,.937,.779,.726],[.859,.137,.943,1.336,1.336,.943,.792,.742],[.96,.137,.945,1.333,1.333,.948,.801,.752],[1.263,.137,.949,1.204,1.204,.95,.902,.886],[1.364,.137,1.15,1.15,1.15,.95,.95,.95],[1.566,.137,1.04,1.04,1.04,.95,.95,.95],[1.667,.137,1.014,1.014,1.014,.95,.95,.95],[2.273,.137,1.023,1.023,1.023,.947,.947,.947],[2.425,.137,.802,.802,.802,.763,.763,.763]],wh:[[-.801,.35,-1.541],[.801,.35,-1.541],[-.801,.35,1.279],[.801,.35,1.279]]},cabrio:{L:4.77,W:1.92,H:1.35,wb:2.873,r:.365,col:[`#F1F1EE`,`#6E1F2B`,`#2F7FD1`,`#15181C`,`#AEB4BA`],sec:[[-2.385,.145,.561,.561,.561,.635,.635,.635],[-2.236,.145,.824,.824,.824,.896,.896,.896],[-2.137,.145,.861,.861,.861,.929,.929,.929],[-.944,.145,1.092,1.092,1.092,.949,.949,.949],[-.845,.145,1.124,1.124,1.124,.947,.947,.947],[-.745,.145,1.163,1.163,1.163,.96,.96,.96],[-.149,.145,1.343,1.343,1.343,.947,.947,.947],[-.05,.145,1.049,1.049,1.049,.947,.947,.947],[.248,.145,1.164,1.164,1.164,.947,.947,.947],[.447,.145,1.06,1.06,1.06,.947,.947,.947],[1.342,.145,1.072,1.072,1.072,.96,.96,.96],[1.441,.145,1.156,1.156,1.156,.96,.96,.96],[2.236,.145,1.13,1.13,1.13,.957,.957,.957],[2.385,.145,.898,.898,.898,.768,.768,.768]],wh:[[-.811,.365,-1.463],[.811,.365,-1.463],[-.811,.365,1.41],[.811,.365,1.41]]},wedge:{L:4.78,W:2,H:1.13,wb:2.7,r:.345,col:[`#8fd31a`,`#ff6d10`,`#ffc40c`],sec:[[-2.39,.099,.275,.275,.275,.639,.639,.639],[-2.241,.125,.461,.461,.461,.95,.95,.95],[-2.041,.125,.596,.596,.596,.998,.998,.998],[-1.544,.125,.838,.838,.838,.999,.999,.999],[-1.344,.125,.857,.857,.857,.986,.986,.986],[-1.245,.125,.882,.882,.882,.987,.987,.987],[-1.145,.125,.803,.905,.905,.995,.942,.925],[-.349,.125,.812,1.123,1.123,.987,.828,.775],[-.249,.125,.813,1.126,1.126,.987,.825,.771],[-.149,.125,.816,1.132,1.132,.987,.823,.768],[.249,.125,.823,1.13,1.13,.989,.829,.776],[.349,.125,.824,1.125,1.125,.987,.92,.897],[.448,.125,1.12,1.12,1.12,.987,.987,.987],[1.643,.125,.904,.904,.904,1,1,1],[1.743,.125,.903,.903,.903,1,1,1],[2.241,.125,.935,.935,.935,.998,.998,.998],[2.39,.125,.734,.734,.734,.803,.803,.803]],wh:[[-.841,.345,-1.29],[.841,.345,-1.29],[-.841,.345,1.41],[.841,.345,1.41]]},midengine:{L:4.54,W:1.93,H:1.2,wb:2.67,r:.34,col:[`#E06A1A`,`#F1F1EE`,`#15181C`,`#2F7FD1`,`#F5B700`],sec:[[-2.27,.117,.365,.365,.365,.577,.577,.577],[-2.034,.117,.628,.628,.628,.912,.912,.912],[-1.277,.117,.868,.868,.868,.958,.958,.958],[-1.182,.117,.797,.898,.898,.96,.917,.902],[-.331,.117,.808,1.193,1.193,.952,.762,.699],[-.236,.117,.81,1.196,1.196,.952,.76,.696],[.426,.117,.824,1.197,1.197,.952,.889,.868],[.52,.117,.826,1.19,1.19,.952,.772,.713],[1.088,.117,.835,1.03,1.03,.965,.906,.886],[1.182,.117,.978,.978,.978,.965,.965,.965],[1.371,.117,.912,.912,.912,.965,.965,.965],[1.466,.117,.9,.9,.9,.965,.965,.965],[1.998,.117,.953,.953,.953,.965,.911,.911],[2.27,.117,.91,.91,.91,.742,.742,.742]],wh:[[-.806,.34,-1.248],[.806,.34,-1.248],[-.806,.34,1.422],[.806,.34,1.422]]},comet:{L:4.8,W:1.98,H:1.06,wb:2.82,r:.33,col:[`#4fb8e6`,`#c8102e`,`#6a34c4`,`#202328`],sec:[[-2.4,.084,.26,.26,.26,.658,.658,.658],[-2.25,.115,.424,.424,.424,.902,.902,.902],[-1.85,.115,.568,.568,.568,.99,.99,.99],[-1.55,.115,.807,.807,.807,.973,.973,.973],[-1.15,.115,.787,.787,.787,.982,.982,.982],[-1.05,.115,.675,.802,.802,.99,.941,.924],[-.35,.115,.657,1.053,1.053,.977,.776,.709],[-.25,.115,.66,1.059,1.059,.977,.774,.706],[.05,.115,.668,1.066,1.066,.986,.778,.709],[.15,.115,.671,1.056,1.056,.977,.9,.875],[.25,.115,1.02,1.02,1.02,.977,.977,.977],[.75,.115,.762,.762,.762,.977,.977,.977],[.85,.115,.738,.738,.738,.978,.978,.978],[1.35,.115,.813,.813,.813,.986,.986,.986],[2.05,.115,.755,.755,.755,.987,.987,.987],[2.4,.115,.734,.734,.734,.665,.665,.665]],wh:[[-.831,.33,-1.4],[.831,.33,-1.4],[-.831,.33,1.42],[.831,.33,1.42]]},rearsport:{L:4.52,W:1.88,H:1.3,wb:2.45,r:.345,col:[`#D8DBDD`,`#1F4E8C`,`#B3202A`,`#2E3236`,`#E3B21C`,`#37614F`],sec:[[-2.26,.13,.499,.499,.499,.597,.597,.597],[-2.025,.13,.773,.773,.773,.896,.896,.896],[-1.93,.13,.801,.801,.801,.933,.933,.933],[-1.083,.13,.969,.969,.969,.94,.94,.94],[-.989,.13,.998,.998,.998,.94,.94,.94],[-.895,.13,.904,1.047,1.047,.94,.94,.94],[-.33,.13,.911,1.293,1.293,.927,.757,.701],[-.235,.13,.912,1.296,1.296,.927,.753,.694],[.33,.13,.925,1.296,1.296,.927,.856,.833],[.424,.13,.927,1.292,1.292,.927,.762,.707],[1.46,.13,.947,1.089,1.089,.94,.895,.88],[1.554,.13,1.069,1.069,1.069,.94,.94,.94],[1.742,.13,1.021,1.021,1.021,.94,.94,.94],[1.836,.13,1.004,1.004,1.004,.938,.938,.938],[2.119,.13,1.013,1.013,1.013,.863,.863,.863],[2.26,.13,.748,.748,.748,.6,.6,.6]],wh:[[-.781,.345,-1.26],[.781,.345,-1.26],[-.781,.345,1.19],[.781,.345,1.19]]},evsport:{L:4.96,W:1.97,H:1.38,wb:2.9,r:.365,col:[`#C9CED2`,`#16324F`,`#F1F1EE`,`#3A3F45`,`#7A1F2B`,`#1E6E5C`],sec:[[-2.48,.14,.488,.488,.488,.596,.596,.596],[-2.325,.14,.719,.719,.719,.88,.88,.88],[-2.222,.14,.784,.784,.784,.945,.945,.945],[-1.292,.14,1.005,1.005,1.005,.985,.985,.985],[-1.188,.14,.934,1.067,1.067,.985,.925,.905],[-.362,.14,.942,1.373,1.373,.972,.798,.74],[-.258,.14,.943,1.375,1.375,.972,.796,.738],[-.155,.14,.945,1.381,1.381,.972,.899,.875],[.982,.14,.965,1.346,1.346,.982,.828,.776],[1.292,.14,.969,1.251,1.251,.985,.937,.92],[1.395,.14,1.228,1.228,1.228,.985,.985,.985],[1.808,.14,1.079,1.079,1.079,.985,.985,.985],[1.912,.14,1.037,1.037,1.037,.985,.985,.985],[2.325,.14,1.06,1.06,1.06,.969,.969,.969],[2.48,.14,.855,.855,.855,.745,.745,.745]],wh:[[-.831,.365,-1.54],[.831,.365,-1.54],[-.831,.365,1.36],[.831,.365,1.36]]},sportsuv:{L:5.11,W:2.02,H:1.64,wb:3,r:.415,col:[`#E3B21C`,`#23262A`,`#8C9499`,`#F1F1EE`,`#A32A1E`,`#24476B`],sec:[[-2.555,.215,.784,.784,.784,.738,.738,.738],[-2.395,.215,1.016,1.016,1.016,.972,.972,.972],[-1.224,.215,1.205,1.205,1.205,1.01,1.01,1.01],[-1.118,.215,1.134,1.265,1.265,1.01,.959,.942],[-.373,.215,1.139,1.617,1.617,.997,.822,.763],[-.266,.215,1.14,1.635,1.635,.997,.815,.755],[-.16,.215,1.142,1.639,1.639,.997,.923,.898],[1.118,.215,1.164,1.634,1.634,1.01,.841,.785],[1.224,.215,1.165,1.63,1.63,1.01,.848,.794],[1.331,.215,1.166,1.608,1.608,1.01,.952,.933],[1.437,.215,1.567,1.567,1.567,1.01,1.01,1.01],[2.076,.215,1.296,1.296,1.296,1.01,1.01,1.01],[2.182,.215,1.267,1.267,1.267,1.01,1.01,1.01],[2.289,.215,1.26,1.26,1.26,1.008,1.008,1.008],[2.395,.215,1.25,1.25,1.25,1.008,1.008,1.008],[2.555,.215,.963,.963,.963,.806,.806,.806]],wh:[[-.846,.415,-1.575],[.846,.415,-1.575],[-.846,.415,1.425],[.846,.415,1.425]]},grandcoupe:{L:5.27,W:1.96,H:1.5,wb:3.11,r:.395,col:[`#5B1A24`,`#1C2A40`,`#23262A`,`#5C6B5E`,`#8A5A3C`],sec:[[-2.635,.155,.724,.724,.724,.779,.779,.779],[-2.47,.155,.951,.951,.951,.977,.977,.977],[-.933,.155,1.121,1.121,1.121,.967,.967,.967],[-.823,.155,1.16,1.16,1.16,.967,.967,.967],[-.714,.155,1.054,1.219,1.219,.967,.967,.967],[-.165,.155,1.059,1.493,1.493,.967,.81,.758],[-.055,.155,1.059,1.496,1.496,.967,.809,.756],[.274,.155,1.065,1.509,1.509,.967,.898,.875],[.714,.155,1.072,1.499,1.499,.967,.812,.76],[.823,.155,1.073,1.494,1.494,.971,.82,.769],[1.263,.155,1.08,1.41,1.41,.98,.862,.823],[1.702,.155,1.085,1.265,1.265,.98,.931,.915],[1.812,.155,1.23,1.23,1.23,.98,.98,.98],[1.921,.155,1.179,1.179,1.179,.98,.98,.98],[2.031,.155,1.155,1.155,1.155,.98,.98,.98],[2.47,.155,1.075,1.075,1.075,.932,.932,.932],[2.635,.155,.823,.823,.823,.67,.67,.67]],wh:[[-.831,.395,-1.755],[.831,.395,-1.755],[-.831,.395,1.355],[.831,.395,1.355]]},grandsuv:{L:5.34,W:2.03,H:1.84,wb:3.29,r:.43,col:[`#15181C`,`#F1F1EE`,`#20364F`,`#4C5A4C`,`#6E1F2B`],sec:[[-2.67,.235,1.03,1.03,1.03,.851,.851,.851],[-2.503,.235,1.18,1.18,1.18,1.015,1.015,1.015],[-1.279,.235,1.324,1.324,1.324,1.013,1.013,1.013],[-1.168,.235,1.371,1.371,1.371,1.006,1.006,1.006],[-1.057,.235,1.254,1.427,1.427,1.004,1.004,1.004],[-.612,.235,1.256,1.832,1.832,1.004,.882,.841],[-.501,.235,1.256,1.834,1.834,1.004,.878,.836],[-.389,.235,1.258,1.843,1.843,1.004,.878,.836],[.389,.235,1.267,1.854,1.854,1.004,.878,.836],[.501,.235,1.268,1.848,1.848,1.004,.878,.836],[1.391,.235,1.279,1.846,1.846,1.015,.964,.948],[1.502,.235,1.844,1.844,1.844,1.015,1.015,1.015],[2.169,.235,1.833,1.833,1.833,1.015,1.015,1.015],[2.281,.235,1.809,1.809,1.809,1.015,1,.974],[2.392,.235,1.526,1.526,1.526,1.015,1,.974],[2.503,.235,1.371,1.371,1.371,1.015,1,.974],[2.67,.235,1.15,1.15,1.15,.851,.838,.817]],wh:[[-.856,.43,-1.78],[.856,.43,-1.78],[-.856,.43,1.51],[.856,.43,1.51]]},flagship:{L:5.76,W:2.02,H:1.65,wb:3.55,r:.41,col:[`#15181C`,`#1C2A40`,`#4B1720`,`#2F4A3E`,`#8C9499`],sec:[[-2.88,.17,.91,.91,.91,.845,.845,.845],[-2.7,.17,1.056,1.056,1.056,1.01,1.01,1.01],[-1.26,.17,1.206,1.206,1.206,.998,.998,.998],[-1.14,.17,1.256,1.256,1.256,.998,.998,.998],[-1.02,.17,1.134,1.328,1.328,.998,.998,.998],[-.66,.17,1.136,1.625,1.625,.998,.865,.821],[.18,.17,1.147,1.658,1.658,.998,.853,.805],[1.38,.17,1.162,1.622,1.622,1.01,.886,.845],[1.5,.17,1.163,1.554,1.554,1.01,.964,.948],[1.62,.17,1.434,1.434,1.434,1.01,1.01,1.01],[1.74,.17,1.315,1.385,1.385,1.01,.903,.867],[1.86,.17,1.246,1.246,1.246,1.01,1.01,1.01],[2.7,.17,1.14,1.14,1.14,1.004,1.004,1.004],[2.88,.17,.98,.98,.98,.808,.808,.808]],wh:[[-.861,.41,-2.01],[.861,.41,-2.01],[-.861,.41,1.54],[.861,.41,1.54]]},superv8:{L:4.61,W:1.98,H:1.2,wb:2.65,r:.345,col:[`#C4161C`,`#F1C40F`,`#F1F1EE`,`#1B1D20`,`#2B5FA8`],sec:[[-2.305,.125,.375,.375,.375,.618,.618,.618],[-2.065,.125,.618,.618,.618,.928,.928,.928],[-1.585,.125,.806,.806,.806,.99,.99,.99],[-1.201,.125,.885,.885,.885,.99,.99,.99],[-1.104,.125,.908,.908,.908,.99,.99,.99],[-1.008,.125,.824,.948,.948,.99,.99,.99],[-.144,.125,.836,1.197,1.197,.977,.795,.734],[-.048,.125,.838,1.201,1.201,.977,.794,.733],[.336,.125,.848,1.196,1.196,.977,.8,.741],[.432,.125,.85,1.192,1.192,.977,.906,.882],[.528,.125,1.176,1.176,1.176,.977,.977,.977],[1.489,.125,.951,.951,.951,.99,.99,.99],[1.585,.125,.929,.929,.929,.99,.99,.99],[2.065,.125,.966,.966,.966,.982,.982,.982],[2.161,.125,.735,.833,.992,.978,.937,.924],[2.305,.125,.618,.738,.738,.755,.444,.34]],wh:[[-.826,.345,-1.165],[.826,.345,-1.165],[-.826,.345,1.485],[.826,.345,1.485]]},superspider:{L:4.57,W:1.96,H:1.19,wb:2.6,r:.345,col:[`#2AA6B8`,`#F1F1EE`,`#E06A1A`,`#5C1F6E`,`#8C9499`,`#C4161C`],sec:[[-2.285,.125,.389,.389,.389,.581,.581,.581],[-1.952,.125,.676,.676,.676,.954,.954,.954],[-1.19,.125,.888,.888,.888,.976,.976,.976],[-1.095,.125,.932,.932,.932,.98,.98,.98],[-.428,.125,1.183,1.183,1.183,.967,.967,.967],[-.333,.125,1.186,1.186,1.186,.967,.967,.967],[-.238,.125,.863,.863,.863,.967,.967,.967],[-.048,.125,.869,.869,.869,.967,.967,.967],[.048,.125,.97,.97,.97,.967,.967,.967],[.524,.125,1.071,1.071,1.071,.967,.967,.967],[.904,.125,1.099,1.099,1.099,.97,.97,.97],[1.571,.125,.966,.966,.966,.98,.98,.98],[2.142,.125,.987,.987,.987,.977,.977,.977],[2.285,.125,.734,.734,.734,.784,.784,.784]],wh:[[-.816,.345,-1.205],[.816,.345,-1.205],[-.816,.345,1.395],[.816,.345,1.395]]},superv12:{L:4.95,W:2.08,H:1.14,wb:2.78,r:.355,col:[`#5FA02C`,`#5C1F6E`,`#E06A1A`,`#23262A`,`#F1F1EE`],sec:[[-2.475,.125,.376,.376,.376,.762,.762,.762],[-2.32,.125,.568,.568,.568,1.025,1.025,1.025],[-1.702,.125,.85,.85,.85,1.04,1.04,1.04],[-1.495,.125,.881,.881,.881,1.031,1.031,1.031],[-1.392,.125,.822,.912,.912,1.028,.991,.979],[-.258,.125,.835,1.137,1.137,1.027,.871,.819],[-.155,.125,.837,1.078,1.248,1.027,.869,.816],[.155,.125,.843,1.073,1.224,1.028,.874,.823],[.258,.125,.844,1.205,1.205,1.027,.876,.825],[.361,.125,.846,1.186,1.186,1.027,.962,.94],[.464,.125,1.165,1.165,1.165,1.027,1.027,1.027],[1.598,.125,.931,.931,.931,1.04,1.04,1.04],[1.702,.125,.92,.92,.92,1.04,1.04,1.04],[2.32,.125,.957,.957,.957,1.04,1.04,1.04],[2.475,.125,.8,.8,.8,.871,.871,.871]],wh:[[-.866,.355,-1.355],[.866,.355,-1.355],[-.866,.355,1.425],[.866,.355,1.425]]},hyperev:{L:4.75,W:2.03,H:1.2,wb:2.745,r:.355,col:[`#1D3F8F`,`#DDE2E6`,`#14181C`,`#1F8A70`,`#B4552A`],sec:[[-2.375,.12,.408,.408,.408,.537,.537,.537],[-2.227,.12,.607,.607,.607,.82,.82,.82],[-1.633,.12,.862,.862,.862,1.01,1.01,1.01],[-1.336,.12,.882,.882,.882,1.009,1.009,1.009],[-1.237,.12,.915,.915,.915,1.015,1.015,1.015],[-1.138,.12,.833,.936,.936,1.015,.962,.945],[-.148,.12,.846,1.196,1.196,1.002,.824,.765],[.346,.12,.855,1.205,1.205,1.002,.934,.911],[.445,.12,1.196,1.196,1.196,1.005,1.005,1.005],[.544,.12,1.192,1.192,1.192,1.008,1.008,1.008],[1.831,.12,.943,.943,.943,1.015,1.015,1.015],[1.93,.12,.942,.942,.942,1.01,1.01,1.01],[2.227,.12,.969,.969,.969,.9,.9,.9],[2.375,.12,.725,.725,.725,.596,.596,.596]],wh:[[-.841,.355,-1.375],[.841,.355,-1.375],[-.841,.355,1.37],[.841,.355,1.37]]}},kt=`"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif`,Y=`#14161a`,X=`#FFC21A`,At=`#e8402a`,jt=(e,t,n)=>{let r=e.createLinearGradient(0,0,0,n);return r.addColorStop(0,`#FFD54A`),r.addColorStop(1,`#F7B500`),r};function Z(e,t,n,r,i,a,o,s={}){e.font=`${s.b||900} ${i}px ${kt}`,e.direction=`rtl`,e.textAlign=s.al||`center`,e.textBaseline=`middle`;let c=Math.min(1,a/(e.measureText(t).width||1));e.save(),e.translate(n,r),s.sk&&e.transform(1,0,-s.sk,1,0,0),e.scale(c,c),s.st&&(e.strokeStyle=s.st,e.lineWidth=i*.12,e.lineJoin=`round`,e.strokeText(t,0,0)),e.fillStyle=o,e.fillText(t,0,0),e.restore()}function Q(e,t,n,r,i=X,a=`#ffffff`){e.lineCap=`butt`,e.lineWidth=r*.2,e.strokeStyle=i,e.beginPath(),e.arc(t,n,r,Math.PI*.8,Math.PI*1.86),e.stroke(),e.strokeStyle=At,e.beginPath(),e.arc(t,n,r,Math.PI*1.9,Math.PI*2.2),e.stroke(),e.fillStyle=a,e.beginPath();for(let[i,a]of[[.2,-.78],[-.42,.12],[-.06,.12],[-.2,.8],[.44,-.16],[.08,-.16]])e.lineTo(t+i*r,n+a*r);e.closePath(),e.fill()}var Mt=e=>{let t=new Map;return(...n)=>{let r=JSON.stringify(n);return t.has(r)||t.set(r,e(...n)),t.get(r)}},Nt=Mt((e,t=``,n={})=>(r,i,a)=>{let o=!!n.dark,s=o?X:Y,c=n.mark===!1?0:a*1.02;r.fillStyle=o?`#15202b`:jt(r,i,a),r.fillRect(0,0,i,a),r.fillStyle=o?X:Y;let l=Math.max(3,a*.045);r.fillRect(0,0,i,l),r.fillRect(0,a-l,i,l),c&&(o||(r.fillStyle=Y,r.beginPath(),r.arc(i-a*.58,a*.5,a*.4,0,7),r.fill()),Q(r,i-a*.58,a*.52,a*.28));let u=(i-c)/2+a*.06,d=i-c-a*.4;t?(Z(r,e,u,a*.4,a*.56,d,s,{sk:.14}),Z(r,t,u,a*.79,a*.24,d,o?`#ffffff`:`#3a2a00`,{b:700})):Z(r,e,u,a*.53,a*.7,d,s,{sk:.14})}),Pt=Mt((e,t={})=>(n,r,i)=>{n.fillStyle=t.bg||`#14161a`,n.fillRect(0,0,r,i),n.strokeStyle=t.fr||`#FFC21A`,n.lineWidth=i*.08,n.strokeRect(i*.08,i*.08,r-i*.16,i-i*.16),Z(n,e,r/2,i*.54,i*.6,r-i*.5,t.fg||`#FFC21A`)});function Ft(e,t,n,r){let i=r/100;e.save(),e.translate(t,n),e.scale(i,i),e.fillStyle=`rgba(0,0,0,.28)`,e.beginPath(),e.ellipse(50,1,54,3.4,0,0,7),e.fill(),e.fillStyle=`#23272c`,e.fillRect(2,-11,94,5);let a=e.createLinearGradient(0,-46,0,-10);a.addColorStop(0,`#FFD34A`),a.addColorStop(1,`#E9A400`),e.fillStyle=a,e.fillRect(28,-46,70,36),e.beginPath(),e.moveTo(26,-10),e.lineTo(0,-10),e.lineTo(0,-21),e.lineTo(6,-36),e.lineTo(10,-38),e.lineTo(26,-38),e.closePath(),e.fill(),e.fillStyle=`#1c2a38`,e.beginPath(),e.moveTo(3.5,-22),e.lineTo(8.5,-34.5),e.lineTo(20,-34.5),e.lineTo(20,-22),e.closePath(),e.fill(),e.fillStyle=`rgba(255,255,255,.35)`,e.beginPath(),e.moveTo(6,-24),e.lineTo(10,-34),e.lineTo(13,-34),e.lineTo(9,-24),e.closePath(),e.fill(),e.fillStyle=Y,e.fillRect(32,-42,62,27),Q(e,83,-28.5,7.6),Z(e,`טורבו`,56,-31,16,34,X,{sk:.14}),Z(e,`גרירה · תיקון · שירות`,56,-20,5.4,36,`#fff`,{b:700}),e.fillStyle=`#fff6d8`,e.fillRect(0,-18,2.6,4),e.fillStyle=`#c4161c`,e.fillRect(96.6,-16,1.6,4);for(let t of[14,72,86])e.fillStyle=`#121417`,e.beginPath(),e.arc(t,-6,6.4,0,7),e.fill(),e.fillStyle=`#c9ced2`,e.beginPath(),e.arc(t,-6,3.1,0,7),e.fill(),e.fillStyle=`#7d858c`,e.beginPath(),e.arc(t,-6,1.1,0,7),e.fill();e.restore()}function It(e,t,n,r,i){e.fillStyle=i;for(let i=0,a=0;a<t;i++){let o=t*(.03+.03*(i*7%5)/5),s=n*(.1+.26*(i*11%7)/7);e.fillRect(a,r-s,o-2,s),a+=o}}var Lt=(e,t,n,r,i,a)=>{e.fillStyle=a;for(let n=0;n<16;n++){let a=n/16*6.283,o=a+.19;e.beginPath(),e.moveTo(r,i),e.lineTo(r+Math.cos(a)*t*2,i+Math.sin(a)*t*2),e.lineTo(r+Math.cos(o)*t*2,i+Math.sin(o)*t*2),e.fill()}},Rt=Mt((e=0)=>(t,n,r)=>{t.save(),t.beginPath(),t.rect(0,0,n,r),t.clip();let i=t.createLinearGradient(0,0,0,r);e===0?(i.addColorStop(0,`#2f8fd8`),i.addColorStop(.72,`#bfe6fb`)):(i.addColorStop(0,`#FFD23F`),i.addColorStop(1,`#FFB000`)),t.fillStyle=i,t.fillRect(0,0,n,r),Lt(t,n,r,n*.27,r*.86,e===0?`rgba(255,255,255,.16)`:`rgba(255,255,255,.22)`),e===0&&It(t,n,r,r*.82,`rgba(46,92,140,.45)`),t.fillStyle=e===0?`#33404b`:`#22282e`,t.fillRect(0,r*.82,n,r*.18),t.fillStyle=X;for(let e=0;e<12;e++)t.fillRect(e*n/12+8,r*.905,n/20,r*.022);Ft(t,n*.03,r*.9,n*.45);let a=n*.735,o=n*.47;e===0?(Z(t,`צוות טורבו`,a,r*.22,r*.27,o,`#ffffff`,{sk:.14,st:`#10293d`}),t.fillStyle=X,t.fillRect(a-o/2,r*.38,o,r*.2),Z(t,`המוסך הגדול בעיר`,a,r*.485,r*.15,o*.94,Y),Z(t,`תיקון · גרירה · משלוחים`,a,r*.69,r*.11,o,`#10293d`,{b:800})):(Z(t,`נתקעתם?`,a,r*.2,r*.24,o,Y,{sk:.14}),Z(t,`טורבו בדרך!`,a,r*.43,r*.24,o,`#c41f12`,{sk:.14}),t.fillStyle=Y,t.fillRect(a-o/2,r*.58,o,r*.17),Z(t,`גרירה 24 שעות`,a,r*.67,r*.12,o*.9,X)),t.restore()}),zt=(e,t,n)=>{e.save(),e.beginPath(),e.rect(0,0,t,n),e.clip(),e.fillStyle=jt(e,t,n),e.fillRect(0,0,t,n),e.fillStyle=Y,e.beginPath(),e.moveTo(0,0),e.lineTo(t*.4,0),e.lineTo(t*.31,n),e.lineTo(0,n),e.fill(),e.fillStyle=At,e.beginPath(),e.moveTo(t*.41,0),e.lineTo(t*.425,0),e.lineTo(t*.335,n),e.lineTo(t*.32,n),e.fill(),e.fillStyle=`#2b3138`,e.fillRect(0,n*.86,t*.33,n*.14),Ft(e,t*.02,n*.94,t*.3),e.fillStyle=Y,e.beginPath(),e.arc(t*.92,n*.36,n*.27,0,7),e.fill(),Q(e,t*.92,n*.375,n*.185),Z(e,`טורבו`,t*.71,n*.36,n*.56,t*.32,Y,{sk:.14}),Z(e,`שירות מהיר`,t*.485,n*.34,n*.26,t*.17,`#b3200f`,{sk:.14}),[`צמיגים`,`שמן`,`בלמים`,`מזגן`,`שמשות`,`שטיפה`].forEach((r,i)=>{let a=t*(.945-i*.1);e.fillStyle=Y,e.fillRect(a-t*.046,n*.72,t*.092,n*.19),Z(e,r,a,n*.82,n*.13,t*.08,X,{b:800})}),e.restore()},Bt=e=>(t,n,r)=>{if(e){t.fillStyle=`#fff`,t.fillRect(0,0,n,r),t.fillStyle=`#0038b8`,t.fillRect(0,r*.1,n,r*.15),t.fillRect(0,r*.75,n,r*.15),t.strokeStyle=`#0038b8`,t.lineWidth=r*.045;for(let e of[-Math.PI/2,Math.PI/2]){t.beginPath();for(let i=0;i<3;i++){let a=e+i*2.0944;t.lineTo(n/2+Math.cos(a)*r*.18,r/2+Math.sin(a)*r*.18)}t.closePath(),t.stroke()}}else t.fillStyle=jt(t,n,r),t.fillRect(0,0,n,r),t.fillStyle=Y,t.fillRect(0,r*.86,n,r*.14),Z(t,`טורבו`,n/2,r*.44,r*.5,n*.9,Y,{sk:.14})},Vt=e=>(t,n,r)=>{t.fillStyle=`#132231`,t.fillRect(0,0,n,r),t.fillStyle=X,t.fillRect(0,0,n*.045,r),t.fillRect(n*.955,0,n*.045,r),t.fillStyle=Y,Q(t,n/2,n*.52,n*.32);let i=e.length,a=n*1,o=(r-a-n*.1)/i;for(let r=0;r<i;r++)Z(t,e[r],n/2,a+o*(r+.5),Math.min(o*1.12,n*1.02),n*.8,X)},Ht=(e,t,n)=>{e.clearRect(0,0,t,n),e.fillStyle=X,e.beginPath(),e.ellipse(t/2,n/2,t*.495,n*.49,0,0,7),e.fill(),e.fillStyle=`#1a2129`,e.beginPath(),e.ellipse(t/2,n/2,t*.465,n*.44,0,0,7),e.fill(),Q(e,t/2,n*.27,n*.14),Z(e,`טורבו`,t/2,n*.6,n*.4,t*.72,X,{sk:.14})},Ut=(e,t,n)=>{e.clearRect(0,0,t,n),e.fillStyle=jt(e,t,n),e.fillRect(0,0,t,n),e.fillStyle=Y,e.beginPath(),e.arc(t-n*.55,n/2,n*.42,0,7),e.fill(),Q(e,t-n*.55,n*.52,n*.29),Z(e,`טורבו`,(t-n)/2,n*.55,n*.86,t-n*1.35,Y,{sk:.14})},Wt=(e,t=`#ffffff`)=>(n,r,i)=>{n.clearRect(0,0,r,i),Z(n,e,r/2,i*.55,i*.86,r*.96,t)},Gt=(e=`#ffffff`)=>(t,n,r)=>{t.clearRect(0,0,n,r),t.fillStyle=e,t.beginPath();for(let[e,i]of[[.5,.02],[.95,.4],[.62,.4],[.62,.98],[.38,.98],[.38,.4],[.05,.4]])t.lineTo(e*n,i*r);t.fill()},Kt=(e=0)=>(t,n,r)=>{let i=n*.2,a=n*.8,o=r*.2,s=r*.66,c=(e,...n)=>{t.fillStyle=e,t.beginPath();for(let e=0;e<n.length;e+=2)t.lineTo(n[e],n[e+1]);t.closePath(),t.fill()};c(`#6d7a83`,0,0,n,0,a,o,i,o),c(`#d9d3c4`,0,0,i,o,i,s,0,r),c(`#cfc9ba`,n,0,a,o,a,s,n,r),c(`#e9e3d4`,i,o,a,o,a,s,i,s),c(`#8b949a`,0,r,i,s,a,s,n,r);for(let e of[.36,.64])c(`#fff6dc`,n*e-n*.05,r*.03,n*e+n*.05,r*.03,n*(.5+(e-.5)*.7)+n*.018,o*.9,n*(.5+(e-.5)*.7)-n*.018,o*.9);c(`#2f4a63`,0,r*.62,i,r*.5,i,s,0,r),c(`#2f4a63`,n,r*.62,a,r*.5,a,s,n,r);for(let e of[.08,.92])c(`#f2c230`,n*e-n*.02,r,n*e+n*.02,r,n*(.5+(e-.5)*.62)+n*.006,s,n*(.5+(e-.5)*.62)-n*.006,s);t.fillStyle=`#6b4a2c`;for(let e=0;e<3;e++)t.fillRect(i+n*.02,o+r*(.08+e*.1),n*.18,r*.014);for(let e=0;e<9;e++)t.fillStyle=[`#c8312b`,`#1f5fa8`,`#e0a020`][e%3],t.fillRect(i+n*(.03+e%3*.055),o+r*(.035+Math.floor(e/3)*.1),n*.035,r*.045);t.fillStyle=`#c8312b`,t.fillRect(a-n*.13,s-r*.17,n*.11,r*.17),t.fillStyle=`#f1f1ee`;for(let e=1;e<4;e++)t.fillRect(a-n*.12,s-r*.17+e*r*.042,n*.09,r*.006);let l=e?`#2f7fd1`:`#d9dde0`,u=e?r*.74:r*.5;t.fillStyle=`rgba(0,0,0,.35)`,t.beginPath(),t.ellipse(n*.5,r*.78,n*.17,r*.03,0,0,7),t.fill(),e||(t.fillStyle=`#e0a71a`,t.fillRect(n*.31,r*.3,n*.035,r*.48),t.fillRect(n*.655,r*.3,n*.035,r*.48),t.fillStyle=`#3a3f44`,t.fillRect(n*.34,u+r*.035,n*.32,r*.02)),t.fillStyle=`#15171a`,t.fillRect(n*.385,u-r*.03,n*.05,r*.075),t.fillRect(n*.565,u-r*.03,n*.05,r*.075),c(l,n*.375,u+r*.015,n*.375,u-r*.075,n*.4,u-r*.1,n*.6,u-r*.1,n*.625,u-r*.075,n*.625,u+r*.015),c(`#27394a`,n*.405,u-r*.1,n*.425,u-r*.17,n*.575,u-r*.17,n*.595,u-r*.1),t.fillStyle=`#fff3c8`,t.fillRect(n*.385,u-r*.065,n*.045,r*.025),t.fillRect(n*.57,u-r*.065,n*.045,r*.025),t.fillStyle=`#20252a`,t.fillRect(n*.44,u-r*.06,n*.12,r*.03)},qt=(e,t,n)=>{let r=t*.17,i=t*.83,a=n*.17,o=n*.69,s=(t,...n)=>{e.fillStyle=t,e.beginPath();for(let t=0;t<n.length;t+=2)e.lineTo(n[t],n[t+1]);e.closePath(),e.fill()};s(`#f3e8cf`,0,0,t,0,i,a,r,a),s(`#d9c49c`,0,0,r,a,r,o,0,n),s(`#cdb78e`,t,0,i,a,i,o,t,n),s(`#e6d3ab`,r,a,i,a,i,o,r,o);{let a=e.createLinearGradient(0,o,0,n);a.addColorStop(0,`#b89a6e`),a.addColorStop(1,`#8d7652`),s(a,0,n,r,o,i,o,t,n)}e.strokeStyle=`rgba(255,240,210,.28)`,e.lineWidth=n*.006;for(let a=1;a<6;a++)e.beginPath(),e.moveTo(t*a/6,n),e.lineTo(r+(i-r)*a/6,o),e.stroke();for(let e of[.22,.5,.78]){let r=t*(.5+(e-.5)*.68);s(`#fffdf2`,t*e-t*.045,n*.015,t*e+t*.045,n*.015,r+t*.02,a*.9,r-t*.02,a*.9)}e.fillStyle=`#9a6b40`,e.fillRect(t*.27,a,t*.46,o-a),e.fillStyle=`#82572f`;for(let n=0;n<12;n++)e.fillRect(t*(.27+n*.0383),a,t*.006,o-a);e.fillStyle=`#1b2a38`,e.fillRect(t*.31,n*.235,t*.38,n*.155),Q(e,t*.64,n*.318,n*.045),Z(e,`טורבו`,t*.46,n*.318,n*.12,t*.24,X,{sk:.14}),e.fillStyle=`#f4ecdc`,e.fillRect(t*.31,n*.53,t*.38,n*.18),e.fillStyle=`#5b3d24`,e.fillRect(t*.295,n*.512,t*.41,n*.025),e.fillStyle=`#ffd66b`,e.fillRect(t*.32,n*.675,t*.36,n*.012),e.fillStyle=`#20303d`,e.fillRect(t*.43,n*.455,t*.075,n*.055),s(`#2c5f80`,t*.03,n*.9,t*.03,n*.7,r,n*.6,r,n*.73),s(`#356f94`,t*.03,n*.78,r,n*.65,r+t*.04,n*.67,t*.09,n*.84);for(let[r,i,a]of[[.235,.7,1],[.765,.7,1],[.9,.86,1.5]]){e.fillStyle=`#e9e2d2`,e.fillRect(t*r-t*.02*a,n*i-n*.07*a,t*.04*a,n*.07*a);for(let o=0;o<7;o++)e.fillStyle=o%2?`#4f8a3c`:`#3b7030`,e.beginPath(),e.ellipse(t*r+(o-3)*t*.009*a,n*i-n*(.13+o%3*.02)*a,t*.011*a,n*.07*a,(o-3)*.22,0,7),e.fill()}s(`rgba(255,255,255,.13)`,t*.06,n,t*.3,0,t*.4,0,t*.16,n),s(`rgba(255,255,255,.10)`,t*.6,n,t*.84,0,t*.89,0,t*.65,n),e.fillStyle=`#1d2a35`;for(let r of[0,.486,.972])e.fillRect(t*r,0,t*.028,n);e.fillStyle=X;for(let r of[.455,.53])e.fillRect(t*r,n*.42,t*.014,n*.26)},Jt=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPos;   // מרכז (עולם), רדיוס (מ'); 0 — כבוי
attribute vec3 iCol;
attribute vec2 iDir;   // הכיוון שממנו רואים את האור (רמזור); 0 — לכל הכיוונים
uniform vec4 uView;    // חצי גובה המסך (פיקסלים), camera.far, צפיפות הערפל, אובך (0..1)
uniform float uGain;
varying vec2 vQ; varying vec3 vC; varying float vHaze;
void main() {
	vQ = position.xy; vC = vec3( 0.0 ); vHaze = uView.w;
	gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
	if ( iPos.w > 0.0 ) {
		vec3 toCam = cameraPosition - iPos.xyz;
		float d = length( toCam );
		vec4 mv = viewMatrix * vec4( iPos.xyz, 1.0 );
		float R = iPos.w * ( 1.0 + 0.8 * uView.w );
		float a = smoothstep( 2.0, 9.0, d ) * ( 1.0 - smoothstep( uView.y * 0.6, uView.y * 0.96, d ) );
		if ( dot( iDir, iDir ) > 0.0 ) a *= smoothstep( 0.05, 0.6, dot( normalize( toCam.xz ), iDir ) );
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
`,Yt=`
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
`,Xt={1:[1,.66,.3],2:[1,.82,.58],3:[.82,.9,1]},Zt={red:[1,.16,.1],yellow:[1,.66,.1],green:[.12,.95,.52]},Qt={red:.36,yellow:0,green:-.36};function $t(e,t){let r=e.length,i=r+t.length,a=new Float32Array(i*4),s=new Float32Array(i*3),l=new Float32Array(i*2),f=new Float32Array(r);e.forEach((e,t)=>{f[t]=e.noHalo?0:e.sel===3?Math.min(5.5,2+e.h*.11):e.h>7?3.4:e.r<11?1.15:1.9,a.set([e.x,e.y-.05,e.z,f[t]],t*4),s.set(Xt[e.sel]||Xt[2],t*3)}),t.forEach((e,t)=>{a.set([e.x,e.y,e.z,0],(r+t)*4),l.set([e.dx,e.dz],(r+t)*2)});let p=e=>e>=r||f[e]>0,m=new Float32Array(i*4),g=new Float32Array(i*3),v=new Float32Array(i*2),y=new Int32Array(i).fill(-1),b=new c;b.setAttribute(`position`,new n(new Float32Array([-1.7321,-1,0,1.7321,-1,0,0,2,0]),3));let S=new _(m,4),C=new _(g,3),w=new _(v,2);b.setAttribute(`iPos`,S),b.setAttribute(`iCol`,C),b.setAttribute(`iDir`,w),b.instanceCount=0,b.boundingSphere=new o(new d,1e9);let T={uView:{value:new h(270,1e3,0,0)},uGain:{value:0}},E=new ne({name:`city-halos`,uniforms:T,vertexShader:Jt,fragmentShader:Yt,transparent:!0,depthWrite:!1,fog:!1,toneMapped:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:203,blendSrcAlpha:200,blendDstAlpha:201}),D=new x(b,E);D.name=`city-halos`,D.frustumCulled=!1,D.castShadow=D.receiveShadow=!1,D.userData.shadow=!1,D.renderOrder=40,D.visible=!1;let O=new u;D.onBeforeRender=(e,t,n,r,i)=>{let a=T.uView.value,o=t.fog&&t.fog.density||0,s=e.getRenderTarget();a.set((s?s.height:e.getDrawingBufferSize(O).y)/2,n.far,o,Math.min(1,Math.max(0,(o-4e-4)/.0016))),i.blendDst=s?201:203,i.uniformsNeedUpdate=!0};let ee=(e,t,n)=>{e.addUpdateRange(t*e.itemSize,n*e.itemSize),e.needsUpdate=!0};function te(e,t){for(let n=0;n<4;n++)m[t*4+n]=a[e*4+n];for(let n=0;n<3;n++)g[t*3+n]=s[e*3+n];v[t*2]=l[e*2],v[t*2+1]=l[e*2+1]}function k(e){y[e]<0||(te(e,y[e]),ee(S,y[e],1),ee(C,y[e],1))}let A=1e9,j=1e9,re=0;function ie(e,t){let n=T.uView.value.y+60;if(Math.abs(e-A)+Math.abs(t-j)<60&&Math.abs(n-re)<120)return;A=e,j=t,re=n;let r=0;for(let o=0;o<i;o++){let i=a[o*4]-e,s=a[o*4+2]-t;p(o)&&i*i+s*s<n*n?(te(o,r),y[o]=r++):y[o]=-1}b.instanceCount=r;for(let e of[S,C,w])e.clearUpdateRanges(),ee(e,0,Math.max(1,r))}return{mesh:D,setLamp(e,t){a[e*4+3]=t?f[e]:0,k(e)},setSignal(e,n){let i=Zt[n],o=r+e;a[o*4+3]=i?1.2:0,i&&(a[o*4+1]=t[e].y+Qt[n],s.set(i,o*3)),k(o)},frame(e,t){D.visible=e>.03,D.visible&&(T.uGain.value=Math.min(1,e*1.15),t&&ie(t.x,t.z))}}}var $=50,en=3e4,tn=4e4;function nn(){let e=null,n=new t;n.name=`city-fallback`;let r=[],i=new Map,a={nodes:[],edges:[]},o=t=>{t.id===`render`&&e.api(`render`).add(n)};function s(e){let t=Math.floor(e.minX/$),n=Math.floor(e.maxX/$),r=Math.floor(e.minZ/$),a=Math.floor(e.maxZ/$);for(let o=t;o<=n;o++)for(let t=r;t<=a;t++){let n=o*1e5+t;i.has(n)||i.set(n,[]),i.get(n).push(e)}}function c(e){let t=1100,n=[],r=[],i=(e,t)=>`g${e}_${t}`;for(let e=0;e<=15;e++)for(let a=0;a<=15;a++)n.push({id:i(e,a),x:t+e*120,z:t+a*120,kind:`junction`,signal:!1}),e<15&&r.push({id:`e${e}_${a}h`,a:i(e,a),b:i(e+1,a),cls:`street`,pts:[[t+e*120,t+a*120],[t+(e+1)*120,t+a*120]],lanesF:1,lanesB:1}),a<15&&r.push({id:`e${e}_${a}v`,a:i(e,a),b:i(e,a+1),cls:`street`,pts:[[t+e*120,t+a*120],[t+e*120,t+(a+1)*120]],lanesF:1,lanesB:1});a={nodes:n,edges:r,classes:{street:{width:14,lanes:2,speed:50}}};let o=[];for(let n=0;n<15;n++)for(let r=0;r<15;r++){let i=t+n*120+14,a=t+r*120+14,s=Math.hypot(i-2e3,a-2e3),c=s<400?60:s<800?25:10;for(let t=0;t<2;t++)for(let s=0;s<2;s++){if(e.chance(.15))continue;let l=i+t*46+3,u=a+s*46+3;o.push({id:`fb${n}_${r}_${t}${s}`,minX:l,maxX:l+40,minZ:u,maxZ:u+40,h:e.range(.4,1.2)*c+6})}}return o}function l(e){let t=[];for(let n of e.buildings||[]){if(!n.poly||n.poly.length<3)continue;let e=1/0,r=-1/0,i=1/0,a=-1/0;for(let[t,o]of n.poly)t<e&&(e=t),t>r&&(r=t),o<i&&(i=o),o>a&&(a=o);if(t.push({id:n.id,minX:e,maxX:r,minZ:i,maxZ:a,h:n.h||8}),t.length>=en)break}return t}function u(){let e=new y,t=new m(1,1,1).translate(0,.5,0),i=new A({color:14209732}),o=new v(t,i,Math.max(1,r.length));r.forEach((t,n)=>{e.makeScale(t.maxX-t.minX,t.h,t.maxZ-t.minZ).setPosition((t.minX+t.maxX)/2,0,(t.minZ+t.maxZ)/2),o.setMatrixAt(n,e)}),o.count=r.length,n.add(o);let s=[],c=a.classes||{};for(let e of a.edges){let t=c[e.cls]&&c[e.cls].width||10,n=e.pts||[];for(let e=0;e+1<n.length&&s.length<tn;e++)s.push([n[e][0],n[e][1],n[e+1][0],n[e+1][1],t])}let l=new b(1,1).rotateX(-Math.PI/2),u=new A({color:3816770}),f=new v(l,u,Math.max(1,s.length)),p=new j,h=new d(0,1,0),g=new d,_=new d;s.forEach(([t,n,r,i,a],o)=>{let s=Math.hypot(r-t,i-n);p.setFromAxisAngle(h,Math.atan2(r-t,i-n)),e.compose(_.set((t+r)/2,.08,(n+i)/2),p,g.set(a,1,s+a*.5)),f.setMatrixAt(o,e)}),f.count=s.length,n.add(f)}function f(e,t,n,r,i,a){let o=i-n,s=a-r,c=o*o+s*s||1e-9,l=Math.max(0,Math.min(1,((e-n)*o+(t-r)*s)/c)),u=n+o*l,d=r+s*l;return{d:Math.hypot(e-u,t-d),x:u,z:d,heading:Math.atan2(o,-s)}}let p={roadGraph:()=>a,nearestRoad(e,t,n=200){let r=null;for(let i of a.edges){let a=i.pts||[];for(let o=0;o+1<a.length;o++){let s=f(e,t,a[o][0],a[o][1],a[o+1][0],a[o+1][1]);s.d<=n&&(!r||s.d<r.dist)&&(r={edgeId:i.id,x:s.x,z:s.z,dist:s.d,heading:s.heading})}}return r},route:(e,t)=>[[e.x,e.z],[t.x,t.z]],collidersNear(e,t,n=10){let r=[],a=new Set,o=Math.floor((e-n)/$),s=Math.floor((e+n)/$),c=Math.floor((t-n)/$),l=Math.floor((t+n)/$);for(let e=o;e<=s;e++)for(let t=c;t<=l;t++){let n=i.get(e*1e5+t);if(n)for(let e of n)a.has(e)||(a.add(e),r.push(e))}return r},buildingCount:()=>r.length,onRoad(e,t){let n=p.nearestRoad(e,t,20);if(!n)return!1;let r=a.edges.find(e=>e.id===n.edgeId),i=a.classes&&r&&a.classes[r.cls]&&a.classes[r.cls].width||10;return n.dist<=i/2},routeLength(e){let t=0;for(let n=1;n<(e||[]).length;n++)t+=Math.hypot(e[n][0]-e[n-1][0],e[n][1]-e[n-1][1]);return t},raycast:()=>null,heightOnRoad:()=>null,signals:()=>(a.nodes||[]).filter(e=>e.signal).map(e=>({nodeId:e.id,x:e.x,z:e.z})),breakProp:()=>!1,signalState:()=>`green`,setCheap:()=>({noise:!1,env:!1,interior:!1,lamps:!1}),cheap:()=>({noise:!1,env:!1,interior:!1,lamps:!1}),setPrepass:()=>!1,prepass:()=>({mode:`off`,active:!1}),rockslide:()=>null};return{id:`city`,needs:[`world`],async init(t){e=t;let i=e.api(`world`).data(),d=!!(i&&i.roads&&Array.isArray(i.roads.edges)&&i.roads.edges.length),f=!!(i&&Array.isArray(i.buildings)&&i.buildings.length),p;d||f?(d&&(a=i.roads),p=f?l(i):[]):p=c(e.rng(`layout`));for(let e of p)r.push(e),s(e);u(),e.api(`render`).add(n),e.on(`core:system-fallback`,o)},update(){},save:()=>({}),load(){},snapshot:()=>({buildings:r.length,edges:a.edges.length}),dispose(){e&&e.api(`render`).remove(n),n.traverse(e=>{e.geometry&&e.geometry.dispose()})},api:p}}var rn={rocks:{x:3409,z:667.5,dir:Math.PI,len:8.5,wid:22,n:26,seed:7},ramp:{x:3428,z:668.5,dir:Math.PI+.06,len:10,rise:2.1,wid:5}};function an(e,n=rn){let r=new t;r.name=`city-rockslide`,r.visible=!1,e.root.add(r);let i=[],o=[],s=(e,t,n,r)=>{i.push(...e,...t,...n);for(let e=0;e<3;e++)o.push(r[0],r[1],r[2])},c=(e,t,n,r,i)=>{s(e,t,n,i),s(e,n,r,i)},l=n.rocks.seed>>>0,u=()=>(l=l*1664525+1013904223>>>0,l/4294967296),d=new a(1,1).attributes.position,f=[],p=[];{let e=new Map;for(let t=0;t<d.count;t++){let n=[d.getX(t),d.getY(t),d.getZ(t)],r=n.map(e=>Math.round(e*1e3)).join();e.has(r)||(e.set(r,f.length),f.push(n)),p.push(e.get(r))}}let m=(e,t,n,r,i,a)=>{let o=u()*6.283,c=(u()-.5)*.7,l=Math.cos(o),d=Math.sin(o),m=Math.cos(c),h=Math.sin(c),g=[0,1].map(()=>{let e=u()*6.283,t=u()*.9;return[Math.cos(e)*Math.cos(t),Math.sin(t),Math.sin(e)*Math.cos(t),.62+u()*.2]}),_=f.map(o=>{let s=.86+u()*.24,[c,f,p]=[o[0]*s,o[1]*s,o[2]*s];for(let e of g){let t=c*e[0]+f*e[1]+p*e[2]-e[3];t>0&&(c-=e[0]*t,f-=e[1]*t,p-=e[2]*t)}c*=r,f*=i,p*=a;let _=f*m-c*h,v=c*m+f*h;return[e+v*l-p*d,t+_,n+v*d+p*l]}),v=.2+u()*.12,y=.03+u()*.05;for(let e=0;e<p.length;e+=3){let n=_[p[e]],r=_[p[e+1]],a=_[p[e+2]],o=v*(.86+((n[1]+r[1]+a[1])/3-t)/i*.3+u()*.2);s(n,r,a,[o+y,o+y*.55,o-.02])}},h=n.rocks,_=Math.cos(h.dir),v=Math.sin(h.dir),y=-v,b=_;for(let t=0;t<h.n;t++){let t=(u()-.5)*h.len,n=(u()-.5)*h.wid,r=h.x+_*t+y*n,i=h.z+v*t+b*n,a=Math.abs(n)/(h.wid/2),o=(.9+u()*1.4)*(1.15-.45*a),s=e.H(r,i),c=o*(.75+u()*.4);m(r,s+c*.28,i,o*(.8+u()*.25),c*.5,o*(.7+u()*.3))}for(let t=0;t<26;t++){let t=(u()-.5)*(h.len+5),n=(u()-.5)*h.wid,r=h.x+_*t+y*n,i=h.z+v*t+b*n,a=.16+u()*.28;m(r,e.H(r,i)+a*.3,i,a,a*.7,a*.9)}let S=n.ramp,C=Math.cos(S.dir),w=Math.sin(S.dir),E=-w,D=C,O=S.wid/2,te=e.H(S.x,S.z),k=S.x+C*S.len,A=S.z+w*S.len,j=e.H(k,A),ne=te+.02,re=j+S.rise,ie=[S.x+E*O,ne,S.z+D*O],ae=[S.x-E*O,ne,S.z-D*O],M=[k-E*O,re,A-D*O],N=[k+E*O,re,A+D*O],oe=[M[0],j-.3,M[2]],se=[N[0],j-.3,N[2]],ce=[.27,.185,.11],le=(e,t)=>[0,1,2].map(n=>(ie[n]*(1-t)+ae[n]*t)*(1-e)+(N[n]*(1-t)+M[n]*t)*e);for(let e=0;e<16;e++)for(let t=0;t<10;t++){let n=(t+.5)/10,r=Math.min(Math.abs(n-.35),Math.abs(n-.65))<.06?.72:1,i=le(e/16,t/10),a=le((e+1)/16,t/10),o=le((e+1)/16,(t+1)/10),c=le(e/16,(t+1)/10);for(let e of[[i,a,o],[i,o,c]]){let t=r*(.86+u()*.28);s(...e,[.38*t,.265*t,.16*t])}}s(ie,se,N,ce),s(ae,M,oe,ce),c(N,se,oe,M,ce);let P=new g;P.setAttribute(`position`,new T(i,3)),P.setAttribute(`color`,new T(o,3)),P.computeVertexNormals(),P.computeBoundingSphere();let ue=new ee({vertexColors:!0,roughness:.95,metalness:0,flatShading:!0});ue.name=`city-rockslide`;let F=new x(P,ue);F.name=`city-rockslide-mesh`,F.matrixAutoUpdate=!1,F.castShadow=!0,F.receiveShadow=!0,F.userData.tcShadowSet=!0,F.userData.shadowMaxDist=150,r.add(F);let de=[],fe=e.H(h.x,h.z),pe=fe+1.3;for(let e=0;e<3;e++){let t=-h.wid/2+e*h.wid/3,n=t+h.wid/3,r=[[-h.len*.42,t],[h.len*.42,t],[h.len*.42,n],[-h.len*.42,n]].map(([e,t])=>[h.x+_*e+y*t,h.z+v*e+b*t]),i=r.map(e=>e[0]),a=r.map(e=>e[1]),o={id:`rockslide-`+e,kind:`rocks`,rail:!0,minX:Math.min(...i),maxX:Math.max(...i),minZ:Math.min(...a),maxZ:Math.max(...a),y0:fe-1.5,y1:pe,h:pe-(fe-1.5)};de.push(o)}let me={ax:S.x,az:S.z,bx:k,bz:A,ya:ne,yb:re,w:O,ext:!1,ramp:!0},he={ax:k+C*.05,az:A+w*.05,bx:k+C*6,bz:A+w*6,ya:j-1,yb:e.H(k+C*6,A+w*6)-1,w:O+1,ext:!0,ramp:!0},I=!1;function ge(t){if(t=!!t,t===I)return I;I=t,r.visible=I;for(let t of de)(I?e.addBox:e.removeBox)(t);return(I?e.addDeck:e.removeDeck)(me),(I?e.addDeck:e.removeDeck)(he),I}return{group:r,set:ge,on:()=>I,snapshot:()=>({on:I,at:{x:h.x,z:h.z,r:h.wid/2+3},rocks:h.n,tris:i.length/9,ramp:{x:S.x,z:S.z,endX:Math.round(k*10)/10,endZ:Math.round(A*10)/10,rise:S.rise}})}}export{$e as A,ct as C,Ze as D,G as E,F,tt as M,Ae as N,Qe as O,ue as P,mt as S,Ve as T,Wt as _,Gt as a,Et as b,Kt as c,zt as d,Ht as f,Vt as g,Z as h,$t as i,nt as j,rt as k,Bt as l,Ut as m,an as n,Rt as o,Pt as p,nn as r,Nt as s,rn as t,qt as u,Ot as v,ht as w,St as x,Dt as y};