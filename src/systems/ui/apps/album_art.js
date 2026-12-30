// הצלליות של עמודי האלבום הריקים (וגם הדג הצבעוני, כשנתפס בחכה). shape בשורה של album.json:
//   { "geo": "cat" } — הצללית של המודל מהמשחק · { "path": "M…" } — ציור SVG על לוח 160×120, הקרקע ב-y=100 · { "who": "zeev" } — דמות
//   { "api": "safari", "kind": "zebra" } — המערכת נותנת photoShape(kind) → BufferGeometry (המבט מהצד נבחר לבד) או מחרוזת path
// הכול נבנה רק כשרואים את העמוד, פעם אחת, על קנבס קטן.
const done = new Map(), W = 240, H = 180, SKY = ['#33475a', '#1d2a37'], INK = '#0e1720';
const MODS = { pigeon: 'birds', gull: 'birds', songbird: 'birds', cat: 'beasts', dog: 'beasts', dolphin: 'sea', butterfly: 'sea' };
const LOAD = { birds: () => import('../../animals/birds.js'), beasts: () => import('../../animals/beasts.js'), sea: () => import('../../animals/sea.js'), farm: () => import('../../animals/farm.js') };
/** המודל שטוח מהצד: כל המשולשים בצבע אחד. top — מבט מלמעלה (פרפר) */
export function fromGeo(g, geo, top = false) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, wx = [1e9, -1e9], wz = [1e9, -1e9];
  for (let i = 0; i < P.count; i++) { wx = [Math.min(wx[0], P.getX(i)), Math.max(wx[1], P.getX(i))]; wz = [Math.min(wz[0], P.getZ(i)), Math.max(wz[1], P.getZ(i))]; }
  const side = wx[1] - wx[0] > wz[1] - wz[0], U = (i) => (top ? P.getX(i) : side ? P.getX(i) : P.getZ(i)), V = (i) => (top ? P.getZ(i) : P.getY(i));
  for (let i = 0; i < P.count; i++) { const u = U(i), v = V(i); if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
  const k = Math.min((W * 0.72) / (x1 - x0 || 1), (H * 0.66) / (y1 - y0 || 1)), cx = W / 2 - ((x0 + x1) / 2) * k, cy = H * 0.53 + ((y0 + y1) / 2) * k, at = (i) => (I ? I.getX(i) : i); g.beginPath();
  for (let i = 0; i + 2 < n; i += 3) { const a = at(i); let b = at(i + 1), c = at(i + 2); if ((U(b) - U(a)) * (V(c) - V(a)) < (U(c) - U(a)) * (V(b) - V(a))) { const q = b; b = c; c = q; } /* כולם באותו כיוון, אחרת שני צדדים מתבטלים */ g.moveTo(cx + U(a) * k, cy - V(a) * k); g.lineTo(cx + U(b) * k, cy - V(b) * k); g.lineTo(cx + U(c) * k, cy - V(c) * k); g.closePath(); }
  g.fill(); g.lineWidth = 0.8; g.stroke();
}
function path(g, d) { g.save(); g.scale(W / 160, H / 120); g.fill(new Path2D(d), 'evenodd'); g.restore(); }
const MAN = 'M80 12a19 19 0 1 1-.1 0zM42 112c0-40 14-56 38-56s38 16 38 56zM60 20c4-12 36-12 40 0l2 5H58z';
export function silhouette(p, U, cls) {
  const key = p.id + (p.on ? '+' : ''), el = document.createElement('span'); el.className = 'ga-img ' + cls; if (done.has(key)) { el.append(copy(done.get(key))); return el; }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), bg = g.createLinearGradient(0, 0, 0, H), sh = p.shape || {}; bg.addColorStop(0, SKY[0]); bg.addColorStop(1, SKY[1]); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = INK; el.append(c);
  const end = () => done.set(key, c), geo = (G) => { if (typeof G === 'string') path(g, G); else if (G) { fromGeo(g, G, sh.top || sh.geo === 'butterfly'); if (G.dispose) G.dispose(); } end(); };
  if (p.fish) import('../../fishing/life/draw.js').then((m) => { if (p.on) { m.drawFish(g, p.fish, W / 2, H / 2, W * 0.78, {}); end(); return; } const q = document.createElement('canvas'); q.width = W; q.height = H; const f = q.getContext('2d'); m.drawFish(f, p.fish, W / 2, H / 2, W * 0.78, {}); f.globalCompositeOperation = 'source-in'; f.fillStyle = INK; f.fillRect(0, 0, W, H); g.drawImage(q, 0, 0); end(); }, () => {});
  else if (sh.path) { path(g, sh.path); end(); } else if (sh.who) { path(g, MAN); end(); }
  else if (sh.geo) LOAD[MODS[sh.geo] || 'farm']().then((m) => m[sh.geo] && geo(m[sh.geo]()), () => {});
  else if (sh.api) { try { geo(U.api(sh.api, 'photoShape', sh.kind)); } catch { /* נשאר רקע */ } }
  return el;
}
function copy(c) { const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; q.getContext('2d').drawImage(c, 0, 0); return q; }
