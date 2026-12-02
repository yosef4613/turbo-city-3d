// כלי רכב — "וו" לפני הציור של הגוף (Material.onBeforeRender של חומר הצבע — חומר אחד לכל רכב), בלי לגעת ב-index.js:
// 1. רמת פירוט ביניים (סבב 7): index.js מחליף בין "קרוב" ל"רחוק" ב-70 מ'. כאן — מ-~40 מ' הגוף, הזכוכית, הפרטים,
//    הפנסים והגלגלים עוברים לגרסה הקלה (L1). כל גאומטריה של L0 נושאת userData.tcAlt → המקבילה ב-L1 (ולהפך);
//    גאומטריה בלי tcAlt (הרחוקה של index.js, סירות) — לא נוגעים. ההחלפה נכנסת לתוקף בפריים הבא (רשימת הציור כבר נבנתה).
// 2. הנהג (צללית בתוך הגוף, aDoor = 3): מוצג רק כשיש נהג (פנסים ראשיים — uL[0] > 0 ביום) ולא כשיוסף (השחקן) יושב
//    ברכב הזה (הדמות של player מצוירת במושב) — מדים uOcc בחומר הצבע.
// בלי הקצאות בפריים.
const NEAR_IN = 36, NEAR_OUT = 42;
let yosef = null, yosefScan = 0;

function swapTo(grp, lv) {
  const ch = grp.children;
  for (let i = 0; i < ch.length; i++) {
    const o = ch[i];
    const g = o.geometry;
    if (!g || !g.userData) continue;
    const alt = g.userData.tcAlt;
    if (alt && g.userData.tcLv !== lv && alt.userData.tcLv === lv) o.geometry = alt;
  }
}

export function vehicleHook(mat, scene, camera, obj) {
  const grp = obj.parent;
  if (!grp || !camera) return;
  const U = mat.userData.U;
  const e = grp.matrixWorld.elements;
  const dx = camera.position.x - e[12], dy = camera.position.y - e[13], dz = camera.position.z - e[14];
  const d2 = dx * dx + dy * dy + dz * dz;
  // רמת פירוט
  const g = obj.geometry;
  if (g && g.userData && g.userData.tcAlt) {
    const lv = g.userData.tcLv | 0;
    if (lv === 0 && d2 > NEAR_OUT * NEAR_OUT) swapTo(grp, 1);
    else if (lv === 1 && d2 < NEAR_IN * NEAR_IN) swapTo(grp, 0);
  }
  if (!U || !U.uOcc) return;
  // הנהג: יש נהג? (הפנסים הראשיים: 0.18 ביום כשיש נהג, 1.15 כשהפנסים דולקים, 0 — רכב ריק ביום)
  let lu = mat.userData.lightsU;
  if (lu === undefined) {
    lu = null;
    for (let i = 0; i < grp.children.length; i++) {
      const m = grp.children[i].material;
      if (m && m.userData && m.userData.U && m.userData.U.uL) { lu = m.userData.U.uL.value; break; }
    }
    mat.userData.lightsU = lu;
  }
  let occ = lu ? (lu[0] > 0.05 ? 1 : 0) : 1;
  if (occ && d2 < 400) {
    // יוסף ליד מושב הנהג של הרכב הזה → הוא הנהג (או נכנס/יוצא): מסתירים את הצללית
    if (!yosef || !yosef.parent) {
      if (--yosefScan <= 0) { yosef = scene && scene.getObjectByName ? scene.getObjectByName('yosef-root') || null : null; yosefScan = 90; }
    }
    if (yosef && yosef.visible !== false) {
      const s = mat.userData.seat; // מושב הנהג במערכת המקומית [x, y, z]
      if (s) {
        const wx = e[0] * s[0] + e[4] * s[1] + e[8] * s[2] + e[12];
        const wy = e[1] * s[0] + e[5] * s[1] + e[9] * s[2] + e[13];
        const wz = e[2] * s[0] + e[6] * s[1] + e[10] * s[2] + e[14];
        const p = yosef.position;
        const qx = p.x - wx, qy = p.y - wy, qz = p.z - wz;
        if (qx * qx + qy * qy + qz * qz < 2.6) occ = 0;
      }
    }
  }
  U.uOcc.value = occ;
}
