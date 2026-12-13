#!/usr/bin/env node
// צילום "מבט על" של הגאומטריה האמיתית של הכבישים (המשולשים שהמשחק בונה) עם סימון הבעיות מהדוח.
// שימוש: node tests/roads/view.mjs <תיקיית-יעד> [--report path] name:cx,cz,size[,px] ...
//        node tests/roads/view.mjs <תיקיית-יעד> --top N      (N הבעיות הראשונות בדוח, תקריב 70 מ')
// צבעים: כביש אפור כהה, מדרכה בז', אי ירוק, שוליים אפור בהיר, סימונים לבנים, אבן שפה אדומה דקה; בעיות: עיגול אדום/כתום/צהוב.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { buildNet, ROOT } from './lib.mjs';
import { ROAD_LIFT } from '../../src/systems/city/roads.js';

const argv = process.argv.slice(2);
const OUT = path.resolve(argv.shift() || '/tmp/roadviews');
fs.mkdirSync(OUT, { recursive: true });
let reportPath = path.join(ROOT, 'tests', 'roads', 'report.json');
let dsf = 1;
let top = 0;
const views = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--report') reportPath = argv[++i];
  else if (argv[i] === '--top') top = +argv[++i];
  else if (argv[i] === '--dsf') dsf = +argv[++i];
  else views.push(argv[i]);
}
const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : { issues: [] };
if (top) report.issues.slice(0, top).forEach((it, k) => views.push(`i${String(k).padStart(3, '0')}_${it.type}:${it.x},${it.z},70`));

const B = buildNet();
const FILL = { road: '#3a3d42', walk: '#cdbf9f', island: '#6f9a4e', shoulder: '#9a968c' };
const SEV = { high: '#ff2a2a', medium: '#ff9a1a', low: '#ffe14a' };

function svgFor(cx, cz, size, px) {
  const s = px / size, x0 = cx - size / 2, z0 = cz - size / 2;
  const X = (x) => ((x - x0) * s).toFixed(1), Z = (z) => ((z - z0) * s).toFixed(1);
  const inView = (t) => t.maxX >= x0 && t.minX <= x0 + size && t.maxZ >= z0 && t.minZ <= z0 + size;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}"><rect width="100%" height="100%" fill="#b9c9a0"/>`];
  const ord = { shoulder: 0, road: 1, walk: 2, island: 3 };
  const T = B.tris.filter(inView).sort((a, b) => ord[a.cls] - ord[b.cls] || a.y - b.y);
  for (const t of T) parts.push(`<path d="M${X(t.ax)} ${Z(t.az)}L${X(t.bx)} ${Z(t.bz)}L${X(t.cx)} ${Z(t.cz)}Z" fill="${FILL[t.cls]}" stroke="${FILL[t.cls]}" stroke-width="0.6"/>`);
  for (const m of B.marks.filter(inView)) parts.push(`<path d="M${X(m.ax)} ${Z(m.az)}L${X(m.bx)} ${Z(m.bz)}L${X(m.cx)} ${Z(m.cz)}Z" fill="#f4f4ee"/>`);
  for (const c of B.curbs) {
    if (Math.max(c.x0, c.x1) < x0 || Math.min(c.x0, c.x1) > x0 + size || Math.max(c.z0, c.z1) < z0 || Math.min(c.z0, c.z1) > z0 + size) continue;
    const base = B.H((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2) + ROAD_LIFT;
    if (c.y < base - 0.05) continue;
    parts.push(`<line x1="${X(c.x0)}" y1="${Z(c.z0)}" x2="${X(c.x1)}" y2="${Z(c.z1)}" stroke="#b0302a" stroke-width="1"/>`);
  }
  // קווי האמצע של הגרף והצמתים
  for (const e of B.world.roads.edges) parts.push(`<polyline points="${e.pts.map((p) => X(p[0]) + ',' + Z(p[1])).join(' ')}" fill="none" stroke="#2a7fff" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.7"/>`);
  for (const n of B.world.roads.nodes) if (n.x > x0 - 5 && n.x < x0 + size + 5 && n.z > z0 - 5 && n.z < z0 + size + 5)
    parts.push(`<circle cx="${X(n.x)}" cy="${Z(n.z)}" r="3" fill="#2a7fff"/><text x="${+X(n.x) + 4}" y="${+Z(n.z) - 4}" font-size="11" fill="#123">n${n.id}</text>`);
  // (r2-roads-clean) העצמים: עצים — עיגול ירוק כהה, פנסים — ריבוע צהוב, רמזורים — ריבוע אדום, בניינים — קו חום
  for (const b of B.world.buildings || []) {
    if (!b.poly || !b.poly.some((p) => p[0] > x0 - 5 && p[0] < x0 + size + 5 && p[1] > z0 - 5 && p[1] < z0 + size + 5)) continue;
    parts.push(`<path d="M${b.poly.map((p) => X(p[0]) + ' ' + Z(p[1])).join('L')}Z" fill="#a08a70" fill-opacity="0.5" stroke="#5a4630" stroke-width="1"/>`);
  }
  const P = B.world.props || {};
  for (const t of P.trees || []) if (t[0] > x0 && t[0] < x0 + size && t[1] > z0 && t[1] < z0 + size) parts.push(`<circle cx="${X(t[0])}" cy="${Z(t[1])}" r="${Math.max(2, 0.4 * s)}" fill="#1d5a1d" stroke="#fff" stroke-width="0.5"/>`);
  for (const l of P.lamps || []) if (l[0] > x0 && l[0] < x0 + size && l[1] > z0 && l[1] < z0 + size) parts.push(`<rect x="${+X(l[0]) - 3}" y="${+Z(l[1]) - 3}" width="6" height="6" fill="#ffd21a" stroke="#000" stroke-width="0.6"/>`);
  for (const h of B.signalHeads || []) if (h.x > x0 && h.x < x0 + size && h.z > z0 && h.z < z0 + size) parts.push(`<rect x="${+X(h.x) - 3}" y="${+Z(h.z) - 3}" width="6" height="6" fill="#d01010"/>`);
  for (const it of report.issues) {
    if (it.x < x0 || it.x > x0 + size || it.z < z0 || it.z > z0 + size) continue;
    parts.push(`<circle cx="${X(it.x)}" cy="${Z(it.z)}" r="14" fill="none" stroke="${SEV[it.sev]}" stroke-width="3"/>`);
  }
  parts.push(`<rect x="10" y="${px - 22}" width="${(10 * s).toFixed(1)}" height="5" fill="#000"/><text x="12" y="${px - 28}" font-size="12">10 מ' · (${cx}, ${cz})</text></svg>`);
  return parts.join('');
}

const browser = await chromium.launch();
try {
  for (const v of views) {
    const [name, rest] = v.split(':');
    const [cx, cz, size, px] = rest.split(',').map(Number);
    const P = px || 800;
    const page = await browser.newPage({ viewport: { width: P, height: P }, deviceScaleFactor: dsf });
    await page.setContent(`<html><body style="margin:0">${svgFor(cx, cz, size || 80, P)}</body></html>`);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await page.close();
    console.log('צולם:', path.join(OUT, name + '.png'));
  }
} finally { await browser.close(); }
