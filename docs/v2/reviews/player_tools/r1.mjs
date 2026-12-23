import {start,pois} from './roam_lib.mjs'; const v=process.argv[2]||'v205'; const g=await start(v,'B_ch3'); const mall=pois.find(p=>p.id==='mall');
await g.log('התחלה',await g.pos());
// F1
await g.key('F1',0,5); const f1=await g.ev(()=>{const T=window.__TC3D;return {paused:T.engine.paused,text:document.body.innerText.match(/[^\n]*(איך משחקים|תקיעות)[^\n]*/g)}}); await g.big('f1'); await g.log('F1 פתוח',f1); await g.key('F1',0,5); await g.log('F1 סגור paused=',await g.ev(()=>window.__TC3D.engine.paused));
// קניון
await g.ev(()=>{const T=window.__TC3D,V=T.api('vehicles'),P=T.api('player'),p=P.position();const id=V.nearest(p.x,p.z,60,o=>o.driver!=='ai')||V.spawn('oldpickup',{x:p.x+4,z:p.z,heading:0});const c=V.get(id);P.teleport(c.x+2,c.z,0);T.stepOnly(5)}); await g.key('KeyE',0,150); await g.log('E לרכב',await g.pos());
await g.log('נסיעה לקניון',await g.drive({x:mall.x,z:mall.z}),await g.pos()); 
const M=()=>g.ev(()=>{const m=window.__TC3D.api('city').mall();const i=m&&(m.info?m.info():m.state&&m.state());return i&&JSON.stringify(i).slice(0,300)});
const door=await g.ev(()=>{const m=window.__TC3D.api('city').mall();return m.door?(typeof m.door==='function'?m.door():m.door):Object.keys(m)}); await g.log('דלת',door);
await g.key('KeyE',0,150); if(door&&door.x)await g.log('הליכה לדלת',await g.walk(door.x,door.z),await g.hud().then(h=>h.match(/.{0,20}קניון.{0,40}/g)));
await g.key('KeyF',0,5); for(let i=0;i<40&&!/"?in"?/.test(await g.ev(()=>{const m=window.__TC3D.api('city').mall();return String(m.inside?m.inside():'')})+(await M()||''));i++){await g.step(10);await g.page.waitForTimeout(300)} await g.page.waitForTimeout(1500); await g.step(30);
await g.log('בפנים',await M()); await g.big('mall_in'); await g.key('KeyW',240); await g.log('הלכתי',await M()); await g.big('mall_in2'); await g.key('KeyS',300); await g.key('KeyF',0,60); await g.page.waitForTimeout(1500); await g.step(60); await g.log('אחרי F ביציאה',await M(),await g.pos());
console.log('errors',g.errors); 
// בית
const hp=await g.ev(()=>{const T=window.__TC3D,h=T.api('home').info();return h.door}); await g.ev(d=>{const T=window.__TC3D;const m=T.api('city').mall();if(m.exit)try{m.exit()}catch{};T.stepOnly(60);T.api('player').teleport(d.x,d.z+6,0)},hp); await g.page.waitForTimeout(800); await g.step(60); await g.log('ליד הבית',await g.pos(),await g.walk(hp.x,hp.z)); await g.key('KeyF',0,30); await g.log('בבית?',await g.ev(()=>[window.__TC3D.api('home').inside(),window.__TC3D.api('home').levels()])); await g.big('home_in'); await g.key('KeyW',90); await g.big('home_in2');
await g.log('שינה',await g.ev(()=>{const T=window.__TC3D;const d=T.state().day;const r=T.api('home').sleepFor('morning');T.stepOnly(30);return [r,d,T.state().day,T.state().tod]})); await g.key('KeyS',200); await g.key('KeyF',0,60); await g.log('יצאתי?',await g.ev(()=>window.__TC3D.api('home').inside()),await g.pos()); console.log('errors',g.errors,await g.ev(()=>window.__TC3D.errors())); await g.end();
