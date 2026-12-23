import {start} from './roam_lib.mjs'; const PL=process.argv[2].split(','); const g=await start('v205','C_end');
await g.ev(()=>{const T=window.__TC3D,P=T.api('player');if(P.mode()==='drive')P.exit();T.stepOnly(90);T.api('traffic').setDensity(0);
 const H=T.api('home'),I=()=>T.api('growth').interior(),C=T.api('city');
 const n=(s)=>({x:s.x??s.at[0],z:s.z??s.at[1],out:s.out});
 window.D={home:{sill:()=>n(H.sill()),in:()=>!!H.info().inside},neighbor:{sill:()=>n(H.neighbor.sill()),in:()=>!!H.neighbor.info().inside},
  terminal:{sill:()=>{const s=C.terminal().sills()[0];return n({...s,out:s.out||[0,-1]})},in:()=>C.terminal().inside()},
  tower:{sill:()=>{const s=C.skytower().door();return {x:s.x,z:s.z,out:s.out||[0,1]}},in:()=>!!C.skytower().inside()},
  mall:{sill:()=>{const s=C.mall().door();return {x:s.x,z:s.z,out:s.out||[0,-1]}},in:()=>{const m=C.mall();return !!(typeof m.inside==='function'?m.inside():m.state&&m.state()==='in')}}};
 for(const p of ['old','branch','compound']) D['garage_'+p]={sill:()=>{const G=I().places().find(q=>q.id===p).gates[0];return {x:G.sill.x,z:G.sill.z,out:G.out}},in:()=>I().inside()}; });
const wait=async(d,want,n=60)=>{for(let i=0;i<n;i++){if(await g.ev(d=>D[d].in(),d)===want)return true;await g.step(6);await g.page.waitForTimeout(120)}return false};
for(const d of PL){ try{ const s=await g.ev(d=>D[d].sill(),d); await g.ev(s=>window.__TC3D.api('player').teleport(s.x+s.out[0]*7,s.z+s.out[1]*7,Math.atan2(-s.out[0],s.out[1])),s); await g.step(90); await g.page.waitForTimeout(700); await g.step(30);
 const res=[]; for(let k=0;k<3;k++){ if(k){await g.ev(s=>window.__TC3D.api('player').teleport(s.x+s.out[0]*4,s.z+s.out[1]*4,Math.atan2(-s.out[0],s.out[1])),s);await g.step(20);}
  await g.page.keyboard.down('KeyW'); const i=await wait(d,true,k?60:140); await g.step(40); await g.page.keyboard.up('KeyW'); if(k===0&&i){await g.step(20);await g.big('door_'+d);} 
  if(!i){res.push('לא נכנס '+JSON.stringify(await g.pos()));break}
  await g.page.keyboard.down('KeyS'); const o=await wait(d,false); await g.step(50); await g.page.keyboard.up('KeyS'); const again=await g.ev(d=>D[d].in(),d); await g.step(30); const p=await g.pos(); res.push([o?'יצא':'לא יצא',again?'נזרק פנימה':'',+(((p.x-s.x)*s.out[0]+(p.z-s.z)*s.out[1]).toFixed(1)),p.ctl]); if(!o)break; }
 await g.log(d,s,res); if(await g.ev(d=>D[d].in(),d)){console.log('יוצא בכוח');break} }catch(e){console.log(d,'חריגה',e.message.slice(0,300))} }
if(process.argv[3]){ // שמירה ורענון בפנים
 const d=process.argv[3], s=await g.ev(d=>D[d].sill(),d); await g.ev(s=>window.__TC3D.api('player').teleport(s.x+s.out[0]*4,s.z+s.out[1]*4,Math.atan2(-s.out[0],s.out[1])),s); await g.step(20); await g.page.keyboard.down('KeyW'); const i=await wait(d,true); await g.page.keyboard.up('KeyW'); await g.ev(()=>window.__TC3D.api('core').save('auto')); await g.open(); await g.page.waitForTimeout(1200); await g.ev(()=>[...document.querySelectorAll('button')].find(b=>/^\s*המשך/.test(b.innerText)&&b.offsetParent).click()); await g.page.waitForFunction(()=>window.__TC3D.api('core').mode()==='play'); await g.manual(); await g.step(60); const a=await g.pos(); await g.key('KeyS',90); await g.log('רענון בתוך '+d,i,a,await g.pos()); }
console.log('errors',g.errors,await g.ev(()=>window.__TC3D.errors())); await g.end();
