import {boot,S} from './lib.mjs'; import fs from 'node:fs'; import {loadWorld} from '../v205/tests/missions/world_node.mjs'; import {createRoadNet} from '../v205/src/systems/missions/roadnet.js';
const src=fs.readFileSync(S+'/t/play.mjs','utf8'); const BOT=src.split('const BOT = `')[1].split('\n`;')[0]; const wi=src.indexOf('  window.__walk = '); const WALK=src.slice(wi,src.indexOf('left: Math.hypot(tx - p.x, tz - p.z) }; }; });',wi))+'left: Math.hypot(tx - p.x, tz - p.z) }; };';
const world=loadWorld(); export const pois=world.pois||world.poi; const net=createRoadNet(world.roads);
export async function start(v,save){ const g=await boot({v,w:320,h:180}); await g.open(JSON.parse(fs.readFileSync(`${S}/saves/${save}.json`)).ls); await g.page.waitForTimeout(1200);
 await g.ev(()=>[...document.querySelectorAll('button')].find(b=>/^\s*המשך/.test(b.innerText)&&b.offsetParent).click()); await g.page.waitForFunction(()=>window.__TC3D.api('core').mode()==='play'); await g.manual(); await g.step(60);
 await g.page.addScriptTag({content:BOT.replace(/\\`/g,'`')}); await g.page.addScriptTag({content:"{const T=window.__TC3D,A=(i)=>T.api(i);"+WALK+"}"});
 g.key=async(c,n=0,after=2)=>{ if(n){await g.page.keyboard.down(c);await g.step(n);await g.page.keyboard.up(c);}else await g.page.keyboard.press(c); await g.step(after); };
 g.walk=(x,z)=>g.ev(([x,z])=>window.__walk(x,z),[x,z]); g.big=async(n)=>{await g.size(1280,720);await g.step(3);await g.page.waitForTimeout(300);await g.step(3);await g.shot(v+'_'+n);await g.size(320,180)};
 g.drive=async(t,o={})=>{const p=await g.pos();const r=net.route({x:p.x,z:p.z},t);const pts=(r&&r.length?r.map(q=>Array.isArray(q)?q:[q.x,q.z]):[[p.x,p.z]]);pts.push([t.x,t.z]);const q=await g.ev(([a,o])=>window.__bot.drive(a,o),[pts,{stopShort:5,slowEnd:true,...o}]);delete q.trail;return q};
 g.pos=()=>g.ev(()=>{const T=window.__TC3D,p=T.api('player').position();return {x:+p.x.toFixed(1),y:+p.y.toFixed(1),z:+p.z.toFixed(1),mode:T.api('player').mode(),ctl:T.api('player').controlEnabled()}});
 g.hud=async()=>(await g.ev(()=>(document.getElementById('hud')||document.body).innerText)).replace(/\s+/g,' '); g.t0=Date.now(); g.gt=()=>g.ev(()=>Math.round(window.__TC3D.state().t));
 g.log=async(...a)=>console.log(`${Math.round((Date.now()-g.t0)/1000)}ש/${await g.gt()}`,...a.map(x=>typeof x==='string'?x:JSON.stringify(x))); return g; }
