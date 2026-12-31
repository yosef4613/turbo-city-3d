// התיק של יוסף: מה שקנה בחנות התיקים נשאר איתו ורואים אותו — ביד ליד הירך, נגרר על גלגלים או על הגב; כשנוסעים הוא בתא המטען
// (בטנדר — רואים אותו בארגז; ברכב סגור הזגוגיות כהות, ולא מציירים), וליד הרכב שלו F לוקח ומחזיר. המלאי והמקום — shared/belongings.js; הצורה — bag_mesh.js.
// הציור: קריאה אחת, החומר של יוסף (char.material, ובפנים — החומר של הפנים) ורשת עם עצם אחת — אותה תוכנית שיידר, בלי קומפילציה.
import * as THREE from 'three';
import { belongings, itemOf, byName } from '../../shared/belongings.js';
import { CAR_DIMS } from '../../shared/car_dims.js';
import { bagGeometry } from './bag_mesh.js';
import { DIM } from './rig.js';
import { KL, aimHand, fingers } from './animator.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ARM = 0.55; // כתף ← אמצע האחיזה
const SHADOW_BITS = 7 << 10; // שכבות הצל (render/shadows.js) — הוא מנהל אותן; בפנים — בדיוק השכבות של יוסף
const PLACE = 'my-bag', REACH = 1.55, SEE_CAR = 32;

/** היד שמחזיקה (שמאל — ימין נשארת לטלפון ולמחוות): ישרה, צמודה לגוף לפי עובי התיק. S.bagK — המשקל, S.bagW — חצי העובי (body.js) */
export function bagPose(p, S) {
  const k = S.bagK, K = KL, roll = S.bagRoll;
  p[K.sp] = lerp(p[K.sp], roll ? -0.36 + p[K.sp] * 0.15 : 0.02 + clamp(p[K.sp] * 0.42, -0.26, 0.3), k);
  p[K.ab] = lerp(p[K.ab], roll ? 0.26 : Math.asin(clamp((0.052 + S.bagW) / ARM, 0.08, 0.42)), k);
  p[K.tw] = lerp(p[K.tw], 0, k); p[K.el] = lerp(p[K.el], roll ? 0.16 : 0.07, k); p[K.ft] = lerp(p[K.ft], 0, k);
  p[K.w] *= 1 - k;
  if (roll) aimHand(p, K, k, 0, -0.94, 0.34, 0, 0.34, 0.94); else aimHand(p, K, k, 0, -1, 0, 1, 0, 0);
  fingers(p, K, k, 0.94, 0.8, 0);
  // המשקל: הכתף יורדת מעט והגוף מאזן לצד השני
  p.cr -= 0.022 * k * (roll ? 0.4 : 1); p.sr -= 0.018 * k * (roll ? 0.4 : 1);
}

export function createBag({ ctx, group }) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const V = () => ctx.api('vehicles');
  belongings.load(null); // משחק חדש — ריק
  let mesh = null, bone = null, skel = null, cur = null, G = null; // cur — הפריט שהרשת שלו בנויה
  let mode = '', k = 0, swing = 0, lag = 0, lastZ = 0, lastH = 0, tick = 0, near = null, placed = '', boarded = false; // boarded — עלה לרכב עם התיק ביד: רואים אותו עד שהדלת נפתחת
  const grip = new THREE.Vector3(), v3 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), box = new THREE.Box3();
  const LIE = new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1); // תיק גבוה שוכב: הגובה לרוחב הרכב, העובי למעלה

  function build(item, mat) {
    if (cur === item.id) return;
    const o = bagGeometry(item);
    if (!mesh) {
      bone = new THREE.Bone(); bone.name = 'bag'; bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      skel = new THREE.Skeleton([bone], [new THREE.Matrix4()]);
      mesh = new THREE.SkinnedMesh(o.geometry, mat); mesh.name = 'yosef-bag';
      mesh.bind(skel, new THREE.Matrix4()); mesh.frustumCulled = false; mesh.receiveShadow = true;
      group.add(mesh);
    } else { mesh.geometry.dispose(); mesh.geometry = o.geometry; }
    cur = item.id; G = o; o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); o.geometry.boundingSphere.set(v3.set(0, 0.8, 0), 1.6);
  }
  function drop() { if (!mesh) return; mesh.removeFromParent(); mesh.geometry.dispose(); skel.dispose(); mesh = bone = skel = null; cur = null; }

  const HAND = { at: 'hand', vid: null };
  /** מה נראה עכשיו: שקית הקנייה (ואז היד בטוח פנויה מתיק), או התיק */
  const shown = () => { const p = belongings.parcel(); return p ? { it: p, a: HAND } : { it: itemOf(belongings.held()), a: belongings.at() }; };
  const infoOf = (v) => (v && V().spec(v.type)) || null;
  /** השחקן ליד החלק האחורי של הרכב (סירה ודו־גלגלי — ליד הכלי) */
  function atTrunk(v, x, z) {
    const s = infoOf(v); if (!s) return false;
    const c = Math.cos(v.heading), n = Math.sin(v.heading), dx = x - v.x, dz = z - v.z, lx = dx * c + dz * n, lz = (-dx * n + dz * c) * (s.frunk ? -1 : 1), any = s.kind !== 'car' || s.form;
    if (any && s.kind !== 'truck') return Math.abs(lx) < s.w / 2 + 1.1 && Math.abs(lz) < s.len / 2 + 1.1;
    return Math.hypot(Math.max(0, Math.abs(lx) - s.w / 2 + 0.2), lz - Math.max(lz < s.len / 2 + 0.75 ? Math.min(lz, s.len / 2 + 0.75) : s.len / 2 + 0.75, s.len / 2 - 0.15)) < REACH;
  }
  const word = (v) => { const s = infoOf(v); return s && s.kind === 'boat' ? 'בסירה' : s && s.form ? 'קשור מאחור' : 'בתא המטען'; };

  // F ליד הרכב: דרך "תפריט המקום" של ui (places.js) — הוא כבר יודע מתי F שייך למשימה, לדלת, לחנות או לשיחה, ואז לא מציע
  function offer(o) {
    const U = api('ui'), key = o ? `${o.text}|${Math.round(o.x * 2)}|${Math.round(o.z * 2)}` : '';
    if (key === placed || !U || !U.addPlace) return;
    placed = key;
    if (!o) { U.removePlace(PLACE); return; }
    U.addPlace({ id: PLACE, name: o.text, x: o.x, z: o.z, r: 2.2, when: () => !!near, open: () => { use(); return false; } }); // false — אין תפריט שנשאר פתוח
  }
  function use() {
    const o = near; near = null; offer(null); if (!o) return false;
    const v = V().get(o.vid); if (!v) return false;
    if (o.take) belongings.take(); else belongings.stow(o.vid);
    k = 0; const P = api('player'); if (P && P.gesture) P.gesture('take', 0.7);
    const A = api('audio'); if (A && A.play) { try { A.play('place', { volume: 0.5 }); } catch { /* בלי צליל */ } }
    const it = itemOf(belongings.held()); if (it && !o.take) toast(`${it.name} — ${word(v)}`);
    return true;
  }
  const toast = (t) => { const U = api('ui'); if (U && U.toast) U.toast(t, { icon: 'shop', ms: 2200 }); };

  const onEnter = (e) => {
    if (!e) return;
    const p = belongings.parcel(); if (p && belongings.dropParcel() && !quiet) toast(`${p.name} — בדרך הביתה`);
    const a = belongings.at(); if (!a || a.at !== 'hand') return;
    const v = V().get(e.vid); belongings.stow(e.vid); boarded = true;
    if (!quiet) toast(`${itemOf(belongings.held()).name} — ${word(v)}`);
  };
  // קנו בחנות (city/inside): לפי השם שבתפריט. מי שכבר קרא ל-own — אין נזק, זה אותו דבר
  const onBought = (e) => { const x = e && byName(e.item); if (x) belongings.own(x.id); };
  let quiet = false;
  ctx.on('player:enter-vehicle', onEnter); ctx.on('inside:bought', onBought); ctx.on('home:entered', () => { if (belongings.dropParcel() && !quiet) toast('פרקת את השקית — הכול במקום'); });

  return {
    /** בכל צעד. o: { free — ברגל ובשליטה, x, z, vid — הרכב שנוהגים בו, last — הרכב האחרון שלו } */
    step(o) {
      if (++tick % 8) return;
      const a = belongings.at();
      if (a && a.at === 'trunk' && !V().get(a.vid)) { belongings.take(); if (o.vid) belongings.stow(o.vid); return; } // הרכב כבר לא קיים — התיק לא הולך לאיבוד
      near = null;
      if (a && o.free) {
        const id = a.at === 'trunk' ? a.vid : o.last, v = id && V().get(id);
        if (v && v.driver !== 'player' && Math.abs(v.speed || 0) < 0.5 && Math.abs((v.y || 0) - o.y) < 2 && atTrunk(v, o.x, o.z)) near = { vid: id, take: a.at === 'trunk' };
      }
      offer(near ? { text: near.take ? 'לקחת את התיק' : infoOf(V().get(near.vid)).kind === 'boat' ? 'לשים את התיק בסירה' : 'לשים את התיק בתא המטען', x: o.x, z: o.z } : null);
    },
    /** לפני body.run: איך היד מחזיקה. o: { S, foot — ברגל, moving, speed, seat, act, prop, swim, visible } */
    pose(o, dt) {
      const { it, a } = shown(), S = o.S;
      mode = ''; if (!o.boarding) boarded = false;
      if (it && (a.at === 'hand' || boarded)) {
        if (!o.swim && o.foot) {
          if (it.carry === 'back') mode = o.seat > 0.3 ? 'floor' : 'back';
          else if (o.prop) mode = '';
          else if (o.seat > 0.3 || (o.act && o.speed < 0.4)) mode = 'floor'; // יושב או עובד בידיים — התיק עומד לידו
          else if (!o.act) mode = it.carry;
        }
      } else if (it && a.at === 'trunk' && !o.inside) mode = 'car';
      const hold = mode === 'hand' || mode === 'roll' ? 1 : 0;
      k = hold ? Math.min(1, k + dt * 5) : Math.max(0, k - dt * 5);
      S.bagK = k * k * (3 - 2 * k); S.bagRoll = !!it && it.carry === 'roll'; S.bagW = it ? it.size[2] / 2 : 0.05;
    },
    /** אחרי body.run: מקום הרשת. o: { char, visible, inside, floor — גובה הרצפה, dt, camera, chest } */
    frame(o) {
      const { it: now, a } = shown(), it = mode && now;
      if (!it || (mode !== 'car' && !o.visible)) { if (mesh) mesh.visible = false; return; }
      const char = o.char, dt = clamp(o.dt || 1 / 60, 0.001, 0.1); let obj = null, s = null;
      if (mode === 'car') {
        const v = V().get(a.vid); obj = v && V().object3d(a.vid); s = infoOf(v);
        if (!obj || !s || !(CAR_DIMS[v.type] || {}).bed || (o.camera && Math.hypot(v.x - o.camera.position.x, v.z - o.camera.position.z) > SEE_CAR)) { if (mesh) mesh.visible = false; return; }
        s = { y: CAR_DIMS[v.type].bed + 0.01, len: s.len };
      }
      build(it, char.mesh.material);
      mesh.visible = true; mesh.material = mode === 'car' ? char.material : char.mesh.material;
      mesh.layers.mask = o.inside && mode !== 'car' ? char.mesh.layers.mask : (mesh.layers.mask & SHADOW_BITS) | 1;
      mesh.castShadow = mode !== 'car' && char.mesh.castShadow;
      if (mode === 'car') {
        obj.updateWorldMatrix(true, false);
        const tall = it.carry !== 'hand';
        if (tall) m4.copy(LIE).setPosition(-(box.min.y + box.max.y) / 2, s.y - box.min.z, s.len / 2 - 0.55 - (box.min.x + box.max.x) / 2);
        else m4.makeRotationY(Math.PI / 2).setPosition(0, s.y - box.min.y, s.len / 2 - 0.45);
        bone.matrixWorld.multiplyMatrices(obj.matrixWorld, m4);
      } else if (mode === 'back') {
        const c = char.bones.chest; c.updateWorldMatrix(true, false);
        bone.matrixWorld.copy(c.matrixWorld).multiply(m4.makeTranslation(0, -DIM.chestY, -0.005));
      } else {
        const h = group.rotation.y;
        if (mode === 'floor') { // עומד על הרצפה, ליד הרגל
          const back = it.carry === 'back';
          v3.set(back ? -0.46 : -0.44, 0, back ? -0.55 : -0.3).applyAxisAngle(Y, h); q.setFromAxisAngle(Y, h);
          grip.set(group.position.x + v3.x, o.floor - G.lo + 0.004, group.position.z + v3.z);
        } else {
          const H = char.bones.handL; H.updateWorldMatrix(true, false);
          grip.set(0.024, -0.082, 0).applyMatrix4(H.matrixWorld);
          v3.copy(grip).sub(group.position).applyAxisAngle(Y, -h);
          const vz = clamp((v3.z - lastZ) / dt, -3, 3); lastZ = v3.z;
          let dh = h - lastH; if (dh > Math.PI) dh -= Math.PI * 2; else if (dh < -Math.PI) dh += Math.PI * 2; lastH = h;
          if (mode === 'roll') { // נגררת: הגלגלים על הקרקע, והיא מפגרת מעט בפנייה
            const L = -G.lo, up = clamp((grip.y - o.floor) / L, 0.35, 1);
            lag = clamp(damp(lag - dh, 0, 5, dt), -0.55, 0.55);
            q.setFromAxisAngle(Y, h + lag).multiply(q2.setFromAxisAngle(X, -Math.acos(up)));
          } else { // תלוי: מתנדנד מעט אחרי היד
            swing = damp(swing, clamp(vz * 0.1, -0.16, 0.16), 9, dt); q.setFromAxisAngle(Y, h).multiply(q2.setFromAxisAngle(X, swing));
          }
        }
        bone.matrixWorld.compose(grip, q, one);
      }
    },
    /** שמירה: vid — הרכב שנשמר עם השחקן. טעינה: הרכב שנטען */
    save: (vid) => belongings.save(vid),
    clear() { quiet = true; belongings.load(null); near = null; offer(null); }, // תחילת טעינה: הכניסה לרכב שנטען לא מזיזה תיק ולא מודיעה
    load(s, vid) { belongings.load(s, vid); quiet = false; k = 0; },
    /** לבדיקות ולצילום */
    debug: () => ({ mode, item: belongings.held(), parcel: !!belongings.parcel(), at: belongings.at(), visible: !!mesh && mesh.visible, triangles: G ? G.triangles : 0, k, offer: near ? (near.take ? 'take' : 'stow') : null, pos: mesh ? [bone.matrixWorld.elements[12], bone.matrixWorld.elements[13], bone.matrixWorld.elements[14]].map((v) => +v.toFixed(3)) : null, low: mesh ? lowest() : null }),
    dispose() { offer(null); drop(); },
  };
  function lowest() { let y = 1e9; const e = bone.matrixWorld, p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) y = Math.min(y, v3.fromBufferAttribute(p, i).applyMatrix4(e).y); return +y.toFixed(3); }
}

/** שורה בארון בבית: לבחור תיק, או להשאיר את התיק בבית. H — של wardrobe_menu.js */
export function bagOpts(H) {
  const cur = belongings.held(), group = 'תיקים', NOW = 'אצלך עכשיו';
  const opts = belongings.list('bags').map((x) => ({ label: x.name + (x.id === cur ? ' · ' + NOW : ''), item: { name: x.name, group, state: x.id === cur ? NOW : null, verb: x.id === cur ? null : 'לקחת איתי', art: { kind: x.kind === 'case' ? 'case_' : x.kind, c: x.color, c2: x.trim } }, run: () => { if (x.id !== cur) belongings.hold(x.id); H.toast(x.id === cur ? 'התיק הזה כבר אצלך' : x.name); } }));
  if (cur) opts.push({ label: 'להשאיר את התיק בבית', item: { name: 'להשאיר את התיק בבית', group, verb: 'להשאיר', art: { kind: 'hanger' } }, run: () => { belongings.hold(null); H.toast('התיק נשאר בבית'); } });
  return opts;
}
