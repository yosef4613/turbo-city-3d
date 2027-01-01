// "בקר" לבדיקות: מחליט כמו שחקן טוב (או רע / ישן), ונותן את ההוראה דרך F כמו במשחק. נטען לדף.
window.__towerBot = function (dbg, kind) {
  const T = window.__TC3D, M = T.api('missions'), sh = dbg.shift;
  for (const it of sh.active().filter((q) => q.req && q.hold <= 0)) {
    const o = it.opts, j = sh.judge(it); let k = -1;
    if (kind === 'bad') { if (!j.ok) k = 0; } else if (sh.rich) k = sh.advise(it); else if (it.req === 'land') {
      const doc = sh.S.items.find((q) => q.tag === 'doctor' && q.p !== it.p && q.p.phase === 'approach' && sh.eta(q.p) > sh.eta(it.p) && sh.eta(q.p) - sh.eta(it.p) < sh.GAP);
      k = doc ? 2 : j.ok ? 0 : j.gap != null && !it.p.slow ? 1 : sh.eta(it.p) < 20 ? 2 : -1;
    } else if (it.req === 'gate') k = j.ok ? o.findIndex((q) => q.good) : o.length - 1; else k = j.ok || o.length < 2 ? 0 : o.length - 1;
    if (k < 0) continue;
    dbg.sel = it; it.sel = k; M.trigger('interact');
    return it.name + ':' + o[k].id;
  }
  return null;
};
