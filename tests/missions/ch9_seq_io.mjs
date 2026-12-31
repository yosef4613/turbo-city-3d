// משחק של פרק 9 ברצף, בין כמה שחקני־בדיקה: כל אחד מקבל את השמירה של הקודם וממשיך ממנה.
//   TC3D_SEQ_IN=<שמירה> TC3D_SEQ_OUT=<שמירה> node <שחקן> --only=mNN — ראו ch9_seq.mjs
import fs from 'node:fs';
const IN = process.env.TC3D_SEQ_IN, OUT = process.env.TC3D_SEQ_OUT;
export const seq = !!IN;
export const seqParams = IN || OUT ? '&persist' : ''; // האחסון האמיתי של הדפדפן, כדי שאפשר יהיה להעביר את השמירה
/** טוען את השמירה ומתחיל את המשימה בדרך הרגילה: רק אם המשחק באמת מציע אותה. false — לא ברצף */
export async function seqStart(ev, id) {
  if (!IN) return false; const raw = fs.readFileSync(IN, 'utf8');
  const r = await ev(async ([raw, id]) => {
    const T = window.__TC3D, S = T.api('missions'), wait = (ms) => new Promise((q) => setTimeout(q, ms)); localStorage['tc3d.save.seq9'] = raw; await T.load('seq9'); T.stepOnly(90); await wait(900); T.stepOnly(60);
    for (let i = 0; i < 40 && !S.available().some((a) => a.id === id); i++) { T.stepOnly(120); await wait(30); }
    const av = S.available().filter((a) => /^m\d/.test(a.id)).map((a) => a.id), a = S.available().find((q) => q.id === id), t = T.api('core').time ? T.api('core').time() : {};
    if (!a) return { av, ok: false }; if (S.pickStory) S.pickStory(id); if (Number.isFinite(a.x)) { const P = T.api('player'); if (P.mode() === 'drive') P.exit(true); P.teleport(a.x + 3, a.z + 3, 0); T.stepOnly(60); }
    if (!S.active()) S.start(id); T.stepOnly(20); /* מי שעומד ליד הדמות — המשימה כבר התחילה לבד */ return { av, ok: !!S.active() && S.active().id === id, day: t.day, tod: t.tod };
  }, [raw, id]);
  console.log(`   ברצף: מוצעות ${r.av.join(', ')} · יום ${r.day}, ${Number(r.tod || 0).toFixed(1)}`); if (!r.ok) { console.log(`✗ ${id} לא מוצעת או לא התחילה`); process.exit(3); } return true;
}
export async function seqSave(ev) { if (!OUT) return; const raw = await ev(async () => { const T = window.__TC3D; T.stepOnly(60); await T.save('seq9'); return localStorage['tc3d.save.seq9']; }); if (raw) fs.writeFileSync(OUT, raw); else console.log('✗ אין שמירה'); }
