// רכב תנועה שהוסט (תאונה) אל הנתיב הנגדי ועומד שם: מי שבא מולו צריך לעצור, ולא לדחוף אותו (ואת יוסף שעומד לידו) לאחור.
// Node, חצי דקה. (r8-walk-b) נכשלת עד שהתנועה תתוקן — מכונה 132.  node tests/traffic/displaced.mjs
const { createSim } = await import('../qa/world/traffic_node.mjs');
let n=0,hit=0,ctl=0,hitC=0;
for(const seed of [3,4,5]) for(const [px,pz] of [[1860,3346],[2260,1133],[1895,1470],[1440,2168]]) for(const own of ['traffic','none']){
 const s=await createSim({seed}); Object.assign(s.pl,{mode:'foot',x:px+25,z:pz+25,speed:0,heading:0}); s.step(60*15);
 const cs=[...s.cars.values()].filter(c=>c.driver==='ai'&&c.speed>4&&s.V.spec(c.type).len<6);let done=0;
 for(const c of cs){ if(done>=2)break;
  // רכב שבא ממול, 25–60 מ' לפניו, מצד שמאל
  const S_=Math.sin(c.heading),K=Math.cos(c.heading); const o=cs.find(q=>{const dx=q.x-c.x,dz=q.z-c.z,f=dx*S_-dz*K,r=dx*K+dz*S_;return q!==c&&Math.cos(q.heading-c.heading)<-0.95&&f>25&&f<60&&r<-2.2&&r>-5;}); if(!o)continue; done++;
  const dx=o.x-c.x,dz=o.z-c.z,r=dx*K+dz*S_; const x=c.x+K*r,z=c.z+S_*r,h=c.heading; let id=c.id;
  if(own==='none'){ id=s.V.spawn('sedan',{x,z,heading:h},{driver:'none'}); }
  let touch=0,vmax=0;
  for(let i=0;i<60*12;i++){ s.step(1); const v=s.cars.get(id); if(!v)break; v.x=x;v.z=z;v.heading=h;v.speed=0;
   for(const q of s.cars.values()){if(q.id===id||q===c)continue;const dx=q.x-x,dz=q.z-z,f=dx*S_-dz*K,rr=dx*K+dz*S_;const lq=s.V.spec(q.type);if(Math.cos(q.heading-h)<-0.8&&Math.abs(f)<(lq.len+4.6)/2-0.3&&Math.abs(rr)<1.6){touch++;vmax=Math.max(vmax,q.speed);}}}
  if(own==='traffic'){n++;if(touch){hit++;}}else{ctl++;if(touch)hitC++;}
  if(touch)console.log(own,'seed',seed,px,c.type,'ticks',touch,'v',vmax.toFixed(1));
 }}
console.log('רכב תנועה שהוסט: נכנסו בו',hit,'מתוך',n,'| רכב נטוש באותו מקום:',hitC,'מתוך',ctl);
process.exit(hit > n * 0.2 ? 1 : 0);
