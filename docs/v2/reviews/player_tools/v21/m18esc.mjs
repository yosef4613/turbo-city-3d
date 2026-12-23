import fs from 'node:fs'; import {openGame} from './human_real.mjs'; const S='/tmp/claude-0/s/641991879591/scratchpad';
const h=await openGame({dist:S+'/v94/dist_probe',shots:S+'/shots/m18e',ls:JSON.parse(fs.readFileSync(S+'/saves/w_m17.json')).ls}); const ev=h.ev;
for(let i=0;i<80;i++){if(await ev(()=>!!window.__TC3D.api('missions').active()))break;await h.tap('mission');await h.step(60)}
await h.enterCar(await ev(()=>window.__TC3D.api('missions').active().needVid));
// מתחילים מהכביש, 600 מ' מהקניון, והמשטרה מאחור
const p=await ev(()=>{const T=window.__TC3D,V=T.api('vehicles'),v=T.api('player').vehicle(),r=T.api('city').route({x:1500,z:1240},{x:2206,z:1278}).map(q=>Array.isArray(q)?q:[q.x,q.z]);const a=r[2],b=r[4];V.teleport(v,{x:a[0],z:a[1],heading:Math.atan2(b[0]-a[0],-(b[1]-a[1]))});return a}); console.log('מתחיל מ',p); 
for(let n=0;n<60;n++){const s=await h.status();const a=await ev(()=>{const a=window.__TC3D.api('missions').active();return a&&{st:a.stepId+'/'+a.phase,o:a.objective,t:a.target&&{x:a.target.x,z:a.target.z}}});if(!a||!/s1/.test(a.st)){console.log('✓ עבר לשלב הבא',a&&a.st);break}if(n%4===0)console.log(n,Math.round(s.p.x),Math.round(s.p.z),a.o,await ev(()=>JSON.stringify({w:window.__TC3D.state().police?.wanted})));
 if(a.t&&s.vid&&Math.hypot(a.t.x-s.p.x,a.t.z-s.p.z)>6)await h.driveTo(a.t,{speed:30,race:true,boost:true,max:240});else await h.step(120)}
await h.shot('end');await h.close();process.exit(0);
