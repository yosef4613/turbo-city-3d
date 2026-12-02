#!/usr/bin/env node
// [r7-ch3, מסלול] m13 — מפה של המרדף: הכבישים (סמטאות בכתום), רובע העיר העתיקה, מסלולי הבריחה האפשריים (fleePath עם
// alleys — 12 כיוונים, כמו engine.js:342) ומסלול המטרה שנרשם בבדיקה (/tmp/ch3/flow/m13_trail_seed*.json). → PNG ב-/tmp/ch3/flow.
// שימוש: node tests/chapters/ch3/flow_m13map.mjs
import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadWorld, makeEnv, readJson } from '../../missions/world_node.mjs';
import { resolvePlace } from '../../../src/systems/missions/places.js';

const world = loadWorld();
const env = makeEnv(world, readJson('data/activities/places.json').places);
const from = resolvePlace('old_town_market', env, 'road');
const flee = [];
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  const to = { x: Math.max(200, Math.min(3800, from.x + Math.cos(a) * 1100)), z: Math.max(200, Math.min(3800, from.z + Math.sin(a) * 1100)) };
  const p = env.net.route(from, to, { cost: (e, L) => L * (e.cls === 'lane' ? 0.6 : e.cls === 'street' ? 0.85 : 1.4) });
  if (p) flee.push(p.map((q) => (Array.isArray(q) ? q : [q.x, q.z])));
}
const trails = fs.readdirSync('/tmp/ch3/flow').filter((f) => /^m13_trail_seed\d+\.json$/.test(f)).map((f) => ({ f, d: JSON.parse(fs.readFileSync('/tmp/ch3/flow/' + f, 'utf8')) }));
const X0 = 600, Z0 = 1100, S = 1500, W = 1200;
const data = { roads: world.roads.edges.map((e) => [e.cls, e.pts]), old: (world.districts.find((d) => d.id === 'oldtown') || {}).poly, flee, trails: trails.map((t) => ({ f: t.f, pts: t.d.samples.map((q) => [q[1], q[2]]), jumps: t.d.jumps || [] })), from };
const html = `<canvas id=c width=${W} height=${W}></canvas><script>
const D=${JSON.stringify(data)};const c=document.getElementById('c').getContext('2d');const k=${W}/${S};
const P=(x,z)=>[(x-${X0})*k,(z-${Z0})*k];c.fillStyle='#f4f1ea';c.fillRect(0,0,${W},${W});
if(D.old){c.beginPath();D.old.forEach(([x,z],i)=>{const[a,b]=P(x,z);i?c.lineTo(a,b):c.moveTo(a,b)});c.closePath();c.fillStyle='rgba(200,160,90,.18)';c.fill();}
const col={highway:'#888',avenue:'#aaa',street:'#bbb',lane:'#e88a2a',dirt:'#b9a'};
for(const[cls,pts]of D.roads){c.beginPath();pts.forEach(([x,z],i)=>{const[a,b]=P(x,z);i?c.lineTo(a,b):c.moveTo(a,b)});c.strokeStyle=col[cls]||'#ccc';c.lineWidth=cls==='lane'?2:1.5;c.stroke();}
for(const f of D.flee){c.beginPath();f.forEach(([x,z],i)=>{const[a,b]=P(x,z);i?c.lineTo(a,b):c.moveTo(a,b)});c.strokeStyle='rgba(60,90,220,.45)';c.lineWidth=3;c.stroke();}
const tc=['#d22','#0a0','#a0a'];D.trails.forEach((t,j)=>{c.beginPath();t.pts.forEach(([x,z],i)=>{const[a,b]=P(x,z);i?c.lineTo(a,b):c.moveTo(a,b)});c.strokeStyle=tc[j%3];c.lineWidth=4;c.stroke();c.fillStyle=tc[j%3];c.font='16px sans-serif';c.fillText(t.f,10,24+j*20);
 for(const jp of t.jumps){const[a,b]=P(jp.at[0],jp.at[1]);c.beginPath();c.arc(a,b,7,0,7);c.strokeStyle='#000';c.lineWidth=2;c.stroke();}});
const[a,b]=P(D.from.x,D.from.z);c.fillStyle='#000';c.beginPath();c.arc(a,b,6,0,7);c.fill();c.fillText('השוק',a+8,b);
c.fillStyle='#333';c.fillText('כחול: 12 מסלולי בריחה אפשריים · כתום: סמטאות · אדום/ירוק: המטרה בבדיקה · עיגול: טלפורט',10,${W - 12});
</script>`;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: W, height: W } });
await pg.setContent(html);
await pg.screenshot({ path: '/tmp/ch3/flow/m13_flee_map.png' });
await b.close();
console.log('נכתב /tmp/ch3/flow/m13_flee_map.png', `(${trails.length} מסלולים מהבדיקה)`);
