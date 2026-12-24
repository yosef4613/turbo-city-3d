// שלושת סיפורי הדיג הם סיפורי צד רגילים (data/story/side/fishing_*.json, מנוע מכונה 79). כאן רק: מתי כל אחד נפתח
// (כשהשחקן כבר דג מספיק — דגל כללי '@g:<id>_ready'), אילו הושלמו, והמחברת של נסים ליומן.
export function createStories({ call, data, state, licence }) {
  // licence — רישיון שבלעדיו אי אפשר לסיים את הסיפור (נסים שולח לים העמוק)
  const opened = (o) => { const S = state(); return S.counts.total >= (o.total || 0) && S.counts.pond >= (o.pond || 0) && (!o.licence || licence(o.licence)); };
  const done = (id) => !!call('missions', 'isDone', 'ss_' + id);
  return {
    check() {
      for (const it of data.stories.list) {
        const flag = it.id + '_ready';
        if (!call('missions', 'flag', flag) && opened(it.open)) call('missions', 'setFlag', flag, true);
      }
    },
    done,
    ready: (id) => !!call('missions', 'flag', id + '_ready'),
    // המחברת של נסים: הטיפים לפי מין
    notebook: () => data.species.map((s) => ({ name: s.name, text: `${s.where} · ${s.when === 'כל היום' ? 'בכל שעה' : s.when} · ${s.bait}` })),
    status: () => data.stories.list.map((q) => ({ id: q.id, ready: !!call('missions', 'flag', q.id + '_ready'), done: done(q.id) })),
    toast(id) { const it = data.stories.list.find((q) => 'ss_' + q.id === id); if (it) call('ui', 'toast', it.toast, { kind: 'ok', icon: 'trophy', ms: 6000 }); },
  };
}
