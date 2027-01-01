// כלי רכב — "וו" לפני הציור של הגוף (Material.onBeforeRender של חומר הצבע — חומר אחד לכל רכב), בלי לגעת ב-index.js:
// 1. רמת פירוט ביניים (סבב 7): index.js מחליף בין "קרוב" ל"רחוק" ב-70 מ'. כאן — בין ~40 ל-~68 מ' הגוף, הזכוכית,
//    הפרטים, הפנסים והגלגלים עוברים לגרסה הקלה (L1) של אותו דגם (mesh_car.js רושם את הספק — l1For(type), נבנה פעם
//    אחת בזמן פנוי). הגאומטריה הקרובה של index.js (שנבנתה ב-Worker או בחוט הראשי) נשמרת, וחוזרת מתחת ל-~36 מ'.
//    מעל ~68 מ' לא נוגעים — שם index.js מחליף בעצמו לרחוקה. ההחלפה נכנסת לתוקף בפריים הבא.
// 2. הנהג (צללית בתוך הגוף, aDoor = 3): מוצג רק כשיש נהג (פנסים ראשיים — uL[0] > 0 ביום) ולא כשיוסף (השחקן) יושב
//    ברכב הזה (הדמות של player מצוירת במושב) — מדים uOcc בחומר הצבע.
// בלי הקצאות בפריים (חוץ מרשומת ההחלפה — פעם אחת לרכב).
let l1Provider = null;
export function setL1Provider(fn) { l1Provider = fn; }
const NEAR_IN = 36, NEAR_OUT = 42;
let yosef = null, yosefScan = 0;

const NEAR_TOP = 68;
// החלפת הגאומטריות של ילדי הקבוצה: L1 (שומרים את הקרובה של index.js בצד) ↔ החזרה
function toL1(grp, L1, st) {
  const ch = grp.children;
  for (let i = 0; i < ch.length; i++) {
    const o = ch[i], g = o.geometry, ud = g && g.userData;
    if (!g || (ud && ud.tcL1)) continue;
    const role = o.isInstancedMesh ? (o.material && o.material.userData && o.material.userData.tcRole === 'detail' ? 'wheel' : null) : st.role(o);
    const alt = role && L1[role];
    if (alt) { st.orig[i] = g; o.geometry = alt; }
  }
  st.on = true;
}
function back(grp, st) {
  const ch = grp.children;
  for (let i = 0; i < ch.length; i++) {
    const o = ch[i];
    if (st.orig[i] && o.geometry && o.geometry.userData && o.geometry.userData.tcL1) o.geometry = st.orig[i];
    st.orig[i] = null;
  }
  st.on = false;
}

export function vehicleHook(mat, scene, camera, obj) {
  const grp = obj.parent;
  if (!grp || !camera) return;
  const U = mat.userData.U;
  const e = grp.matrixWorld.elements;
  const dx = camera.position.x - e[12], dy = camera.position.y - e[13], dz = camera.position.z - e[14];
  const d2 = dx * dx + dy * dy + dz * dz;
  // רמת פירוט ביניים
  const type = mat.userData.type;
  if (type && l1Provider && grp.children.length) {
    let st = mat.userData.lodSt;
    if (!st) {
      // התפקיד של כל ילד לפי החומר שלו: הגוף (זה), זכוכית (שקופה), פנסים (uL), פרטים (השאר, לא ShaderMaterial)
      st = mat.userData.lodSt = {
        on: false, orig: [],
        role: (o) => {
          const m = o.material;
          if (!o.isMesh || !m || !m.userData) return null;
          if (m === mat) return 'shell';
          const k = m.userData.tcRole; // נקבע ב-materials.js: 'glass' | 'detail' | 'lights' (לא עטיפות מותג וכו')
          return k === 'glass' || k === 'detail' || k === 'lights' ? k : null;
        },
      };
    }
    const shellG = obj.geometry;
    const isL1 = !!(shellG && shellG.userData && shellG.userData.tcL1);
    if (!isL1 && st.on) back(grp, st); // index.js החליף בעצמו (רחוק/קרוב): מחזירים את מה שעוד ב-L1 (הפרטים)
    if (!isL1 && d2 > NEAR_OUT * NEAR_OUT && d2 < NEAR_TOP * NEAR_TOP) {
      const L1 = l1Provider(type);
      if (L1) toL1(grp, L1, st);
    } else if (isL1 && (d2 < NEAR_IN * NEAR_IN || d2 > (NEAR_TOP + 4) * (NEAR_TOP + 4))) back(grp, st);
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
    if (yosef && yosef.visible !== false && !yosef.userData.rider) { // rider — יושב מאחור במונית: הנהג נשאר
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
