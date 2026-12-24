import {go,S} from './pre.mjs';const [,,q]=process.argv;const g=await go('p_m03',{w:960,h:540});const w=g.w,K=g.K;
const P=n=>g.page.screenshot({path:`${S}/live/${q}_${n}.jpg`,type:'jpeg',quality:80});
const st=()=>g.ev(()=>{const T=window.__TC3D,p=T.api('player').position();const ev=T.events(300).filter(e=>/^home:/.test(e.type)).map(e=>e.type);return {x:+p.x.toFixed(1),z:+p.z.toFixed(1),h:+p.heading.toFixed(2),in:/פעולה: לישון/.test(document.body.innerText),q:T.settings.get('quality'),ev}});
const tp=async(x,z,h)=>{await g.ev(([x,z,h])=>window.__TC3D.api('player').teleport(x,z,h),[x,z,h]);await w(3500)};
await g.ev(q=>{const T=window.__TC3D;T.settings.set('quality',q);T.setTime(12)},q);await w(3000);
await tp(3322,812,1.57);await P('sign');await tp(3332.4,839.38,1.57);await w(5000);console.log(q,'לפני',JSON.stringify(await st()));
for(let i=0;i<6;i++){await K.down('KeyW');await w(700);await K.up('KeyW');for(let k=0;k<20;k++){await w(500);if((await st()).ev.includes('home:entered'))break}const s=await st();console.log(q,i,JSON.stringify(s));if(s.ev.includes('home:entered'))break}
await w(5000);await P('n1');console.log(q,'בפנים',JSON.stringify(await st()));
await K.down('KeyW');await w(1500);await K.up('KeyW');await w(700);await P('n2');await K.down('KeyA');await w(500);await K.up('KeyA');await K.down('KeyW');await w(1500);await K.up('KeyW');await w(700);await P('n3');
console.log(q,JSON.stringify(await st()));
await g.ev(()=>window.__TC3D.api('home').exit());await w(4000);await tp(3322,803.5,1.57);await P('path');await tp(3371,807,0);await K.down('KeyW');await w(2200);await K.up('KeyW');for(let k=0;k<30;k++){await w(500);const s=await st();if(s.ev.filter(e=>e==='home:entered').length>1)break}await w(4500);await P('h1');console.log(q,'יוסף',JSON.stringify(await st()),g.warn,g.errors);process.exit(0)
