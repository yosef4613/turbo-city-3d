// "שחקן" לבדיקות קריירות הרחוב (careers/run.js): עובר על המשימות הקטנות אחת־אחת — מציב את יוסף / הרכב במקום ולוחץ F.
// נטען כטקסט בדף, אחרי helpers.js. window.__CAREER — העבודה שרצה (רק ב-?test).
(function () {
  const T = () => window.__TC3D, A = (n) => T().api(n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const J = {
    open(job) { window.__jobs.prepare(); A('economy').unlock('jobs:' + job); T().step(5); },
    // מתחיל מצב מסוים: מתחילים ומבטלים עד שהוא מגיע (המצבים מתחלפים)
    start(job, name) {
      const M = A('missions');
      for (let i = 0; i < 12; i++) {
        if (!M.startJob(job)) return null;
        const a = M.active();
        if (!name || a.title.includes(name)) { for (let k = 0; k < 400 && M.active() && M.active().intro; k++) T().step(10); T().step(4); return M.active(); }
        M.abort(); T().step(4);
      }
      return null;
    },
    // צעד אחד: עושה את מה שהמשימה הקטנה מבקשת. hooks: { choose(q, options) → אינדקס, post… }
    act(hooks = {}) {
      const R = window.__CAREER, P = A('player'), V = A('vehicles'), M = A('missions'), a = M.active();
      if (!a || !R || !R.cur) return false;
      const t = R.cur;
      if (R.choosing) { J.answer(hooks.choose ? hooks.choose(R.choosing.q, R.choosing.options, R) : 0); T().step(6); return true; }
      if (a.need === 'role' || a.need === 'vehicle') { const v = V.get(a.needVid); if (v) { if (P.vehicle()) P.exit(true); P.teleport(v.x + 1.1, v.z, v.heading); T().step(1); P.enter(a.needVid); T().step(4); if (P.vehicle() !== a.needVid) T().step(80); } return true; }
      const at = t.at ? t.at(R) : null, foot = R.st.req && R.st.req.foot, ride = !foot && (t.park || (R.st.req && (R.st.req.role || R.st.req.vehicle)));
      if (hooks.task && hooks.task(t, R, at) === true) return true;
      if (at) {
        if (ride && P.vehicle()) { const h = t.park && t.park.h !== undefined ? (typeof t.park.h === 'function' ? t.park.h(R) : t.park.h) : A('player').position().heading; V.teleport(P.vehicle(), { x: at.x, z: at.z, heading: h }); } else {
          if (P.vehicle()) { P.exit(true); T().step(3); }
          P.teleport(at.x, at.z, at.h != null ? at.h + Math.PI : 0);
        }
        T().step(3);
      }
      if (t.f || t.hold) M.trigger('interact');
      T().step(8);
      return true;
    },
    answer(i) { const b = document.querySelectorAll('.choice.on .opts button')[i]; if (b) b.click(); },
    async run(hooks = {}, max = 500) {
      const M = A('missions'), log = [], m0 = A('economy').money();
      let last = '';
      for (let i = 0; i < max && M.active(); i++) {
        const R = window.__CAREER, id = R && R.cur ? R.cur.id : '-';
        if (id !== last) { log.push(id); last = id; }
        J.act(hooks);
        if (i % 5 === 0) { T().render(); await sleep(0); }
      }
      T().step(5);
      return { log, done: !M.active(), paid: A('economy').money() - m0, still: M.active() ? M.active().objective : null };
    },
    // לצילומים: מגיעים למשימה קטנה מסוימת, ומעמידים מצלמה מול נקודה (f קדימה, r ימינה, u למעלה — לפי h שלה)
    async upto(id, n = 400) { for (let i = 0; i < n && A('missions').active() && !(window.__CAREER.cur && window.__CAREER.cur.id === id); i++) { J.act(window.__hooks || {}); T().render(); await sleep(0); } return window.__CAREER && window.__CAREER.cur && window.__CAREER.cur.id; },
    st(n) { for (let i = 0; i < n; i++) { T().step(1); T().render(); } },
    async foot(d = 0) { const R = window.__CAREER, P = A('player'), a = R.cur.at(R); if (P.vehicle()) { P.exit(true); T().step(3); } P.teleport(a.x + Math.sin(a.h || 0) * d, a.z - Math.cos(a.h || 0) * d, (a.h || 0) + Math.PI); J.st(4); for (let i = 0; i < 12; i++) { await sleep(120); T().render(); } J.st(16); return { ...a, y: P.position().y }; },
    see(at, f, r, u, ly = 1.1, fov = 50) { const h = at.h || 0, y = at.y != null ? at.y : 0; A('player').cameraCut({ x: at.x + Math.sin(h) * f + Math.cos(h) * r, y: y + u, z: at.z - Math.cos(h) * f + Math.sin(h) * r, lx: at.x, ly: y + ly, lz: at.z, duration: 90, then: 'back', fov, hard: true }); for (const e of document.querySelectorAll('.phone-wrap,.mbrief')) e.classList.remove('on'); J.st(6); },
    // מה נשאר בעולם אחרי העבודה
    left() {
      const s = A('render').scene(), out = [];
      s.traverse((o) => { if (/^(career-|crr-|real-actions$)/.test(o.name || '')) out.push(o.name); });
      const N = A('npc'), men = N && N.list ? N.list().filter((x) => /^(crr|tour|cw)-/.test(x)) : [];
      return { objs: out, men, ctl: A('player').controlEnabled(), act: A('player').action(), choice: !!document.querySelector('.choice.on'), hud: [...document.querySelectorAll('.tc-crr')].some((e) => e.style.display !== 'none'), fx: 0 };
    },
  };
  window.__careers = J;
})();
