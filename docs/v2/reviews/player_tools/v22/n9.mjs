import {go,S} from './pre.mjs';const [,,q]=process.argv;const g=await go('p_m03',{w:960,h:540});const w=g.w,K=g.K;
const ev=()=>g.ev(()=>window.__TC3D.events(300).filter(e=>/^home:/.test(e.type)).map(e=>e.type.slice(5)));
await g.ev(q=>{const T=window.__TC3D;T.settings.set('quality',q);T.setTime(12);T.api('player').teleport(3321,819.2,1.57)},q);await w(9000);let last=0;
for(const ms of [3500,6000]){await g.ev(()=>window.__TC3D.api('player').teleport(3332.4,839.38,1.57));await w(3000);const n=(await ev()).length;await K.down('KeyW');await w(ms);await K.up('KeyW');const tl=[];for(let i=0;i<24;i++){await w(500);const e=(await ev()).slice(n).join('+');if(tl.at(-1)?.[1]!==e)tl.push([(i+1)*.5,e])}console.log(q,ms,JSON.stringify(tl));await g.page.screenshot({path:`${S}/live/${q}_w${ms}.jpg`,type:'jpeg'});if(!/exited$/.test((await ev()).join('+'))){await g.ev(()=>window.__TC3D.api('home').exit());await w(2500)}}
console.log(g.warn,g.errors);process.exit(0)
