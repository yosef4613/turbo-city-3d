import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/turbo-city-3d/package.json'); export const { chromium } = require('playwright');
export const S='/tmp/claude-0/s/641991879591/scratchpad';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain'};
export async function boot(o={}){
  let root=`${S}/${o.v||'v205'}/${o.dist||'dist_probe'}`;
  const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
    if(!fs.existsSync(f)){r.writeHead(404);return r.end()} r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(f).pipe(r)});
  await new Promise(r=>srv.listen(o.port||0,'127.0.0.1',r)); const url=`http://127.0.0.1:${srv.address().port}/`;
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
  const ctx=await browser.newContext({viewport:{width:o.w||320,height:o.h||180}});
  const g={url,browser,ctx,errors:[],use(v,d='dist_probe'){root=`${S}/${v}/${d}`},
    async open(ls){ if(g.page) await g.page.close(); const page=g.page=await ctx.newPage(); page.setDefaultTimeout(600000);
      page.on('console',m=>{if(m.type()==='error')g.errors.push(m.text().slice(0,400))}); page.on('pageerror',e=>g.errors.push('pageerror: '+(e.stack||e.message).slice(0,500)));
      page.on('requestfailed',r=>{ if(r.url().startsWith(url)) g.errors.push('requestfailed: '+r.url())}); page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url)&&!r.url().includes('favicon'))g.errors.push(r.status()+' '+r.url())});
      if(ls){ await page.route('**/blank',r=>r.fulfill({body:'<html></html>',contentType:'text/html'})); await page.goto(url+'blank'); await page.evaluate(l=>{localStorage.clear();for(const k in l)localStorage.setItem(k,l[k])},ls); }
      const t=Date.now(); await page.goto(url); await page.waitForFunction(()=>['ready','error'].includes(document.body.dataset.state)); g.loadS=(Date.now()-t)/1000;
      return page.evaluate(()=>document.body.dataset.state); },
    ls:()=>g.page.evaluate(()=>({...localStorage})), ev:(f,a)=>g.page.evaluate(f,a),
    manual:(on=true)=>g.page.evaluate(v=>{window.__TC3D.engine.loop.manual=v},on),
    step:(n)=>g.page.evaluate(async k=>{const T=window.__TC3D;for(let i=0;i<k;i+=10){T.stepOnly(Math.min(10,k-i));if(i%120===0)await new Promise(r=>setTimeout(r))}},n),
    async shot(n){const p=`${S}/shots/${n}.png`;await g.page.screenshot({path:p});return p}, async size(w,h){await g.page.setViewportSize({width:w,height:h})},
    async end(){await browser.close();srv.close()} };
  return g; }
export const summary=()=>{const T=window.__TC3D,E=T.api('economy'),H=T.api('home'),G=T.api('growth'),M=T.api('missions'),s=T.state();const raw=JSON.parse(localStorage.getItem('tc3d.save.auto')||'null');
  return {mode:T.api('core').mode(),day:s.day,tod:+s.tod.toFixed(2),money:E.money(),up:E.upgrades(),cars:s.economy.cars,owned:E.ownedVehicles().length,biz:s.economy.biz,jobs:s.economy.jobs,unlocked:s.economy.unlocked,ch:M.progress().chapter,done:s.missions.done,flags:M.progress().flags,active:M.active()&&{id:M.active().id,step:M.active().stepId,index:M.active().index},avail:M.available(),retry:s.missions.retry,growth:{stage:G.info().stage,build:G.info().build&&G.info().build.stage},home:H.levels(),pos:T.api('player').position(),pmode:T.api('player').mode(),statuses:Object.entries(T.statuses()).filter(([,v])=>v!=='ok')}};
