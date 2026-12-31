#!/usr/bin/env node
// חיות החווה בדפדפן, במקש W אמיתי: השערים נפתחים, נכנסים לכל מכלאה ויוצאים, הגדר והבריכה עוצרות (חלק 1); לילה, וקריאות הציור (חלק 2). --no-build [--part=1|2]
import { start, ok, arg } from './lib.mjs';
const part = Number(arg('part', 0)), P1 = part !== 2, P2 = part !== 1;
const S = await start({ query: 'quality=low&tod=11' }), { page, step } = S, E = (f, a) => page.evaluate(f, a);
const uv = () => E(() => { const p = __F.A('player').position(), c = Math.cos(0.0718), s = Math.sin(0.0718), x = p.x - 1880, z = p.z - 93.6; return [x * c - z * s, x * s + z * c].map((v) => Math.round(v * 10) / 10); });
const walk = async (u, v, h, n) => { await E(([a, b, c]) => { __F.go(a, b, c); __F.A('player').view(c - 0.0718, 0); for (let i = 0; i < 3; i++) __TC3D.render(); }, [u, v, h]); await page.keyboard.down('KeyW'); for (let i = 0; i < n; i += 70) { await step(page, 70); await E(() => __TC3D.render()); } await page.keyboard.up('KeyW'); await step(page, 10); return uv(); };
const N = 0, EAST = Math.PI / 2, SOUTH = Math.PI;
const herd = () => E(() => __TC3D.state().farm.herd);
await E(() => { __F.go(2, 147); __TC3D.step(30); });
const h0 = await herd(); ok('כל החיות בחווה', h0 && h0.n.cow === 3 && h0.n.sheep === 4 && h0.n.goat === 3 && h0.n.horse === 2 && h0.n.donkey === 2 && h0.n.hen === 6 && h0.n.rooster === 1 && h0.n.duck === 4, JSON.stringify(h0));
if (P1) {
let p = await walk(12, 147.5, SOUTH, 210); ok('נכנסים ללול מהשער', p[1] > 153, p.join());
p = await walk(12, 154, N, 210); ok('יוצאים מהלול', p[1] < 149, p.join());
p = await walk(31, 164, EAST, 210); ok('נכנסים לכבשים ולעיזים', p[0] > 35.5, p.join());
p = await walk(18, 168.5, SOUTH, 240); ok('נכנסים לחצר הסוסים', p[1] > 174, p.join());
p = await walk(15, 190, SOUTH, 300); ok('נכנסים לאורווה, ולא יוצאים מהקיר האחורי', p[1] > 196 && p[1] < 202.4, p.join());
p = await walk(-34, 148, SOUTH, 210); ok('נכנסים לאחו של הפרות', p[1] > 154, p.join());
p = await walk(8, 148, SOUTH, 240); ok('הגדר של הלול עוצרת', p[1] < 151.2, p.join());
p = await walk(45, 179, SOUTH, 240); ok('הבריכה עוצרת', p[1] < 184.5 && p[1] > 180, p.join());
}
if (P2) {
// קריאות ציור: סיבוב שלם מכמה מקומות
const draws = await E(() => { const R = __F.A('render'), W = __F.A('world'), H = __F.A('farm').herd(), out = []; for (const [u, v] of [[30, 150], [28, 180], [3, 160], [-30, 170]]) { __F.go(u, v); for (let k = 0; k < 6; k++) { const [x, z] = __F.W(u, v), a = k * 1.047; R.setCameraOverride({ x, y: W.heightAt(x, z) + 3, z, lx: x + Math.cos(a) * 9, ly: W.heightAt(x, z) + 2, lz: z + Math.sin(a) * 9, fov: 62 }); __TC3D.render(); out.push(H.sim.calls); } } R.setCameraOverride(null); return out; });
ok('עד 6 קריאות ציור לחיות, מכל כיוון', Math.max(...draws) <= 6 && Math.max(...draws) >= 3, draws.join());
await E(() => { __F.A('player').teleport(1500, 2200, 0); __TC3D.step(40); });
ok('מחוץ לחווה: אפס', await E(() => { const g = __F.A('farm').herd().sim.group; return !g.visible && g.children.every((m) => m.count === 0 || !g.visible); }));
// לילה: כולן בפנים, ומיד כשמגיעים
await E(() => { __TC3D.setTime(22); __F.go(2, 147); __TC3D.step(20); });
const nt = await E(() => { const H = __F.A('farm').herd().sim; return { night: H.night, out: H.list.filter((a) => (a.K.pen === 'hens' ? !a.hide : a.k !== 'duck' && !H.inShed(a))).map((a) => a.id) }; });
ok('בלילה כולן במכלאות', nt.night && !nt.out.length, JSON.stringify(nt));
}
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | '));
await S.end();
