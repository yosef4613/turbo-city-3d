// לוח השלטים של המוסך: כמו SignBoard של העיר, אבל הציור לקנבס מתחלק לשלבים (paint) — כדי שמעבר שלב לא יקפיא את המשחק.
// paint() מצייר כל תא מראש לקנבס קטן משלו; ‏finish() של SignBoard רק מעתיק אותם לאטלס.
import { SignBoard } from '../signs.js';

export class StepBoard extends SignBoard {
  *paint() {
    for (const c of this.cells) {
      const cv = document.createElement('canvas'); cv.width = c.pw; cv.height = c.ph;
      const g = cv.getContext('2d'), draw = c.draw;
      g.scale(c.pw / c.w, c.ph / c.h);
      try { draw(g, c.w, c.h); } catch (e) { /* שלט פגום */ }
      c.draw = (q, w, h) => q.drawImage(cv, 0, 0, w, h);
      yield;
    }
  }
}
