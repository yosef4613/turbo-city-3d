import {boot,S,summary} from './lib.mjs'; import fs from 'node:fs';
// שמירה מ-2.0.4 → 2.0.5: "המשך" בעכבר/Enter, השוואה, שמירה חוזרת, טעינה חוזרת, ואז בנייה נקייה (בלי הצצה)
const n=process.argv[2]; const {ls,sum}=JSON.parse(fs.readFileSync(`${S}/saves/${n}.json`)); const g=await boot({v:'v205',w:480,h:270});
const norm=s=>{const o=structuredClone(s);for(const k of ['pos','tod','day','mode','avail','statuses','retry','active','till'])delete o[k];if(o.biz)delete o.biz.till;return o};
const diff=(a,b,p='')=>{const out=[];for(const k of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){const x=a?.[k],y=b?.[k];if(x&&y&&typeof x==='object')out.push(...diff(x,y,p+k+'.'));else if(JSON.stringify(x)!==JSON.stringify(y))out.push(`${p}${k}: ${JSON.stringify(x)} → ${JSON.stringify(y)}`)}return out};
const show=(t,s)=>{console.log(`[${n}] ${t} הבדלים:`,JSON.stringify(diff(norm(sum),norm(s))),'| active',JSON.stringify(sum.active),'→',JSON.stringify(s.active),'| pos',[sum.pos,s.pos].map(p=>[p.x,p.y,p.z].map(Math.round)).join(' → '),'| tod',sum.day,sum.tod,'→',s.day,s.tod,'| mode',s.mode,s.pmode,'| status',JSON.stringify(s.statuses),'| avail',s.avail.map(a=>a.id).join())};
console.log(await g.open(ls),'load',g.loadS);
await g.page.waitForTimeout(1500); await g.shot(n+'_title');
console.log('title:',(await g.ev(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,250));
const cont=async()=>{ await g.ev(()=>{const b=[...document.querySelectorAll('button')].find(b=>/^\s*המשך/.test(b.innerText)&&b.offsetParent!==null); if(b)b.setAttribute('data-c','1')}); await g.page.click('[data-c="1"]',{force:true,timeout:20000}); await g.page.waitForFunction(()=>window.__TC3D.api('core').mode()==='play',null,{timeout:60000}); await g.manual(); await g.step(10); };
await cont(); show('אחרי המשך',await g.ev(summary)); await g.step(600); await g.shot(n+'_play'); show('אחרי 10 שנ׳',await g.ev(summary));
console.log('save',await g.ev(()=>window.__TC3D.api('core').save('auto')));
await g.open(); await cont(); show('שמירה וטעינה שנייה',await g.ev(summary));
const ls2=await g.ls(); console.log('errors',g.errors);
g.use('v205','dist'); g.errors.length=0; console.log('נקי:',await g.open(ls2)); const b=await g.ev(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.innerText.trim()).slice(0,6)); console.log(b,'errors',g.errors); await g.end();
