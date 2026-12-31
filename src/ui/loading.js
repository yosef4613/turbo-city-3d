// מסך הטעינה (ה-HTML שלו ב-index.html). בזמן הטעינה עולה גם הלוגו החי (logo_view.js — ב-Worker, לא על החוט הראשי);
// עד שהוא מוכן — הכותרת בטקסט. אותו Worker משמש אחר כך את מסך הפתיחה של ui, כך שהנתונים כבר פתוחים.
// הכול זז ב-transform/opacity בלבד (הפס — scaleX, theme.css): הדפדפן מנפיש גם כשהחוט הראשי עסוק.
import { mountLogoView } from './logo_view.js';

export function createLoading(root) {
  const bar = root && root.querySelector('.ld-bar > i');
  const msg = root && root.querySelector('.ld-msg');
  const title = root && root.querySelector('.ld-title');
  let logo = null;
  let tips = null;
  let finished = false;
  let goal = 0; // לאן הפס בדרך
  // כרטיסי הטיפים של המשחק הקודם (src/ui/tips.js — איורים בקוד, מתחלפים כל 5 שנ'), מתחת לפס ההתקדמות
  if (root && msg) {
    import('./tips.js').then((T) => {
      if (finished) return;
      tips = T.mountTips(root);
      root.tips = tips;
    }).catch(() => {});
  }
  if (root && title && typeof DecompressionStream === 'function') {
    const box = document.createElement('div');
    box.className = 'ld-logo';
    // עד שהלוגו מוכן התיבה מחוץ לזרימה ושקופה (לא display:none — הרוחב שלה קובע את גודל הציור)
    const css = 'width:min(640px,60vw,68vh);aspect-ratio:1536/1024;';
    box.style.cssText = css + 'position:absolute;visibility:hidden';
    title.before(box);
    logo = mountLogoView(box, { fps: () => 30, dpr: 1.25 });
    logo.ready.then((ok) => { if (finished) return; if (ok) { box.style.cssText = css; title.style.display = 'none'; } else box.remove(); });
  }
  return {
    // p — איפה הפס עכשיו; to, ms — לאן הוא ימשיך לזוז לבד ובכמה זמן, עד הקריאה הבאה: הדפדפן מזיז אותו גם כשהחוט הראשי עסוק
    // בבנייה ארוכה (העיר — כמה שניות). הפס לא חוזר אחורה, ובסוף הקטע הוא מאט ולא נעצר
    set(p, text, to = 0, ms = 0) {
      const at = Math.max(0, Math.min(1, p));
      if (bar && (at > goal || to > goal)) {
        const go = ms > 250 && to > at;
        goal = go ? at + (to - at) * 0.97 : at;
        bar.style.transition = go ? `transform ${Math.round(ms * 1.35)}ms cubic-bezier(0.25, 0.36, 0.6, 1)` : '';
        bar.style.transform = `scaleX(${goal.toFixed(3)})`;
      }
      if (msg && text) msg.textContent = text;
    },
    // "המשך" כבר עכשיו: מי שבוחר נכנס ישר לשמירה כשהטעינה נגמרת, בלי לעצור בתפריט. בלי בחירה הכול כמו קודם. onPick(true/false)
    offer({ place = '', onPick }) {
      if (!root || !msg || finished) return;
      const box = document.createElement('div'), go = document.createElement('button'), no = document.createElement('button');
      box.className = 'ld-go'; go.type = no.type = 'button'; go.className = 'ld-cont'; no.className = 'ld-cancel'; no.textContent = 'ביטול';
      let on = false;
      const draw = () => {
        go.textContent = on ? 'ממשיך כשהטעינה מסתיימת' : place ? 'המשך: ' + place : 'המשך את המשחק השמור';
        go.setAttribute('aria-pressed', String(on)); box.classList.toggle('on', on); no.hidden = !on;
      };
      const pick = (v) => { if (finished || v === on) return; on = v; draw(); (on ? no : go).focus({ preventScroll: true }); onPick(on); };
      go.addEventListener('click', () => pick(true)); no.addEventListener('click', () => pick(false));
      draw(); box.append(go, no); msg.after(box);
    },
    done() {
      if (!root) return;
      finished = true;
      root.classList.add('ld-hide');
      setTimeout(() => { root.style.display = 'none'; if (logo) { logo.stop(); logo = null; } if (tips) { tips.stop(); tips = null; } }, 500);
    },
    fail(text) {
      if (!root) return;
      root.classList.add('ld-err');
      if (msg) msg.textContent = text;
    },
  };
}
