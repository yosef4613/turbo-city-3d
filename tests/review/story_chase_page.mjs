// הנהג של המרדף ב-m13 (רץ בתוך הדף): נוסע אחרי העקבות של האפור, במקשים. משמש את story_chase.mjs ואת הריצה הרצופה.
export const chasePage = (d) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), I = T.input, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    if (d.start) { M.start('m13', { force: true }); T.step(60); }
    const keys = {}, set = (k, v) => { if (!!keys[k] !== v) { keys[k] = v; if (v) I.hold(k); else I.release(k); } }, off = () => { for (const k in keys) set(k, false); };
    const S = { t: 0, tr: [], seen: [], back: 0, stillT: 0, backs: 0, stuck: 0, gaps: [], ev: [], tries: 1, last: '' };
    window.__chase = (ticks, lose) => {
      const end = S.t + ticks;
      while (S.t < end) {
        const a = M.active();
        if (!a) { off(); return { fail: true, ...S, tr: 0, seen: 0 }; }
        const k = a.stepId + '/' + a.phase + '/' + (a.need || ''); if (k !== S.last) { S.last = k; S.ev.push([Math.round(S.t / 60), k, a.objective]); S.tr = []; }
        if (a.stepId !== 'm13.s1' || a.phase === 'mini_end') { off(); return { win: true, ...S, tr: 0, seen: 0 }; }
        if (a.need) { off(); const vid = a.needVid, v = vid && V.get(vid); if (v) { P.teleport(v.x, v.z, v.heading); T.step(1); P.enter(vid, true); } T.step(30); S.t += 30; continue; }
        if (a.phase === 'mini_spy') { const me = P.vehicle(); if (a.target && me) { V.teleport(me, { x: a.target.x, z: a.target.z, heading: V.get(me).heading }); T.step(60); S.t += 60; } else { set('lookBack', true); T.step(15); S.t += 15; } continue; }
        set('lookBack', false);
        const g = (T.api('ui').markers() || []).find((q) => q.id === 'm13:grey'), me = P.vehicle(), v = me && V.get(me);
        if (g && v && lose && !S.far) { S.far = 1; V.teleport(me, { x: v.x + 420, z: v.z + 420, heading: 0 }); } // הלך לאיבוד: רק כך מפסידים, כי האפור מחכה למי שמפגר
        if (!g || !v || lose) { off(); T.step(6); S.t += 6; if (g && v && S.t % 600 < 6) S.gaps.push(Math.round(Math.hypot(g.x - v.x, g.z - v.z))); continue; }
        if (!S.tr.length && T.m13path) { const N = (q) => { let b = 0, e = 1e9; T.m13path.forEach((c, i) => { const z = Math.hypot(c[0] - q.x, c[1] - q.z); if (z < e) { e = z; b = i; } }); return b; }, i = N(v), j = N(g); if (j > i) S.tr = T.m13path.slice(i, j).map((c) => [c[0], c[1]]); } // אחרי "נסה שוב": הדרך אל הסימן, כמו במפה
        const l = S.tr[S.tr.length - 1]; if (!l || Math.hypot(l[0] - g.x, l[1] - g.z) > 1.2) S.tr.push([g.x, g.z]);
        let bi = 0, bd = 1e9; S.tr.forEach((q, i) => { const e = Math.hypot(q[0] - v.x, q[1] - v.z); if (e < bd) { bd = e; bi = i; } });
        const sp = Math.abs(v.speed || 0), gap = Math.hypot(g.x - v.x, g.z - v.z), at = (m) => { let j = bi, L = 0; while (j < S.tr.length - 1 && L < m) { L += Math.hypot(S.tr[j + 1][0] - S.tr[j][0], S.tr[j + 1][1] - S.tr[j][1]); j++; } return S.tr[j]; };
        const q = at(3.5 + sp * 0.55), far = at(7 + sp * 1.3), dir = (z) => wrap(Math.atan2(z[0] - v.x, -(z[1] - v.z)) - v.heading);
        S.seen.push([dir(q), dir(far)]); const [e, ef] = S.seen[Math.max(0, S.seen.length - 1 - Math.round(d.lag / d.every))];
        if (S.t % 600 < d.every) S.gaps.push(Math.round(gap));
        if (S.back > 0) { S.back -= d.every; set('up', false); set('down', true); set('left', e > 0.05); set('right', e < -0.05); if (S.back <= 0) S.stillT = 0; } else {
          const vm = gap < 11 ? 2 : Math.min(d.top, Math.abs(ef) > 0.9 ? 4 : Math.abs(ef) > 0.45 ? 7 : Math.abs(ef) > 0.2 ? 11 : d.top);
          set('up', sp < vm); set('down', sp > vm + 1.5); set('left', e < -d.dead); set('right', e > d.dead);
          S.stillT = sp < 0.6 && gap > 14 ? S.stillT + d.every : 0; if (S.stillT > 50) { S.back = 75; S.backs++; }
        }
        T.step(d.every); S.t += d.every;
      }
      return { t: S.t, gap: S.gaps[S.gaps.length - 1] };
    };
    window.__retry = () => { off(); S.tries++; S.last = ''; S.seen = []; S.tr = []; I.tap('mission'); T.step(120); };
  };
