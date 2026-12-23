import {boot,S} from './lib.mjs'; import fs from 'node:fs';
const [,,v,part]=process.argv; const g=await boot({v,w:640,h:360}); const load=n=>JSON.parse(fs.readFileSync(`${S}/saves/${n}.json`)).ls;
const cont=async()=>{await g.page.waitForTimeout(1200);await g.ev(()=>{const b=[...document.querySelectorAll('button')].find(b=>/^\s*המשך/.test(b.innerText)&&b.offsetParent);b.setAttribute('data-c','1')});await g.page.click('[data-c="1"]',{force:true});await g.page.waitForFunction(()=>window.__TC3D.api('core').mode()==='play');await g.manual();await g.step(120)};
if(part==='B'){ for(const n of ['B_ch3','A_start']){ await g.open(load(n)); await cont(); await g.page.keyboard.press('KeyG'); await g.step(30); console.log(v,n,'G →',JSON.stringify(await g.ev(()=>{const a=window.__TC3D.api('missions').active();return a&&{id:a.id,index:a.index,step:a.stepId,obj:a.objective}}))); await g.step(300); await g.shot(`${v}_${n}_G`);} }
else { await g.open(load('C_end')); await cont();
 console.log(v,JSON.stringify(await g.ev(()=>{const T=window.__TC3D,G=T.api('growth'),H=T.api('home'),E=T.api('economy');return {site:G.site(),fleet:G.fleet(),pois:G.pois(),home:H.info(),hs:H.stats(),parked:H.parkedCars(),biz:E.businesses().filter(b=>b.owned).map(b=>b.id),light:T.api('missions').flag('lighthouse_on')}})).slice(0,2500));
 const hp=await g.ev(()=>window.__TC3D.api('home').poi());
 for(const [n,x,z,h] of [['garage',1640,3085,0],['home',hp.x,hp.z,hp.heading]]){ await g.ev(([x,z,h])=>{const T=window.__TC3D;if(T.api('player').mode()==='drive')T.api('player').exit();T.stepOnly(90);T.api('player').teleport(x,z,h)},[x,z,h]); await g.step(300); await g.page.waitForTimeout(500); await g.shot(`${v}_C_${n}`);} 
 console.log(v,'car',await g.ev(()=>{const T=window.__TC3D;const id=T.api('economy').takeVehicle('comet',{enter:true});T.stepOnly(120);const x=T.api('vehicles').get(id);return [id,x&&x.type,T.api('player').mode()]})); }
console.log('errors',g.errors); await g.end();
