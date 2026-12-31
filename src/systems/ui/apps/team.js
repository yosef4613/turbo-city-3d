// אפליקציה: צוות טורבו (team) — ריבי בראש המסך, המשימה הפעילה, משימות זמינות, 5 העבודות (+ הצילומים של מרדכי) ופרקי הסיפור.
// כל עבודה: אייקון, שם, דרגה (rankName + פס התקדמות ל-XP הבא), התשלום הצפוי (economy.jobQuote — טווח לפי מרחק טיפוסי
// של העבודה, בלי בונוס ועם בונוס מלא) והתחלה מהטלפון (missions.startJob → סגירה + הודעה). עבודה נעולה — עם הסיבה.
// ה-DOM נבנה רק באירוע (job:* / mission:* / money:changed → refresh).
import './apps.css';

// מתי נפתחת כל עבודה (העתק של JOB_AFTER במשימות — לטקסט "נפתחת אחרי…" בלבד)
const JOB_AFTER = { delivery: 'm05', taxi: 'm05', tow: 'm04', ambulance: 'm07', ground: 'm07', port: 'm16', photo: 'm05', races: 'm06' };
// המזהה ב-economy (missions: races · economy: racing)
const ECON_ID = { races: 'racing' };
const ICON = { taxi: 'car', delivery: 'briefcase', ambulance: 'cross', tow: 'crane', ground: 'plane', port: 'anchor', races: 'flag', racing: 'flag', photo: 'eye' };
const COLOR = { taxi: 'tc-gold', delivery: 'tc-blue', ambulance: 'tc-red', tow: 'tc-warn', ground: 'tc-gold', port: 'tc-blue', races: 'tc-ok', racing: 'tc-ok', photo: 'tc-blue' };
const DESC = {
  delivery: 'חבילות ברחבי העיר — מהר יותר, בונוס זמן',
  taxi: 'נוסעים מנקודה לנקודה — טיפ על נסיעה חלקה',
  ambulance: 'משמרת של כמה קריאות — נסיעה עדינה משתלמת', // המספר — מ-side.json (shiftLength), ב-create
  tow: 'רכב תקוע אל המוסך — בלי שריטה',
  ground: 'בשדה התעופה: לתדלק מטוס, לפרוק מזוודות או לדחוף מטוס מהשער',
  port: 'אצל יעקב בשער הנמל: הובלה, ספירה, מלגזה (דרגה 2) ומנוף (דרגה 3)',
  photo: 'צילומים ל"קול טורבו" של מרדכי',
  races: 'מירוצי רחוב — פרס למקום הראשון',
};
// מרחקים טיפוסיים (מ' על הכביש) — לפי התבניות ב-data/story/side.json (minDist..maxDist × 1.3 בגלל הפניות)
const shift = { n: 3 }; // קריאות במשמרת אמבולנס
function quoteInfos(id) {
  switch (id) {
    case 'delivery': return [{ distance: 780 }, { distance: 3380, timeUsed: 0 }];
    case 'taxi': return [{ distance: 650 }, { distance: 3900, smooth: 1 }];
    case 'ambulance': { const n = shift.n, lo = n * 520, hi = n * 1690, b = n * 50; return [{ distance: lo, timeLimit: b + 0.16 * lo }, { distance: hi, timeLimit: b + 0.16 * hi, damage: 0 }]; }
    case 'tow': return [{ distance: 910 }, { distance: 2340, damage: 0 }];
    case 'ground': return [{ distance: 600 }, { distance: 1200, damage: 0 }];
    case 'port': return [{ timeLimit: 330 }, { timeLimit: 600, damage: 0 }];
    case 'racing': return [{ prize: 500, place: 1 }, { prize: 1500, place: 1 }];
    default: return null;
  }
}

export default function create(K) {
  const { U, tok, h, num, fmtMoney, iconEl, avatarEl, sec, empty, item, btn } = K;
  const onView = () => { const v = K.view(); return K.isOpen() && v && v.app === 'team'; };
  U.ctx.data.json('story/side.json').then((d) => {
    const n = d && d.jobs && d.jobs.ambulance && d.jobs.ambulance.template && d.jobs.ambulance.template.shiftLength;
    if (n > 0) { shift.n = n; DESC.ambulance = `משמרת של ${n} קריאות — נסיעה עדינה משתלמת`; }
  }).catch(() => { /* נשאר הטקסט הכללי */ });

  // שם לעבודה הפעילה ('job:delivery' → "משלוחים")
  function jobTitle(id, mJobs) {
    const [k, rest] = String(id).split(':');
    if (k === 'job') { const j = mJobs.find((x) => x.id === rest); return j ? j.name : 'עבודה'; }
    if (k === 'race') return 'מירוץ';
    if (k === 'photo') return 'צילום ל"קול טורבו"';
    return id;
  }
  function fmtTime(s) { const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }

  // התשלום הצפוי: {text, label} — "₪X–Y" או "~₪X"
  function payOf(eid) {
    const infos = quoteInfos(eid) || (career(eid) && career(eid).quote) || [{ distance: 700 }, { distance: 2400, smooth: 1, damage: 0 }];
    if (!infos) return null;
    const qs = infos.map((i) => U.api('economy', 'jobQuote', eid, i)).filter((q) => q && Number.isFinite(q.pay));
    if (!qs.length) return null;
    const tot = qs.map((q) => (q.total != null ? q.total : q.pay)).filter((x) => x > 0);
    if (!tot.length) return null;
    const lo = Math.min(...tot), hi = Math.max(...tot);
    const text = lo === hi || hi - lo < 20 ? '~' + fmtMoney(lo) : fmtMoney(lo) + '–' + fmtMoney(hi).replace('₪', '');
    const q = qs[qs.length - 1];
    return { text, label: q.label || '', env: q.mul && q.mul.env > 1 ? q.mul.env : 0, rankMul: q.mul && q.mul.rank > 1 ? q.mul.rank : 0 };
  }

  // הקריירות החדשות (r5-careers, missions/jobs/careers): התיאור, הצבע וטווח השכר מגיעים מהמודול של כל קריירה
  const career = (id) => (U.api('missions', 'careers') || []).find((c) => c.id === id) || null;
  const desk = () => { try { return (U.ctx.api('missions') || {}).desk || null; } catch { return null; } };
  function lockReason(j, list) {
    if (j.lic) { const D = desk(); return (D && D.reason(j.id)) || 'נדרש רישיון'; }
    const after = JOB_AFTER[j.id] || j.after;
    if (after && !(U.api('missions', 'isDone', after))) {
      const m = list.find((x) => x.id === after);
      return m && m.title ? 'נפתחת אחרי המשימה: ' + m.title : 'תיפתח בהמשך הסיפור';
    }
    if (j.id === 'photo') return 'כל הצילומים כבר צולמו';
    if (j.id === 'races') return 'המירוצים הבאים ייפתחו בהמשך';
    return 'תיפתח בהמשך';
  }

  function startJob(j) {
    if (U.api('missions', 'active')) { U.toast('קודם לסיים את המשימה הפעילה', { kind: 'warn', icon: 'missions' }); return; }
    if (U.api('missions', 'startJob', j.id)) { U.toast('עבודה: ' + j.name + ' — יוצאים לדרך!', { kind: 'ok', icon: ICON[j.id] || (career(j.id) || {}).icon || 'missions' }); K.close(); }
    else U.toast('העבודה לא זמינה כרגע', { kind: 'warn' });
  }

  function jobCard(j, ej, busy, list) {
    const avail = !!j.available && !busy;
    const cr = career(j.id), icon = ICON[j.id] || (cr && cr.icon) || 'missions';
    const col = tok[COLOR[j.id] || (cr && cr.color) || 'tc-blue'] || tok['tc-blue'];
    const D = desk(), sp = D && ej ? D.special(j.id) : null;
    const pay = ej ? payOf(ECON_ID[j.id] || j.id) : null;
    const reason = !j.available ? lockReason(j, list) : busy ? 'קודם לסיים את המשימה הפעילה' : null;
    const side = avail ? h('span', { class: 'pill ok jb-go', text: 'התחל' }) : h('span', { class: 'jb-lock' }, iconEl('lock', 16, tok['tc-mut']));
    // שורה 2: התשלום הצפוי (מימין) והדרגה (משמאל)
    const payEl = pay ? h('div', { class: 'jb-pay' }, h('small', { text: j.id === 'races' ? 'פרס' : 'תשלום צפוי' }), h('b', {}, num(pay.text)))
      : j.id === 'photo' ? h('div', { class: 'jb-pay' }, h('small', { text: 'תשלום' }), h('b', { text: 'לפי הצילום' })) : h('div', { class: 'jb-pay' });
    const rankPill = ej ? h('span', { class: 'pill' + (ej.rank > 1 ? ' gold' : '') }, ej.rankName || 'מתחיל', ' · ', 'דרגה ', num(ej.rank)) : null;
    // שורה 3: ההתקדמות לדרגה הבאה
    const meter = ej ? h('div', { class: 'jb-rank' },
      h('div', { class: 'meter' }, h('i', { style: { width: Math.round((ej.progress || 0) * 100) + '%' } })),
      h('small', { class: 'jb-xp' }, ej.next != null ? [num((ej.xp || 0) + '/' + ej.next), ' XP'] : 'דרגה מרבית')) : null;
    const extra = [];
    if (pay && pay.env) extra.push('בונוס לילה/סערה ×' + pay.env);
    if (ej && ej.count) extra.push('בוצעה ' + ej.count + ' פעמים · הרווחת ' + fmtMoney(ej.earned));
    // משימה מיוחדת לדרגה (074v_econ econSpecialFor): העבודה הבאה בלי אף פגיעה — פי 2
    if (sp && sp.armed) extra.push('משימה מיוחדת · דרגה ' + sp.armed + ' — העבודה הבאה בלי פגיעה, פי 2');
    const spBtn = sp && sp.rank && !sp.armed && j.available ? btn('קבל משימה מיוחדת · דרגה ' + sp.rank, () => { D.arm(j.id); K.refresh(); }, '', 'trophy') : null;
    const card = h('button', { class: 'jb-card tc-interactive' + (avail ? '' : ' locked'), data: { nav: '1', id: 'job_' + j.id, job: j.id }, vars: { '--jc': col }, on: { click: () => (avail ? startJob(j) : U.toast(reason || 'העבודה נעולה', { kind: 'info', icon: 'lock' })) } },
      h('div', { class: 'jb-row' },
        h('div', { class: 'jb-ic' }, iconEl(icon, 26, col)),
        h('div', { class: 'jb-tx' }, h('b', { text: j.name + (sp && sp.gold ? ' 🥇' : '') }), h('small', { class: reason && !j.available ? 'why' : '', text: reason || DESC[j.id] || (cr && cr.desc) || '' })),
        side),
      h('div', { class: 'jb-row2' }, payEl, rankPill),
      meter,
      extra.length ? h('small', { class: 'jb-extra', text: extra.join(' · ') }) : null);
    return spBtn ? h('div', { class: 'jb-wrap' }, card, spBtn) : card;
  }

  function view() {
    const rivi = U.char('rivi');
    const act = U.api('missions', 'active');
    const list = U.api('missions', 'list') || [];
    const avail = list.filter((m) => m.status === 'available' && !/^esc_/.test(m.id)); // חדרי הבריחה — ברשימה משלהם
    const done = list.filter((m) => m.status === 'done');
    const mJobs = (U.api('missions', 'jobs') || []).filter(Boolean);
    const eJobs = (U.api('economy', 'jobs') || []).filter(Boolean);
    const out = [];
    // ריבי
    const openJobs = mJobs.filter((j) => j.available).length;
    const greet = act ? 'יש לנו משימה פתוחה. אני על המפה איתך.'
      : avail.length ? `יש ${avail.length === 1 ? 'משימה אחת שמחכה' : avail.length + ' משימות שמחכות'} לצוות.`
        : openJobs ? 'שקט בסיפור כרגע — אבל יש עבודות פתוחות. כסף קטן, כסף טוב.' : 'שקט כרגע. ברגע שיהיה משהו — אני שולחת הודעה.';
    const totals = eJobs.reduce((a, j) => ({ n: a.n + (j.count || 0), m: a.m + (j.earned || 0) }), { n: 0, m: 0 });
    out.push(h('div', { class: 'rivi tm-rivi' }, avatarEl(rivi, 50),
      h('div', { class: 'tm-rivi-tx' }, h('p', {}, h('b', { text: 'ריבי: ' }), greet),
        totals.n ? h('small', {}, 'הצוות: ', num(totals.n), ' עבודות · ', num(fmtMoney(totals.m))) : null)));
    // משימה פעילה
    if (act) {
      const m = list.find((x) => x.id === act.id) || {};
      const isJob = String(act.id).startsWith('job:') || String(act.id).startsWith('race:') || String(act.id).startsWith('photo:');
      out.push(sec(isJob ? 'עבודה פעילה' : 'משימה פעילה'));
      out.push(h('div', { class: 'ph-card mis-active' },
        h('div', { class: 'pill gold', text: m.chapter ? 'פרק ' + m.chapter : isJob ? 'עבודה' : 'משימה' }),
        h('div', { class: 'o', text: m.title || act.title || jobTitle(act.id, mJobs) }),
        h('small', { class: 'tm-obj', text: act.objective || '' }),
        act.timeLeft != null ? h('div', { class: 'tm-time' }, h('span', { class: 'pill red' }, 'נשאר ', num(fmtTime(act.timeLeft)))) : null,
        act.target ? h('div', { class: 'tm-acts' }, btn('נווט ליעד', () => U.setGps({ x: act.target.x, z: act.target.z }, { mission: true, label: act.objective }), '', 'nav')) : null));
    } else if (U.objective && U.objective()) {
      out.push(sec('המטרה עכשיו'));
      const tg = U.gpsRoute && U.gpsRoute();
      out.push(h('div', { class: 'ph-card mis-active' }, h('div', { class: 'pill gold', text: 'משימה' }), h('div', { class: 'o', text: U.objective() }),
        tg && tg.mission ? h('small', { class: 'tm-obj', text: 'ה-GPS מסומן במפה' }) : null));
    }
    // זמינות
    if (avail.length) {
      out.push(sec('זמינות עכשיו'));
      for (const m of avail.slice(0, 8)) {
        const giver = U.char(m.giver);
        out.push(item(m.id, avatarEl(giver || rivi, 38), m.title, (giver ? giver.short || giver.name : 'ריבי') + (m.chapter ? ' · פרק ' + m.chapter : ''), h('span', { class: 'pill gold', text: 'התחל' }), () => {
          if (U.api('missions', 'start', m.id)) { U.toast('משימה: ' + m.title, { kind: 'ok' }); K.close(); }
          else U.toast('המשימה לא זמינה כרגע', { kind: 'warn' });
        }));
      }
    }
    // חדרי הבריחה: משימות צד עם קושי, התקדמות וכוכבים (missions.escapeRooms)
    const esc = U.api('missions', 'escapeRooms') || [];
    if (esc.length) {
      out.push(sec('חדרי בריחה'));
      for (const r of esc) {
        const on = !!r.run, won = r.wins > 0, stars = r.best ? h('span', { class: 'es-stars', title: 'כוכבים', dir: 'ltr' }, ...[1, 2, 3].map((k) => h('i', { class: k <= r.best.stars ? 'on' : '', text: '★' }))) : null;
        const what = on ? `${r.level} · ${r.run.n != null ? `${r.run.n} מתוך ${r.run.of} חידות` : r.run.label}` : won ? `${r.level} · הושלם` : `${r.level} · ${r.near || ''}`;
        out.push(h('div', { class: 'es-row', vars: { '--ec': (r.color && r.color[1]) || '' } }, item(r.id, h('div', { class: 'jb-ic' }, iconEl('key', 24, (r.color && r.color[1]) || tok['tc-gold'])), r.name, what, stars && !on ? stars : h('span', { class: 'pill gold', text: on ? 'להמשיך' : 'להיכנס' }), () => {
          if (act) { U.toast('קודם לסיים את המשימה הפעילה', { kind: 'warn', icon: 'missions' }); return; }
          K.close(); if (won && !on) U.escapeHall({ pick: r.room }); else if (!U.api('missions', 'start', r.id)) U.toast('אי אפשר להיכנס עכשיו', { kind: 'warn' });
        }), on ? h('div', { class: 'meter es-bar' }, h('i', { style: { width: Math.max(3, Math.round((r.run.k || 0) * 100)) + '%' } })) : null));
      }
    }
    // העבודות: הרשימה של missions (מה אפשר להתחיל), הדרגות והשכר — של economy
    const rows = mJobs.length ? mJobs : eJobs.map((e) => ({ id: e.id === 'racing' ? 'races' : e.id, name: e.name, available: false }));
    if (rows.length) {
      out.push(sec('עבודות'));
      const busy = !!act;
      for (const j of rows) {
        const eid = ECON_ID[j.id] || j.id;
        const ej = eJobs.find((e) => e.id === eid) || null;
        out.push(jobCard(j, ej, busy, list));
      }
    }
    // פרקים
    const chs = (U.chapters && U.chapters()) || [];
    if (chs.length) {
      out.push(sec('הסיפור — צוות טורבו וסוד המגדלור'));
      const doneSet = new Set(done.map((m) => m.id).concat((U.api('missions', 'progress') || {}).done || []));
      out.push(h('div', { class: 'ph-card' }, ...chs.map((c) => {
        const n = (c.missions || []).filter((id) => doneSet.has(id)).length;
        const f = c.missions && c.missions.length ? n / c.missions.length : 0;
        return h('div', { class: 'chap' }, h('div', { class: 'n' }, h('b', { text: 'פרק ' + c.num }), h('small', { text: c.name || '' })), h('div', { class: 'meter' }, h('i', { style: { width: Math.round(f * 100) + '%', background: c.color || '' } })), num(n + '/' + (c.missions || []).length));
      })));
    }
    if (!act && !avail.length && !rows.length && !chs.length) out.push(empty('missions', 'אין משימות כרגע. ריבי תשלח הודעה כשמשהו יגיע.'));
    return out;
  }

  return {
    views: { team: view },
    onEvent(type) {
      if (!onView()) return;
      if (type.startsWith('job:') || type.startsWith('mission:') || type === 'money:changed' || type === 'story:chapter' || type === 'economy:unlocked') K.refresh();
    },
  };
}
