#!/usr/bin/env node
// r8-story-c: המצלמה בתוך צמרת — הרכב של השחקן חייב להיראות. שלושה מקומות שבהם המצלמה שמאחורי הרכב יושבת בתוך עץ,
// וההשוואה: אותה תמונה בדיוק עם הצמחייה ובלעדיה, באזור הרכב. לפני התיקון 4% (פארק) ו-28% (שדרה); ליד הנהר 95% (מקרה גבול).
// ‏node tests/missions/human/with_slot.mjs tests/world/leaf_near.mjs --no-build
import { openGame } from '../missions/human/human.mjs';
const h = await openGame({ params: '&nosave&nomenu', quiet: true, shots: process.env.SH });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); T.api('police').setEnabled(false); T.setTime(12); });
const at = async (x, z) => { await h.ev(([x, z]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
  if (!window.__lv) { const v = V.spawn({ type: 'tow_truck', x, z, heading: 0 }); window.__lv = v.id || v; }
  if (P.vehicle()) P.exit(true); V.teleport(window.__lv, { x, z, heading: 0 }); P.enter(window.__lv, true); window.__H.step(90); }, [x, z]); await h.real(1); };
// שני צילומים של אותו מצב — עם הצמחייה ובלעדיה; משווים את האזור של הרכב (מרכז המסך, מתחת לאמצע).
// "בלעדיה" = העלים לא נצבעים, אבל הצל שלהם נשאר בשתי התמונות (כשהסתרנו את הצמחייה, הצל שנעלם מהרכב נספר בטעות כעלים)
const pic = async (on) => { await h.ev((on) => { const T = window.__TC3D; T.api('render').scene().getObjectByName('world-vegetation').traverse((o) => { if (o.material) o.material.colorWrite = o.material.depthWrite = on; }); T.render(); T.render(); }, on);
  return h.page.screenshot({ type: 'png', clip: { x: 435, y: 345, width: 90, height: 95 } }); };
const share = async () => { await h.page.setViewportSize({ width: 960, height: 540 });
  await h.ev(async () => { window.__H.draw(true); window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 450)); window.__TC3D.api('render').renderer().setPixelRatio(1); });
  const a = await pic(true), b = await pic(false);
  await h.ev(() => { window.__TC3D.api('render').scene().getObjectByName('world-vegetation').traverse((o) => { if (o.material) o.material.colorWrite = o.material.depthWrite = true; }); window.__H.draw(false); }); await h.page.setViewportSize({ width: 192, height: 108 });
  return h.ev(async (l) => { const px = []; for (const u of l) { const im = new Image(); im.src = 'data:image/png;base64,' + u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); px.push(g.getImageData(0, 0, c.width, c.height).data); }
    const [a, b] = px; let same = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 90) same++;
    return +(same / (a.length / 4)).toFixed(3); }, [a.toString('base64'), b.toString('base64')]); };
for (const [n, x, z] of [['ליד הנהר', 1931.3, 2167.7], ['בפארק', 2266.9, 2783.6], ['בשדרה', 2462.6, 2196]]) {
  await at(x, z); const s = await share(); await h.shot(n === 'בשדרה' ? 'avenue' : 'x'); ok(`${n}: הרכב נראה גם כשהמצלמה בתוך העץ`, s > 0.9, Math.round(s * 100) + '%'); }
ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | '));
await h.close(); process.exit(bad ? 1 : 0);
