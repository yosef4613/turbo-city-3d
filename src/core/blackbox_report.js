// הקופסה השחורה — הטקסט של "דוח תקיעות" (סבב 4, מכונה 47). קצר, בעברית, להדבקה בצ'אט.
const CAUSE = {
  shader: 'הכנת שיידרים', idle: 'עבודה דחויה', build: 'בנייה בעולם', system: 'חישוב של מערכת', upload: 'העלאה לכרטיס המסך', draw: 'ציור', gc: 'ניקוי זיכרון',
  save: 'שמירה', script: 'קוד מחוץ לפריים', layout: 'עדכון המסכים (DOM)', gpu: 'כרטיס המסך / הדפדפן', outside: 'מחוץ למשחק (לא ידוע)', slow: 'קצב נמוך קבוע', mixed: 'פריים כבד (כמה מערכות יחד)',
};
export const causeName = (c) => CAUSE[c] || c;
const AUD = { underrun: 'השמע נקטע ברמקול', suspended: 'השמע הושהה', 'voice-cut': 'משפט נחתך באמצע', 'voice-soft': 'דיבור נעצר בסוף מילה או משפט', late: 'קטע התחיל באיחור', cut: 'קטע נעצר באמצע', stream: 'שידור חי / יוטיוב נתקע', source: 'תחנה עברה לגיבוי' };
export const audioName = (k) => AUD[k] || k;
const WHY = {
  station: 'הוחלפה תחנה', 'exit-car': 'יציאה מהרכב', mission: 'שלב במשימה', call: 'שיחה אחרת התחילה', replaced: 'קול אחר החליף אותו', skip: 'השחקן דילג', timeout: 'עבר הזמן', error: 'שגיאה', pause: 'הפסקה', load: 'טעינת שמירה',
  mode: 'מעבר מסך', unknown: 'לא ידוע', 'with-stall': 'בזמן שהמשחק נתקע', 'no-stall': 'בלי תקיעה במשחק', buffer: 'חיכה לרשת', fail: 'נכשל', stop: 'המשחק עצר', flash: 'מבזק', end: 'חזר',
};
const why = (w) => WHY[w] || w;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const secs = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(1) + ' שנ׳' : Math.round(ms) + ' מ"ש');
const QN = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה', auto: 'אוטומטית' };

function place(w) {
  if (!w) return '';
  return [w.inside ? 'בתוך ' + w.inside : w.place, `(${w.x},${w.z})`, w.inside ? '' : w.car ? `ברכב ${w.kmh} קמ"ש` : 'ברגל', w.mission ? 'משימה ' + w.mission : '', w.mode && w.mode !== 'play' ? 'מצב ' + w.mode : ''].filter(Boolean).join(' · ');
}
function stallLine(s) {
  const d = [];
  if (s.sys && s.sys.length) d.push(s.sys.map(([k, v]) => `${k} ${v}`).join(', '));
  if (s.mk) d.push(`${s.mk[0]} ${s.mk[1]}`);
  if (s.idle > 8) d.push(`דחויה ${s.idle}${s.idleKey ? ' ' + s.idleKey : ''}`);
  if (s.gap > 20) d.push(`מחוץ לפריים ${s.gap}`);
  if (s.dProg > 0) d.push(`+${s.dProg} שיידרים`);
  if (s.gc) d.push('ניקוי זיכרון');
  if (s.files && s.files.length) d.push('קבצים: ' + s.files.join(', '));
  if (s.loaf && s.loaf.top && s.loaf.topMs > 0.3 * s.ms && s.cause !== 'script') d.push(`${s.loaf.top} ${s.loaf.topMs}`);
  return `${mmss(s.t)} ${secs(s.ms)} ${causeName(s.cause)}${s.what ? ': ' + s.what : ''}\n   ${place(s.w)}${s.w && s.w.q ? ' · ' + (QN[s.w.q] || s.w.q) : ''}${d.length ? '\n   [' + d.join(' · ') + ']' : ''}`;
}
function session(S, full) {
  const L = [], min = Math.max(0.1, (S.playSec || 0) / 60);
  L.push(`שוחק ${mmss(S.playSec || 0)} דק׳ · ${S.frames ? (S.frames / Math.max(1, S.playSec)).toFixed(0) : 0} פריימים בשנייה בממוצע`);
  L.push(`תקיעות מעל 80 מ"ש: ${S.nStall} (${(S.nStall / min).toFixed(1)} בדקה, ביחד ${secs(S.msStall)})`);
  for (const [c, b] of Object.entries(S.by).sort((a, b) => b[1].ms - a[1].ms).slice(0, full ? 8 : 4)) L.push(`  ${causeName(c)}: ${b.n} · ביחד ${secs(b.ms)} · הארוכה ${secs(b.max)}`);
  const w = (S.worst || []).slice(0, full ? 6 : 3);
  if (w.length) L.push('הארוכות:', ...w.map((s) => '• ' + stallLine(s)));
  const A = S.audio;
  if (A) {
    L.push(`שמע: מצב ${A.state}${A.station ? ' · תחנה ' + A.station : ''}${A.latency ? ` · השהיה ${A.latency} מ"ש` : ''} · נקטע ברמקול ${A.underN} פעמים (${secs(A.underMs)})${A.src === 'clock' ? ' [לפי השעון]' : ''}`);
    if (A.suspendedNow) L.push(`  השמע מושהה כבר ${secs(A.suspendedNow)}`);
    for (const [k, b] of Object.entries(A.by || {}).sort((a, b) => b[1].n - a[1].n)) if (k !== 'underrun') L.push(`  ${audioName(k)}: ${b.n}${b.ms ? ' · ביחד ' + secs(b.ms) : ''}`);
    for (const [t, k, ms, what, y] of (A.list || []).slice(full ? -10 : -4)) L.push(`• ${mmss(t)} ${audioName(k)}${what ? ' ' + what : ''}${ms ? ' ' + secs(ms) : ''}${y ? ' — ' + why(y) : ''}`);
  }
  for (const m of (S.marks || []).slice(full ? -3 : -2)) {
    L.push(`★ "עכשיו נתקע לי" ב-${mmss(m.t)}: ${place(m.w)}`, `   10 השניות שלפני: ${m.f.fps} fps · הפריים הארוך ${m.f.max} מ"ש · מעל 50: ${m.f.o50} · שמע ${m.audio.state}`);
    if (m.stalls.length) L.push('   תקיעות: ' + m.stalls.map(([t, ms, c, x]) => `${mmss(t)} ${ms} ${causeName(c)}${x ? ' ' + x : ''}`).join(' | '));
    if (m.ev.length) L.push('   קרה: ' + m.ev.map((e) => `${mmss(e[0])} ${e[2]}`).join(' | '));
  }
  const er = (S.ev || []).filter((e) => e[1] === 'err').slice(-3);
  if (er.length) L.push('שגיאות: ' + er.map((e) => `${mmss(e[0])} ${e[2]}`).join(' | '));
  return L;
}

export function buildReport(S, prev) {
  const E = S.env || {}, L = [];
  L.push('=== דוח תקיעות — טורבו סיטי 3D ===');
  L.push(`גרסה ${S.build} · טעינה ${secs(S.loadMs)}`);
  L.push(`מחשב: ${E.gpu} · ${E.cores} ליבות · ${E.mem || '?'} GB · ${E.browser} · חלון ${E.screen}${E.canvas ? ` · תמונה ${E.canvas}` : ''} · איכות ${QN[E.quality] || E.quality}${S.heap > 10 ? ` · זיכרון ${S.heap} MB` : ''} · ניקויים ${S.gcN || 0}`);
  if (E.pipe) L.push(`צינור הציור: ${{ new: 'חדש', old: 'ישן', direct: 'ישיר (איכות נמוכה)' }[E.pipe.name] || E.pipe.name}${E.pipe.fault ? ` · עבר מהחדש: ${E.pipe.fault}` : ''}`);
  if (S.last && S.last.n) L.push(`הדקה האחרונה: ${S.last.fps} fps · הפריים הארוך ${S.last.max} מ"ש`);
  L.push(...session(S, true));
  if (prev && prev.frames) L.push('', `--- לפני הרענון${prev.build !== S.build ? ' (גרסה ' + prev.build + ')' : ''} ---`, ...session(prev, false));
  L.push('=== סוף הדוח ===');
  return L.join('\n');
}
