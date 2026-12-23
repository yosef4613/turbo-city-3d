import {boot,S} from '../../../../t/lib.mjs'; import fs from 'node:fs'; const [,,save,sec,dir]=process.argv; fs.rmSync(S+'/shots/'+dir,{recursive:true,force:true}); fs.mkdirSync(S+'/shots/'+dir,{recursive:true});
const g=await boot({v:'v208',w:640,h:360}); const w=ms=>g.page.waitForTimeout(ms); await g.open(JSON.parse(fs.readFileSync(S+'/saves/'+save+'.json')).ls); await w(1200);
await g.ev(()=>[...document.querySelectorAll('button')].find(b=>/^\s*המשך/.test(b.innerText)&&b.offsetParent).click()); await w(2500); await g.ev(()=>window.__TC3D.settings.set('quality','low')); const K=g.page.keyboard;
const st=()=>g.ev(()=>{const T=window.__TC3D,P=T.api('player'),p=P.position(),a=T.api('missions').active(),e=T.api('render').camera().matrixWorld.elements;return {x:p.x,z:p.z,m:P.mode(),ctl:P.controlEnabled(),yaw:Math.atan2(-e[8],e[10]),id:a&&a.id,st:a&&a.stepId+'/'+(a.phase||''),o:a&&a.objective||'',need:a&&a.need,in:T.api('growth').interior().inside(),tg:a&&a.target&&{x:a.target.x,z:a.target.z}}});
const keys=new Set(); const set=async(k,on)=>{if(on&&!keys.has(k)){keys.add(k);await K.down(k)}else if(!on&&keys.has(k)){keys.delete(k);await K.up(k)}};
const t0=Date.now(); let last='',i=0,ns=0; while(Date.now()-t0<sec*1000){const s=await st(); const k=s.st+s.o.replace(/\d/g,'')+s.need+s.in; if(k!==last){last=k;console.log(((Date.now()-t0)/1000).toFixed(0),s.st,s.o,s.need||'',s.in?'[מוסך]':'');}
 if(Date.now()>ns){ns=Date.now()+2500;await g.page.screenshot({path:`${S}/shots/${dir}/${String(i++).padStart(3,'0')}_${(s.st||'x').replace(/\W/g,'_')}.jpg`,type:'jpeg',quality:70})}
 if(!s.id){await K.press('KeyG');await w(700);continue}
 const d=s.tg?Math.hypot(s.tg.x-s.x,s.tg.z-s.z):0; if(s.tg&&d>45&&s.ctl){await g.ev(([x,z,m])=>{const T=window.__TC3D,P=T.api('player');if(P.mode()==='drive')P.exit(true);P.teleport(x+14,z+14,0)},[s.tg.x,s.tg.z,s.m]);await w(1500);continue}
 if(s.need==='foot')await K.press('KeyE');
 if(s.tg&&s.m==='foot'&&s.ctl&&d>1){let a=Math.atan2(s.tg.x-s.x,-(s.tg.z-s.z))-s.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));await set('KeyW',Math.abs(a)<1.9);await set('KeyS',Math.abs(a)>1.9);await set('KeyD',a>.35&&a<2.8);await set('KeyA',a<-.35&&a>-2.8)}else for(const q of['KeyW','KeyS','KeyA','KeyD'])await set(q,false);
 if(/^F — .*החזק/.test(s.o))await set('KeyF',true);else{await set('KeyF',false);if(/^F — /.test(s.o)){await w(600);await K.press('KeyF')}} await w(80)}
console.log('errors',g.errors);await g.end();
