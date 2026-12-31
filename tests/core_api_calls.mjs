#!/usr/bin/env node
// כל פונקציה שמערכת אחת מבקשת מאחרת — api('boats').leftHere, api('player', 'mode') — באמת קיימת ב-api שלה. תופס חיבורים שגיט לא מסמן: שם שהשתנה,
// או פונקציה שנשכחה מרשימת המעטפת העצלה (3.1.2: boats.leftHere, "חוזרים לסירה שבחוף" לא עבד, בלי שגיאה).
//   TC3D_DIST=<בנייה> node tests/core_api_calls.mjs
import { execSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './missions/probe_lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OK = new Set(['missions.time']); // נבדקת לפני הקריאה, ויש חלופה
const out = execSync(`grep -rhoE "api\\('[a-z]+'(, '[a-zA-Z0-9_]+'\\)|\\)\\.[a-zA-Z0-9_]+)" src`, { cwd: ROOT }).toString().trim().split('\n');
const list = [...new Set(out)].map((x) => x.match(/api\('([a-z]+)'(?:, '|\)\.)([a-zA-Z0-9_]+)/)).filter(Boolean).map((m) => [m[1], m[2]]).filter(([a, b]) => !OK.has(a + '.' + b));
const h = await open(process.env.TC3D_DIST || 'dist', '&q=low', { width: 320, height: 180 });
const miss = await h.ev((L) => L.filter(([a, b]) => { let q; try { q = window.__TC3D.api(a); } catch { return true; } return !q || !(b in q); }).map((x) => x.join('.')), list);
console.log(`${miss.length ? '✗' : '✓'} ${list.length} קריאות בין מערכות; חסרות: ${miss.join(', ') || 'אין'}`); await h.close(); process.exit(miss.length ? 1 : 0);
