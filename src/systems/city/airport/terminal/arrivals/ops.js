// שלטי התפעול של שדה התעופה מהמשחק הקודם — TC_AIRPORT_OPS_CATALOG (‎074v_brandin.js, שורה 17; docs/old_game/01_businesses.md
// שורה 271): 89 רשומות, באותם שדות — id, name (= sourceText), family, kind, color (רקע), ink (כיתוב), ומידות השלט (formats.sign
// w×h, ביחידות של הקוד הישן — כאן רק היחס בין רוחב לגובה). האייקון לא נשמר בקטלוג: בקוד הישן הוא נגזר בזמן הציור מ-kind
// או מהשם (icon() / role()) — כאן אותו כלל (iconOf).
// הקובץ עצמאי (קנבס בלבד, בלי three ובלי הטרמינל), כדי שגם מי שמציב את השלטים שבחוץ (מסלולים, האנגרים, חניונים) ישתמש בו:
//   OPS_CATALOG · opsById(id) · drawOpsSign(g, rec, x, y, w, h, text?) · opsCellSize(rec, hPx)
// בתוך הטרמינל מוצבים שלטי הפנים (תלויים, לוחות, דלפקים, לוח התדריך, מסכי השערים, לוחיות הטרמינל) — ראו placements.js.

// [id, name, family, kind, color, ink, w, h]
export const OPS_CATALOG = [
  ["S15J-WAY-01", "שירותים", "terminal_hanging", "wc", "#13294b", "#f2c230", 32, 11],
  ["S15J-WAY-02", "צ׳ק-אין A", "terminal_hanging", "checkin", "#13294b", "#f2c230", 36, 11],
  ["S15J-WAY-03", "צ׳ק-אין B", "terminal_hanging", "checkin", "#13294b", "#f2c230", 36, 11],
  ["S15J-WAY-04", "צ׳ק-אין C", "terminal_hanging", "checkin", "#13294b", "#f2c230", 36, 11],
  ["S15J-WAY-05", "מודיעין", "terminal_hanging", "info", "#1f5aa6", "#ffffff", 29, 11],
  ["S15J-WAY-06", "בידוק ביטחוני · שערים P1–P6 ↑", "terminal_hanging", "dep", "#13294b", "#f2c230", 95, 11],
  ["S15J-WAY-07", "יציאה · מוניות · אוטובוסים · רכבת", "terminal_hanging", "exit", "#13294b", "#f2c230", 101, 11],
  ["S15J-WAY-09", "מעבר לאגף מזרח ⟷", "terminal_hanging", "dep", "#13294b", "#f2c230", 63, 11],
  ["S15J-WAY-10", "שירותים", "terminal_hanging", "wc", "#13294b", "#f2c230", 32, 11],
  ["S15J-WAY-11", "נחיתות · ביקורת גבולות ↓", "terminal_hanging", "arr", "#13294b", "#f2c230", 78, 11],
  ["S15J-WAY-12", "ביקורת גבולות · דרכונים", "terminal_hanging", "arr", "#13294b", "#f2c230", 75, 11],
  ["S15J-WAY-13", "שירותים", "terminal_hanging", "wc", "#13294b", "#f2c230", 32, 11],
  ["S15J-WAY-14", "אין מה להצהיר", "terminal_hanging", "green", "#1e7a34", "#ffffff", 50, 11],
  ["S15J-WAY-15", "יש מה להצהיר", "terminal_hanging", "red", "#a3161b", "#ffffff", 49, 11],
  ["S15J-WAY-16", "עובדים בלבד", "terminal_hanging", "staff", "#c8282c", "#ffffff", 45, 11],
  ["S15J-WAY-17", "שירותים", "terminal_hanging", "wc", "#13294b", "#f2c230", 32, 11],
  ["S15J-WAY-18", "חדר תפילה", "terminal_hanging", "info", "#1f5aa6", "#ffffff", 40, 11],
  ["S15J-WAY-19", "צ׳ק-אין A–C · מסירת מזוודות", "terminal_hanging", "dep", "#13294b", "#f2c230", 88, 11],
  ["S15J-WAY-20", "שערים P1–P2 ←  ·  P3–P6 →", "terminal_hanging", "dep", "#13294b", "#f2c230", 90, 11],
  ["S15J-WAY-21", "P4 · P5 · P6 · מזנונים — במדרגות ↗", "terminal_hanging", "dep", "#13294b", "#f2c230", 107, 11],
  ["S15J-WAY-22", "מזנונים · חנויות · P6 →", "terminal_hanging", "dep", "#13294b", "#f2c230", 72, 11],
  ["S15J-WAY-23", "מסוע המזוודות · סרט 1", "terminal_hanging", "arr", "#13294b", "#f2c230", 72, 11],
  ["S15J-WAY-24", "טרקלין עסקים →", "terminal_hanging", "dep", "#13294b", "#f2c230", 56, 11],
  ["S15J-FIDS-01", "יציאות · נחיתות", "interior_fids", null, "#10161e", "#ffd25a", 200, 58],
  ["S15J-FIDS-02", "שער P1", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-03", "שער P2", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-04", "שער P3", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-05", "שער P4", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-06", "שער P5", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-07", "סרט 1", "interior_fids", null, "#10161e", "#ffd25a", 54, 27],
  ["S15J-FIDS-08", "הסעה · R1–R3", "interior_fids", null, "#10161e", "#ffd25a", 50, 25],
  ["S15J-FIDS-09", "נחיתות", "interior_fids", null, "#10161e", "#ffd25a", 110, 37.4],
  ["S15J-FIDS-10", "יציאות", "interior_fids", null, "#10161e", "#ffd25a", 180, 52.2],
  ["S15J-FIDS-11", "יציאות", "interior_fids", null, "#10161e", "#ffd25a", 110, 31.9],
  ["S15GR-BRIDGE-01", "שער P1", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15GR-BRIDGE-02", "שער P2", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15GR-BRIDGE-03", "שער P3", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15GR-BRIDGE-04", "שער P4", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15GR-BRIDGE-05", "שער P5", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15GR-BRIDGE-06", "שער P6", "bridge_gate_screen", null, "#10161e", "#ffd25a", 44, 14],
  ["S15-RWY-01", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-02", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-03", "A1", "runway_taxiway", "loc", "#111111", "#f2c230", 42, 20],
  ["S15-RWY-04", "← A →", "runway_taxiway", "dir", "#f2c230", "#111111", 78, 20],
  ["S15-RWY-05", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-06", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-07", "A2", "runway_taxiway", "loc", "#111111", "#f2c230", 42, 20],
  ["S15-RWY-08", "← A →", "runway_taxiway", "dir", "#f2c230", "#111111", 78, 20],
  ["S15-RWY-09", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-10", "09-27", "runway_taxiway", "mand", "#c8102e", "#ffffff", 78, 20],
  ["S15-RWY-11", "A3", "runway_taxiway", "loc", "#111111", "#f2c230", 42, 20],
  ["S15-RWY-12", "← A →", "runway_taxiway", "dir", "#f2c230", "#111111", 78, 20],
  ["S15-RWY-13", "B ↓", "runway_taxiway", "dir", "#f2c230", "#111111", 54, 20],
  ["S15-RWY-14", "C ←", "runway_taxiway", "dir", "#f2c230", "#111111", 54, 20],
  ["S15-RWY-15", "B", "runway_taxiway", "loc", "#111111", "#f2c230", 30, 20],
  ["S15-RWY-16", "C", "runway_taxiway", "loc", "#111111", "#f2c230", 30, 20],
  ["S15-RWY-17", "A →", "runway_taxiway", "dir", "#f2c230", "#111111", 54, 20],
  ["S15-PLATE-AIR-BASE-1", "האנגר א׳", "building_plate", null, "#14324a", "#ffffff", 56.1, 15],
  ["S15-PLATE-AIR-BASE-2", "האנגר ב׳", "building_plate", null, "#14324a", "#ffffff", 55.68, 15],
  ["S15-PLATE-AIR-BASE-3", "האנגר ג׳", "building_plate", null, "#14324a", "#ffffff", 54.07, 15],
  ["S15-PLATE-FUEL", "חוות הדלק", "building_plate", null, "#7a2010", "#ffffff", 55.56, 13.5],
  ["S15-PLATE-POLICE-EMS", "משטרה · מד״א", "building_plate", null, "#1d3f8e", "#ffffff", 66.68, 12],
  ["S15-PLATE-WORKSHOP", "סדנת רכבי השירות", "building_plate", null, "#14324a", "#ffffff", 88.24, 13.5],
  ["S15-PLATE-FIRE", "כבאות והצלה — השדה", "building_plate", null, "#a3161b", "#ffffff", 99.04, 12.75],
  ["S15-PLATE-GATE-WING", "אגף השערים P1–P6", "building_plate", null, "#13294b", "#ffffff", 104.71, 15],
  ["S15-PLATE-TERMINAL-ARR", "נחיתות ↓", "building_plate", null, "#1f5aa6", "#ffffff", 53.28, 15],
  ["S15-PLATE-TERMINAL-CHECKIN", "צ׳ק-אין A–C", "building_plate", null, "#1f5aa6", "#ffffff", 69.28, 15],
  ["S15-PLATE-TERMINAL-BAGS", "נחיתות · כבודה · מכס", "building_plate", null, "#1f5aa6", "#ffffff", 88.23, 12],
  ["S16-CARGO-BOOTH-SIGN", "שער המטען", "landside_building_sign", null, "#c23a3a", "#ffffff", 48, 11],
  ["G2-STAFF-GATEHOUSE-SIGN", "שער עובדים", "landside_building_sign", null, "#c23a3a", "#ffffff", 34, 11],
  ["S16P-KIOSK-SIGN", "מודיעין", "landside_building_sign", null, "#d8823a", "#ffffff", 56, 11],
  ["S15-GATE-STAFF", "שער הצד האווירי — עובדים ושירות · ההמשך ב-S16", "operational_e4_plate", null, "#081824", "#f4f8fa", 231.67, 16],
  ["S15-GATE-CARGO", "שער המטען · ההמשך ב-S16", "operational_e4_plate", null, "#081824", "#f4f8fa", 134.23, 16],
  ["S16-PAX-GATE", "שער הנוסעים · עצור לבדיקה", "operational_e4_plate", null, "#081824", "#f4f8fa", 150, 16],
  ["S16-AIR1", "גשר AIR‑1 · אל הרכבת", "operational_e4_plate", null, "#081824", "#f4f8fa", 111.15, 16],
  ["S16P-ENTRY", "חניון רב-קומתי · כניסה", "operational_e4_plate", null, "#081824", "#f4f8fa", 109.51, 16],
  ["S16P-EXIT", "יציאה · חזית הטרמינל", "operational_e4_plate", null, "#081824", "#f4f8fa", 106.37, 16],
  ["S16P-STAFF", "חניון הצוות והעובדים · כרטיס עובד", "operational_e4_plate", null, "#081824", "#f4f8fa", 160.54, 16],
  ["S16P-AP3", "AP3 · שער הדרום · החניון הארוך", "operational_e4_plate", null, "#081824", "#f4f8fa", 153.25, 16],
  ["S16P-FREE", "חניון ארוך · פנויים: ק1 64 · ק2 64 · גג 64", "operational_e4_plate", null, "#081824", "#f4f8fa", 184.66, 16],
  ["S16P-SHUTTLE", "הסעת העובדים · 06 / 14 / 22", "operational_e4_plate", null, "#081824", "#f4f8fa", 134.65, 16],
  ["RA-RMG", "מסוף רכבת–אוויר · RMG", "operational_e4_plate", null, "#081824", "#f4f8fa", 119.24, 16],
  ["S16P-P-ENTRY", "P", "parking_p_marker", null, "#1f5fbf", "#ffffff", 14, 14],
  ["S16P-P-STAFF", "P", "parking_p_marker", null, "#1f5fbf", "#ffffff", 12, 12],
  ["S16P-P-ROOF", "P", "parking_p_marker", null, "#1f5fbf", "#ffffff", 20, 20],
  ["S15J-COUNTER-1", "השכרת רכב · מוניות", "counter_label", null, "#14324a", "#ffffff", 120, 18],
  ["S15J-COUNTER-2", "אבידות ומציאות", "counter_label", null, "#14324a", "#ffffff", 120, 18],
  ["S15J-COUNTER-3", "מטבחון", "counter_label", null, "#14324a", "#ffffff", 120, 18],
  ["S15J-CREW-BRIEFING", "מזג אוויר · נתיבים · NOTAM", "crew_briefing_board", null, "#10161e", "#ffd25a", 58, 10],
].map(([id, name, family, kind, color, ink, w, h]) => ({ id, name, family, kind, color, ink, w, h }));

const BY = new Map(OPS_CATALOG.map((r) => [r.id, r]));
export const opsById = (id) => BY.get(id) || null;

// role() של הקוד הישן: kind אם יש, אחרת לפי השם
export function iconOf(r) {
  if (r.kind) return { mand: 'mand', loc: 'loc', dir: 'dir' }[r.kind] ? null : r.kind;
  const n = r.name;
  if (/השכרת רכב|מוניות/.test(n)) return 'car';
  if (/אבידות/.test(n)) return 'lost';
  if (/מטבחון/.test(n)) return 'cup';
  if (/הסעת העובדים|הסעה/.test(n)) return 'bus';
  if (/עצור לבדיקה/.test(n)) return 'lock';
  if (/יציאה/.test(n)) return 'exit';
  if (/האנגר/.test(n)) return 'hangar';
  if (/דלק/.test(n)) return 'fuel';
  if (/סדנ/.test(n)) return 'workshop';
  if (/כבאות|משטרה/.test(n)) return 'staff';
  if (/רכבת|RMG/.test(n)) return 'rail';
  if (/חניון/.test(n)) return 'parking';
  if (/מטען/.test(n)) return 'cargo';
  if (/נחיתות|כבודה/.test(n)) return 'arr';
  if (/צ׳ק-אין/.test(n)) return 'checkin';
  if (/שער/.test(n)) return 'dep';
  return null;
}

const FONT = '"Heebo","Assistant","Rubik","Arial Hebrew","Noto Sans Hebrew",Arial,sans-serif';
function fit(g, s, maxW, size, weight = 700) { let z = size; do { g.font = `${weight} ${z}px ${FONT}`; if (g.measureText(s).width <= maxW) break; z -= 2; } while (z > 8); return z; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// אייקונים — ציור וקטורי (בלי תמונות ובלי אמוג'י)
function icon(g, kind, cx, cy, s, ink) {
  g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  const plane = (rot) => {
    g.save(); g.rotate(rot); g.beginPath();
    g.moveTo(0, -44); g.quadraticCurveTo(7, -40, 7, -26); g.lineTo(7, -8); g.lineTo(44, 12); g.lineTo(44, 22); g.lineTo(7, 12); g.lineTo(6, 30);
    g.lineTo(18, 40); g.lineTo(18, 46); g.lineTo(0, 41); g.lineTo(-18, 46); g.lineTo(-18, 40); g.lineTo(-6, 30); g.lineTo(-7, 12); g.lineTo(-44, 22);
    g.lineTo(-44, 12); g.lineTo(-7, -8); g.lineTo(-7, -26); g.quadraticCurveTo(-7, -40, 0, -44); g.fill(); g.restore();
  };
  switch (kind) {
    case 'wc': g.font = `800 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WC', 0, 4); break;
    case 'checkin': case 'baggage': case 'cargo':
      rr(g, -36, -18, 72, 52, 8); g.fill(); g.beginPath(); g.rect(-16, -34, 32, 18); g.stroke(); break;
    case 'info': g.beginPath(); g.arc(0, -30, 9, 0, 7); g.fill(); g.fillRect(-8, -12, 16, 50); break;
    case 'staff': case 'lock':
      rr(g, -30, -6, 60, 44, 6); g.fill(); g.beginPath(); g.arc(0, -6, 20, Math.PI, 0); g.stroke(); break;
    case 'exit':
      g.strokeRect(-34, -40, 40, 80); g.beginPath(); g.moveTo(-6, 0); g.lineTo(40, 0); g.moveTo(26, -14); g.lineTo(40, 0); g.lineTo(26, 14); g.stroke(); break;
    case 'green': g.lineWidth = 14; g.beginPath(); g.moveTo(-34, 2); g.lineTo(-10, 28); g.lineTo(36, -28); g.stroke(); break;
    case 'red': g.fillRect(-8, -42, 16, 56); g.beginPath(); g.arc(0, 34, 9, 0, 7); g.fill(); break;
    case 'cup': rr(g, -30, -24, 48, 56, 8); g.fill(); g.beginPath(); g.arc(22, 2, 14, -1.4, 1.4); g.stroke(); break;
    case 'car': rr(g, -42, -6, 84, 30, 8); g.fill(); g.beginPath(); g.moveTo(-28, -6); g.lineTo(-16, -28); g.lineTo(16, -28); g.lineTo(28, -6); g.fill();
      g.fillStyle = '#000'; g.beginPath(); g.arc(-24, 26, 10, 0, 7); g.arc(24, 26, 10, 0, 7); g.fill(); break;
    case 'lost': g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 6); break;
    case 'bus': rr(g, -38, -40, 76, 70, 10); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(-22, 34, 9, 0, 7); g.arc(22, 34, 9, 0, 7); g.fill(); break;
    case 'prayer': g.lineWidth = 7; for (const r of [0, Math.PI]) { g.beginPath(); for (let k = 0; k < 3; k++) { const a = r - Math.PI / 2 + k * 2.094; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 38, Math.sin(a) * 38); } g.closePath(); g.stroke(); } break;
    case 'arr': plane(2.35); g.fillRect(-44, 40, 88, 6); break;
    case 'rail': rr(g, -30, -42, 60, 70, 10); g.fill(); g.beginPath(); g.moveTo(-26, 44); g.lineTo(-14, 30); g.moveTo(26, 44); g.lineTo(14, 30); g.stroke(); break;
    case 'parking': g.font = `800 80px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 0, 6); break;
    case 'hangar': g.beginPath(); g.moveTo(-44, 36); g.lineTo(-44, -6); g.quadraticCurveTo(0, -46, 44, -6); g.lineTo(44, 36); g.fill(); break;
    case 'fuel': rr(g, -30, -36, 44, 74, 6); g.fill(); g.beginPath(); g.moveTo(14, -20); g.lineTo(30, -6); g.lineTo(30, 26); g.stroke(); break;
    case 'workshop': g.lineWidth = 12; g.beginPath(); g.moveTo(-30, 30); g.lineTo(18, -18); g.stroke(); g.beginPath(); g.arc(26, -26, 16, 0, 7); g.stroke(); break;
    case 'dep': default: plane(-0.7); break;
  }
  g.restore();
}

/** גודל תא באטלס לגובה hPx (היחס של formats.sign) */
export function opsCellSize(r, hPx = 96) { return [Math.min(1400, Math.round(hPx * r.w / r.h)), hPx]; }

/** ציור שלט מהקטלוג בתא (x, y, w, h); text — נוסח מותאם (למשל שמות השערים ב-3D), אחרת השם מהקטלוג */
export function drawOpsSign(g, r, x, y, w, h, text = null) {
  const s = text || r.name;
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const fam = r.family;
  if (fam === 'runway_taxiway') {
    g.fillStyle = '#111'; g.fillRect(x, y, w, h);
    g.fillStyle = r.color; g.fillRect(x + 4, y + 4, w - 8, h - 8);
    if (r.kind === 'loc') { g.strokeStyle = r.ink; g.lineWidth = Math.max(3, h * 0.05); g.strokeRect(x + h * 0.12, y + h * 0.12, w - h * 0.24, h - h * 0.24); }
    g.fillStyle = r.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    fit(g, s, w - h * 0.4, h * 0.62, 800); g.fillText(s, x + w / 2, y + h / 2 + h * 0.03);
    g.restore(); return;
  }
  if (fam === 'parking_p_marker') {
    rr(g, x + 2, y + 2, w - 4, h - 4, h * 0.12); g.fillStyle = r.color; g.fill();
    g.fillStyle = r.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(h * 0.78)}px ${FONT}`; g.fillText('P', x + w / 2, y + h / 2 + h * 0.04);
    g.restore(); return;
  }
  const fids = fam === 'interior_fids' || fam === 'bridge_gate_screen' || fam === 'crew_briefing_board';
  g.fillStyle = fids ? '#05080b' : '#0b0d10'; g.fillRect(x, y, w, h);
  rr(g, x + 3, y + 3, w - 6, h - 6, Math.min(10, h * 0.1)); g.fillStyle = r.color; g.fill();
  if (fids) { g.fillStyle = 'rgba(255,210,90,.12)'; g.fillRect(x + 6, y + h - 9, w - 12, 3); }
  const ik = fids ? null : iconOf(r);
  const iw = ik ? h * 0.78 : 0;
  if (ik) {
    const ix = x + w - iw - h * 0.11;
    rr(g, ix, y + h * 0.11, iw, h * 0.78, 8); g.fillStyle = r.ink; g.fill();
    icon(g, ik, ix + iw / 2, y + h / 2, iw * 0.8, r.color);
  }
  g.direction = 'rtl'; g.textAlign = fids ? 'center' : 'right'; g.textBaseline = 'middle';
  const avail = w - iw - h * 0.5;
  fit(g, s, avail, h * 0.56, fids ? 700 : 800);
  g.fillStyle = r.ink;
  g.fillText(s, fids ? x + (w - iw) / 2 : x + w - iw - h * 0.3, y + h / 2 + h * 0.03);
  g.restore();
}
