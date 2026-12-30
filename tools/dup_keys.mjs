#!/usr/bin/env node
// מפתחות כפולים באותו אובייקט (או מתודה כפולה במחלקה), ופונקציה פנימית שמסתירה פרמטר או פונקציה אחרת באותו שם: אחרי מיזוג, שתי תכונות באותו שם נכנסות בלי התנגשות והשנייה דורסת את הראשונה בשקט.
//   node tools/dup_keys.mjs [תיקייה=src]      יציאה 1 — נמצאה כפילות
import fs from 'node:fs'; import path from 'node:path'; import { parseAst } from 'vite';
const root = process.argv[2] || 'src', out = []; let n = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
for (const f of walk(root)) {
  const src = fs.readFileSync(f, 'utf8'); let ast; try { ast = parseAst(src); } catch (e) { out.push(`${f}: ${e.message.split('\n')[0]}`); continue; } n++;
  const go = (o) => {
    if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(go); return; }
    if (o.type === 'ObjectExpression' || o.type === 'ClassBody') { const seen = new Set(); for (const p of o.properties || o.body) { if (!p.key || p.computed) continue; const k = `${p.static ? 's' : ''}${p.kind === 'get' || p.kind === 'set' ? p.kind : ''}:${p.key.name ?? p.key.value}`; if (seen.has(k)) out.push(`${f}:${src.slice(0, p.start).split('\n').length} ${k.replace(/^:/, '')}`); seen.add(k); } }
    if (o.params && o.body && Array.isArray(o.body.body)) { // פונקציה בתוך פונקציה: אותו שם כמו פרמטר, או פעמיים
      const seen = new Set(), names = (p) => { if (!p) return; if (p.type === 'Identifier') seen.add(p.name); else if (p.type === 'AssignmentPattern') names(p.left); else if (p.type === 'RestElement') names(p.argument); else if (p.type === 'ArrayPattern') p.elements.forEach(names); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.value || q)); };
      (o.params.items || o.params).forEach(names); for (const q of o.body.body) if (q.type === 'FunctionDeclaration') { if (seen.has(q.id.name)) out.push(`${f}:${src.slice(0, q.start).split('\n').length} function ${q.id.name} מסתירה שם קיים`); seen.add(q.id.name); }
    }
    for (const k of Object.keys(o)) if (k !== 'type' && k !== 'start' && k !== 'end') go(o[k]);
  }; go(ast);
}
console.log(out.length ? out.join('\n') : `אין מפתחות כפולים (${n} קבצים)`); process.exit(out.length ? 1 : 0);
