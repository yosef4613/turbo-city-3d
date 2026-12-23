import {start} from './roam_lib.mjs'; const PL=process.argv[2].split(','); const g=await start(process.env.V||'v205','C_end');
await g.ev(()=>{const T=window.__TC3D,P=T.api('player');if(P.mode()==='drive')P.exit();T.stepOnly(90);T.api('traffic').setDensity(0);
 const H=T.api('home'),I=()=>T.api('growth').interior(),C=T.api('city');
 const n=(s)=>({x:s.x??s.at[0],z:s.z??s.at[1],out:s.out});
 window.D={home:{sill:()=>n(H.sill()),in:()=>!!H.info().inside},neighbor:{sill:()=>n(H.neighbor.sill()),in:()=>!!H.neighbor.info().inside},
  terminal:{sill:()=>{const s=C.terminal().sills()[0];return n({...s,out:s.out||[0,-1]})},in:()=>C.terminal().inside()},
  tower:{sill:()=>{const s=C.skytower().door();return {x:s.x,z:s.z,out:s.out||[0,1]}},in:()=>!!C.skytower().inside()},
  mall:{sill:()=>{const s=C.mall().door();return {x:s.x,z:s.z,out:s.out||[0,-1]}},in:()=>{const m=C.mall();return !!(typeof m.inside==='function'?m.inside():m.state&&m.state()==='in')}}};
 for(const p of ['old','branch','compound']) D['garage_'+p]={sill:()=>{const G=I().places().find(q=>q.id===p).gates[0];return {x:G.sill.x,z:G.sill.z,out:G.out}},in:()=>I().inside()}; });
const wait=async(d,want,n=60)=>{for(let i=0;i<n;i++){if(await g.ev(d=>D[d].in(),d)===want)return true;await g.step(6);await g.page.waitForTimeout(120)}return false};

for(const d of PL){ const s=await g.ev(d=>D[d].sill(),d);
 for(const mode of (process.env.MODES||'S ומשחררים ביציאה,מסתובבים ויוצאים ב-W').split(',')){
  await g.ev(s=>window.__TC3D.api('player').teleport(s.x+s.out[0]*5,s.z+s.out[1]*5,Math.atan2(-s.out[0],s.out[1])),s); await g.step(60); await g.page.waitForTimeout(500);
  await g.page.keyboard.down('KeyW'); const i=await wait(d,true,140); await g.step(60); await g.page.keyboard.up('KeyW');
  const tr=[]; let flips=0,prev=true; if(mode[0]!=='S'){await g.page.keyboard.down('KeyD');await g.step(86);await g.page.keyboard.up('KeyD');}
  const K=mode[0]==='S'?'KeyS':'KeyW'; await g.page.keyboard.down(K); let up=false;
  for(let k=0;k<60;k++){ await g.step(6); await g.page.waitForTimeout(50); const q=await g.ev(([d,s])=>{const p=window.__TC3D.api('player');const w=p.position();return [D[d].in(),p.controlEnabled(),+((w.x-s.x)*s.out[0]+(w.z-s.z)*s.out[1]).toFixed(1)]},[d,s]); if(q[0]!==prev){flips++;prev=q[0];tr.push([k*6,...q]); if(!q[0]&&mode.includes('משחררים')&&!up){up=true;await g.page.keyboard.up(K)}} if(k===59)tr.push(['סוף',...q]); }
  await g.page.keyboard.up(K); if(!i){await g.big('noentry_'+d);await g.log('עומד',await g.pos(),s)} await g.log(d,mode,'נכנס',i,'מעברים',flips,tr); if(await g.ev(d=>D[d].in(),d)){await g.page.keyboard.down('KeyS');await wait(d,false,40);await g.page.keyboard.up('KeyS');await g.step(30)} } }
console.log('errors',g.errors,await g.ev(()=>window.__TC3D.errors())); await g.end();
