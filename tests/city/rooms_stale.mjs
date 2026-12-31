#!/usr/bin/env node
// כניסה ישנה לא חוסמת דלת אחרת: "נכנסים" או "בתוך" מגה־מוטורס, כשיוסף כבר במקום אחר (משימה, דילוג, שמירה), ואז הולכים במקשים למחסן 228, לבית החולים, לארכיון ולבית.
// (30.12, m18: הכניסה למגה־מוטורס מ-m09 חסמה את מחסן 228)   TC3D_DIST=<בנייה> node tests/city/rooms_stale.mjs
import { open } from '../missions/probe_lib.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const h = await open(process.env.TC3D_DIST || 'dist', '&q=low', { width: 480, height: 270 }), real = (ms) => h.page.waitForTimeout(ms);
await h.ev(() => {
  const T = window.__TC3D, P = T.api('player'), RM = T.api('city').rooms(); if (P.mode() === 'drive') { P.exit(true); T.stepOnly(60); }
  window.__S = {
    from: (id) => { const d = RM.places().find((p) => p.id === id).doors[0]; P.teleport(d.sill[0] + d.out[0] * 4, d.sill[1] + d.out[1] * 4, Math.atan2(-d.out[0], d.out[1])); T.stepOnly(3); },
    walk: () => { T.input.hold('up'); for (let i = 0; i < 40 && RM.state() === 'out'; i++) T.stepOnly(10); T.input.clear(); return RM.state(); },
    st: () => [RM.state(), RM.building(), !!document.querySelector('[data-rooms-veil]'), P.controlEnabled ? P.controlEnabled() : null],
  };
});
const settle = async (want) => { for (let i = 0; i < 80; i++) { const s = await h.ev(() => window.__S.st()); if (s[0] === want) return s; await real(150); await h.ev(() => window.__TC3D.stepOnly(2)); } return h.ev(() => window.__S.st()); };
const out = async () => { await h.ev(() => { const RM = window.__TC3D.api('city').rooms(); if (RM.inside()) RM.exit(); }); await settle('out'); await h.ev(() => window.__TC3D.stepOnly(60)); };
for (const mode of ['נכנסים', 'בתוך']) for (const to of ['port', 'hospital', 'archive', 'home']) {
  await h.ev(() => { window.__S.from('mega'); window.__TC3D.api('city').rooms().enter('mega'); });
  if (mode === 'בתוך') await settle('in'); else await h.ev(() => window.__TC3D.stepOnly(3));
  const was = await h.ev(() => window.__S.st()[0]);
  if (to === 'home') {
    const r = await h.ev(async () => { const T = window.__TC3D, P = T.api('player'), H = T.api('home'), s = H.sill(); P.teleport(s.x + s.out[0] * 3, s.z + s.out[1] * 3, Math.atan2(-s.out[0], s.out[1])); T.stepOnly(3); T.input.hold('up'); for (let i = 0; i < 60 && !H.inside(); i++) { T.stepOnly(10); await new Promise((q) => setTimeout(q, 60)); } T.input.clear(); return [H.inside(), T.api('city').rooms().state()]; });
    ok(`${mode} מגה, ואז הולכים הביתה (היה: ${was})`, r[0] && r[1] === 'out', JSON.stringify(r)); await h.ev(() => { const T = window.__TC3D; T.api('home').exit && T.api('home').exit(); T.stepOnly(60); }); await real(300);
  } else {
    await h.ev((id) => window.__S.from(id), to); const a = await h.ev(() => window.__S.walk()), s = await settle('in');
    ok(`${mode} מגה, ואז הולכים אל ${to} (היה: ${was}, אחרי הליכה: ${a})`, s[0] === 'in' && s[1] === to, JSON.stringify(s)); await real(1500); const z = await h.ev(() => { window.__TC3D.stepOnly(10); return window.__S.st(); });
    ok('   ונשארים שם, בלי מסך חשוך', z[0] === 'in' && z[1] === to && !z[2], JSON.stringify(z)); await out();
  }
}
ok('יוצאים, וההליכה חופשית', await h.ev(() => { const T = window.__TC3D, P = T.api('player'); window.__S.from('hospital'); const p = P.position(); P.teleport(p.x, p.z, p.heading + Math.PI); T.input.hold('up'); T.stepOnly(90); T.input.clear(); const q = P.position(); return Math.hypot(q.x - p.x, q.z - p.z) > 1; }));
ok('אין שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | ')); await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
