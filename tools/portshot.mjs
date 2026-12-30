// צילום הנמל (r5-port): node tools/portshot.mjs <dist> <קידומת קובץ> <שעה> <low|high> "x,y,z,lx,ly,lz,fov;…" [שניות סימולציה] [x,z של השחקן]
import { chromium } from 'playwright'; import { serve } from './serve.mjs'; import path from 'path';
// node shot.mjs dist outprefix tod q "x,y,z,lx,ly,lz,fov;..." [sim]
const [,, dist,out,tod='11',q='',cams,sim='0',tp='1240,2690']=process.argv;
const s=await serve(path.resolve(dist),0);const b=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CE',m.text().slice(0,300))});
await p.goto(`${s.url}?test&tod=${tod}${q?'&quality='+q:''}`);await p.waitForFunction(()=>document.body.dataset.state==='ready',null,{timeout:400000});
const [tx,tz]=tp.split(',').map(Number);
if(q)await p.evaluate(q=>{try{window.__TC3D.api('render').setQuality(q)}catch(e){}},q);
await p.evaluate(([tx,tz,n])=>{const T=window.__TC3D;T.api('player').teleport(tx,tz,0);T.step(5);for(let i=0;i<Math.ceil(n/10);i++)T.step(600)},[tx,tz,+sim]);
let i=0;for(const c of cams.split(';')){const [x,y,z,lx,ly,lz,fov]=c.split(',').map(Number);await p.evaluate(c=>{const T=window.__TC3D;T.api('render').setCameraOverride(c);T.step(3)},{x,y,z,lx,ly,lz,fov:fov||55});await p.waitForTimeout(1500);await p.evaluate(()=>window.__TC3D.step(1));await p.waitForTimeout(500);await p.screenshot({path:out+'_'+(i++)+'.jpg',type:'jpeg',quality:80});}
console.log(JSON.stringify(await p.evaluate(()=>{const s=window.__TC3D.state();const t=s.traffic.transit;return {port:t.port,trucks:t.trucks,freight:t.freight,fleet:t.fleet,q:window.__TC3D.api('render').quality()}})));
await b.close();s.close?.();process.exit(0);
