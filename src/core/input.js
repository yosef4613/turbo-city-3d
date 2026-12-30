// קלט מקלדת ועכבר → פעולות. לפי e.code (המקש הפיזי), כך שזה עובד גם כשהמקלדת בעברית.
// down(a) — לחוץ עכשיו · pressed(a) — נלחץ מאז הצעד הקודם (מתאפס בסוף כל צעד סימולציה) · axis(name) — ‎-1..1
// hush(a) — הפעולה לא נחשבת לחוצה עד שהמקש שלה משוחרר ונלחץ שוב (יציאה מדלת אחורה עם S: core/walkdoor.js)
// mouse() — תזוזת העכבר שהצטברה מאז הקריאה הקודמת (למצלמה, ב-frame). במצב בדיקה: setVirtual(action, on).

export const ACTIONS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'], // ברגל: קפיצה
  boost: ['ShiftLeft', 'ShiftRight'], // ניטרו ברכב, ריצה ברגל
  use: ['KeyE', 'Enter'], // כניסה / יציאה מרכב (כמו במשחק הקודם: E — רכב)
  horn: ['KeyH'],
  camera: ['KeyC'],
  lookBack: ['KeyQ'],
  radio: ['KeyR'],
  map: ['KeyM'],
  phone: ['KeyP', 'Tab'],
  pause: ['Escape'],
  action: ['KeyF'], // "תפריט המקום" (מוסך, בית, טרמינל, עסק) + פעולה במשימה + דילוג על משפט (כמו במשחק הקודם: F — מקום)
};

export function createInput(target = window) {
  const codeToActions = new Map();
  for (const [a, codes] of Object.entries(ACTIONS)) for (const c of codes) {
    if (!codeToActions.has(c)) codeToActions.set(c, []);
    codeToActions.get(c).push(a);
  }
  const keys = new Set();
  const virtual = new Set();
  const pressedSet = new Set();
  // r2-unstuck: שחרור בצעד הזה (רדיו מחליף תחנה בשחרור קצר, R ארוך = "תקוע?") · swallowed — לחיצה שנבלעה (consume) לא נספרת בשחרור
  const releasedSet = new Set();
  const swallowed = new Set();
  const hushed = new Set();
  const mouse = { dx: 0, dy: 0, wheel: 0, buttons: 0, locked: false };
  const mOut = { dx: 0, dy: 0, wheel: 0, buttons: 0, locked: false };
  let enabled = true;

  const onKey = (e, down) => {
    if (!enabled) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const acts = codeToActions.get(e.code);
    if (!acts) return;
    if (!down || !e.repeat) for (const a of acts) hushed.delete(a); // חזרה אוטומטית של מקש מוחזק היא לא לחיצה חדשה
    if (down) {
      if (!keys.has(e.code)) for (const a of acts) pressedSet.add(a);
      keys.add(e.code);
    } else if (keys.has(e.code)) {
      keys.delete(e.code);
      for (const a of acts) if (!isDown(a)) release(a);
    }
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
  };
  const kd = (e) => onKey(e, true);
  const ku = (e) => onKey(e, false);
  const blur = () => { keys.clear(); swallowed.clear(); hushed.clear(); };
  const vis = () => { if (document.hidden) { keys.clear(); swallowed.clear(); } }; // מעבר לכרטיסייה אחרת — keyup לא יגיע
  const mm = (e) => {
    mouse.dx += e.movementX || 0;
    mouse.dy += e.movementY || 0;
  };
  const md = (e) => { mouse.buttons = e.buttons; };
  const mu = (e) => { mouse.buttons = e.buttons; };
  const wh = (e) => { mouse.wheel += Math.sign(e.deltaY); };
  const plc = () => { mouse.locked = !!document.pointerLockElement; };

  target.addEventListener('keydown', kd);
  target.addEventListener('keyup', ku);
  target.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', vis);
  target.addEventListener('mousemove', mm);
  target.addEventListener('mousedown', md);
  target.addEventListener('mouseup', mu);
  target.addEventListener('wheel', wh, { passive: true });
  document.addEventListener('pointerlockchange', plc);

  function release(a) {
    if (swallowed.has(a)) swallowed.delete(a);
    else releasedSet.add(a);
  }
  const isDown = (a) => {
    if (hushed.has(a)) return false;
    if (virtual.has(a)) return true;
    const codes = ACTIONS[a];
    if (!codes) return false;
    for (const c of codes) if (keys.has(c)) return true;
    return false;
  };

  const out = {
    mouseK: 1, // כמה מתנועת העכבר מגיעה למשחק: מצלמת הטלפון (ui/camera.js) מאטה בזום, או לוקחת את העכבר (0)
    down: isDown,
    pressed: (a) => pressedSet.has(a),
    released: (a) => releasedSet.has(a),
    axis(name) {
      if (name === 'x') return (isDown('right') ? 1 : 0) - (isDown('left') ? 1 : 0);
      if (name === 'y') return (isDown('up') ? 1 : 0) - (isDown('down') ? 1 : 0);
      return 0;
    },
    // אותו אובייקט בכל קריאה (בלי הקצאה בכל פריים) — קוראים ממנו מיד, לא שומרים אותו
    mouse() {
      mOut.dx = mouse.dx * out.mouseK; mOut.dy = mouse.dy * out.mouseK; mOut.wheel = mouse.wheel; mOut.buttons = mouse.buttons; mOut.locked = mouse.locked;
      mouse.dx = 0;
      mouse.dy = 0;
      mouse.wheel = 0;
      return mOut;
    },
    endStep() { pressedSet.clear(); releasedSet.clear(); },
    // הלחיצה נבלעה (r9-wasted: R בהנחיה "להחזיר את הרכב לכביש" — לא מחליף גם תחנה)
    consume(a) { pressedSet.delete(a); releasedSet.delete(a); if (isDown(a)) swallowed.add(a); },
    hush(a) { if (isDown(a)) hushed.add(a); },
    setVirtual(a, on) {
      if (!on || !virtual.has(a)) hushed.delete(a);
      if (on) {
        if (!virtual.has(a)) pressedSet.add(a);
        virtual.add(a);
      } else if (virtual.has(a)) { virtual.delete(a); if (!isDown(a)) release(a); }
    },
    clearVirtual() { virtual.clear(); hushed.clear(); },
    // שחרור כל המקשים האמיתיים (מעבר תפריט ↔ משחק / סרט): מקש שנשאר "לחוץ" לא ימשיך לנהוג לבד. מקש שעדיין מוחזק חוזר בחזרה האוטומטית
    clearKeys() { keys.clear(); swallowed.clear(); },
    // מקלדת אמיתית מושבתת (למשל במצב בדיקה, או כשהטלפון פתוח ושדה טקסט פעיל)
    setEnabled(v) { enabled = !!v; if (!v) keys.clear(); },
    requestPointerLock(el) {
      try { el.requestPointerLock?.(); } catch { /* לא נתמך */ }
    },
    dispose() {
      target.removeEventListener('keydown', kd);
      target.removeEventListener('keyup', ku);
      target.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', vis);
      target.removeEventListener('mousemove', mm);
      target.removeEventListener('mousedown', md);
      target.removeEventListener('mouseup', mu);
      target.removeEventListener('wheel', wh);
      document.removeEventListener('pointerlockchange', plc);
    },
  };
  return out;
}
