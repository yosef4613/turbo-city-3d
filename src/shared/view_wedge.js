// טריז הראייה (r4-low): חרוט הראייה של המצלמה בהטלה על הקרקע — קודקוד במצלמה, כיוון (fx, fz) וחצי זווית half, בין שני
// מישורים אנכיים. החרוט כולו בתוכו (הזווית האופקית הקיצונית היא באחת מארבע הפינות). לסינון של רשתות מופעים וקריאות מאוחדות
// (frustumCulled = false) שמקיפות את המצלמה. בלי הקצאות: התוצאה נכתבת ל-out.
export const makeWedge = () => ({ yaw: 0, half: 0, fx: 0, fz: 0, cosP: 1, sinP: 0, len: 1 });

// camera — עם matrixWorld ו-projectionMatrix מעודכנות. false — מבט תלול (הפינות עוברות את האנך): אין טריז, לא מסננים
export function viewWedge(camera, out) {
  const e = camera.matrixWorld.elements, P = camera.projectionMatrix.elements;
  const tx = 1 / P[0], ty = 1 / P[5];
  const fx = -e[8], fy = -e[9], fz = -e[10], fl = Math.sqrt(fx * fx + fz * fz);
  if (!(fl >= 0.3)) return false; // (גם NaN — מצלמה לא תקינה לפריים אחד במעבר בין סצנות: אין טריז, הכול נראה)
  const hx = fx / fl, hz = fz / fl;
  let half = 0;
  for (let i = 0; i < 4; i++) {
    const a = i & 1 ? tx : -tx, b = i & 2 ? ty : -ty;
    const x = fx + e[0] * a + e[4] * b, z = fz + e[2] * a + e[6] * b;
    const f = x * hx + z * hz, s = Math.abs(z * hx - x * hz);
    if (!(f > 1e-3)) return false;
    const h = Math.atan2(s, f);
    if (h > half) half = h;
  }
  out.yaw = Math.atan2(hz, hx); out.half = half; out.fx = hx; out.fz = hz; out.cosP = fl; out.sinP = Math.abs(fy);
  out.len = Math.sqrt(1 + tx * tx + ty * ty); // אורך קרן הפינה ליחידת עומק
  return true;
}

// טריז עם מרווח: סינון שנעשה פעם אחת ונשאר נכון עד שהמצלמה מסתובבת / זזה / נפתחת מעבר למרווח — לרשתות שהסינון שלהן עולה
// העלאה לכרטיס. stale(camera) — צריך לסנן מחדש; take(camera) — מתחיל סינון; out(x, z, r) — עיגול ברדיוס r כולו מחוץ לתמונה
// (או מעבר ל-camera.far) בכל מצב מצלמה שבתוך המרווח. on = false — אין טריז (מבט תלול): שום דבר לא בחוץ.
export function createViewSlack({ turn = 14, move = 8 } = {}) {
  const T = (turn * Math.PI) / 180, cT = Math.cos(T), sT = Math.sin(T), V = makeWedge();
  const s = { on: false, x: 1e9, y: 0, z: 0, fx: 0, fz: 0, half: 0, cosP: 1, far: 0, sh: 0, ch: 1 };
  const look = (camera) => viewWedge(camera, V) && V.half + T < 1.5;
  return {
    s,
    stale(camera) {
      const e = camera.matrixWorld.elements, dx = e[12] - s.x, dy = e[13] - s.y, dz = e[14] - s.z;
      if (dx * dx + dy * dy + dz * dz > move * move * 0.8) return true;
      const ok = look(camera);
      if (ok !== s.on) return true;
      return ok && (V.fx * s.fx + V.fz * s.fz < Math.cos(T * 0.6) || V.half > s.half + T * 0.35 || Math.abs(V.cosP - s.cosP) > 0.02 || Math.abs(camera.far - s.far) > 45);
    },
    take(camera) {
      const e = camera.matrixWorld.elements;
      s.on = look(camera); s.x = e[12]; s.y = e[13]; s.z = e[14];
      s.fx = V.fx; s.fz = V.fz; s.half = V.half; s.cosP = V.cosP; s.far = camera.far;
      s.sh = Math.sin(V.half + T); s.ch = Math.cos(V.half + T);
    },
    out(x, z, r) {
      if (!s.on) return false;
      x -= s.x; z -= s.z;
      const R = r + move, f = x * s.fx + z * s.fz, q = Math.abs(z * s.fx - x * s.fz);
      return q * s.ch - f * s.sh > R || (f * cT - q * sT) * (s.cosP - 0.03) > s.far + 60 + R + Math.abs(s.y) * 0.5;
    },
  };
}
