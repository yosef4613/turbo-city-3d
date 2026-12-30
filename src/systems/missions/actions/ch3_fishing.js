// m12.s5b — הדג הראשון עם קפטן נחום (הבעלים: הדיג משתלב בסיפור). הדיג החובה היחיד בסיפור, וגם ההדרכה של הדיג.
// נחום הולך עם יוסף לשפת המים, F — לוקחים חכה, ומערכת הדיג (systems/fishing) מנהלת את ההטלה, הנשיכה והמשיכה.
// הרמז של m12 (המזח הישן, m12.09) מגיע כשהדג עולה. אי אפשר להיתקע: אחרי שלושה דגים שברחו הבא נתפס לבד (start: sure, assist),
// וגם אחרי 75 שניות בלי דג; מי שיצא באמצע יכול להמשיך עם F או לוותר עם G; ואם מערכת הדיג לא נטענה — עוברים ישר לרמז.
import { D, KEY, linesOf, npcPath, sfx, REAL } from './ch34_kit.js';

const LOST_MAX = 3, FISH_SEC = 75, LOAD_SEC = 8;
const SPOT = { id: 'story_m12', name: 'החוף של המרינה', x: 934, z: 1200, dir: -Math.PI / 2, water: 'shore', zone: 'pier', depth: 3, story: true };
const WAY = [[960, 1193], [940, 1196], [932.9, 1197.3]].map(([x, z]) => ({ x, z }));
const api = (E) => { try { const F = E.api('fishing'); return F && typeof F.start === 'function' && F.engine && F.engine() ? F : null; } catch { return null; } };
const say = (E, M, s, id) => { const l = linesOf(s, id); if (l.length) E.say(M, { kind: 'dialog', lines: l }); };

const fishing = {
  wantsInteract: (M, s, st) => st.phase === 'ready',
  events: () => ['fishing:cast', 'fishing:landed', 'fishing:lost', 'fishing:stop'],
  enter(M, s, st, E) {
    st.phase = 'walk'; st.req = { foot: true }; st.t = 0; st.ft = 0; st.lost = st.lost || 0; st.casts = 0; st.quits = 0;
    const F = api(E), N = REAL.npcOf(E), p = E.pos();
    if (!F) { fishing.hint(M, s, st, E); return; }
    st.old = F.log().total > 0; // כבר דג לפני זה: שורה אחרת
    F.addSpot(SPOT); if (F.load) F.load(); // הדגמים נטענים בזמן ההליכה
    if (!N) return;
    if (!N.get('nahum')) N.spawn('nahum', { x: p.x + 2, z: p.z + 1, heading: p.heading });
    const g = N.get('nahum'); let k = 0; while (g && k < WAY.length - 1 && WAY[k].x > g.x - 1) k++;
    st.path = npcPath(E, 'nahum', WAY.slice(k), { speed: 1.6, face: -Math.PI / 2 });
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const N = REAL.npcOf(E), p = E.pos(), F = api(E);
    if (st.path && st.phase === 'walk' && !st.path.done()) { const q = st.path.pos(); st.path.speed(q.x < p.x && D(q, p) > 13 ? 0 : q.x > p.x + 4 ? 3 : 1.7); }
    if (st.phase === 'walk' || st.phase === 'ready') {
      const near = !p.vid && D(p, SPOT) < 3.2 ? 'ready' : 'walk';
      if (near !== st.phase) { st.phase = near; E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'load') {
      if (F && F.state().phase !== 'idle') { st.phase = 'fish'; E.stepChanged(M); } else if ((st.lt += dt) > LOAD_SEC) fishing.hint(M, s, st, E);
      return null;
    }
    if (st.phase === 'fish') {
      st.ft += dt;
      const ph = F ? F.state().phase : 'idle';
      if (N && N.get('nahum') && !st.look) { st.look = true; N.lookAt('nahum', SPOT.x - 6, 0.5, SPOT.z); }
      if (st.casts === 1 && !st.said2 && st.ft - st.castT > 5.5 && ph === 'wait' && !E.busy(M)) { st.said2 = true; say(E, M, s, 'm12.28'); }
      // מי שלא מטיל או לא מגיב בכלל: הדג נתפס לבד. רק כשאין דג על החוט, שלא ייעלם מהידיים
      if (st.ft > FISH_SEC && ph !== 'fight' && ph !== 'land' && ph !== 'show') fishing.gift(M, s, st, E, F);
      return null;
    }
    if (st.phase === 'caught') {
      // הכרטיס של הדג על המסך: F סוגר; אחרי 6 שניות ממשיכים לבד
      st.ct += dt;
      const ph = F ? F.state().phase : 'idle';
      if (ph === 'idle' || (ph === 'aim' && st.ct > 1) || st.ct > 6) { if (F) F.stop(); fishing.hint(M, s, st, E); }
      return null;
    }
    if (st.phase === 'hint') { st.ht += dt; return st.ht > 0.5 && !E.busy(M) ? 'done' : st.ht > 30 ? 'done' : null; }
    return null;
  },
  // הדג נתפס לבד — דג אמיתי, שנכנס ליומן ולצידנית
  gift(M, s, st, E, F) {
    st.auto = true;
    const g = F.gear, rod = g.rod() || 'rod-l1', c = F.engine().catchFish({ rod, bait: 'bait-bread', water: 'shore', zone: 'pier', easy: true }, () => E.rng());
    F.stop();
    sfx(E, 'splash', 0.8);
    if (!F.land(c, { spot: SPOT.id, water: 'shore', rod, bait: 'bait-bread' })) fishing.hint(M, s, st, E);
  },
  event(M, s, st, E, type, e) {
    if (type === 'fishing:cast') { if (++st.casts === 1) { st.castT = st.ft; say(E, M, s, 'm12.25'); } return; }
    if (type === 'fishing:landed') {
      if (st.phase !== 'fish' && !st.auto) return;
      st.phase = 'caught'; st.ct = 0; E.stepChanged(M);
      say(E, M, s, st.auto || st.lost >= LOST_MAX ? 'm12.31' : st.old ? 'm12.29' : 'm12.26');
      const N = REAL.npcOf(E); if (N && N.get('nahum')) { const p = E.pos(); N.lookAt('nahum', p.x, 3.7, p.z); N.gesture('nahum', 'thanks', 2); }
      return;
    }
    if (st.phase !== 'fish') return;
    if (type === 'fishing:lost') { st.lost++; if (st.lost < LOST_MAX) say(E, M, s, 'm12.30'); } else if (type === 'fishing:stop' && !st.auto) { st.quits++; st.phase = 'ready'; E.stepChanged(M); }
  },
  hint(M, s, st, E) {
    if (st.phase === 'hint') return;
    st.phase = 'hint'; st.ht = 0;
    const N = REAL.npcOf(E); if (N && N.get('nahum')) { N.lookAt('nahum', 915, 2.4, 1184); N.point('nahum', true); }
    say(E, M, s, 'm12.09');
    E.stepChanged(M);
  },
  interact(M, s, st, E) {
    if (st.phase !== 'ready') return false;
    const F = api(E), p = E.pos();
    if (!F) { fishing.hint(M, s, st, E); return true; }
    if (st.path) { st.path.stop(); st.path = null; }
    if (D(p, SPOT) > 1.2) { try { E.api('player').teleport(SPOT.x, SPOT.z, SPOT.dir); } catch { /* נשארים במקום */ } }
    st.phase = 'load'; st.lt = 0;
    if (!F.start(SPOT.id, { sure: true, assist: LOST_MAX })) fishing.hint(M, s, st, E);
    E.stepChanged(M);
    return true;
  },
  // G — מי שיצא מהדיג באמצע ולא רוצה להמשיך: נחום תופס במקומו
  travel(M, s, st, E) { if (st.phase !== 'ready' || !st.quits) return false; fishing.hint(M, s, st, E); return true; },
  manual(M, s, st, E, name) { if (name !== 'solve') return false; const F = api(E); if (F) F.stop(); fishing.hint(M, s, st, E); return true; },
  target: (M, s, st) => (st.phase === 'walk' ? { x: SPOT.x, z: SPOT.z, radius: 2.5, label: 'שפת המים' } : null),
  objective(M, s, st) {
    if (st.phase === 'walk') return 'לך עם נחום אל שפת המים';
    if (st.phase === 'ready') return `${KEY()} — קח את החכה` + (st.quits ? ' · G — נחום ידוג במקומך' : '');
    if (st.phase === 'fish' || st.phase === 'load') return 'תפוס דג אחד';
    return st.phase === 'caught' ? 'יש דג!' : 'הקשב לנחום';
  },
  exit(M, s, st, E) {
    if (st.path) st.path.stop();
    const F = api(E);
    if (F) { if (st.phase !== 'hint') F.stop(); try { F.removeSpot(SPOT.id); } catch { /* */ } }
    const N = REAL.npcOf(E); if (N && N.get('nahum')) { N.point('nahum', false); N.lookAt('nahum'); }
  },
  save: (st) => ({ lost: st.lost || 0 }),
  restore(M, s, st, E, d) { if (d) st.lost = Number(d.lost) || 0; },
};

export const HANDLERS = { ch3_fishing: fishing };
