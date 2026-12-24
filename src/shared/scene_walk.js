// מעבר על כל הסצנה בחתיכות (r4-stall-gc): אלפי עצמים, ובמחשב חלש 5–18 מ"ש במכה אחת — באמצע נסיעה. כאן עד deadline בכל קריאה,
// וממשיכים מאותו מקום בפריים הבא. visit(o) — לכל עצם; done() — בסוף מעבר שלם. עצם שנוסף מאחורי המעבר — נתפס במעבר הבא.
export function createSceneWalk(visit, done = null) {
  const stack = [];
  return {
    get running() { return stack.length > 0; },
    // true — עוד לא גמרנו (ctx.defer מחזיר את המשימה לתור)
    step(root, deadline = Infinity) {
      if (!stack.length) stack.push(root);
      let n = 0;
      while (stack.length) {
        const o = stack.pop(), c = o.children;
        visit(o);
        for (let i = c.length - 1; i >= 0; i--) stack.push(c[i]);
        if ((++n & 31) === 0 && performance.now() > deadline) return stack.length > 0 || end();
      }
      return end();
    },
    reset() { stack.length = 0; },
  };
  function end() { if (done) done(); return false; }
}
