// "המתכון האבוד" (חדר בריחה, r9-escape-easy) — מפעל השוקולד קוביה כמשחק: אותה דלת ואותו מקום כמו choco.place.js, אבל מבנה נפרד. אין לו דלת ברחוב:
// נכנסים מלוי שליד הדלת, מהמפה, מהטלפון או מהתפריט, ויוצאים בהליכה דרך דלת החנות. המשחק: escape/choco/.
export default ({ world, H, edgeDoor, ctx }) => {
  const b = (world.buildings || []).find((q) => q.id === 225); if (!b) return null;
  const d = edgeDoor(b.poly, { i: 0, out: 2.1 }); let was = true, t = 0;
  ctx.on('core:loaded', () => { t = 0; was = true; }); // שמירה שנעשתה בתוך המשחק: אחרי הטעינה חוזרים לאותו חדר
  return {
    id: 'recipe', name: 'המתכון האבוד', secret: true, noStreet: true, x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['קקאו', 'חלב', 'דבש', 'ונוצה'], icon: '🍫', sub: 'מישהו נוחר שם בפנים…', bg: 'radial-gradient(ellipse at 50% 40%,#b8692e 0%,#5a2c14 50%,#1a0a04 100%)',
    tick(dt) {
      if (!was) return; const RM = ctx.api('city').rooms(), m = RM.mem('recipe'), r = m && m.run; if (!r || !r.inside || r.done) { was = null; return; }
      if (RM.state() !== 'out' || ctx.api('core').mode() !== 'play' || (ctx.engine && ctx.engine.covered)) return; if ((t += dt) < 0.6) return; was = null; RM.enter('recipe', { force: true });
    },
    doors: [{ id: 'main', ...d, hidden: true, draw: false, dark: true, to: { room: 'shop', at: [0, -1.8], yaw: 0 } }],
  };
};
