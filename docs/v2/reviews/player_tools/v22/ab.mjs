import {go,S} from './pre2.mjs';const V=process.env.VV;const g=await go('fish_shore',{w:1280,h:720});const w=g.w,K=g.K;const P=n=>g.page.screenshot({path:S+'/live/'+n+'.jpg',type:'jpeg',quality:80});
await g.ev(()=>{window.__f=[];let l=performance.now();const f=()=>{const n=performance.now();window.__f.push(n-l);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)});
const fr=async(t,ms)=>{await g.ev(()=>{window.__f=[]});await w(ms);const r=await g.ev(()=>{const a=window.__f.slice().sort((x,y)=>x-y);const p=document.querySelector('.actprompt');return {n:a.length,med:Math.round(a[a.length>>1]),max:Math.round(a.at(-1)),prompt:p?.classList.contains('on')&&+getComputedStyle(p).opacity>.2?p.innerText.replace(/\s+/g,' '):'',ph:window.__TC3D.api('fishing').state().phase}});console.log(V,t,JSON.stringify(r))};
await g.page.mouse.click(640,300);await fr('פתיחה',4000);
await g.ev(()=>{window.__TC3D.setTime(12);window.__TC3D.api('player').teleport(849.2,1182.6,0)});await w(4000);await fr('על המזח',5000);await K.press('KeyF');await w(2500);await fr('כיוון',5000);
await K.down('KeyF');await w(900);await K.up('KeyF');await w(3000);await fr('ממתין',5000);
await g.ev(()=>window.__TC3D.api('audio').say('yoni','הניידות עוד מסתובבות. נוסעים בשדרה, לאור יום, או בסמטת המעיין, בשקט?',{lineId:'m18.r7'}));await fr('עם כתובית',4000);await P('ab_'+V);console.log(g.warn,g.errors);process.exit(0)
