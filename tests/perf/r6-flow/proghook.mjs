// הוו המשותף על תוכניות השיידר של three — לכלים compiles.mjs (מדידה) ו-tests/perf/no_compiles.mjs (הבדיקה שנכשלת).
// ‏installHook רץ בתוך הדף (עובר כטקסט), ברגע ש-window.__TC3D נחשף: ב-?test&realidle — אחרי ה-prewarm ואחרי ההתייצבות.
// מה שנרשם לכל תוכנית חדשה (window.__cmp.list): השלב, הסוג (play / background / transition / load), שם ומפתח, החומר שביקש אותה (ושל
// הרשת, כשזה מעבר הצל), שרשרת האובייקט, הדרך (draw / shadow / compile), התוכניות שכבר היו לאותו חומר, ואיפה החומר נוצר
// בקוד (רק כש-trackMaterials הוזרק).
import fs from 'node:fs';
import path from 'node:path';
import { SourceMap } from 'node:module';

export function installHook(T) {
  const R = T.api('render'), ren = R && R.renderer && R.renderer();
  if (!ren) return;
  const progs = ren.info.programs;
  const scene = R.scene();
  const H = (window.__cmp = { phase: 'frame0', cls: null, list: [], released: 0, lastMat: null, lastObj: null, lastScene: undefined, base: progs.length, baseList: [], root: null });
  const chain = (o) => { const n = []; for (let x = o; x && !x.isScene && n.length < 6; x = x.parent) n.push((x.name || x.type) + (x.isInstancedMesh ? '[I]' : x.isSkinnedMesh ? '[S]' : x.isBatchedMesh ? '[B]' : '')); return n.reverse().join('>'); };
  const origGet = ren.properties.get;
  const progKeys = (m) => { try { if (!ren.properties.has(m)) return []; const p = origGet.call(ren.properties, m).programs; return p ? [...p.keys()] : []; } catch { return []; } };
  const label = (m) => (m ? (m.name || '') + '(' + m.type + ')' : '?');
  const h32 = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  // מי משתמש בתוכניות הקיימות (לתווית של "התוכנית הקרובה")
  const users = new Map();
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m) for (const k of progKeys(m)) if (!users.has(k)) users.set(k, label(m) + ' ' + chain(o)); });
  for (const p of progs) H.baseList.push({ name: p.name, key: p.cacheKey, user: users.get(p.cacheKey) || '' });
  // המסך מכוסה: מסך המעבר של הפנים (קניון/טרמינל/מגדל/מוסך), ‏ui.fade, או המסך השחור של ההצלה
  const covered = () => {
    for (const e of document.querySelectorAll('.tc-term-ov,[data-garage-overlay]')) if (e.classList.contains('on') || Number(getComputedStyle(e).opacity) > 0.5) return true;
    const v = document.querySelector('.tcr-veil.on'); if (v) return true;
    const g = document.querySelector('.tc-gl-lost'); if (g && g.style.display !== 'none') return true; // "מחליפים איכות…" (render.holdForPrograms)
    try { const U = T.api('ui'); if (U && U.faded && U.faded()) return true; } catch { /* */ }
    return false;
  };
  ren.properties.get = function (o) { if (o && o.isMaterial) H.lastMat = o; return origGet.call(this, o); };
  const origRBD = ren.renderBufferDirect;
  ren.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) { H.lastObj = obj; H.lastMat = mat; H.lastScene = sc; return origRBD.call(this, cam, sc, geo, mat, obj, grp); };
  const origComp = ren.compile;
  ren.compile = function (s, c, t) { const prev = H.root; H.root = s; try { return origComp.call(this, s, c, t); } finally { H.root = prev; } };
  const matInfo = (m) => {
    if (!m) return null;
    const from = m._tcFrom || null;
    return {
      label: label(m), uuid: m.uuid, own: progKeys(m), fromOwn: from ? progKeys(from) : [], src: m._tcSrc || null, born: m._tcBorn || null,
      fromSrc: from ? from._tcSrc || null : null, sh: m.isShaderMaterial ? h32(m.vertexShader + '|' + m.fragmentShader) : null,
    };
  };
  const parallel = ren.extensions.has('KHR_parallel_shader_compile');
  const origPush = progs.push;
  progs.push = function (...a) {
    for (const p of a) {
      const st = (new Error().stack || '').split('\n').slice(2).map((s) => s.trim().replace(/^at /, '').replace(/ \(.*\)$/, '')).filter((s) => !/^(Array|new|Object)\b/.test(s));
      const m = H.lastMat;
      let o = null, via = 'draw';
      if (H.root) { via = 'compile'; H.root.traverse((x) => { if (!o && x.material && [].concat(x.material).includes(m)) o = x; }); } else { o = H.lastObj; if (H.lastScene === null) via = 'shadow'; }
      let cls = document.body.dataset.state !== 'ready' ? 'load' : covered() ? 'transition' : H.cls || 'play';
      // הוגשה ב-renderer.compile ולא מתוך ציור — הדרייבר מקמפל במקביל, בלי לעצור את הפריים. אבל אם השתמשו בה לפני שהייתה
      // מוכנה, הציור חיכה לה — אז זו תקיעה (play)
      if (cls === 'play' && via === 'compile' && parallel) cls = 'background';
      const om = o && !Array.isArray(o.material) && o.material !== m ? o.material : null;
      const rec = {
        phase: typeof H.phase === 'function' ? H.phase() : H.phase, cls, via, name: p.name, key: p.cacheKey,
        mat: label(m), obj: o ? chain(o) : H.root ? '(compile)' : '?', info: matInfo(m), objMat: matInfo(om),
        fog: !!scene.fog, stack: st.slice(0, 7).join(' < '),
      };
      H.list.push(rec);
      if (cls === 'background' && p.getUniforms && p.isReady) {
        const gu = p.getUniforms;
        p.getUniforms = function () { p.getUniforms = gu; if (!p.isReady()) { rec.cls = covered() ? 'transition' : 'play'; rec.via = 'compile, צוירה לפני שהייתה מוכנה'; } return gu.apply(this, arguments); };
      }
    }
    return origPush.apply(this, a);
  };
  const origPop = progs.pop;
  progs.pop = function () { H.released++; return origPop.call(this); };
}

// מתקין את הוו בדף חדש (לפני goto). extra — קוד נוסף שרץ מיד אחרי הוו (מחרוזת של פונקציה שמקבלת את __TC3D)
export async function hookPage(page, extra = null) {
  await page.addInitScript(`(() => { const install = ${installHook.toString()}; const extra = ${extra ? extra.toString() : 'null'}; let v;
    Object.defineProperty(window, '__TC3D', { configurable: true, get: () => v, set(x) { v = x; try { install(x); if (extra) extra(x); } catch (e) { console.error('hook', e && e.message); } } }); })()`);
}

// ‏SwiftShader לא מכיר את KHR_parallel_shader_compile, ובלעדיה רשת הביטחון של variants.js (הציור מדלג על חומר שעוד לא מוכן,
// והקומפילציה ברקע) כבויה — לא כמו במחשב אמיתי. מחקים: ההרחבה קיימת, ותוכנית "מוכנה" readyMs אחרי linkProgram.
// לא נוגע בדפדפן שיש בו ההרחבה. window.__cmpParallel — 'native' / 'emulated'
export async function emulateParallel(page, readyMs = 150) {
  await page.addInitScript((readyMs) => {
    const P = WebGL2RenderingContext.prototype, K = 'KHR_parallel_shader_compile', DONE = 0x91B1, at = new WeakMap();
    const ge = P.getExtension, lp = P.linkProgram, gp = P.getProgramParameter;
    P.getExtension = function (n) { const r = ge.call(this, n); if (n !== K) return r; window.__cmpParallel = r ? 'native' : 'emulated'; return r || { COMPLETION_STATUS_KHR: DONE }; };
    P.linkProgram = function (p) { at.set(p, performance.now()); return lp.call(this, p); };
    P.getProgramParameter = function (p, k) { return k === DONE && window.__cmpParallel === 'emulated' ? performance.now() - (at.get(p) || 0) > readyMs : gp.call(this, p, k); };
  }, readyMs);
}

// איפה כל חומר נוצר בקוד: מזריקים לקובץ של three (בנייה בלי כיווץ) רישום מחסנית בבנאי של Material, ואת המקור ב-copy (clone).
// באותה שורה — מספרי השורות לא זזים. מחזיר פונקציה שממפה מחסנית → 'src/…:שורה' (דרך ‎.map, או סימוני "// src/…").
export async function trackMaterials(page, dist) {
  const dir = path.join(dist, 'assets');
  const A = 'this.isMaterial = true;', B = 'this.name = source.name;';
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    if (!s.includes(A)) continue;
    const i = s.indexOf(A), j = s.indexOf(B + '\n\t\tthis.blending = source.blending;');
    let out = s.slice(0, i) + A + ' if (globalThis.__tcMat) globalThis.__tcMat(this);' + s.slice(i + A.length);
    if (j > i) { const k = out.indexOf(B, j); out = out.slice(0, k) + B + ' if (globalThis.__tcMat) this._tcFrom = source._tcFrom || source;' + out.slice(k + B.length); }
    await page.route('**/assets/' + f, (r) => r.fulfill({ body: out, contentType: 'text/javascript; charset=utf-8' }));
  }
  await page.addInitScript(() => {
    Error.stackTraceLimit = 25;
    window.__tcMat = (m) => { m._tcSrc = (new Error().stack || '').split('\n').slice(2).map((l) => (/([^/\s(]+\.js):(\d+):(\d+)\)?$/.exec(l) || []).slice(1, 4).join(':')).filter((x) => x && !/^three/.test(x)).slice(0, 6); const p = window.__cmp && window.__cmp.phase; m._tcBorn = window.__cmp ? (typeof p === 'function' ? p() : p) : 'load'; };
  });
}
const maps = new Map();
export function srcMapper(dist) {
  return (stack, n = 2) => {
    const out = [];
    for (const s of stack || []) {
      const [f, l, c] = s.split(':');
      const key = dist + '/' + f;
      if (!maps.has(key)) { const p = path.join(dist, 'assets', f + '.map'); let m = null; try { m = new SourceMap(JSON.parse(fs.readFileSync(p, 'utf8'))); } catch { /* בלי מפה */ } maps.set(key, m); }
      const m = maps.get(key);
      const e = m && m.findEntry(+l - 1, +c - 1);
      let r = e && e.originalSource ? e.originalSource.replace(/^.*?(?=\bsrc\/)/, '') + ':' + (e.originalLine + 1) : f + ':' + l;
      if (/node_modules/.test(r)) continue;
      if (out[out.length - 1] !== r) out.push(r);
      if (out.length >= n) break;
    }
    return out.join(' ← ');
  };
}
