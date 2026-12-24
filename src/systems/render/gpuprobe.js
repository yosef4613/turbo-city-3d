// ציור ואווירה — בדיקת GPU לפי רכיבים (‏?gpuprobe, r6-gpu): בכל נקודת צילום כבדה — מדידה של זמן ה-GPU לפריים
// (EXT_disjoint_timer_query_webgl2 — כמו ב-?diag; אין — זמן הפריים בשעון הקיר), פעם עם הכול ופעם בלי כל רכיב בתורו:
// העיבוד שאחרי (post), מאגר HalfFloat הישן, מעבר הצל, הצל כולו (גם הדגימה), השמיים, המים, הצמחייה, השטח, הכבישים והבסיסים (city), החזיתות,
// הרכבים והדמויות, סדר הציור הישן (?ro=0), מתגי city (המעבר המקדים של הקירות, רעש, זכוכית, חדרים, פנסים), ורזולוציה 70% / 50%. ההפרש מהבסיס = מה שהרכיב עולה ב-GPU האמיתי.
// הרשתות מוסתרות רק לזמן הציור של הפריים (ומוחזרות מיד אחריו) — המערכות האחרות לא מרגישות כלום.
// בסוף: דוח בעברית בשכבה על המסך (כפתור העתקה), ב-localStorage (‏tc3d.gpuprobe.last) וב-snapshot().gpuProbe.
// ‏&probesec=N — שניות מדידה לכל גרסה (ברירת מחדל 1.5) · ‏&probenight — גם בלילה · ‏&probespots=s3,s8 — רק אלה.
// ‏&probepasses — רק זמן הכרטיס של כל מעבר לחוד (צל לכל שכבה, השתקפות, הסצנה, כל שלב של העיבוד), בפריים אחד: כ-15 שנ' לנקודה.
// ‏&probescene — הסצנה עצמה (tc-scene) לפי קבוצות ציור: חזיתות, קרקע, צמחייה, רכבים… שאילתה לכל רצף, לא מקוננות. שלוש פעמים:
//   כרגיל · רק קודקודים (חיתוך לפיקסל אחד: כל הגאומטריה, בלי פיקסלים) · בלי MSAA. ההפרש בין השתיים הראשונות = מחיר הפיקסלים.
// ‏ופעם רביעית אחרי עבודת מילוי: הכרטיס עסוק בה בזמן שהמעבד מכין את הפריים, ולכן שום שאילתה לא סופרת המתנה למעבד. קבוצה
//   שיורדת שם לכמעט אפס — הייתה המתנה, לא ציור. ולכל גרסה: זמן המעבד בשלושת חלקי הפריים. ‏&probefill=N — כמה מילוי (12).
// ‏וגם: אותו דבר כשמפות הצל לא מצוירות בפריים אבל נדגמות (‏scenes). ‏&probevars=scene,scenes — רק הגרסאות האלה, בלי לבנות את הצינור
//   מחדש (פחות זיכרון). מתגי צל לטעינה שלמה: ‏?shoff=1 · ‏?shsize=1024 · ‏?shone=1 (שכבה אחת) · ‏?shd16=1 (עומק 16 ביט).
// הדוח נשמר אחרי כל נקודה. מעט זיכרון — נקודה אחת בכל הרצה (‏&probespots=s4).
// לא יחד עם ?diag (שתי מדידות TIME_ELAPSED באותו זמן — שגיאת GL).

import * as THREE from 'three';

// נקודות הצילום הכבדות (tests/shots/shots.json): מקום ומבט יחסית ל-POI, השעה ביום ובלילה
export const PROBE_SPOTS = [
  { id: 's3', name: 'סמטה בעיר העתיקה', from: ['old_town_market', -35, 1.7, 123], to: ['old_town_market', 20, 5, 96], fov: 62, day: 11, night: 22 },
  { id: 's8', name: 'שדרות העצמאות', from: ['city_square', 50, 1.7, 118], to: ['city_square', 32, 40, -300], fov: 65, day: 12, night: 22 },
  { id: 's4', name: 'הגבעות', from: ['hills_lookout', -25, 30, 20], to: ['city_square', 0, 30, 0], fov: 36, day: 16, night: 23 },
  { id: 's2', name: 'הטיילת והחוף', from: ['promenade', -6, 3, 70], to: ['promenade', -70, 2, -260], fov: 60, day: 18.4, night: 21.5 },
];

// הגרסאות: id, שם, ומה לכבות. hide — רשתות שמוסתרות (לפי קבוצה עליונה / שם הרשת / שם החומר)
export const PROBE_VARIANTS = [
  { id: 'base', name: 'הכול' },
  { id: 'ro0', name: 'סדר הציור הישן (?ro=0)', sort: false },
  { id: 'nopost', name: 'בלי עיבוד אחרי (post)', post: false },
  { id: 'composer', name: 'עם postfx (EffectComposer, R11G11B10) במקום ציור ישיר', composer: true },
  { id: 'rt16', name: 'עם postfx במאגר RGBA16F (הישן)', composer: true, rt16: true },
  { id: 'pcf5', name: 'דגימת הצל הישנה (5 דגימות + טריגו)', pcf5: true },
  { id: 'noshpass', name: 'בלי מעבר הצל (המפה לא מצוירת)', shadowPass: false },
  { id: 'noshadow', name: 'בלי צל בכלל (גם הדגימה)', shadows: false },
  { id: 'nosky', name: 'בלי שמיים', hide: (t, n, m, o, h) => o === h.sky },
  { id: 'skyfull', name: 'שמיים מלאים (במקום הקובייה האפויה)', skyFull: true },
  { id: 'nowater', name: 'בלי מים', hide: (t, n, m, o, h) => o === h.water || /^render:water/.test(t) || /world-(sea|river|lake)/.test(n) },
  { id: 'noveg', name: 'בלי צמחייה', hide: (t, n, m) => /^world/.test(t) && /veg|tree|shrub|reed|grass/i.test(n + ' ' + m) },
  { id: 'noterrain', name: 'בלי השטח (קרקע)', hide: (t, n, m) => /^world/.test(t) && /terrain|world-ground/i.test(n + ' ' + m) },
  { id: 'nocityflat', name: 'בלי כבישים ובסיסים (city)', hide: (t, n, m) => /^city/.test(t) && /city-(ground|base|marks)/i.test(n + ' ' + m) },
  { id: 'nofacade', name: 'בלי חזיתות (city-facade)', hide: (t, n, m) => /city-facade/.test(m) },
  { id: 'nocars', name: 'בלי רכבים ודמויות', hide: (t) => /^(veh|car|vehicle|traffic|player|yosef|npc|police)/i.test(t) },
  // מתגי city (r4-perf45): המעבר המקדים של הקירות (דלוק ב-low), ומתגי "זול" בשיידרים — כל אחד לחוד
  { id: 'cityprez0', name: 'city: בלי מעבר העומק המקדים של הקירות', city: { prepass: false } },
  { id: 'citynoise', name: 'city: עם רעש הטיח/האספלט (כבוי ב-low)', city: { cheap: { noise: false } } },
  { id: 'cityenv', name: 'city: בלי השתקפות הזכוכית (env)', city: { cheap: { env: true } } },
  { id: 'cityint', name: 'city: בלי חדרים בחלונות (interior)', city: { cheap: { interior: true } } },
  { id: 'citylamps', name: 'city: בלי אור הפנסים על הקירות', city: { cheap: { lamps: true } } },
  { id: 'res70', name: 'רזולוציה 70%', scale: 0.7 },
  { id: 'res50', name: 'רזולוציה 50%', scale: 0.5 },
  // r4-fast2x (medium/high, ‏?rq=high): צינור הציור החדש מול הישן, ומה כל חלק עולה
  { id: 'oldpost', name: 'הצינור הישן (postprocessing, RGBA16F), בכל רזולוציית המסך', pipe: { old: true }, hq: true },
  { id: 'msaa2', name: 'החלקת קצוות ×2 (במקום ×4)', pipe: { msaa: 2 }, hq: true },
  { id: 'msaa0', name: 'בלי החלקת קצוות (MSAA)', pipe: { msaa: 0 }, hq: true },
  { id: 'inner100', name: 'הסצנה ברזולוציה מלאה (בלי הגדלה)', pipe: { inner: 1 }, hq: true },
  { id: 'inner50', name: 'הסצנה ב-50% והגדלה', pipe: { inner: 0.5 }, hq: true },
  { id: 'noocc', name: 'city: בלי הסתרת אריחים (occl)', city: { occl: false }, hq: true },
  // r4-fast2x: כל מעבר לחוד — שאילתה נפרדת לכל יעד ציור, ממוצע לפריים (שכבות הצל הרחוקות לא מצוירות בכל פריים)
  { id: 'passes', name: 'לפי מעבר', passes: true },
  { id: 'shcolor', name: 'לפי מעבר, כשהצל כותב גם צבע (כמו עד 2.1)', passes: true, shColor: true },
  { id: 'scene', name: 'הסצנה לפי קבוצות', passes: true, groups: true, only: 'probescene' },
  { id: 'scenev', name: 'הסצנה לפי קבוצות, רק קודקודים', passes: true, groups: true, verts: true, only: 'probescene' },
  { id: 'scenef', name: 'הסצנה לפי קבוצות, אחרי מילוי (בלי המתנות למעבד)', passes: true, groups: true, fill: true, only: 'probescene' },
  { id: 'scenes', name: 'הסצנה לפי קבוצות, מפות הצל קפואות (נדגמות, לא מצוירות)', passes: true, groups: true, shadowPass: false, only: 'probescene' },
  { id: 'scene0', name: 'הסצנה לפי קבוצות, בלי MSAA', passes: true, groups: true, pipe: { msaa: 0 }, only: 'probescene' },
  { id: 'base2', name: 'הכול שוב (יציבות המדידה)' },
];

const KEY = 'tc3d.gpuprobe.last';
const med = (a) => { if (!a.length) return -1; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const f1 = (v) => (v >= 0 ? v.toFixed(1) : '—');

// hooks: setOverride(pose|null), setTime(h)/getTime(), setSort(on), setPost(on), setShadowPass(on), setShadows(on),
//        setScale(k), meta() → {gpu, canvas, quality, pr}, sky(), water()
export function createGpuProbe({ ctx, renderer, scene, hooks }) {
  const params = ctx.params;
  const hq = !!(hooks.setPipe && hooks.meta().quality !== 'low');
  // ב-low — בלי הגרסאות של הצינור של high; ב-high — בלי ההשוואות שקיימות רק ב-low
  const isBase = (v) => v.id === 'base' || v.id === 'base2';
  const pick = (params.get('probevars') || '').split(',').filter(Boolean);
  const VARS = PROBE_VARIANTS.filter((v) => pick.length ? pick.includes(v.id) || isBase(v) : (v.only && !params.has(v.only) ? false : params.has('probescene') ? v.only || isBase(v) : params.has('probepasses') ? v.passes || isBase(v) : hq ? !v.composer && !v.skyFull && !v.pcf5 : !v.hq));
  const SEC = Math.max(0.05, Number(params.get('probesec')) || 1.5);
  const SETTLE = Math.max(0.05, Number(params.get('probesettle')) || Math.min(1, SEC));
  const START = Number(params.get('probestart')) || (ctx.test ? 0.2 : 6);
  // אחרי מעבר לנקודה — האריחים והצמחייה נטענים, והשיידרים מתקמפלים: מחכים לפני הבסיס
  const WARM = Number(params.get('probewarm')) || (ctx.test ? 0.5 : 4);
  const want = (params.get('probespots') || '').split(',').filter(Boolean);
  const spots = PROBE_SPOTS.filter((s) => !want.length || want.includes(s.id));
  const runs = [];
  for (const s of spots) {
    runs.push({ spot: s, tod: s.day, when: 'יום' });
    if (params.has('probenight')) runs.push({ spot: s, tod: s.night, when: 'לילה' });
  }
  const gl = renderer.getContext();
  let ext = null;
  try { ext = params.has('diag') ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch { ext = null; }
  const pool = [], pending = [];
  let active = null; // השאילתה הפתוחה
  let clock = 0, lastWall = 0;
  let state = 'wait', ri = 0, vi = 0, phaseT = 0;
  let cur = null; // {run, variant, gpu: [], wall: []}
  const results = []; // {spot, when, tod, rows: [{id, name, gpu, wall, n}]}
  let hidden = [];
  let hideList = null, hideAge = 0;
  let overlay = null, done = false, report = '';
  let origTime = null;

  function status(text) {
    if (!ctx.el || !ctx.el.game) return;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'tc-gpuprobe';
      overlay.style.cssText = 'position:absolute;top:12px;left:50%;transform:translateX(-50%);max-width:min(92vw,760px);max-height:86vh;overflow:auto;'
        + 'padding:12px 16px;border-radius:12px;background:rgba(10,20,29,0.86);color:#f3f7fa;font:14px/1.5 var(--tc-font, system-ui, sans-serif);direction:rtl;z-index:6;white-space:pre-wrap;pointer-events:auto';
      ctx.el.game.appendChild(overlay);
    }
    overlay.textContent = text;
  }

  function poseOf(spot) {
    const W = ctx.api('world');
    const P = (a) => {
      const p = W && W.poi && W.poi(a[0]);
      if (!p) return null;
      const x = p.x + a[1], z = p.z + a[3];
      return { x, y: ((W.heightAt && W.heightAt(x, z)) || 0) + a[2], z };
    };
    const a = P(spot.from), b = P(spot.to);
    if (!a || !b) return null;
    return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: spot.fov };
  }

  function applyVariant(v, on) {
    if (v.sort === false) hooks.setSort(!on);
    if (v.post === false) hooks.setPost(!on);
    if (v.shadowPass === false) hooks.setShadowPass(!on);
    if (v.shadows === false) hooks.setShadows(!on);
    if (v.composer && hooks.setComposer) hooks.setComposer(on);
    if (v.skyFull && hooks.setSkyFull) hooks.setSkyFull(on);
    if (v.rt16 && hooks.setRt16) hooks.setRt16(on);
    if (v.city) applyCity(v.city, on);
    if (v.pcf5 && hooks.setPcf5) hooks.setPcf5(on);
    if (v.shColor && hooks.setShColor) hooks.setShColor(on);
    if (v.scale) hooks.setScale(on ? v.scale : 1);
    if (v.pipe && hooks.setPipe) hooks.setPipe(on ? v.pipe : null);
    hideList = null;
  }

  // מתגי city — שומרים את המצב לפני, ומחזירים אותו בדיוק (גם setCheap של city "נזכר" שנקרא ידנית — זה רק באבחון)
  let citySaved = null;
  function applyCity(c, on) {
    const C = hooks.city && hooks.city();
    if (!C) return;
    try {
      if (on) {
        citySaved = { cheap: typeof C.cheap === 'function' ? C.cheap() : null, prepass: typeof C.prepass === 'function' ? C.prepass() : null };
        if (c.prepass != null && typeof C.setPrepass === 'function') C.setPrepass(c.prepass);
        if (c.cheap && typeof C.setCheap === 'function') C.setCheap(c.cheap);
        if (c.occl === false && C.setOccl) { C.setOccl(false); citySaved.occl = true; }
      } else if (citySaved) {
        if (citySaved.prepass != null && typeof C.setPrepass === 'function') C.setPrepass(citySaved.prepass);
        if (citySaved.cheap && typeof C.setCheap === 'function') C.setCheap(citySaved.cheap);
        if (citySaved.occl && C.setOccl) C.setOccl(true);
        citySaved = null;
      }
    } catch { /* city בגיבוי — בלי המתגים */ }
  }

  // הרשתות להסתרה בגרסה הנוכחית (מתעדכן כל 30 פריימים — רשתות חדשות נטענות בזמן)
  function collect(v) {
    const h = { sky: hooks.sky(), water: hooks.water() };
    const out = [];
    scene.traverse((o) => {
      if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
      let top = o;
      while (top.parent && !top.parent.isScene) top = top.parent;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (v.hide(top.name || '', o.name || '', (m && m.name) || '', o, h)) out.push(o);
    });
    return out;
  }

  // ---------- מדידת הזמן ----------
  function pollQueries() {
    while (pending.length) {
      const p = pending[0];
      let avail = false;
      try { avail = gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE); } catch { avail = true; }
      if (!avail) break;
      pending.shift();
      let disjoint = false;
      try { disjoint = !!gl.getParameter(ext.GPU_DISJOINT_EXT); } catch { /* */ }
      if (!disjoint && p.rec) {
        try { const ns = gl.getQueryParameter(p.q, gl.QUERY_RESULT); if (p.pass) { p.rec.passes[p.pass] = (p.rec.passes[p.pass] || 0) + ns / 1e6; } else p.rec.gpu.push(ns / 1e6); } catch { /* */ }
      }
      pool.push(p.q);
    }
  }

  // בתחילת הפריים (index.js): מתקדמים במצבים (המצלמה והשעה לנקודה, הגרסה)
  function begin(real) {
    if (done) return;
    const now = performance.now();
    const wall = lastWall ? (now - lastWall) / 1000 : real;
    lastWall = now;
    const manual = ctx.test && !params.has('run');
    const dt = manual ? real : Math.min(wall, 2.5);
    clock += dt;
    if (ext) pollQueries();
    step(dt, wall);
  }
  // passes: כל החלפה של יעד הציור סוגרת שאילתה ופותחת חדשה, בשם של היעד
  let target = null;
  const setRT = renderer.setRenderTarget;
  function start(pass) {
    const q = pool.pop() || gl.createQuery();
    try { gl.beginQuery(ext.TIME_ELAPSED_EXT, q); active = { q, pass, rec: state === 'measure' ? cur : null }; } catch { pool.push(q); }
  }
  function stop() {
    if (!active) return;
    try { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(active); } catch { /* */ }
    active = null;
  }
  // probescene: החלפה של קבוצת ציור בתוך הסצנה סוגרת שאילתה ופותחת חדשה. הסדר של opaqueSort שומר כל קבוצה ברצף
  const drawBuf = renderer.renderBufferDirect, blit = gl.blitFramebuffer, groupOf = new WeakMap();
  let inScene = false, box = null, visits = 0, tOpen = 0, tRT = 0, tFirst = 0;
  function groupName(o, m) {
    const e = groupOf.get(o); if (e && e.m === m) return e.n;
    let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
    const t = top.name || '', mn = (m.name || o.name || m.type).replace(/[-_ ]?\d+/g, '');
    const n = /^(city|world)/.test(t) ? `${/sheet/.test(o.name) ? 'רחוקים ' : ''}${mn}` : t.replace(/[-_ ]?\d+/g, '') || o.name.replace(/[-_ ]?\d+/g, '') || mn;
    groupOf.set(o, { m, n }); return n;
  }
  function groups(on, verts) {
    if (!on) { renderer.renderBufferDirect = drawBuf; gl.blitFramebuffer = blit; if (box) { box.scissorTest = false; box.scissor.set(0, 0, box.width, box.height); box = null; } return; }
    renderer.renderBufferDirect = function (cam, sc, geo, m, o, grp) {
      if (inScene && !tFirst) tFirst = performance.now();
      if (active && inScene) {
        const n = 'סצנה: ' + groupName(o, m);
        if (active.pass !== n) { stop(); start(n); }
        if (state === 'measure' && cur) { // קריאות ומשולשים לקבוצה
          const c = cur.count[n] || (cur.count[n] = [0, 0]), all = geo.index ? geo.index.count : geo.attributes.position ? geo.attributes.position.count : 0;
          c[0]++; c[1] += (Math.min(all, grp ? grp.count : Infinity, geo.drawRange.count) / 3) * (o.isInstancedMesh ? o.count : 1);
        }
      }
      drawBuf.call(renderer, cam, sc, geo, m, o, grp);
    };
    gl.blitFramebuffer = function (...a) { if (active && inScene) { stop(); start('סצנה: איחוד הדגימות (MSAA)'); } blit.apply(gl, a); };
    if (verts) { const rt = hooks.sceneRT && hooks.sceneRT(); if (rt) { box = rt; rt.scissorTest = true; rt.scissor.set(0, 0, 1, 1); } }
  }
  // עבודת מילוי לכרטיס, לפני הפריים
  const FILL = 'מילוי (לא חלק מהפריים)', FILL_N = Number(params.get('probefill')) || 12;
  let fill = null;
  function filler() {
    if (!fill) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const m = new THREE.ShaderMaterial({ name: 'tc-probe-fill', depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
        fragmentShader: 'void main() { vec4 a = gl_FragCoord * 0.001; for ( int i = 0; i < 256; i ++ ) a = a * a.yzwx + 0.37; gl_FragColor = fract( a ); }' });
      const s = new THREE.Scene(), o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); s.matrixWorldAutoUpdate = false;
      fill = { s, c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt: new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }), g, m };
    }
    const was = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
    setRT.call(renderer, fill.rt); start(FILL);
    for (let i = 0; i < FILL_N; i++) renderer.render(fill.s, fill.c);
    stop(); setRT.call(renderer, was); renderer.autoClear = ac;
  }
  const passName = (rt) => (!rt ? 'קנבס' : `${(rt.texture && rt.texture.name) || rt.name || 'מאגר'} ${rt.width}×${rt.height}`);
  function split(on) {
    if (!on) { renderer.setRenderTarget = setRT; return; }
    target = renderer.getRenderTarget();
    renderer.setRenderTarget = function (rt, a, b) {
      setRT.call(renderer, rt, a, b);
      if (active && (rt || null) !== target) { stop(); target = rt || null; inScene = !!target && target.texture && target.texture.name === 'tc-scene'; if (inScene && !visits++) tRT = performance.now(); start(inScene && cur && cur.variant.groups ? (visits === 1 ? 'סצנה: הקמה, ניקוי ורשימת הציור' : 'סצנה: עד הציור הראשון') : passName(target)); }
    };
  }
  // מיד לפני פקודות הציור (מפת הסביבה, הצל, הסצנה, post): מסתירים רשתות ופותחים שאילתה
  function open() {
    if (done || !cur) return;
    const v = cur.variant;
    if (v.hide) {
      if (!hideList || ++hideAge > 30) { hideList = collect(v); hideAge = 0; }
      hidden.length = 0;
      for (const o of hideList) if (o.visible) { o.visible = false; hidden.push(o); }
    }
    if (ext && !active) {
      if (v.passes) split(true);
      if (v.fill) filler();
      visits = 0; tFirst = tRT = 0; tOpen = performance.now();
      if (v.groups) groups(true, v.verts);
      if (v.passes && state === 'measure') cur.frames++;
      start(v.passes ? 'לפני היעד הראשון (מעבד)' : '');
    }
  }
  // אחרי הציור: סוגרים את השאילתה ומחזירים את הרשתות
  function end() {
    stop();
    if (cur && state === 'measure' && cur.variant.passes && tRT) { const c = cur.cpu, t = performance.now(); c[0] += tRT - tOpen; c[1] += Math.max(0, tFirst - tRT); c[2] += tFirst ? t - tFirst : 0; }
    if (renderer.setRenderTarget !== setRT) split(false);
    if (renderer.renderBufferDirect !== drawBuf) groups(false);
    inScene = false;
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  }

  function step(dt, wall) {
    if (state === 'wait') {
      status(`בדיקת GPU (?gpuprobe): מתחילים בעוד ${Math.max(0, Math.ceil(START - clock))} שנ׳…`);
      if (clock < START) return;
      try { origTime = hooks.getTime(); } catch { origTime = null; }
      hooks.setScale(1); // רזולוציה מלאה לכל הבדיקה
      state = 'spot'; ri = 0;
    }
    if (state === 'spot') {
      if (ri >= runs.length) return finish();
      const r = runs[ri];
      const pose = poseOf(r.spot);
      if (!pose) { ri++; return; }
      hooks.setOverride(pose);
      hooks.setTime(r.tod);
      results.push({ spot: r.spot.id, name: r.spot.name, when: r.when, tod: r.tod, rows: [] });
      vi = 0; state = 'warm'; phaseT = 0;
      status(`בדיקת GPU: ${r.spot.name} (${r.when}) — טעינה וחימום…\nנקודה ${ri + 1}/${runs.length}`);
      return;
    }
    if (state === 'warm') { phaseT += dt; if (phaseT < WARM) return; state = 'variant'; }
    if (state === 'variant') {
      const v = VARS[vi];
      applyVariant(v, true);
      cur = { variant: v, gpu: [], wall: [], passes: {}, frames: 0, count: {}, cpu: [0, 0, 0] };
      phaseT = 0; state = 'settle';
      const r = runs[ri];
      status(`בדיקת GPU: ${r.spot.name} (${r.when}) — ${v.name}\nנקודה ${ri + 1}/${runs.length} · גרסה ${vi + 1}/${VARS.length}`);
      return;
    }
    phaseT += dt;
    if (state === 'settle') { if (phaseT >= SETTLE) { state = 'measure'; phaseT = 0; } return; }
    if (state === 'measure') {
      if (wall > 0 && wall < 2.5) cur.wall.push(wall * 1000);
      if (phaseT < SEC) return;
      state = 'drain'; phaseT = 0;
      return;
    }
    if (state === 'drain') {
      // תוצאות השאילתות מגיעות באיחור של כמה פריימים
      if (ext && pending.some((p) => p.rec === cur) && phaseT < 1) return;
      const v = cur.variant;
      results[results.length - 1].rows.push({ id: v.id, name: v.name, gpu: med(cur.gpu), wall: med(cur.wall), n: cur.gpu.length || cur.wall.length, passes: v.passes && cur.frames ? Object.entries(cur.passes).map(([k, t]) => [k, t / cur.frames, ...(cur.count[k] || []).map((n) => n / cur.frames)]).sort((a, b) => b[1] - a[1]) : null, cpu: v.passes && cur.frames ? cur.cpu.map((t) => t / cur.frames) : null });
      applyVariant(v, false);
      cur = null;
      vi++;
      state = vi < VARS.length ? 'variant' : 'spot';
      if (state === 'spot') { ri++; if (ri < runs.length) build(); }
    }
  }

  // הדוח עד עכשיו: נשמר ונכתב לקונסול אחרי כל נקודה (הרצה שנעצרת באמצע לא מאבדת את מה שנמדד)
  function build() {
    const M = hooks.meta();
    const L = [];
    L.push('בדיקת GPU לפי רכיבים (?gpuprobe) — טורבו סיטי 3D');
    L.push(`${new Date().toLocaleString('he-IL')} · ${M.gpu} · קנבס ${M.canvas} (pixelRatio ${M.pr}) · איכות ${M.quality}`);
    L.push(ext ? 'זמן GPU לפריים (EXT_disjoint_timer_query_webgl2), חציון; בסוגריים — ההפרש מהבסיס (מה שהרכיב עולה)' : 'אין מדידת GPU (EXT_disjoint_timer_query_webgl2) — זמן פריים בשעון הקיר, חציון');
    for (const r of results) {
      const base = r.rows.find((x) => x.id === 'base'), base2 = r.rows.find((x) => x.id === 'base2');
      const bv = (x) => (x ? (ext ? x.gpu : x.wall) : -1);
      // הבסיס — ממוצע של המדידה בהתחלה ובסוף (סחיפה גדולה ביניהן = המדידה לא יציבה)
      const b = bv(base) >= 0 && bv(base2) >= 0 ? (bv(base) + bv(base2)) / 2 : bv(base);
      L.push('');
      L.push(`== ${r.name} (${r.when}, ${r.tod}:00) — בסיס ${f1(b)} מ"ש${base && base.wall > 0 ? ` (פריים ${f1(base.wall)} מ"ש, ${(1000 / base.wall).toFixed(1)} fps)` : ''}`);
      for (const x of r.rows) {
        if (x.id === 'base') continue;
        if (x.id === 'base2') { L.push(`  (הבסיס בהתחלה ${f1(bv(base))}, בסוף ${f1(bv(base2))})`); continue; }
        if (PROBE_VARIANTS.find((q) => q.id === x.id).passes) {
          if (!x.passes || !x.passes.length) continue;
          L.push(`  ${x.name} — מ"ש לפריים בממוצע, סך הכול ${f1(x.passes.reduce((n, p) => n + (p[0] === FILL ? 0 : p[1]), 0))} (פריים ${f1(x.wall)}):`);
          if (x.cpu && x.cpu[2]) L.push(`      מעבד: עד היעד הראשון ${x.cpu[0].toFixed(2)} · משם עד הציור הראשון (רשימה, מיון, צל) ${x.cpu[1].toFixed(2)} · שליחת הציור והעיבוד ${x.cpu[2].toFixed(2)}`);
          for (const [k, t, c, n] of x.passes) if (t >= 0.05) L.push(`      ${k}: ${t.toFixed(2)}${c ? ` (${c.toFixed(0)} קריאות, ${(n / 1000).toFixed(0)}k משולשים)` : ''}`);
          continue;
        }
        const v = ext ? x.gpu : x.wall;
        const d = b >= 0 && v >= 0 ? v - b : NaN;
        L.push(`  ${x.name}: ${f1(v)} מ"ש${Number.isFinite(d) ? ` (${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}, ${b > 0 ? Math.round((d / b) * 100) : 0}%)` : ''}`);
      }
    }
    report = L.join('\n');
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), done, timer: !!ext, meta: M, results, report })); } catch { /* */ }
    try { console.log(report); } catch { /* */ }
  }

  function finish() {
    done = true;
    state = 'done';
    hooks.setOverride(null);
    if (origTime != null) { try { hooks.setTime(origTime); } catch { /* */ } }
    build();
    status(report);
    if (overlay) {
      const btn = document.createElement('button');
      btn.textContent = 'העתק דוח';
      btn.style.cssText = 'display:block;margin-top:10px;font:inherit;padding:6px 18px;border-radius:8px;border:0;background:#ffcf4a;color:#1b1f24;cursor:pointer';
      btn.addEventListener('click', () => { try { navigator.clipboard.writeText(report); btn.textContent = 'הועתק'; } catch { /* */ } });
      overlay.appendChild(btn);
    }
  }

  return {
    begin, open, end,
    get running() { return !done; },
    result: () => (done ? { timer: !!ext, results, report } : { running: true, state, spot: ri, variant: vi }),
    dispose() {
      for (const o of hidden) o.visible = true;
      if (overlay) { overlay.remove(); overlay = null; }
      if (fill) { fill.rt.dispose(); fill.g.dispose(); fill.m.dispose(); fill = null; }
      for (const q of pool) { try { gl.deleteQuery(q); } catch { /* */ } }
    },
  };
}
