// אנשים ברחוב מגיבים לרכב מעוצב (r9-mygarage): מי שעומד או הולך קרוב נעצר, מסתכל, לפעמים מנופף או מצלם בטלפון, ומדי פעם אומר מילה.
// רק לרכב שלך, כשהוא איטי או עומד, ורק אחרי שהותקנו עליו לפחות שני דברים שרואים. ככל שיש יותר — יותר אנשים, ומתחילים לצלם.
// ההתנהגות עצמה — peds.admire (peds/sim.js); כאן רק מתי ומה אומרים. בלי פרס, ובלי להפריע למשימה או לשיחה.
const LINES = {
  any: ['איזה רכב!', 'תראה מה הוא עשה ממנו', 'יפה מאוד. תתחדש!', 'זה מהמוסך של טורבו, אני בטוח'],
  rim: ['תראה את החישוקים!', 'החישוקים האלה, וואו', 'כמה עלו לך החישוקים?'], spoiler: ['איזו כנף!', 'עם הכנף הזאת הוא יכול להמריא'], wrap: ['איזו עטיפה, לא רואים כזאת כל יום', 'מי עשה לך את העטיפה?'],
  stk: ['המדבקות האלה פשוט מעולות', 'איפה עושים כאלה מדבקות?', 'תראה מה כתוב לו על הרכב!'], exhaust: ['שמעת את האגזוז הזה?'], calC: ['אפילו הקליפרים צבועים!'],
};
const KIDS = ['אבא, אני רוצה רכב כזה!', 'וואו! אפשר להצטלם לידו?', 'זה רכב של מירוצים?', 'תצפור! תצפור!'];

export function createAdmire({ ctx, call, partsOf }) {
  let acc = 0, wait = 4, talk = 25, last = '', stat = { looks: 0, words: 0, snaps: 0 }; const _v = {};
  const pick = (L) => { const q = L.filter((t) => t !== last), t = q[Math.floor(Math.random() * q.length)] || L[0]; last = t; return t; };
  return {
    update(dt) {
      talk -= dt; if ((acc += dt) < 0.5) return; wait -= acc; acc = 0; if (wait > 0) return; wait = 1.5;
      const vid = call('player', 'vehicle') || call('player', 'lastVehicle'), v = vid && (call('vehicles', 'getInto', vid, _v) || null); if (!v || Math.abs(v.speed || 0) > 9) return;
      const st = partsOf(vid), n = st ? st.n : 0; if (n < 2) return; const P = call('player', 'position'); if (!P || (P.x - v.x) ** 2 + (P.z - v.z) ** 2 > 900) return;
      if (Number(call('police', 'wanted')) > 0 || call('ui', 'isCine')) return;
      const L = call('peds', 'admire', v.x, v.z, 15, { max: n > 5 ? 3 : n > 3 ? 2 : 1, snap: n > 3 ? 0.4 : 0.12 }); if (!L || !L.length) return;
      wait = 5 + Math.random() * 6; stat.looks += L.length; stat.snaps += L.filter((a) => a.snap).length; ctx.emit('garage:admired', { vid, n: L.length });
      if (talk > 0 || call('ui', 'talking') || call('missions', 'active') || call('audio', 'speaking')) return; talk = 45 + Math.random() * 40;
      const kid = L.find((a) => a.kid), keys = Object.keys(LINES).filter((k) => k !== 'any' && st[k]); stat.words++;
      call('ui', 'subtitle', kid ? 'ילד ברחוב' : 'עובר אורח', pick(kid && Math.random() < 0.7 ? KIDS : keys.length && Math.random() < 0.75 ? LINES[keys[Math.floor(Math.random() * keys.length)]] : LINES.any), 3200);
    },
    info: () => ({ ...stat }), hurry() { wait = 0; talk = 0; },
  };
}
