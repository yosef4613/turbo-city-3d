// "מבצר הצוק" (r4-fortress): רמה עם צוקים על הרכס שמעל התחנה העליונה של הרכבל. הפריסה — shared/fortress.js.
// כאן: הגרסה הרחוקה (index_rock.js — קריאת ציור אחת), הרישום, ומתי נטענת הגרסה הקרובה (near.js: מבנים, בור, שלטים, אנשים, דגל).
// הקרוב נבנה בעבודה דחויה (ctx.defer), בקובץ נפרד בבנייה, ומשתחרר כשמתרחקים.
import * as THREE from 'three';
import { FORT, fortFrame, fortVolume, fortW, rimOff, fortHeading, spotW, SPOTS, PALACE } from '../../../shared/fortress.js';
import { addVolume, removeVolume } from '../../../shared/volumes.js';
import { Geo } from '../geo.js';
import { buildRock, buildSimple } from './index_rock.js';

const NEAR = 230, DROP = 330, FAR_RANGE = 3400;

export function withFortress(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const warn = (t) => { try { ctx.warn('המבצר: ' + t); } catch { /* */ } };
  const done = lm.done || (lm.done = new Set());
  const mk = (geo, name) => { const q = new THREE.Mesh(geo, env.mats.facade); q.name = name; q.matrixAutoUpdate = false; q.userData.tcShadowSet = true; q.castShadow = false; q.receiveShadow = true; return q; };
  let rockG, far, nRock = 0, nSimple = 0; // מרחוק: הסלע וצללית המבנים ברשת אחת. מקרוב הרשת הזו מוסתרת, והסלע נכנס לרשת של near.js
  try { rockG = buildRock(); const sg = buildSimple(), g = new Geo(rockG.count + sg.count); g.append(rockG); g.append(sg); nRock = rockG.count / 3; nSimple = sg.count / 3; far = mk(g.build(), 'fortress-far'); } catch (e) { done.add('!fortress'); warn(e && e.message); return lm; }
  done.add('fortress');
  const group = new THREE.Group(); group.name = 'city-fortress'; group.add(far); env.extra.push(group);
  addVolume(fortVolume());
  // רכבים: הצוק והמדרון חסומים (הולך הרגל — volumes)
  const block = (P, y1, id) => { const R = P.map((p) => fortW(p[0], p[1])), xs = R.map((p) => p[0]), zs = R.map((p) => p[1]); env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: y1 - 150, id, y0: 150, y1 }, R); };
  block(rimOff(8), FORT.top - 2, 'vol:fortress'); block([[6, -80], [68, -80], [68, -36], [6, -36]], FORT.top - 14, 'vol:fortress-path'); block([[60, -14.6], [87, -14.6], [87, -10], [104.5, -10], [104.5, 13.3], [60, 13.3]], PALACE.low.y - 1, 'vol:fortress-palace');

  const [cx, cz] = [FORT.x, FORT.z], S = { state: 'none', t: 0, d: 1e9, pos: {}, ctl: null };
  function load() {
    if (S.state !== 'none') return;
    S.state = 'loading';
    import('./near.js').then((m) => m.createNear({ ctx, env, world, rock: rockG })).then((ctl) => {
      if (S.state !== 'loading') { ctl.dispose(); return; }
      S.ctl = ctl; S.state = 'ready'; far.visible = false; ctx.api('render').add(ctl.group);
      if (S.d > DROP) drop();
    }).catch((e) => { S.state = 'failed'; warn('הגרסה הקרובה — ' + (e && (e.stack || e.message))); });
  }
  function drop() { if (S.state !== 'ready') return; ctx.api('render').remove(S.ctl.group); S.ctl.dispose(); S.ctl = null; S.state = 'none'; far.visible = true; }
  let pl = null;
  const playerPos = () => { try { pl = pl || ctx.api('player'); return pl.positionInto ? pl.positionInto(S.pos) : pl.position(); } catch { return null; } };
  const prevFrame = lm.frame, prevStep = lm.step;
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    if (S.ctl) S.ctl.step(dt, S.pos);
    if ((S.t -= dt) > 0) return;
    S.t = 0.3;
    const p = playerPos(); if (!p) return;
    S.d = Math.hypot(p.x - cx, p.z - cz);
    if (S.d < NEAR) load(); else if (S.d > DROP) drop();
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    group.visible = !cam || Math.hypot(cam.x - cx, cam.z - cz) < FAR_RANGE;
    if (S.ctl) { playerPos(); S.ctl.frame(t, cam, night, S.pos); }
  };
  lm.fortress = {
    info: () => ({ x: cx, z: cz, top: FORT.top, near: S.state, tris: { rock: nRock, far: nSimple, near: S.ctl ? S.ctl.tris : 0 }, spots: Object.keys(SPOTS) }),
    spot: (k) => spotW(k), local: (a, b) => { const p = fortW(a, b); return { x: p[0], z: p[1] }; }, heading: fortHeading, frame: fortFrame,
    load, near: () => S.ctl, dispose() { removeVolume('fortress'); },
  };
  return lm;
}
