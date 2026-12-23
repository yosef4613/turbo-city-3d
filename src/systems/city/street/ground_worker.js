// (r4-gfx-streets) ציור מרקמי הקרקע ברקע (0.3–0.7 שניות חישוב) — במקביל לבניית העיר, בלי להאריך את הטעינה
import { paintGround } from './ground_paint.js';
const D = paintGround();
self.postMessage(D, [D.buffer]);
