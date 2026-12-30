// הסונאר של "אלבטרוס" ומד העומק של "שחף": תמונה שנגללת — פני המים, הקרקעית (קשה ליד השונית, רכה בים הפתוח), קשתות של דגים,
// והפיתיון שיורד. קנבס אחד קטן, עמודה חדשה 12 פעמים בשנייה; כשהמסך סגור — לא עובד.
const W = 264, H = 132, DT = 1 / 12;
const RANGES = [15, 30, 50, 80, 120, 200, 400];

export function createSonar(rnd) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'sea-sonar-cv';
  const g = cv.getContext('2d', { willReadFrequently: false });
  let t = 0, range = 30, arcs = [], next = 0, inited = false, prevB = null, tick = 0;
  function clear() { g.fillStyle = '#04182e'; g.fillRect(0, 0, W, H); inited = true; }
  const yOf = (d) => (d / range) * (H - 6) + 3;
  // o: { depth, fish: bool, hab, school (0..1 צפיפות), band: [d0, d1] איפה הדגים, lure (עומק הפיתיון | null), noise (גלים) }
  function column(o) {
    const want = RANGES.find((r) => r > o.depth * 1.12) || 400;
    if (want !== range) { range = want; arcs = []; }
    g.drawImage(cv, -2, 0);
    const x = W - 2, yb = yOf(o.depth) + (rnd() - 0.5) * (o.noise || 0) * 3, top = g.createLinearGradient(0, 0, 0, H);
    top.addColorStop(0, '#0f5fa6'); top.addColorStop(0.14, '#0a3d74'); top.addColorStop(1, '#04203f'); g.fillStyle = top; g.fillRect(x, 0, 2, H);
    for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(120,200,255,${0.25 + rnd() * 0.4})`; g.fillRect(x, 1 + rnd() * 5 * (1 + (o.noise || 0)), 2, 1.5); } // רחש פני המים
    if (rnd() < 0.5) { g.fillStyle = 'rgba(90,170,230,.35)'; g.fillRect(x, rnd() * yb, 1, 1); }
    // הקרקעית: קצה צהוב, אדום ואז דועך; שונית — מחוספסת עם "ענפים"
    const hard = o.hab === 'reef' ? 1 : o.hab === 'shelf' ? 0.7 : 0.45, th = 8 + hard * 16;
    const bg = g.createLinearGradient(0, yb, 0, yb + th + 14); bg.addColorStop(0, '#fff07a'); bg.addColorStop(0.14, '#ff9b2a'); bg.addColorStop(0.45, '#c63a1c'); bg.addColorStop(0.8, '#5a2413'); bg.addColorStop(1, '#1c1210'); g.fillStyle = bg; g.fillRect(x, yb, 2, H - yb);
    if (prevB != null && Math.abs(prevB - yb) > 1.5) { g.fillStyle = '#ff9b2a'; g.fillRect(x, Math.min(prevB, yb), 1.5, Math.abs(prevB - yb)); }
    prevB = yb;
    if (hard === 1 && rnd() < 0.3) { g.fillStyle = '#57d08a'; const h = 2 + rnd() * 7; g.fillRect(x, yb - h, 2, h); }
    // דגים: קשתות (הדג עובר בתוך האלומה — רחוק, קרוב, רחוק)
    if (o.fish) {
      next -= DT;
      if (next <= 0 && o.school > 0.02) { next = (0.5 + rnd() * 1.6) / Math.max(0.15, o.school); const [a, b] = o.band, n = o.hab === 'shelf' ? 2 + Math.floor(rnd() * 4) : 1; for (let i = 0; i < n; i++) arcs.push({ d: Math.min(o.depth - 0.6, a + (b - a) * rnd()), k: 0, n: 8 + Math.floor(rnd() * 10), s: 0.6 + rnd() * 1.1, w: -i * 3 }); }
      arcs = arcs.filter((q) => { if (q.w < 0) { q.w++; return true; } const u = q.k / q.n * 2 - 1, y = yOf(q.d) + u * u * 5 * q.s, a = 1 - u * u; g.fillStyle = a > 0.6 ? '#ff4b2a' : a > 0.3 ? '#ffb52e' : '#7fe08a'; g.fillRect(x, y, 2, 1.6 + 2.2 * a * q.s); q.k++; return q.k <= q.n; });
    }
    if (o.lure != null) { g.fillStyle = '#e9f6ff'; g.fillRect(x, yOf(Math.min(o.lure, o.depth)) - 0.8, 2, 1.8); }
  }
  return {
    cv, range: () => range,
    update(dt, o) { if (!inited) clear(); t += dt; let n = 0; while (t >= DT && n++ < 3) { t -= DT; column(o); tick++; } if (n >= 3) t = 0; },
    prime(o) { clear(); prevB = null; arcs = []; for (let i = 0; i < W / 2; i++) column(typeof o === 'function' ? o(i) : o); },
    ticks: () => tick, arcs: () => arcs.length,
  };
}
