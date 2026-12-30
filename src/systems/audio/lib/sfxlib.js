/* ===== src/systems/audio/lib/sfxlib.js — עותק של quarry/audio/sfxlib.js (בלי שינויים). ===== */
/* ===== quarry/audio/sfxlib.js — ספריית הצלילים של טורבו סיטי (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074s_sfx_engine.js — הקטע בין SFXLIB-BEGIN ל-SFXLIB-END, מועתק כמו שהוא (רק var → const ו-export).
   הכול סינתזה ב-WebAudio (מתנדים, רעש מסונן, מעטפות) — בלי קבצים. אין כאן AudioContext משלו: כל פונקציה מקבלת את c (ההקשר המשותף).
   ONE[שם](c, out, t, p) → זמן הסוף — צליל קצר (34): horn, brake, doorOpen, doorClose, step, splashSmall, cast, plop, reel, bite, splash,
     fishLanded, fishLost, boatHorn, click, phoneOpen, phoneClose, notify, ring, place, coin, spend, level, airBrake, busDoor, trainHorn,
     ding, clank, shipHorn, gull, chirp, cheer, thunder, takeoff.
   LOOP[שם](c, out, p) → {set(p, t), stop(t)} — צליל מתמשך (16): engine, car, horn, brake, boat, reel, traffic, train, crane, waves, wind,
     rain, crickets, crowd, jet, heli.
   engineParams(kmh, ev, th) → {f, th, ev} — מהירות → הילוך (5 הילוכים: 18/36/56/80 קמ״ש) → סל״ד → תדר ההצתה; ev — מנוע חשמלי.
   p.v — עוצמה (ברירת מחדל 1). ===== */
/*@@SFXLIB-BEGIN*/
/* TCSFXLIB — המתכונים של כל הצלילים. אותו קוד בדיוק נטען בדף התוכנית (Sound_plan.html), כדי שהבעלים ישמע לפני הבנייה.
   צליל קצר: ONE[שם](c, out, t, p) → זמן הסוף. צליל מתמשך: LOOP[שם](c, out, p) → {set(p,t), stop(t)}. ‏p.v — עוצמה (ברירת מחדל 1). */
import { kr } from './krate.js';
import { railSfx } from './rail_sfx.js'; // r7-trains
const TCSFXLIB=(function(){
 const R=Math.random,NB=new WeakMap(),rr=(a,b)=>a+R()*(b-a),mtof=m=>440*Math.pow(2,(m-69)/12);
 function bufs(c){let b=NB.get(c);if(b)return b;const n=Math.floor(c.sampleRate*3),mk=()=>c.createBuffer(1,n,c.sampleRate),w=mk(),p=mk(),br=mk(),wd=w.getChannelData(0),pd=p.getChannelData(0),bd=br.getChannelData(0);
  let b0=0,b1=0,b2=0,l=0;for(let i=0;i<n;i++){const x=R()*2-1;wd[i]=x;b0=.99765*b0+x*.099;b1=.963*b1+x*.2965;b2=.57*b2+x*1.0526;pd[i]=(b0+b1+b2+x*.1848)*.16;l=(l+.02*x)/1.02;bd[i]=l*3.5}
  /* חיבור רך בין הסוף להתחלה — בלי "קליק" בלולאה */const F=Math.floor(c.sampleRate*.02);for(const d of [wd,pd,bd])for(let i=0;i<F;i++){const a=i/F;d[n-F+i]=d[n-F+i]*(1-a)+d[i]*a}
  b={white:w,pink:p,brown:br};NB.set(c,b);return b}
 function noise(c,kind,t,end,dest,rate){const s=c.createBufferSource();s.buffer=bufs(c)[kind||'white'];s.loop=true;if(rate)s.playbackRate.value=rate;s.connect(dest);s.start(t,R()*2.5);if(end)s.stop(end);return s}
 function osc(c,type,f,t,end,dest){const o=kr(c.createOscillator());o.type=type;o.frequency.setValueAtTime(f,t);o.connect(dest);o.start(t);if(end)o.stop(end);return o}
 function filt(c,type,f,q,dest){const b=kr(c.createBiquadFilter());b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(dest);return b}
 function gn(c,v,dest){const g=c.createGain();g.gain.value=v;g.connect(dest);return g}
 function pan(c,p,dest){if(!c.createStereoPanner)return dest;const s=c.createStereoPanner();s.pan.value=p;s.connect(dest);return s}
 /* מעטפה: עלייה a, החזקה hold, דעיכה (קבוע זמן rel/4) */
 function env(c,dest,t,a,peak,hold,rel){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(0,t+a+hold,rel/4);g.connect(dest);return g}
 function lfo(c,f,depth,param,type,t){const o=kr(c.createOscillator());o.type=type||'sine';o.frequency.value=f;const g=c.createGain();g.gain.value=depth;o.connect(g);g.connect(param);o.start(t||c.currentTime);return o}
 function shaper(c,k,dest){const s=c.createWaveShaper(),n=256,cu=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;cu[i]=Math.tanh(k*x)/Math.tanh(k)}s.curve=cu;s.connect(dest);return s}
 const stopAll=(a,t)=>{for(const s of a)try{s.stop(t)}catch(e){}};
 const V=p=>p&&p.v!=null?p.v:1;
 /* פעמון / מרימבה קטנים — לממשק ולדיג */
 function bell(c,o,t,f,v,dec,parts){for(const [k,a,tau] of parts||[[1,1,dec],[2.01,.35,dec*.5],[3.98,.12,dec*.25]]){const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.004);g.gain.setTargetAtTime(0,t+.005,tau/4);g.connect(o);osc(c,'sine',f*k,t,t+tau*1.6+.05,g)}return t+dec*1.6+.05}

 const ONE={
  /* ---------- השחקן ---------- */
  horn(c,o,t,p){const d=p&&p.d||.45,v=V(p),lp=filt(c,'lowpass',3200,.7,o),bp=filt(c,'bandpass',1500,.6,lp),g=env(c,bp,t,.012,.16*v,d,.08);osc(c,'square',405,t,t+d+.15,g);osc(c,'square',507,t,t+d+.15,g);return t+d+.15},
  brake(c,o,t,p){const d=p&&p.d||.9,v=V(p),g=env(c,o,t,.05,.05*v,d*.7,d*.4),s=osc(c,'sine',2900,t,t+d+.2,g);lfo(c,7,40,s.frequency,'sine',t).stop(t+d+.2);
   const n=env(c,filt(c,'bandpass',1400,1,o),t,.03,.22*v,d*.6,d*.5);noise(c,'pink',t,t+d+.2,n);return t+d+.2},
  doorOpen(c,o,t,p){const v=V(p);noise(c,'white',t,t+.02,env(c,filt(c,'highpass',2600,.7,o),t,.001,.25*v,.004,.02));noise(c,'white',t+.03,t+.09,env(c,filt(c,'bandpass',1150,3,o),t+.03,.002,.3*v,.02,.05));
   const g=env(c,o,t+.02,.003,.12*v,.03,.1),s=osc(c,'triangle',240,t+.02,t+.2,g);s.frequency.exponentialRampToValueAtTime(160,t+.15);return t+.25},
  doorClose(c,o,t,p){const v=V(p);noise(c,'brown',t,t+.2,env(c,filt(c,'lowpass',260,.8,o),t,.002,.9*v,.03,.14));const g=env(c,o,t,.002,.35*v,.02,.16),s=osc(c,'sine',95,t,t+.3,g);s.frequency.exponentialRampToValueAtTime(55,t+.2);
   noise(c,'white',t+.005,t+.02,env(c,filt(c,'highpass',3000,.7,o),t+.005,.001,.18*v,.003,.015));return t+.32},
  step(c,o,t,p){const v=V(p)*(p&&p.run?1.25:1),s=p&&p.surf||'road',k=rr(.85,1.15);
   if(s==='wood'){const g=env(c,o,t,.002,.32*v,.01,.12),a=osc(c,'sine',185*k,t,t+.2,g);a.frequency.exponentialRampToValueAtTime(150*k,t+.1);const g2=env(c,o,t,.002,.12*v,.005,.06);osc(c,'sine',410*k,t,t+.12,g2);
    noise(c,'white',t,t+.05,env(c,filt(c,'bandpass',800*k,3,o),t,.001,.25*v,.006,.03));return t+.22}
   if(s==='grass'){noise(c,'white',t,t+.14,env(c,filt(c,'bandpass',4200*k,.8,filt(c,'highpass',1800,.5,o)),t,.012,.16*v,.03,.07));noise(c,'pink',t,t+.08,env(c,filt(c,'lowpass',500,.7,o),t,.004,.25*v,.01,.04));return t+.16}
   if(s==='sand'){for(let i=0;i<3;i++){const tt=t+i*.016*k;noise(c,'white',tt,tt+.05,env(c,filt(c,'bandpass',2100*k,1.2,o),tt,.003,.14*v*(1-i*.2),.01,.03))}noise(c,'brown',t,t+.1,env(c,filt(c,'lowpass',350,.7,o),t,.005,.35*v,.01,.05));return t+.12}
   /* כביש / מדרכה */noise(c,'white',t,t+.06,env(c,filt(c,'bandpass',1700*k,1.1,o),t,.0015,.3*v,.006,.035));const g=env(c,o,t,.002,.18*v,.005,.05),a=osc(c,'sine',120*k,t,t+.09,g);a.frequency.exponentialRampToValueAtTime(70,t+.06);return t+.1},
  splashSmall(c,o,t,p){const v=V(p),g=env(c,o,t,.02,.25*v,.04,.25),bp=filt(c,'bandpass',1600,.8,g);bp.frequency.setValueAtTime(1600,t);bp.frequency.exponentialRampToValueAtTime(500,t+.3);noise(c,'pink',t,t+.4,bp);return t+.42},
  cast(c,o,t,p){const v=V(p),g=env(c,o,t,.05,.25*v,.18,.15),bp=filt(c,'bandpass',600,1.4,g);bp.frequency.setValueAtTime(500,t);bp.frequency.exponentialRampToValueAtTime(3200,t+.32);noise(c,'white',t,t+.45,bp);
   const g2=env(c,o,t+.08,.02,.035*v,.25,.15),z=osc(c,'sine',3400,t+.08,t+.5,g2);z.frequency.exponentialRampToValueAtTime(1700,t+.45);return t+.5},
  plop(c,o,t,p){const v=V(p),g=env(c,o,t,.002,.4*v,.01,.12),s=osc(c,'sine',800,t,t+.18,g);s.frequency.exponentialRampToValueAtTime(190,t+.09);
   noise(c,'white',t,t+.2,env(c,filt(c,'bandpass',1150,1.5,o),t,.003,.22*v,.02,.12));noise(c,'white',t+.04,t+.35,env(c,filt(c,'highpass',3500,.6,o),t+.04,.01,.06*v,.05,.2));return t+.36},
  reel(c,o,t,p){const d=p&&p.d||.5,v=V(p),rate=p&&p.rate||24,n=Math.max(1,Math.round(d*rate));for(let i=0;i<n;i++){const tt=t+i/rate;noise(c,'white',tt,tt+.012,env(c,filt(c,'bandpass',3600,4,o),tt,.0008,.22*v,.002,.006))}return t+d+.05},
  bite(c,o,t,p){const v=V(p);for(const dt of [0,.13]){const g=env(c,o,t+dt,.002,.25*v,.01,.07),s=osc(c,'sine',950,t+dt,t+dt+.12,g);s.frequency.exponentialRampToValueAtTime(560,t+dt+.07)}bell(c,o,t+.02,2350,.05*v,.5);return t+.6},
  splash(c,o,t,p){const v=V(p),g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.45*v,t+.03);g.gain.setTargetAtTime(0,t+.06,.16);g.connect(o);const bp=filt(c,'bandpass',2500,.7,g);bp.frequency.setValueAtTime(2600,t);bp.frequency.exponentialRampToValueAtTime(450,t+.6);noise(c,'white',t,t+1,bp);
   noise(c,'brown',t,t+.3,env(c,filt(c,'lowpass',300,.7,o),t,.005,.6*v,.03,.15));return t+1},
  fishLanded(c,o,t,p){const v=V(p),e=ONE.splash(c,o,t,{v:v*.8});bell(c,o,t+.25,mtof(79),.07*v,.6);bell(c,o,t+.42,mtof(84),.08*v,.9);return Math.max(e,t+1.5)},
  fishLost(c,o,t,p){const v=V(p);for(const [dt,m] of [[0,76],[.2,71]]){const g=env(c,filt(c,'lowpass',2500,.7,o),t+dt,.01,.08*v,.12,.25);osc(c,'triangle',mtof(m),t+dt,t+dt+.5,g)}return t+.75},
  boatHorn(c,o,t,p){const d=p&&p.d||.8,v=V(p),lp=filt(c,'lowpass',900,.8,o),g=env(c,lp,t,.05,.14*v,d,.25);osc(c,'sawtooth',196,t,t+d+.4,g);osc(c,'sawtooth',247,t,t+d+.4,g);return t+d+.4},
  /* ---------- הממשק ---------- */
  click(c,o,t,p){const v=V(p),g=env(c,o,t,.001,.12*v,.004,.03),s=osc(c,'sine',1900,t,t+.05,g);s.frequency.exponentialRampToValueAtTime(1250,t+.025);noise(c,'white',t,t+.008,env(c,filt(c,'highpass',4000,.7,o),t,.0005,.08*v,.001,.004));return t+.06},
  shutter(c,o,t,p){const v=V(p);for(const [dt,f,a] of [[0,3200,.2],[.055,1900,.24]]){noise(c,'white',t+dt,t+dt+.03,env(c,filt(c,'bandpass',f,1.4,o),t+dt,.0008,a*v,.006,.014));const g=env(c,o,t+dt,.001,.05*v,.004,.02),s=osc(c,'triangle',f*.32,t+dt,t+dt+.04,g);s.frequency.exponentialRampToValueAtTime(f*.18,t+dt+.03)}return t+.12},
  phoneOpen(c,o,t,p){const v=V(p);bell(c,o,t,mtof(84),.06*v,.25,[[1,1,.25],[2,.2,.1]]);bell(c,o,t+.085,mtof(91),.06*v,.35,[[1,1,.35],[2,.2,.12]]);const g=env(c,o,t,.06,.05*v,.05,.1),bp=filt(c,'bandpass',800,1,g);bp.frequency.setValueAtTime(700,t);bp.frequency.exponentialRampToValueAtTime(2600,t+.18);noise(c,'white',t,t+.25,bp);return t+.5},
  phoneClose(c,o,t,p){const v=V(p);bell(c,o,t,mtof(91),.05*v,.2,[[1,1,.2],[2,.2,.08]]);bell(c,o,t+.075,mtof(84),.05*v,.3,[[1,1,.3],[2,.2,.1]]);const g=env(c,o,t,.04,.04*v,.04,.1),bp=filt(c,'bandpass',2000,1,g);bp.frequency.setValueAtTime(2400,t);bp.frequency.exponentialRampToValueAtTime(600,t+.16);noise(c,'white',t,t+.22,bp);return t+.45},
  notify(c,o,t,p){const v=V(p);for(const [dt,m] of [[0,88],[.12,95]])bell(c,o,t+dt,mtof(m),.09*v,.45,[[1,1,.45],[3.0,.25,.12],[4.1,.1,.06]]);return t+.75},
  ring(c,o,t,p){const v=V(p),lp=filt(c,'lowpass',3000,.7,o);for(let i=0;i<8;i++){const tt=t+i*.1,g=env(c,lp,tt,.004,.06*v,.06,.03);osc(c,'square',i%2?1046:1318,tt,tt+.1,g)}return t+.85},
  place(c,o,t,p){const v=V(p);bell(c,o,t,mtof(76),.08*v,.9);bell(c,o,t+.11,mtof(83),.07*v,1.2);return t+1.9},
  coin(c,o,t,p){const v=V(p),lp=filt(c,'lowpass',6500,.7,o),g1=env(c,lp,t,.002,.07*v,.06,.02);osc(c,'square',mtof(83),t,t+.1,g1);const g2=env(c,lp,t+.07,.002,.07*v,.04,.5);osc(c,'square',mtof(88),t+.07,t+.7,g2);bell(c,o,t+.07,mtof(100),.025*v,.4);return t+.75},
  spend(c,o,t,p){const v=V(p);noise(c,'white',t,t+.06,env(c,filt(c,'bandpass',5200,2,o),t,.002,.12*v,.01,.04));bell(c,o,t+.03,mtof(81),.05*v,.5,[[1,1,.5],[2.76,.3,.15]]);return t+.6},
  level(c,o,t,p){const v=V(p),N=[72,76,79,84];N.forEach((m,i)=>{const tt=t+i*.11,g=env(c,filt(c,'lowpass',4000,.7,o),tt,.006,.09*v,.08,i===3?.9:.25);osc(c,'triangle',mtof(m),tt,tt+1.3,g);bell(c,o,tt,mtof(m+12),.025*v,.5)});
   const g=env(c,filt(c,'highpass',5000,.5,o),t+.33,.3,.05*v,.3,.6);noise(c,'white',t+.33,t+1.6,g);return t+1.7},
  /* ---------- הסביבה ---------- */
  airBrake(c,o,t,p){const v=V(p);noise(c,'brown',t,t+.08,env(c,filt(c,'lowpass',320,.8,o),t,.003,.5*v,.02,.05));const g=env(c,o,t+.04,.006,.32*v,.12,.9),bp=filt(c,'bandpass',5200,.5,filt(c,'highpass',2200,.6,g));noise(c,'white',t+.04,t+1.3,bp);return t+1.3},
  busDoor(c,o,t,p){const v=V(p);const g=env(c,filt(c,'highpass',2500,.6,o),t,.01,.18*v,.25,.15);noise(c,'white',t,t+.5,g);const am=c.createGain();am.gain.value=.12*v;am.connect(filt(c,'bandpass',1900,2,o));lfo(c,28,.12*v,am.gain,'square',t+.1).stop(t+.38);noise(c,'pink',t+.1,t+.4,am);
   noise(c,'brown',t+.4,t+.6,env(c,filt(c,'lowpass',200,.8,o),t+.4,.003,.7*v,.02,.12));return t+.62},
  trainHorn(c,o,t,p){const d=p&&p.d||1.3,v=V(p),lp=filt(c,'lowpass',1700,.7,o),g=env(c,lp,t,.08,.11*v,d,.35);for(const f of [311,370,466])osc(c,'sawtooth',f*rr(.995,1.005),t,t+d+.6,g);return t+d+.6},
  ding(c,o,t,p){return bell(c,o,t,1250,.12*V(p),.35,[[1,1,.35],[2.13,.4,.18],[3.6,.15,.08]])},
  clank(c,o,t,p){const v=V(p),k=rr(.9,1.1);for(const [f,a,tau] of [[310,1,.5],[527,.7,.35],[893,.5,.25],[1404,.35,.16],[2210,.2,.1]]){const g=c.createGain();g.gain.setValueAtTime(.09*v*a,t);g.gain.setTargetAtTime(0,t,tau/4);g.connect(o);osc(c,'sine',f*k,t,t+tau*1.6,g)}
   noise(c,'brown',t,t+.15,env(c,filt(c,'lowpass',400,.8,o),t,.002,.8*v,.02,.1));return t+.85},
  shipHorn(c,o,t,p){const d=p&&p.d||2.6,v=V(p),lp=filt(c,'lowpass',520,.8,o),g=env(c,lp,t,.3,.2*v,d,.8);for(const f of [87,110,131])osc(c,'sawtooth',f*rr(.997,1.003),t,t+d+1.2,g);return t+d+1.2},
  gull(c,o,t,p){const v=V(p),n=p&&p.n||(2+Math.floor(R()*3)),k=rr(.85,1.15);let tt=t;for(let i=0;i<n;i++){const d=i===0?.32:.2,f=1350*k*(1-i*.05),bp=filt(c,'bandpass',1700*k,2.5,o),g=env(c,bp,tt,.02,.5*v*(1-i*.15),d*.5,d*.6),s=osc(c,'sawtooth',f,tt,tt+d+.15,g);
    s.frequency.setValueAtTime(f*.85,tt);s.frequency.linearRampToValueAtTime(f*1.55,tt+d*.25);s.frequency.exponentialRampToValueAtTime(f*.95,tt+d);lfo(c,32,f*.03,s.frequency,'sine',tt).stop(tt+d+.15);tt+=d+rr(.05,.12)}return tt+.2},
  chirp(c,o,t,p){const v=V(p),n=p&&p.n||(3+Math.floor(R()*5)),base=rr(2600,4200);let tt=t;for(let i=0;i<n;i++){const d=rr(.04,.09),f0=base*rr(.85,1.25),f1=f0*rr(.6,1.5),g=env(c,o,tt,.005,.1*v,d*.6,d*.5),s=osc(c,'sine',f0,tt,tt+d+.05,g);s.frequency.exponentialRampToValueAtTime(f1,tt+d);tt+=d+rr(.02,.07)}return tt+.05},
  cheer(c,o,t,p){const v=V(p),g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5*v,t+.45);g.gain.setTargetAtTime(.3*v,t+.6,.5);g.gain.setTargetAtTime(0,t+2.2,.6);g.connect(o);
   for(const [f,q] of [[500,.9],[1100,.9],[2400,1.1]])noise(c,'pink',t,t+4.5,filt(c,'bandpass',f*rr(.95,1.05),q,g));return t+4.5},
  thunder(c,o,t,p){const v=V(p);noise(c,'white',t,t+.4,env(c,filt(c,'bandpass',1500,.5,o),t,.004,.25*v,.05,.25));const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.9*v,t+.12);g.gain.setTargetAtTime(.5*v,t+.2,.4);g.gain.setTargetAtTime(0,t+1.2,1.1);g.connect(filt(c,'lowpass',220,.6,o));noise(c,'brown',t,t+6,g);return t+6},
  takeoff(c,o,t,p){const v=V(p),d=p&&p.d||8,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.6*v,t+2);g.gain.setValueAtTime(.6*v,t+d*.5);g.gain.linearRampToValueAtTime(0,t+d);g.connect(o);
   const lp=filt(c,'lowpass',300,.6,g);lp.frequency.linearRampToValueAtTime(1300,t+2.5);lp.frequency.linearRampToValueAtTime(500,t+d);noise(c,'brown',t,t+d+.1,lp);noise(c,'pink',t,t+d+.1,filt(c,'bandpass',900,.6,gn(c,.3,g)));
   const w=gn(c,.03*v,o),s=osc(c,'sine',2400,t,t+d+.1,w);s.frequency.linearRampToValueAtTime(4200,t+3);w.gain.setValueAtTime(.03*v,t+d*.5);w.gain.linearRampToValueAtTime(0,t+d);return t+d+.1}
 };

 const LOOP={
  /* המנוע של הרכב: מסור + ריבוע בתדר ההצתה, דרך עיוות ומסנן נמוך; רעש יניקה לפי המצערת. ‏p.f — תדר ההצתה (הרץ), ‏p.th — מצערת 0–1, ‏p.ev — מנוע חשמלי (מלגזה) */
  engine(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',500,1.1,o),sh=shaper(c,1.8,lp),g1=gn(c,0,sh),g2=gn(c,0,sh),a=osc(c,'sawtooth',30,t,0,g1),b=osc(c,'square',15,t,0,g2),j=lfo(c,5.3,.8,a.frequency,'sine',t);
   const nb=filt(c,'bandpass',300,1.4,o),ng=gn(c,0,nb),n=noise(c,'pink',t,0,ng),wg=gn(c,0,o),w=osc(c,'sine',600,t,0,wg);
   return{set(q,tt){const f=Math.max(8,q.f||30),th=Math.max(0,Math.min(1,q.th||0)),v=V(q),ev=!!q.ev;a.frequency.setTargetAtTime(f,tt,.07);b.frequency.setTargetAtTime(f*.5,tt,.07);lp.frequency.setTargetAtTime(160+f*6+th*800,tt,.09);
     g1.gain.setTargetAtTime(ev?0:v*(.16+.14*th),tt,.08);g2.gain.setTargetAtTime(ev?0:v*.12,tt,.08);nb.frequency.setTargetAtTime(f*5,tt,.09);ng.gain.setTargetAtTime(v*(ev?.04:.05+.22*th),tt,.08);w.frequency.setTargetAtTime(ev?220+f*14:600,tt,.1);wg.gain.setTargetAtTime(ev?v*.09*(.3+th):0,tt,.1)},
    stop(tt){stopAll([a,b,j,n,w],tt)}}},
  /* רכב של העיר שעובר ליד: מסור במסנן + רחש צמיגים. ‏p.f, ‏p.tire */
  car(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',300,.9,o),g=gn(c,0,lp),a=osc(c,'sawtooth',28,t,0,g),bp=filt(c,'bandpass',800,.7,o),tg=gn(c,0,bp),n=noise(c,'pink',t,0,tg);
   return{set(q,tt){const f=Math.max(10,q.f||28),v=V(q);a.frequency.setTargetAtTime(f,tt,.15);lp.frequency.setTargetAtTime(140+f*5,tt,.15);g.gain.setTargetAtTime(v*.2,tt,.12);tg.gain.setTargetAtTime(v*(q.tire||0)*.6,tt,.12)},stop(tt){stopAll([a,n],tt)}}},
  horn(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',3200,.7,o),bp=filt(c,'bandpass',1500,.6,lp),g=gn(c,0,bp),a=osc(c,'square',(p&&p.low)?300:405,t,0,g),b=osc(c,'square',(p&&p.low)?378:507,t,0,g);
   return{set(q,tt){g.gain.setTargetAtTime(q.on?.16*V(q):0,tt,q.on?.004:.02)},stop(tt){stopAll([a,b],tt)}}},
  brake(c,o,p){const t=c.currentTime,g=gn(c,0,o),s=osc(c,'sine',2900,t,0,g),l=lfo(c,7,40,s.frequency,'sine',t),ng=gn(c,0,filt(c,'bandpass',1400,1,o)),n=noise(c,'pink',t,0,ng);
   return{set(q,tt){const v=V(q),sq=Math.max(0,Math.min(1,q.sq||0));g.gain.setTargetAtTime(v*.05*sq,tt,.05);ng.gain.setTargetAtTime(v*.25*Math.max(0,Math.min(1,q.scrub||0)),tt,.05)},stop(tt){stopAll([s,l,n],tt)}}},
  /* הסירה: מנוע חיצוני (מסור נמוך עם "טרטור") + מים לפי המהירות */
  boat(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',500,1,o),am=gn(c,.6,lp),g=gn(c,0,am),a=osc(c,'sawtooth',40,t,0,g),tr=lfo(c,20,.35,am.gain,'square',t),wl=filt(c,'lowpass',700,.6,o),wg=gn(c,0,wl),n=noise(c,'pink',t,0,wg),sl=lfo(c,.6,0,wg.gain,'sine',t);
   return{set(q,tt){const s=Math.max(0,Math.min(1,q.s||0)),v=V(q),f=34+s*30;a.frequency.setTargetAtTime(f,tt,.12);tr.frequency.setTargetAtTime(f*.5,tt,.12);lp.frequency.setTargetAtTime(300+s*900,tt,.12);g.gain.setTargetAtTime(v*(.14+.12*s),tt,.1);wg.gain.setTargetAtTime(v*(.05+.35*s),tt,.15);wl.frequency.setTargetAtTime(500+s*1300,tt,.15)},
    stop(tt){stopAll([a,tr,n,sl],tt)}}},
  /* הסליל (כשמחזיקים F): "רצ'ט" — רעש גבוה בפעימות; הבסיס = העומק, כדי שהפעימה תהיה 0…2a ולא היפוך סימן */
  reel(c,o,p){const t=c.currentTime,am=gn(c,0,filt(c,'bandpass',3600,4,o)),n=noise(c,'white',t,0,am),k=gn(c,0,am.gain),l=osc(c,'square',24,t,0,k);
   return{set(q,tt){const a=q.on?.11*V(q):0;l.frequency.setTargetAtTime(q.rate||24,tt,.05);am.gain.setTargetAtTime(a,tt,.02);k.gain.setTargetAtTime(a,tt,.02)},stop(tt){stopAll([n,l],tt)}}},
  /* הרחש של התנועה בעיר: רעש חום נמוך + רחש צמיגים */
  traffic(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',320,.6,o),g=gn(c,0,lp),a=noise(c,'brown',t,0,g),bp=filt(c,'bandpass',1000,.5,o),g2=gn(c,0,bp),b=noise(c,'pink',t,0,g2);
   return{set(q,tt){const v=V(q),br=Math.max(0,Math.min(1,q.br||.5));g.gain.setTargetAtTime(v*.5,tt,.4);g2.gain.setTargetAtTime(v*.12*br,tt,.4);lp.frequency.setTargetAtTime(220+br*260,tt,.5)},stop(tt){stopAll([a,b],tt)}}},
  /* רכבת: רעם הגלגלים, זמזום המנוע, "טק-טק" על החיבורים לפי המהירות. ‏p.ms — מטרים לשנייה */
  train(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',120,.7,o),rg=gn(c,0,lp),r=noise(c,'brown',t,0,rg),wg=gn(c,0,o),w=osc(c,'sine',200,t,0,wg),ck=gn(c,0,filt(c,'bandpass',950,1.2,o)),cg=gn(c,0,ck),cn=noise(c,'white',t,0,cg),cl=lfo(c,2,.5,ck.gain,'square',t);
   return{set(q,tt){const ms=Math.max(0,q.ms||0),v=V(q),s=Math.min(1,ms/25);lp.frequency.setTargetAtTime(90+s*260,tt,.3);rg.gain.setTargetAtTime(v*(.25+.6*s),tt,.25);w.frequency.setTargetAtTime(180+ms*14,tt,.3);wg.gain.setTargetAtTime(v*(.012+.02*s),tt,.3);
     cl.frequency.setTargetAtTime(Math.max(.5,ms/3.2),tt,.2);ck.gain.setTargetAtTime(ms>1?.5:0,tt,.1);cg.gain.setTargetAtTime(ms>1?v*.12*s+.02*v:0,tt,.2)},stop(tt){stopAll([r,w,cn,cl],tt)}}},
  /* מנוף בנמל: זמזום של מנוע חשמלי, עולה כשהמנוף זז */
  crane(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',260,.8,o),g=gn(c,0,lp),a=osc(c,'square',50,t,0,g),wg=gn(c,0,filt(c,'lowpass',900,1,o)),w=osc(c,'sawtooth',110,t,0,wg),hg=gn(c,0,o),h=osc(c,'sine',380,t,0,hg);
   return{set(q,tt){const m=Math.max(0,Math.min(1,q.mo||0)),v=V(q);g.gain.setTargetAtTime(v*.06*(.5+m),tt,.3);w.frequency.setTargetAtTime(100+m*60,tt,.4);wg.gain.setTargetAtTime(v*.05*m,tt,.3);h.frequency.setTargetAtTime(360+m*260,tt,.4);hg.gain.setTargetAtTime(v*.012*m,tt,.3)},stop(tt){stopAll([a,w,h],tt)}}},
  /* גלים: רעש ורוד שעולה ויורד לאט (הגל), וקצף בגבוה. ‏p.size — 0 שכשוך באגן, 1 גלים בחוף */
  waves(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',600,.5,o),am=gn(c,.5,lp),g=gn(c,0,am),a=noise(c,'pink',t,0,g),l1=lfo(c,.11,.45,am.gain,'sine',t),l2=lfo(c,.11,250,lp.frequency,'sine',t),hp=filt(c,'highpass',2600,.4,o),am2=gn(c,.2,hp),g2=gn(c,0,am2),b=noise(c,'white',t,0,g2),l3=lfo(c,.11,.2,am2.gain,'sine',t+1.2);
   return{set(q,tt){const v=V(q),s=Math.max(0,Math.min(1,q.size==null?.6:q.size));g.gain.setTargetAtTime(v*(.25+.35*s),tt,.6);g2.gain.setTargetAtTime(v*.18*s,tt,.6);lp.frequency.setTargetAtTime(380+s*500,tt,.8);for(const l of [l1,l2,l3])l.frequency.setTargetAtTime(s>.5?.09:.2,tt,1)},stop(tt){stopAll([a,b,l1,l2,l3],tt)}}},
  wind(c,o,p){const t=c.currentTime,bp=filt(c,'bandpass',520,1.6,o),am=gn(c,.8,bp),g=gn(c,0,am),a=noise(c,'pink',t,0,g),l1=lfo(c,.07,300,bp.frequency,'sine',t),l2=lfo(c,.19,.45,am.gain,'sine',t);
   return{set(q,tt){g.gain.setTargetAtTime(V(q)*.5,tt,.8);bp.Q.setTargetAtTime(1.2+(q.gust||0)*2,tt,.8)},stop(tt){stopAll([a,l1,l2],tt)}}},
  rain(c,o,p){const t=c.currentTime,hp=filt(c,'highpass',1400,.4,filt(c,'lowpass',8500,.4,o)),g=gn(c,0,hp),a=noise(c,'white',t,0,g),lp=filt(c,'lowpass',450,.5,o),g2=gn(c,0,lp),b=noise(c,'pink',t,0,g2);
   return{set(q,tt){const v=V(q);g.gain.setTargetAtTime(v*.12,tt,.8);g2.gain.setTargetAtTime(v*.25,tt,.8)},stop(tt){stopAll([a,b],tt)}}},
  /* צרצרים: צליל גבוה בפעימות מהירות, בקבוצות (שני צרצרים בקצב אחר) */
  crickets(c,o,p){const t=c.currentTime,S=[];for(const [f,pr,gr,pn] of [[4400,29,2.3,-.35],[4720,33,1.7,.4]]){const out=pan(c,pn,o),gate=gn(c,.5,out),pulse=gn(c,.5,gate),g=gn(c,0,pulse),s=osc(c,'sine',f,t,0,g);S.push(s,lfo(c,pr,.5,pulse.gain,'square',t),lfo(c,gr,.5,gate.gain,'square',t+R()));S.g=(S.g||[]);S.g.push(g)}
   return{set(q,tt){for(const g of S.g)g.gain.setTargetAtTime(V(q)*.04,tt,.6)},stop(tt){stopAll(S,tt)}}},
  /* קהל באצטדיון: שלוש להקות של רעש במסנני דיבור, שעולות ויורדות; ‏p.ex — התרגשות */
  crowd(c,o,p){const t=c.currentTime,S=[],G=[];for(const [f,q,lf] of [[420,.8,.31],[1000,.9,.17],[2300,1.1,.23]]){const am=gn(c,.7,filt(c,'bandpass',f,q,o)),g=gn(c,0,am);S.push(noise(c,'pink',t,0,g),lfo(c,lf,.3,am.gain,'sine',t+R()));G.push(g)}
   return{set(q,tt){const v=V(q),ex=Math.max(0,Math.min(1,q.ex||0));G[0].gain.setTargetAtTime(v*.35,tt,.6);G[1].gain.setTargetAtTime(v*(.25+.25*ex),tt,.6);G[2].gain.setTargetAtTime(v*(.06+.2*ex),tt,.6)},stop(tt){stopAll(S,tt)}}},
  /* מטוס: שריקה של הטורבינה + שאגה; ‏p.th — דחף 0–1 */
  jet(c,o,p){const t=c.currentTime,wg=gn(c,0,o),w=osc(c,'sine',2400,t,0,wg),w2g=gn(c,0,filt(c,'lowpass',1500,.8,o)),w2=osc(c,'sawtooth',800,t,0,w2g),lp=filt(c,'lowpass',300,.6,o),rg=gn(c,0,lp),r=noise(c,'brown',t,0,rg);
   return{set(q,tt){const th=Math.max(0,Math.min(1,q.th||0)),v=V(q);w.frequency.setTargetAtTime(2200+th*2300,tt,.6);wg.gain.setTargetAtTime(v*(.012+.025*th),tt,.4);w2.frequency.setTargetAtTime(700+th*500,tt,.6);w2g.gain.setTargetAtTime(v*.03*th,tt,.4);lp.frequency.setTargetAtTime(220+th*1200,tt,.6);rg.gain.setTargetAtTime(v*(.05+.75*th*th),tt,.5)},stop(tt){stopAll([w,w2,r],tt)}}},
  heli(c,o,p){const t=c.currentTime,lp=filt(c,'lowpass',500,.8,o),am=gn(c,.55,lp),g=gn(c,0,am),n=noise(c,'brown',t,0,g),l=lfo(c,19,.5,am.gain,'sawtooth',t),wg=gn(c,0,o),w=osc(c,'sine',1600,t,0,wg);
   return{set(q,tt){const v=V(q);g.gain.setTargetAtTime(v*.7,tt,.3);wg.gain.setTargetAtTime(v*.01,tt,.3)},stop(tt){stopAll([n,l,w],tt)}}}
 };
 /* המנוע: מהירות (קמ״ש) → הילוך → סל״ד → תדר ההצתה (4 צילינדרים: סל״ד/30), ומצערת. ‏ev — מנוע חשמלי. אותה פונקציה במשחק ובדף התוכנית */
 function engineParams(kmh,ev,th){kmh=Math.max(0,kmh||0);if(ev)return{f:8+kmh*3,th:th!=null?th:(kmh>.5?.6:.1),ev:1};const G=[0,18,36,56,80,999];let g=0;while(kmh>G[g+1])g++;const fr=Math.min(1,(kmh-G[g])/(G[g+1]-G[g])),rpm=kmh<1?850:1100+fr*2600+g*120;
  return{f:rpm/30,th:th!=null?th:(kmh<1?.08:.35+.5*fr)}}
 /* r3-voice: אותם רעשים כמו bufs, בפרוסות (pause() בין חלקים) — מחממים בזמן פנוי, כדי שהשימוש הראשון (מנוע, צמיגים) לא יעצור ~20 מ"ש */
 async function warmBufs(c,pause){if(NB.get(c))return NB.get(c);const n=Math.floor(c.sampleRate*3),mk=()=>c.createBuffer(1,n,c.sampleRate),w=mk(),p=mk(),br=mk(),wd=w.getChannelData(0),pd=p.getChannelData(0),bd=br.getChannelData(0);
  let b0=0,b1=0,b2=0,l=0;for(let i=0;i<n;i++){const x=R()*2-1;wd[i]=x;b0=.99765*b0+x*.099;b1=.963*b1+x*.2965;b2=.57*b2+x*1.0526;pd[i]=(b0+b1+b2+x*.1848)*.16;l=(l+.02*x)/1.02;bd[i]=l*3.5;if((i&16383)===16383){await pause();if(NB.get(c))return NB.get(c)}}
  const F=Math.floor(c.sampleRate*.02);for(const d of [wd,pd,bd])for(let i=0;i<F;i++){const a=i/F;d[n-F+i]=d[n-F+i]*(1-a)+d[i]*a}
  if(NB.get(c))return NB.get(c);const b={white:w,pink:p,brown:br};NB.set(c,b);return b}
 {const Q=railSfx({noise,osc,filt,gn,env,lfo,bell,stopAll,V,rr});Object.assign(ONE,Q.ONE);Object.assign(LOOP,Q.LOOP)}
 return{ONE,LOOP,bufs,warmBufs,mtof,engineParams}})();
/*@@SFXLIB-END*/

export const SFXLIB = TCSFXLIB;
export const ONE = TCSFXLIB.ONE, LOOP = TCSFXLIB.LOOP, engineParams = TCSFXLIB.engineParams, mtof = TCSFXLIB.mtof, noiseBuffers = TCSFXLIB.bufs, warmNoise = TCSFXLIB.warmBufs;
