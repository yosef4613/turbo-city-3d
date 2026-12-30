// פרחי שמיים מחוץ למשימה (r8-pirchei): ההזמנה והכרזות לפני ערב הפתיחה, וההופעה החוזרת אחריו — כל מוצאי שבת בכיכר, בכל פעם שיר אחר.
// נקרא מ-ch56_ambient.js בכל צעד. ההופעה עצמה — ch56_show.js; הבמה — ch56_festival_set.js.
// מתי: יום השבת של לוח המשחק, אחרי צאתה, 19:40–23:40. לא בשבת, לא בערב שבת, לא כשהחג צמוד, ולא בימי האבל שבלוח (כשיש לוח חגים: shared/calendar.js).
import * as THREE from 'three';
import { isShabbat, dayLabel } from '../../../shared/shabbat.js';
import { fest, SQ, SPOTS } from './ch56_festival_set.js';
import { FIRE_AT } from './ch56_show.js';
import { groundY, fx, fz, dist } from './ch56_kit.js';

// הלוח של r8-chagim: אם הקובץ קיים בבנייה — שואלים אותו; אם לא — רק יום השבוע
let CAL = null; try { CAL = Object.values(import.meta.glob('../../../shared/calendar.js', { eager: true }))[0]; } catch { /* בדיקות Node, בלי Vite */ }
/** ימי אבל: מאחרי פסח ועד שבועות (גם אחרי ל"ג בעומר — אין הופעה), ומי"ז בתמוז עד תשעה באב. גם לא מראש השנה עד יום הכיפורים */
export function quietDate(q) {
  if (!q) return false;
  const { m, d } = q;
  return (m === 1 && d > 21) || m === 2 || (m === 3 && d < 6) || (m === 4 && d >= 17) || (m === 5 && d <= 9) || (m === 7 && d <= 10);
}
export function concertNight(day, tod, cal = CAL && CAL.calendar) {
  if (!(tod >= 19.6 && tod < 23.7) || dayLabel(day, tod) !== 'מוצאי שבת' || isShabbat(day, tod)) return false;
  try { return !(cal && quietDate(cal.date(day, tod))); } catch { return true; }
}
const START = 20.25, LAST = 23.2, NEAR = 70, SONG = 96; // מאיזו שעה מתחילים כשיוסף בכיכר · אחרי LAST כבר לא מתחילים · אורך השיר בהופעה
const W = { n: 0, told: 0, held: 0, news: 0, invited: false, ph: null, t: 0, cheer: 0, fw: false, vol: -1, title: '' };

const tell = (E, char, text) => { try { E.api('ui').phoneMessage(E.charName(char) || char, text); } catch { /* */ } };
const ticker = (E, text) => { try { E.api('audio').ticker(text); } catch { /* */ } };

/** info — כמו ב-ambient. מחזיר true כשהכיכר צריכה לעמוד עם הקהל בשביל ההופעה */
export function weeklyStep(E, dt, info) {
  const day = E.day(), tod = E.tod(), free = !info.active, f = fest();
  posters(E, info, day, tod); arrow(E, dt);
  // ההזמנה לערב הפתיחה: פעם אחת, אחרי שמכונית המירוץ מוכנה, כשאין משימה
  if (!W.invited && info.done('m27')) {
    if (info.done('m29')) W.invited = true;
    else if (free) { W.invited = true; tell(E, 'mordechai', 'יוסף, אתה מוזמן: פרחי שמיים בכיכר העיר, בערב הפתיחה של הפסטיבל. אני מנצח. תבוא מוקדם, השורה הראשונה מתמלאת.'); ticker(E, 'מרדכי: פרחי שמיים בכיכר העיר, בערב הפתיחה של הפסטיבל. כל העיר מוזמנת'); }
  }
  // למחרת: ידיעה ב"חדשות טורבו"
  if (W.news && day > W.news) { E.emit('choir:concert', { title: W.title, seen: W.held === W.news }); W.news = 0; }
  const night = info.done('m29') && concertNight(day, tod);
  if (night && W.told !== day) {
    W.told = day; W.news = day; W.title = ''; W.ph = null;
    tell(E, 'mordechai', 'שבוע טוב! הערב פרחי שמיים שוב בכיכר העיר. מתחילים כשהכיכר מתמלאת, ויש שיר חדש.');
    ticker(E, 'שבוע טוב! הערב, פרחי שמיים בכיכר העיר, בניצוח מרדכי');
  }
  const d = dist(E.pos(), { x: SQ.cx, z: SQ.cz });
  // משימה התחילה, או שהלילה נגמר והשחקן התרחק — הכיכר מתפנה
  if (!free || !(night || (W.ph && d < 150))) { if (W.ph) quit(f); return false; }
  if (f) { f.weekly = true; run(E, dt, f, d, day, tod); }
  return true;
}
function quit(f) { if (f && f.show && f.show.on) f.show.stop(3); if (f) f.weekly = false; W.ph = null; W.fw = false; W.vol = -1; }
function run(E, dt, f, d, day, tod) {
  const S = f.show; if (!f.people || !f.cast || !S) return;
  const N = E.api('npc');
  if (!W.ph && W.held !== day && tod >= START && tod < LAST && d < NEAR) {
    W.ph = 'wait'; W.t = 0;
    S.prepare((q) => { const L = q.songs || [], n = L.length; return n ? [0, 1, 2].map((i) => L[(W.n + i) % n].id) : []; });
    if (N) { N.spawn('mordechai', { x: SPOTS.conduct.x, z: SPOTS.conduct.z, y: SPOTS.conduct.y + 0.16, heading: SQ.h + Math.PI }); f.npcs.add('mordechai'); }
    E.notify('פרחי שמיים עולים לבמה — עקוב אחרי הסימון', { kind: 'ok' });
  }
  if (W.ph === 'wait' && ((W.t += dt) > 14 || (W.t > 3 && S.ready()))) {
    W.ph = 'song'; W.t = 0; W.held = day; W.n++; W.fw = false; W.cheer = 0; S.conduct = true; S.play(); W.title = S.title;
    S.caption('פרחי שמיים', 'בניצוח מרדכי' + (S.title ? ' · ' + S.title : '')); f.cheer(0.9, 3);
    try { E.play('cheer'); } catch { /* */ }
  } else if (W.ph === 'song') {
    W.t += dt;
    if (W.t > 6 && W.cheer < 1) { W.cheer = 1; S.caption(null); }
    // רחוק מהכיכר — שומעים פחות
    const v = Math.round(Math.max(0.05, Math.min(1, 1.35 - d / 100)) * 9) / 10; if (v !== W.vol) { W.vol = v; S.volume(v); }
    if (!W.fw && S.t >= FIRE_AT - 1.1) { W.fw = true; f.fw.show(16, { sites: [{ x: 1862, z: 1712 }, { x: 1846, z: 1698 }, { x: 1868, z: 1688 }], y: [SQ.y + 64, SQ.y + 104], size: 1.1, rate: 1.1, finale: 5 }); f.cheer(1, 10); }
    if (!S.on || S.t > SONG) { W.ph = 'end'; W.vol = -1; S.stop(4); S.conduct = false; if (N && N.conduct) N.conduct('mordechai', null); f.cheer(1, 6); }
  }
}
/** סימון אל הבמה בערב ההופעה, כשאין משימה: אלומה וכיתוב מול הבמה, עד שמגיעים. null — אין */
export function weeklyGuide(E) {
  try { if (E.api('missions').active()) return null; } catch { /* */ }
  if (!W.told || W.told !== E.day() || W.ph === 'end' || (W.held === E.day() && W.ph !== 'song') || !concertNight(E.day(), E.tod())) return null;
  const q = SQ.p(0, 8.5); return dist(E.pos(), q) < 14 ? null : { x: q.x, z: q.z, title: 'הבמה של פרחי שמיים' };
}
// חץ על המסך אל הבמה, לפי כיוון המצלמה: גם מי שעומד עם הגב אליה יודע לאן ללכת
let ARW = null, arA = 0;
function arrow(E, dt) {
  if ((arA += dt) < 0.1) return; arA = 0;
  const g = weeklyGuide(E), p = E.pos(), near = g && dist(p, g) < 140 && !p.vid;
  if (!near) { if (ARW) { ARW.el.remove(); ARW = null; } return; }
  if (!ARW) { const el = document.createElement('div'), i = document.createElement('i'), s = document.createElement('span'); el.className = 'tc-show-arrow'; el.dir = 'rtl'; i.textContent = '\u2191'; el.append(i, s); (document.getElementById('hud') || document.body).appendChild(el); ARW = { el, i, s, d: -1, a: 1e9 }; }
  const e = E.api('render').camera().matrixWorld.elements, dx = g.x - p.x, dz = g.z - p.z, a = Math.round(Math.atan2(dx * e[0] + dz * e[2], -(dx * e[8] + dz * e[10])) * 57.3 / 5) * 5, m = Math.round(dist(p, g));
  if (a !== ARW.a) { ARW.a = a; ARW.i.style.transform = `rotate(${a}deg)`; } if (m !== ARW.d) { ARW.d = m; ARW.s.textContent = `הבמה · ${m} מ׳`; }
}
export const weeklySave = () => (W.n || W.told || W.invited ? { n: W.n, told: W.told, held: W.held, news: W.news, inv: W.invited, title: W.title } : null);
export function weeklyLoad(q) { Object.assign(W, { n: 0, told: 0, held: 0, news: 0, invited: false, ph: null, title: '', fw: false, vol: -1 }); if (q) { W.n = q.n | 0; W.told = q.told | 0; W.held = q.held | 0; W.news = q.news | 0; W.invited = !!q.inv; W.title = String(q.title || ''); } }
export const weeklyInfo = () => ({ ...W, posters: PO ? PO.n : 0 });

// ---------- כרזות: לוחות על המדרכות בדרך אל הכיכר. רשת אחת וטקסטורה אחת; נבנות פעם אחת כשצריך ----------
const AT = [[1975, 1671], [1915, 1772], [2010, 1700], [1880, 1700], [2060, 1750], [1800, 1760], [1700, 1850], [1600, 1860], [2110, 1890], [2000, 1830], [1500, 1900], [2240, 1660]];
let PO = null;
function posters(E, info, day, tod) {
  const a = info.active ? info.active.id : '', before = info.done('m25') && !info.done('m29');
  const on = before || a === 'm29' || (info.done('m29') && concertNight(day, tod));
  if (!on) { if (PO) { PO.drop(); PO = null; } return; }
  if (!PO) PO = buildPosters(E);
}
function buildPosters(E) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 768;
  const g = c.getContext('2d'), F = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
  const sky = g.createLinearGradient(0, 0, 0, 768); sky.addColorStop(0, '#0a1c56'); sky.addColorStop(0.62, '#1f5fd0'); sky.addColorStop(1, '#0a1c56'); g.fillStyle = sky; g.fillRect(0, 0, 512, 768);
  g.save(); g.translate(256, 520); for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.fillStyle = i % 2 ? 'rgba(255,200,90,.16)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-56, -620); g.lineTo(56, -620); g.fill(); } g.restore();
  for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect((i * 197) % 512, (i * 131) % 300, 2 + (i % 3), 2 + (i % 3)); }
  // שלוש שורות של בנים באפודות, מצוירות פשוט
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7 + r; i++) { const x = 256 + (i - (6 + r) / 2) * 54, y = 470 + r * 52; g.fillStyle = '#e8bd9b'; g.beginPath(); g.arc(x, y - 34, 13, 0, 7); g.fill(); g.fillStyle = '#14182a'; g.beginPath(); g.arc(x, y - 38, 13, Math.PI, 0); g.fill(); g.fillStyle = '#f4f4ee'; g.fillRect(x - 20, y - 20, 40, 50); g.fillStyle = '#2458b8'; g.fillRect(x - 13, y - 20, 26, 50); g.fillStyle = '#d99b28'; g.fillRect(x - 2, y - 20, 4, 24); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const T = (t, y, px, col) => { g.fillStyle = col; g.font = `800 ${px}px ${F}`; while (g.measureText(t).width > 460 && px > 20) { px -= 2; g.font = `800 ${px}px ${F}`; } g.fillText(t, 256, y); };
  T('פרחי שמיים', 150, 100, '#ffd35a'); T('בכיכר העיר', 262, 62, '#ffffff'); T('בניצוח מרדכי', 340, 44, '#cfe2ff');
  g.fillStyle = '#ffd35a'; g.fillRect(0, 640, 512, 128); T('כל העיר מוזמנת', 704, 54, '#0a1c56');
  g.strokeStyle = '#ffd35a'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 748);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const P = [], U = [], N = [], I = [], P2 = [], N2 = [], I2 = [];
  const quad = (o, h, y0, y1, w, off, face, PP, NN, II, uv) => { const n = PP.length / 3, rx = Math.cos(h), rz = Math.sin(h), nx = fx(h) * face, nz = fz(h) * face; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const s = (u - 0.5) * w * -face; PP.push(o.x + rx * s + nx * off, o.y + y0 + (y1 - y0) * v, o.z + rz * s + nz * off); NN.push(nx, 0, nz); if (uv) uv.push(u, v); } II.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  let n = 0; const Ct = E.api('city'), at = [];
  for (const [x, z] of AT) {
    const q = E.env().net.nearest(x, z, { maxDist: 60, filter: (e) => !e.bridge && e.cls !== 'highway' && e.cls !== 'dirt' }); if (!q) continue;
    const w = ((E.env().net.classes || {})[q.cls] || {}).width || 11; let o = null;
    for (const side of [1, -1]) { const u = { x: q.x + Math.cos(q.heading) * side * (w / 2 + 2.1), z: q.z + Math.sin(q.heading) * side * (w / 2 + 2.1) }; if (E.isWater(u.x, u.z) || (Ct.onRoad && Ct.onRoad(u.x, u.z)) || (Ct.collidersNear(u.x, u.z, 1.1) || []).length) continue; o = u; break; }
    if (!o || at.some((k) => dist(k, o) < 25)) continue;
    o.y = groundY(E, o.x, o.z); at.push(o); n++;
    for (const f of [1, -1]) { quad(o, q.heading, 0.55, 2.5, 1.3, 0.05, f, P, N, I, U); quad(o, q.heading, 0.47, 2.58, 1.44, 0.035, f, P2, N2, I2); for (const s of [-0.62, 0.62]) quad({ x: o.x + Math.cos(q.heading) * s, y: o.y, z: o.z + Math.sin(q.heading) * s }, q.heading, 0, 0.55, 0.09, 0.035, f, P2, N2, I2); }
  }
  const root = new THREE.Group(), geo = (p, nn, i, uv) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); if (uv) G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(i); return G; };
  const m1 = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16 }), m2 = new THREE.MeshStandardMaterial({ color: '#2a313c', roughness: 0.8 });
  root.name = 'pirchei-posters'; const a = new THREE.Mesh(geo(P, N, I, U), m1), b = new THREE.Mesh(geo(P2, N2, I2), m2); for (const o of [a, b]) { o.userData.tcShadowSet = true; o.userData.shadow = false; root.add(o); }
  const R = E.api('render'); if (R && R.add) R.add(root);
  return { n, at, root, drop() { if (R && R.remove) R.remove(root); root.removeFromParent(); for (const o of [a, b]) o.geometry.dispose(); m1.dispose(); m2.dispose(); tex.dispose(); } };
}
export const posterSpots = () => (PO ? PO.at.map((o) => ({ x: Math.round(o.x), z: Math.round(o.z) })) : []);
export function weeklyReset() { if (ARW) { ARW.el.remove(); ARW = null; } if (PO) { PO.drop(); PO = null; } W.ph = null; W.fw = false; W.vol = -1; }
