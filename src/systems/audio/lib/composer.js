/* ===== src/systems/audio/lib/composer.js — עותק של quarry/audio/composer.js. שינויים (סבב 2): session / getFx / setFx לרינדור מראש; DC (dc.js) לשם פעולת הניתוק. ===== */
import { DC } from '../dc.js';
import { kr } from './krate.js';
/* ===== quarry/audio/composer.js — המלחין התזמורתי (TCSND) של טורבו סיטי (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 029a_show_audio.js — מועתק כמעט כמו שהוא. השינויים (כולם במקומם, מסומנים "3D"):
   - createComposer(ctx, {dest, vol}) במקום אובייקט גלובלי: ההקשר המשותף מבחוץ, והיציאה ל-dest (למשל bus.music של TCAUDIO) במקום ctx.destination.
   - בלי localStorage, ובלי suspend של ההקשר בעצירה / בהשהיה (ההקשר של כל המשחק).
   - playNow(spec, {len, loop}) — נגן שמתקדם לבד (לרדיו ולבדיקה).
   הכלים (INST): str, cello, brass, horn, flute, clar, oboe, harp, piano, celesta, pizz, bass, timp, kick, snare, brush, hat, cym, swell, tri, bell, glock.
   הרקע (AMB): sea, wind, rain, train, city, room, engine, fire.  האפקטים (SFX): clack, horn, shiphorn, whistle, brake, thunder, hammer, weld, crane,
   splash, wave, gull, applause, chime, tick, gear, clock, boing, whoosh, click, lamp, spark, firework, kite, creak, steps, ratchet, rope, bump, wipe, flag, pour.
   spec = { cues:[{t0,t1,bpm,ch:'Dm Bb F A',cb:4,pad,bass,arp,pulse,drums,timp,mel:{i,s:'A4:1 D5:1.5 …',v,loop,dbl},end,roll,startCym,fadeIn,v}],
            sfx:[[t,name,v,p]], amb:[[t,name,level,fade]], notes:[[t,inst,'C4',dur,v]] }  (ראה songs.js) ===== */
export function createComposer(ctx, opt){ opt = opt || {};
 const st={ctx:null,master:null,comp:null,ana:null,rev:null,noise:null,lfo:null,vol:.8,mute:false,notes:0,sfx:0,ambOn:0,err:null,created:0,S:null,sessions:0};
 if(opt.vol!=null)st.vol=Math.max(0,Math.min(1,+opt.vol));
 const keep=()=>{};   /* העוצמה נשמרת ב-TCAUDIO (bus.js), לא כאן */
 const mtof=m=>440*Math.pow(2,(m-69)/12),R=Math.random;
 function masterLevel(){return st.mute?0:Math.pow(st.vol,1.6)*.95}
 /* the hall: a stereo impulse — early reflections and a long soft tail */
 function makeIR(ctx,sec,decay){const n=Math.floor(ctx.sampleRate*sec),b=ctx.createBuffer(2,n,ctx.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++){const t=i/n;d[i]=(R()*2-1)*Math.pow(1-t,decay)*(t<.012?0:1)}for(const [ms,g] of [[11,.5],[19,.35],[27,.3],[41,.22]]){const i=Math.floor(ctx.sampleRate*ms/1000*(ch?1.07:1));if(i<n)d[i]+=g*(ch?-1:1)}}return b}
 function ensure(){if(st.ctx)return st.ctx;if(!ctx){st.err='no-audio';return null}   /* 3D: ההקשר המשותף מגיע מבחוץ (פרמטר) */
  try{st.ctx=ctx;st.created=Date.now();
   st.master=ctx.createGain();st.master.gain.value=masterLevel();st.comp=ctx.createDynamicsCompressor();st.comp.threshold.value=-16;st.comp.knee.value=12;st.comp.ratio.value=3.2;st.comp.attack.value=.008;st.comp.release.value=.28;
   const tone=ctx.createBiquadFilter();tone.type='peaking';tone.frequency.value=3200;tone.Q.value=.8;tone.gain.value=-3.5;   /* a softer top for the synthesized strings */
   st.comp.connect(tone);tone.connect(st.master);st.master.connect(opt.dest||ctx.destination);st.ana=ctx.createAnalyser();st.ana.fftSize=2048;st.master.connect(st.ana);
   if(opt.revOut){st.rev=ctx.createGain();const rg=ctx.createGain();rg.gain.value=.55;st.rev.connect(rg);rg.connect(opt.revOut)}   /* r3-voice: הרדיו — השליחה להד יוצאת בערוץ נפרד, וההד עצמו חי (radio.js), בלי Convolver בכל רינדור */
   else{st.rev=ctx.createConvolver();const rg=ctx.createGain();rg.gain.value=.55;st.rev.connect(rg);rg.connect(st.comp)}   /* perf 17.11: ההד (makeIR) והרעשים — רק כשהצגה צריכה אותם (fxBuild, למטה); עד אז ה-Convolver בלי buffer — שקט */
   st.lfo=ctx.createOscillator();st.lfo.frequency.value=5.3;st.vib=ctx.createGain();st.vib.gain.value=7;st.lfo.connect(st.vib);st.lfo.start();
   return ctx}catch(e){st.err=String(e&&e.message||e);st.ctx=null;return null}}
 /* a session = one show: its own buses, so that closing the screen cuts everything that was already scheduled */
 /* perf 17.11 (המתאם): ההד של האולם (2.8 שנ׳ בסטריאו) והרעש הוורוד / הלבן (3 שנ׳ כל אחד) נבנו ב-ensure — כלומר בפעם הראשונה שמשהו במשחק משמיע קול
    (למשל ההודעה הקולית בקבלת משימה, 074zv) — 80–130 מ"ש של חישוב בתוך הקליק. עכשיו: פעם אחת, כשהצגה פותחת session או צריכה רעש. אותו ציור קול בדיוק. st.fx = הזמן (מ"ש). */
 function fxBuild(){if(st.noise||!st.ctx)return;const ctx=st.ctx,t0=performance.now();try{st.rev.buffer=makeIR(ctx,2.8,3.2);
   const n=ctx.sampleRate*3,nb=ctx.createBuffer(1,n,ctx.sampleRate),d=nb.getChannelData(0);let b0=0,b1=0,b2=0;for(let i=0;i<n;i++){const w=R()*2-1;b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.16}st.noise=nb;   /* pink noise */
   const wb=ctx.createBuffer(1,n,ctx.sampleRate),wd=wb.getChannelData(0);for(let i=0;i<n;i++)wd[i]=R()*2-1;st.white=wb}catch(e){st.err=st.err||'fx: '+String(e&&e.message||e)}st.fx=+(performance.now()-t0).toFixed(1)}
 function session(){const ctx=st.ctx;if(!ctx)return null;fxBuild();const g=ctx.createGain();g.gain.value=1;g.connect(st.comp);const S={g,mus:ctx.createGain(),amb:ctx.createGain(),sfx:ctx.createGain(),send:ctx.createGain(),ambs:{},alive:true};
  S.mus.gain.value=.62;S.amb.gain.value=.5;S.sfx.gain.value=.75;S.send.gain.value=1;S.mus.connect(g);S.amb.connect(g);S.sfx.connect(g);
  S.musRev=ctx.createGain();S.musRev.gain.value=.42;S.mus.connect(S.musRev);S.musRev.connect(S.send);S.sfxRev=ctx.createGain();S.sfxRev.gain.value=.22;S.sfx.connect(S.sfxRev);S.sfxRev.connect(S.send);S.send.connect(st.rev);
  st.sessions++;return S}
 function endSession(S){if(!S||!S.alive)return;S.alive=false;const ctx=st.ctx,t=ctx.currentTime;try{S.g.gain.cancelScheduledValues(t);S.g.gain.setValueAtTime(S.g.gain.value,t);S.g.gain.linearRampToValueAtTime(0,t+.18)}catch(e){}
  setTimeout(()=>{try{S.g[DC]();S.send[DC]()}catch(e){}for(const k in S.ambs){try{S.ambs[k].stop()}catch(e){}}},420)}
 /* ---------- the instruments ---------- */
 function osc(type,f,t,end,dest,det){const o=kr(st.ctx.createOscillator());o.type=type;o.frequency.setValueAtTime(f,t);if(det)o.detune.setValueAtTime(det,t);o.connect(dest);o.start(t);o.stop(end);return o}
 function gainEnv(dest,t,a,peak,hold,rel,sus){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);if(sus!=null)g.gain.setTargetAtTime(peak*sus,t+a,.25);g.gain.setTargetAtTime(0,t+Math.max(a,hold),rel/3.5);g.connect(dest);return g}
 function noiseSrc(t,end,dest,white,rate){if(!st.noise)fxBuild();const s=st.ctx.createBufferSource();s.buffer=white?st.white:st.noise;s.loop=true;if(rate)s.playbackRate.value=rate;s.connect(dest);s.start(t,R()*2);s.stop(end);return s}
 function filt(type,f,q,dest){const b=kr(st.ctx.createBiquadFilter());b.type=type;b.frequency.value=f;if(q!=null)b.Q.value=q;b.connect(dest);return b}
 function pan(x,dest){if(!st.ctx.createStereoPanner)return dest;const p=kr(st.ctx.createStereoPanner());p.pan.value=Math.max(-1,Math.min(1,x));p.connect(dest);return p}
 const INST={
  str(t,m,d,v,dest,o){const f=mtof(m),a=o.a!=null?o.a:.22,rel=o.r||.7,lp=filt('lowpass',Math.min(7000,f*(o.bright||4.2)+500),.6,pan(o.p||((m-62)/40),dest)),g=gainEnv(lp,t,a,v*.075,d,rel,.92);
   for(const det of [-9,-2,6,12]){const q=osc('sawtooth',f,t,t+d+rel*1.6,g,det);st.vib.connect(q.detune)}},
  cello(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.5,lp=filt('lowpass',f*3.4+300,.7,pan(-.2,dest)),g=gainEnv(lp,t,o.a||.12,v*.11,d,rel,.9);for(const det of [-6,5]){const q=osc('sawtooth',f,t,t+d+rel*1.6,g,det);st.vib.connect(q.detune)}},
  brass(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.28,lp=filt('lowpass',f*1.1,1.4,pan(o.p||.15,dest)),e=t+d+rel*1.6;lp.frequency.setValueAtTime(f*1.1,t);lp.frequency.linearRampToValueAtTime(Math.min(9000,f*6),t+.07);lp.frequency.setTargetAtTime(Math.min(7000,f*3.6),t+.08,.15);lp.frequency.setTargetAtTime(f*1.2,t+d,rel/3);
   const g=gainEnv(lp,t,.045,v*.11,d,rel,.82);for(const det of [-5,4])osc('sawtooth',f,t,e,g,det);osc('square',f/2,t,e,gainEnv(lp,t,.05,v*.02,d,rel,.8))},
  horn(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.4,lp=filt('lowpass',f*2.4+200,.9,pan(-.25,dest)),g=gainEnv(lp,t,.11,v*.13,d,rel,.9);osc('sawtooth',f,t,t+d+rel*1.6,g,-3);osc('triangle',f,t,t+d+rel*1.6,g,3)},
  flute(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.18,P=pan(o.p!=null?o.p:.3,dest),g=gainEnv(P,t,.07,v*.16,d,rel,.9),e=t+d+rel*1.6;const a=osc('sine',f,t,e,g);const b=osc('triangle',f,t,e,gainEnv(P,t,.06,v*.035,d,rel,.9));
   const vg=st.ctx.createGain();vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(9,t+.35);st.lfo.connect(vg);vg.connect(a.detune);vg.connect(b.detune);
   noiseSrc(t,e,filt('bandpass',f*1.02,9,gainEnv(P,t,.03,v*.05,Math.min(d,.12),.15)),true)},
  clar(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.16,lp=filt('lowpass',f*3+400,.7,pan(-.3,dest)),g=gainEnv(lp,t,.05,v*.07,d,rel,.92);const q=osc('square',f,t,t+d+rel*1.6,g);const vg=st.ctx.createGain();vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(6,t+.4);st.lfo.connect(vg);vg.connect(q.detune)},
  oboe(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.14,bp=filt('bandpass',f*2.2,1.2,pan(.35,dest)),g=gainEnv(bp,t,.05,v*.2,d,rel,.9);const q=osc('sawtooth',f,t,t+d+rel*1.6,g);st.vib.connect(q.detune)},
  harp(t,m,d,v,dest,o){const f=mtof(m),P=pan(o.p!=null?o.p:(m-60)/30,dest);for(const [k,a,tau] of [[1,1,1.1],[2,.42,.55],[3,.16,.3],[4,.07,.18]]){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.11*a,t+.004);g.gain.setTargetAtTime(0,t+.005,tau*(o.sus||1));g.connect(P);osc('sine',f*k,t,t+tau*6,g)}},
  piano(t,m,d,v,dest,o){const f=mtof(m),P=pan((m-60)/36,dest),dd=Math.min(3.2,Math.max(.6,d+.5));for(const [k,a,tau,ty] of [[1,1,dd*.7,'triangle'],[1.002,.6,dd*.6,'sine'],[2,.3,dd*.32,'sine'],[3.01,.1,dd*.18,'sine']]){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.12*a,t+.006);g.gain.setTargetAtTime(v*.05*a,t+.01,.18);g.gain.setTargetAtTime(0,t+d,Math.min(tau,.35));g.connect(P);osc(ty,f*k,t,t+d+1.6,g)}
   noiseSrc(t,t+.03,filt('lowpass',2400,.7,gainEnv(P,t,.002,v*.04,.01,.02)),true)},
  celesta(t,m,d,v,dest,o){const f=mtof(m),P=pan(.4,dest);for(const [k,a,tau] of [[1,1,.7],[4,.22,.12],[2,.18,.3]]){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.09*a,t+.003);g.gain.setTargetAtTime(0,t+.004,tau);g.connect(P);osc('sine',f*k,t,t+tau*6,g)}},
  pizz(t,m,d,v,dest,o){const f=mtof(m),lp=filt('lowpass',f*3.5,.8,pan((m-55)/40,dest)),g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.16,t+.005);g.gain.setTargetAtTime(0,t+.01,.09);g.connect(lp);osc('sawtooth',f,t,t+.6,g);osc('triangle',f,t,t+.6,g)},
  bass(t,m,d,v,dest,o){const f=mtof(m),rel=o.r||.35,lp=filt('lowpass',f*2.6+120,.8,dest),g=gainEnv(lp,t,o.a||.08,v*.17,d,rel,.88);osc('sawtooth',f,t,t+d+rel*1.6,g,-4);osc('sine',f,t,t+d+rel*1.6,g)},
  timp(t,m,d,v,dest){const f=mtof(m),g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.42,t+.004);g.gain.setTargetAtTime(0,t+.01,.5);g.connect(dest);const o=osc('sine',f*1.03,t,t+3,g);o.frequency.setTargetAtTime(f,t,.05);
   const g2=st.ctx.createGain();g2.gain.setValueAtTime(v*.12,t);g2.gain.setTargetAtTime(0,t,.16);g2.connect(dest);osc('triangle',f*1.5,t,t+1,g2);noiseSrc(t,t+.12,filt('lowpass',380,.7,gainEnv(dest,t,.002,v*.2,.02,.06)))},
  kick(t,m,d,v,dest){const g=st.ctx.createGain();g.gain.setValueAtTime(v*.55,t);g.gain.setTargetAtTime(0,t,.22);g.connect(dest);const o=osc('sine',78,t,t+1.4,g);o.frequency.setTargetAtTime(44,t,.07)},
  snare(t,m,d,v,dest){noiseSrc(t,t+.3,filt('bandpass',1900,.7,gainEnv(pan(.12,dest),t,.002,v*.3,.01,.14)),true);const g=st.ctx.createGain();g.gain.setValueAtTime(v*.16,t);g.gain.setTargetAtTime(0,t,.03);g.connect(dest);osc('triangle',190,t,t+.2,g)},
  brush(t,m,d,v,dest){noiseSrc(t,t+.2,filt('bandpass',3200,.6,gainEnv(pan(.1,dest),t,.012,v*.12,.03,.09)),true)},
  hat(t,m,d,v,dest){noiseSrc(t,t+.12,filt('highpass',7500,.7,gainEnv(pan(.25,dest),t,.002,v*.12,.01,.04)),true)},
  cym(t,m,d,v,dest){const L=d||2.2;noiseSrc(t,t+L*2,filt('highpass',5200,.5,gainEnv(pan(-.2,dest),t,.003,v*.2,.02,L)),true);noiseSrc(t,t+L,filt('bandpass',9000,1,gainEnv(dest,t,.002,v*.08,.01,L*.6)),true)},
  swell(t,m,d,v,dest){const g=st.ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v*.22,t+d);g.gain.linearRampToValueAtTime(0,t+d+.05);g.connect(dest);noiseSrc(t,t+d+.1,filt('highpass',4200,.5,g),true)},
  tri(t,m,d,v,dest){for(const [f,a,tau] of [[5320,1,.7],[7980,.4,.4],[11300,.2,.25]]){const g=st.ctx.createGain();g.gain.setValueAtTime(v*.05*a,t);g.gain.setTargetAtTime(0,t,tau);g.connect(pan(.45,dest));osc('sine',f,t,t+3,g)}},
  bell(t,m,d,v,dest,o){const f=mtof(m);for(const [k,a,tau] of [[.5,.5,2.4],[1,1,1.9],[2,.55,1.1],[2.4,.38,.9],[3,.3,.6],[4.2,.2,.4],[5.4,.14,.3]]){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.09*a,t+.003);g.gain.setTargetAtTime(0,t+.004,tau*(o.sus||1));g.connect(pan(o.p||0,dest));osc('sine',f*k,t,t+tau*6*(o.sus||1),g)}},
  glock(t,m,d,v,dest){const f=mtof(m);for(const [k,a,tau] of [[1,1,.55],[2.76,.3,.2],[5.4,.12,.1]]){const g=st.ctx.createGain();g.gain.setValueAtTime(v*.08*a,t);g.gain.setTargetAtTime(0,t,tau);g.connect(pan(.3,dest));osc('sine',f*k,t,t+3,g)}}
 };
 /* ---------- the ambience: loops that live as long as the session, with a level ---------- */
 const AMB={
  sea(S){const c=st.ctx,out=c.createGain();const lp=filt('lowpass',650,.5,out),lfo=c.createOscillator(),lg=c.createGain(),am=c.createGain();am.gain.value=.55;lfo.frequency.value=.11;lg.gain.value=.45;lfo.connect(lg);lg.connect(am.gain);am.connect(lp);
   const s1=noiseSrc(c.currentTime,c.currentTime+3600,am);const hp=filt('highpass',2600,.4,out),am2=c.createGain();am2.gain.value=.12;lg.connect(am2.gain);am2.connect(hp);const s2=noiseSrc(c.currentTime,c.currentTime+3600,am2,true,.5);lfo.start();return{out,stop(){for(const q of [s1,s2,lfo])try{q.stop()}catch(e){}}}},
  wind(S){const c=st.ctx,out=c.createGain(),bp=filt('bandpass',520,2.2,out),lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=.07;lg.gain.value=320;lfo.connect(lg);lg.connect(bp.frequency);const am=c.createGain();am.gain.value=.9;const l2=c.createOscillator(),g2=c.createGain();l2.frequency.value=.19;g2.gain.value=.5;l2.connect(g2);g2.connect(am.gain);am.connect(bp);
   const s=noiseSrc(c.currentTime,c.currentTime+3600,am);const lo=filt('lowpass',180,.5,out);const s2=noiseSrc(c.currentTime,c.currentTime+3600,lo);lfo.start();l2.start();return{out,stop(){for(const q of [s,s2,lfo,l2])try{q.stop()}catch(e){}}}},
  rain(S){const c=st.ctx,out=c.createGain(),hp=filt('highpass',1300,.4,filt('lowpass',9000,.4,out)),g=c.createGain();g.gain.value=.55;g.connect(hp);const s=noiseSrc(c.currentTime,c.currentTime+3600,g,true);const body=filt('lowpass',420,.5,out),g2=c.createGain();g2.gain.value=.5;g2.connect(body);const s2=noiseSrc(c.currentTime,c.currentTime+3600,g2);return{out,stop(){for(const q of [s,s2])try{q.stop()}catch(e){}}}},
  train(S){const c=st.ctx,out=c.createGain(),lp=filt('lowpass',140,.7,out);const s=noiseSrc(c.currentTime,c.currentTime+3600,lp,false,.7);const hum=c.createGain();hum.gain.value=.25;hum.connect(filt('lowpass',300,.7,out));const o=osc('sawtooth',46,c.currentTime,c.currentTime+3600,hum);return{out,stop(){for(const q of [s,o])try{q.stop()}catch(e){}}}},
  city(S){const c=st.ctx,out=c.createGain(),lp=filt('lowpass',320,.5,out);const s=noiseSrc(c.currentTime,c.currentTime+3600,lp,false,.8);return{out,stop(){try{s.stop()}catch(e){}}}},
  room(S){const c=st.ctx,out=c.createGain(),lp=filt('lowpass',260,.5,out);const s=noiseSrc(c.currentTime,c.currentTime+3600,lp,false,.6);return{out,stop(){try{s.stop()}catch(e){}}}},
  engine(S){const c=st.ctx,out=c.createGain(),lp=filt('lowpass',220,.9,out),am=c.createGain();am.gain.value=.6;const l=c.createOscillator(),lg=c.createGain();l.frequency.value=7;lg.gain.value=.4;l.connect(lg);lg.connect(am.gain);am.connect(lp);const o=osc('sawtooth',54,c.currentTime,c.currentTime+3600,am);l.start();return{out,stop(){for(const q of [o,l])try{q.stop()}catch(e){}}}},
  fire(S){const c=st.ctx,out=c.createGain(),bp=filt('bandpass',900,.6,out);const s=noiseSrc(c.currentTime,c.currentTime+3600,bp);return{out,stop(){try{s.stop()}catch(e){}}}}
 };
 function amb(S,name,level,fade,t){if(!S||!S.alive||!AMB[name])return;let a=S.ambs[name];if(!a){if(level<=.001)return;a=AMB[name](S);a.g=st.ctx.createGain();a.g.gain.value=0;a.out.connect(a.g);a.g.connect(S.amb);S.ambs[name]=a;st.ambOn++}
  const at=t||st.ctx.currentTime;a.g.gain.cancelScheduledValues(at);a.g.gain.setTargetAtTime(Math.max(0,level),at,Math.max(.02,(fade||1)/3))}
 /* ---------- the effects ---------- */
 const SFX={
  clack(S,t,v){for(const dt of [0,.085]){noiseSrc(t+dt,t+dt+.1,filt('bandpass',1250,1.6,gainEnv(S.sfx,t+dt,.002,v*.28,.01,.05)));INST.kick(t+dt,0,0,v*.25,S.sfx)}},
  horn(S,t,v,p){const d=p||1.4,lp=filt('lowpass',1500,.8,S.sfx),g=gainEnv(lp,t,.06,v*.09,d,.25,.95);for(const f of [311,370,466])osc('sawtooth',f,t,t+d+.6,g)},
  shiphorn(S,t,v,p){const d=p||2.2,lp=filt('lowpass',600,.8,S.sfx),g=gainEnv(lp,t,.15,v*.16,d,.5,.95);for(const f of [87,110,131])osc('sawtooth',f,t,t+d+1,g,R()*8)},
  whistle(S,t,v){const g=gainEnv(pan(.3,S.sfx),t,.01,v*.07,.55,.08),o=osc('sine',2650,t,t+.8,g);const l=st.ctx.createOscillator(),lg=st.ctx.createGain();l.frequency.value=34;lg.gain.value=120;l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+.8)},
  brake(S,t,v,p){const d=p||2.4,bp=filt('bandpass',2600,6,S.sfx),g=gainEnv(bp,t,.08,v*.4,d,.3,.9);const o=osc('sawtooth',1300,t,t+d+.6,g);o.frequency.linearRampToValueAtTime(980,t+d);noiseSrc(t,t+d+.4,filt('highpass',3000,.6,gainEnv(S.sfx,t,.1,v*.18,d,.4)),true)},
  thunder(S,t,v){noiseSrc(t,t+.4,filt('bandpass',1600,.5,gainEnv(S.sfx,t,.004,v*.35,.05,.25)),true);const lp=filt('lowpass',240,.6,S.sfx),g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.9,t+.12);g.gain.setTargetAtTime(v*.5,t+.2,.4);g.gain.setTargetAtTime(0,t+1.2,1.1);g.connect(lp);noiseSrc(t,t+6,g,false,.6)},
  hammer(S,t,v){for(const [f,a,tau] of [[820,1,.35],[1390,.6,.22],[2210,.4,.15],[3120,.25,.1]]){const g=st.ctx.createGain();g.gain.setValueAtTime(v*.1*a,t);g.gain.setTargetAtTime(0,t,tau);g.connect(pan(R()-.5,S.sfx));osc('sine',f,t,t+1.6,g)}noiseSrc(t,t+.05,filt('highpass',2000,.6,gainEnv(S.sfx,t,.001,v*.2,.005,.02)),true)},
  weld(S,t,v,p){const d=p||1.2,g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.12,t+.05);g.gain.setValueAtTime(v*.12,t+d);g.gain.linearRampToValueAtTime(0,t+d+.1);g.connect(filt('highpass',3500,.5,S.sfx));noiseSrc(t,t+d+.2,g,true)},
  crane(S,t,v,p){const d=p||2.5,g=gainEnv(filt('lowpass',900,.7,S.sfx),t,.3,v*.08,d,.4,.95),o=osc('sawtooth',90,t,t+d+.8,g);o.frequency.linearRampToValueAtTime(130,t+d*.5);o.frequency.linearRampToValueAtTime(100,t+d)},
  splash(S,t,v){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.35,t+.03);g.gain.setTargetAtTime(0,t+.05,.25);const bp=filt('bandpass',1200,.6,S.sfx);bp.frequency.setValueAtTime(2500,t);bp.frequency.exponentialRampToValueAtTime(500,t+.6);g.connect(bp);noiseSrc(t,t+1.2,g,true)},
  wave(S,t,v){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.5,t+.6);g.gain.setTargetAtTime(0,t+.8,.5);const lp=filt('lowpass',900,.5,S.sfx);g.connect(lp);noiseSrc(t,t+3,g)},
  gull(S,t,v){for(let k=0;k<2;k++){const t0=t+k*.28,g=gainEnv(pan(.5-R(),S.sfx),t0,.02,v*.035,.16,.06),o=osc('sine',1500,t0,t0+.35,g);o.frequency.setValueAtTime(1350,t0);o.frequency.linearRampToValueAtTime(1900,t0+.07);o.frequency.linearRampToValueAtTime(1200,t0+.2)}},
  applause(S,t,v,p){const d=p||5,n=Math.round(d*90);for(let i=0;i<n;i++){const u=i/n,tt=t+u*d+R()*.03,env=Math.min(1,u*5)*Math.min(1,(1-u)*2.4),f=900+R()*2200;noiseSrc(tt,tt+.05,filt('bandpass',f,1.4,gainEnv(pan(R()*1.6-.8,S.sfx),tt,.001,v*env*(.14+R()*.12),.008,.03)),true)}},
  chime(S,t,v){INST.bell(t,76,1,v*.8,S.sfx,{sus:.7,p:.2})},
  tick(S,t,v,p){noiseSrc(t,t+.04,filt('bandpass',p?2200:3100,4,gainEnv(S.sfx,t,.001,v*.25,.004,.02)),true)},
  gear(S,t,v){for(let k=0;k<6;k++)SFX.tick(S,t+k*.07,v*.6,k%2)},
  clock(S,t,v,p){for(let k=0;k<(p||1);k++)INST.bell(t+k*1.1,52,1,v*1.2,S.sfx,{sus:1.4})},
  boing(S,t,v){const g=gainEnv(S.sfx,t,.005,v*.12,.35,.2),o=osc('triangle',190,t,t+.8,g);const l=st.ctx.createOscillator(),lg=st.ctx.createGain();l.frequency.value=14;lg.gain.setValueAtTime(90,t);lg.gain.linearRampToValueAtTime(0,t+.6);l.connect(lg);lg.connect(o.frequency);l.start(t);l.stop(t+.8);o.frequency.linearRampToValueAtTime(330,t+.5)},
  whoosh(S,t,v,p){const d=p||.8,g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.3,t+d*.6);g.gain.linearRampToValueAtTime(0,t+d);const bp=filt('bandpass',500,1.2,S.sfx);bp.frequency.setValueAtTime(400,t);bp.frequency.exponentialRampToValueAtTime(3000,t+d);g.connect(bp);noiseSrc(t,t+d+.1,g,true)},
  click(S,t,v){noiseSrc(t,t+.03,filt('highpass',1800,.7,gainEnv(S.sfx,t,.001,v*.3,.004,.012)),true)},
  lamp(S,t,v){const g=gainEnv(S.sfx,t,.3,v*.03,1.2,.5,.8);osc('sawtooth',100,t,t+2.4,filt('lowpass',600,.5,g));SFX.click(S,t,v)},
  spark(S,t,v){for(let k=0;k<5;k++)noiseSrc(t+k*.04,t+k*.04+.05,filt('highpass',4000,.5,gainEnv(S.sfx,t+k*.04,.001,v*.2*R(),.01,.02)),true)},
  firework(S,t,v){INST.kick(t,0,0,v*.7,S.sfx);for(let k=0;k<26;k++){const tt=t+.25+R()*1.1;noiseSrc(tt,tt+.04,filt('highpass',3000+R()*3000,.5,gainEnv(pan(R()*2-1,S.sfx),tt,.001,v*.1*R(),.005,.02)),true)}},
  kite(S,t,v,p){const d=p||1.5,am=st.ctx.createGain();am.gain.value=0;const l=st.ctx.createOscillator(),lg=st.ctx.createGain();l.frequency.value=11;lg.gain.value=v*.08;l.connect(lg);lg.connect(am.gain);l.start(t);l.stop(t+d);am.connect(filt('bandpass',700,.8,S.sfx));noiseSrc(t,t+d,am,true)},
  creak(S,t,v){const g=gainEnv(filt('bandpass',420,6,S.sfx),t,.05,v*.25,.5,.1),o=osc('sawtooth',38,t,t+.8,g);o.frequency.linearRampToValueAtTime(52,t+.5)},
  steps(S,t,v,p){for(let k=0;k<(p||4);k++){const tt=t+k*.32;noiseSrc(tt,tt+.06,filt('lowpass',500,.7,gainEnv(S.sfx,tt,.002,v*.3,.01,.04)))}},
  ratchet(S,t,v,p){for(let k=0;k<(p||8);k++)SFX.tick(S,t+k*.11,v,k%2)},
  rope(S,t,v){const g=st.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.2,t+.15);g.gain.linearRampToValueAtTime(0,t+.5);g.connect(filt('bandpass',900,2,S.sfx));noiseSrc(t,t+.6,g)},
  bump(S,t,v){INST.kick(t,0,0,v*.6,S.sfx);noiseSrc(t,t+.2,filt('lowpass',700,.6,gainEnv(S.sfx,t,.002,v*.25,.02,.08)))},
  wipe(S,t,v){noiseSrc(t,t+.35,filt('bandpass',1400,2.5,gainEnv(S.sfx,t,.05,v*.07,.15,.08)))},
  flag(S,t,v,p){SFX.kite(S,t,v*.7,p||1.2)},
  pour(S,t,v){noiseSrc(t,t+1.1,filt('bandpass',2400,3,gainEnv(S.sfx,t,.08,v*.06,.8,.2)),true)}
 };
 /* ---------- the score: chords, melodies and cues → note events in the show's time ---------- */
 const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 function nm(s){const m=/^([A-G])([#b]?)(-?\d)$/.exec(s);if(!m)return 60;return 12*(+m[3]+1)+PC[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)}
 const QUAL={'':[0,4,7],m:[0,3,7],dim:[0,3,6],aug:[0,4,8],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],sus4:[0,5,7],sus2:[0,2,7],add9:[0,4,7,14],m9:[0,3,7,14],'6':[0,4,7,9]};
 function chord(s){const m=/^([A-G])([#b]?)(m7|m9|maj7|m|dim|aug|7|sus4|sus2|add9|6)?(?:\/([A-G])([#b]?))?$/.exec(s);if(!m)return{r:0,iv:[0,4,7],b:0};const r=(PC[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+12)%12;const b=m[4]?(PC[m[4]]+(m[5]==='#'?1:m[5]==='b'?-1:0)+12)%12:r;return{r,iv:QUAL[m[3]||''],b}}
 function prog(s,cb){return s.trim().split(/\s+/).map(x=>{const [n,len]=x.split(':');return{c:chord(n),beats:len?+len:cb}})}
 function melody(s){let b=0;const out=[];for(const x of s.trim().split(/\s+/)){const [n,len]=x.split(':');const d=+(len||1);if(n!=='r'&&n!=='-')out.push([b,d,nm(n)]);b+=d}return{notes:out,len:b}}
 const near=(pc,lo)=>{let m=lo-((lo%12)+12)%12+pc;if(m<lo)m+=12;return m};
 /* a cue: {t0,t1,bpm,ch,cb,pad,bass,arp,pulse,mel,mel2,drums,timp,v,end,fadeIn} */
 function compose(c,out){const beat=60/c.bpm,P=prog(c.ch||'C',c.cb||4),V=c.v==null?.8:c.v,E=(t,i,m,d,v,o)=>{if(t<c.t1-.02)out.push({t,k:'n',i,m,d:Math.max(.05,Math.min(d,c.t1+(c.tail||.6)-t)),v:v*V*(c.fadeIn&&t<c.t0+c.fadeIn?Math.max(.15,(t-c.t0)/c.fadeIn):1),o:o||{}})};
  let b=0,ci=0;const tb=b=>c.t0+b*beat,span=(c.t1-c.t0)/beat;
  while(b<span){const ch=P[ci%P.length],L=ch.beats,t=tb(b),dur=L*beat,tones=ch.c.iv.map(x=>(ch.c.r+x)%12),root=ch.c.b;
   if(c.pad){const lo=c.padLo||55;const vo=ch.c.iv.slice(0,4).map((x,k)=>near((ch.c.r+x)%12,lo+(k?3:0)));vo.sort((a,b)=>a-b);for(const m of vo)E(t,c.pad,m,dur*.98,c.padV||.55,{a:c.padA||.3,r:.8})}
   if(c.bass){const m=near(root,c.bassLo||36);if(c.bass==='timp')E(t,'timp',m,1,.7);else if(c.bass==='walk'){for(let k=0;k<L;k++)E(tb(b+k),'pizz',k%2?m+7:m,beat*.9,.8)}else E(t,c.bass,m,dur*.97,.7)}
   if(c.timp&&(ci%(c.timpEvery||1)===0))E(t,'timp',near(root,40),1,c.timp===2?.95:.65);
   if(c.arp){const r=c.arpR||.5,pat=c.arpPat||'up',lo=c.arpLo||60,ns=[...tones.map(p=>near(p,lo)),near(tones[0],lo)+12],seq=pat==='updown'?[...ns,...ns.slice(1,-1).reverse()]:pat==='broken'?[ns[0],ns[2],ns[1],ns[3]||ns[0]+12]:ns;for(let k=0;k*r<L-.001;k++)E(tb(b+k*r),c.arp,seq[k%seq.length],r*beat*(c.arp==='harp'||c.arp==='piano'?3:1),(c.arpV||.5)*(k%2?.85:1))}
   if(c.pulse){const r=c.pulseR||.5;for(let k=0;k*r<L-.001;k++){const m=near(root,c.pulseLo||43)+(c.pulseOct&&k%2?12:0);E(tb(b+k*r),c.pulse,m,r*beat*.7,(c.pulseV||.55)*(k%(1/r*2)===0?1.15:1),{a:.02,r:.12})}}
   if(c.drums){const D=c.drums;for(let k=0;k<L;k++){const tt=tb(b+k);if(D==='march'){E(tt,'snare',0,.1,k%2?.35:.55);if(k%2)E(tt+beat/2,'snare',0,.1,.3);if(k===0)E(tt,'kick',0,.2,.6)}
     else if(D==='train'){E(tt,'brush',0,.1,.55);E(tt+beat/2,'brush',0,.1,.35);if(k%2===0)E(tt,'kick',0,.2,.35)}
     else if(D==='soft'){if(k===0)E(tt,'kick',0,.2,.4);E(tt+beat/2,'hat',0,.1,.3)}
     else if(D==='build'){for(let q=0;q<4;q++)E(tt+q*beat/4,'snare',0,.06,.12+.5*((b+k+q/4)/span))}
     else if(D==='groove'||D==='dance'){if(k%2===0)E(tt,'kick',0,.2,.5);else E(tt,'snare',0,.1,.4);E(tt+beat/2,'hat',0,.1,.3)}}}
   b+=L;ci++}
  for(const key of ['mel','mel2','mel3']){const M=c[key];if(!M)continue;const ml=melody(M.s),o=(M.o||0)*12,start=M.from||0;let base=start;while(base<span){for(const [nb,nd,m] of ml.notes){const bb=base+nb;if(bb>=span)break;E(tb(bb),M.i,m+o,nd*beat*(M.leg||.96),M.v||.7,{p:M.p});if(M.dbl)E(tb(bb),M.dbl,m+o+(M.dblO||0)*12,nd*beat*.96,M.dblV||.4)}if(!M.loop)break;base+=ml.len}}
  if(c.end==='swell')out.push({t:c.t1-1.6,k:'n',i:'swell',m:0,d:1.6,v:.8*V,o:{}});
  if(c.end==='hit'){out.push({t:c.t1-.05,k:'n',i:'cym',m:0,d:2.4,v:.7*V,o:{}});out.push({t:c.t1-.05,k:'n',i:'timp',m:near(P[0].c.r,40),d:1,v:.9*V,o:{}})}
  if(c.startCym)out.push({t:c.t0,k:'n',i:'cym',m:0,d:2.6,v:.6*V,o:{}});
  if(c.roll){for(let tt=c.t1-c.roll;tt<c.t1;tt+=.075)out.push({t:tt,k:'n',i:'timp',m:near(P[0].c.r,40),d:.3,v:.25+.6*((tt-(c.t1-c.roll))/c.roll),o:{}})}
  return out}
 /* the show's whole event list: cues + sfx [t,name,v,p] + ambience [t,name,level,fade] */
 function build(spec){const ev=[];for(const c of spec.cues||[])compose(c,ev);for(const s of spec.sfx||[])ev.push({t:s[0],k:'s',s:s[1],v:s[2]==null?.8:s[2],p:s[3]});for(const a of spec.amb||[])ev.push({t:a[0],k:'a',a:a[1],v:a[2],f:a[3]||1.5});for(const n of spec.notes||[])ev.push({t:n[0],k:'n',i:n[1],m:typeof n[2]==='string'?nm(n[2]):n[2],d:n[3]||1,v:n[4]||.7,o:n[5]||{}});ev.sort((a,b)=>a.t-b.t);return ev}
 function fire(S,e,at){try{if(e.k==='n'){const f=INST[e.i];if(f){f(at,e.m,e.d,e.v,S.mus,e.o||{});st.notes++}}else if(e.k==='s'){const f=SFX[e.s];if(f){f(S,at,e.v,e.p);st.sfx++}}else if(e.k==='a')amb(S,e.a,e.v,e.f,at)}catch(x){st.err=String(x&&x.message||x)}}
 /* play(spec) → a player bound to the show clock: pump(showT) each frame; pause/resume/stop */
 function play(spec){const ctx=ensure();const P={ev:build(spec),i:0,S:null,synced:false,pump,pause,resume,stop,count:0};
  function start(showT){if(!st.ctx||P.S)return;P.S=session();st.S=P.S;const lv={};let i=0;while(i<P.ev.length&&P.ev[i].t<showT-.05){const e=P.ev[i];if(e.k==='a')lv[e.a]=e;i++}P.i=i;for(const k in lv){const e=lv[k];amb(P.S,e.a,e.v,.5)}}
  function pump(showT){if(P.done||!st.ctx)return;if(P.paused||st.ctx.state!=='running')return;if(!P.S)start(showT);const S=P.S;if(!S||!S.alive)return;const now=st.ctx.currentTime;
   while(P.i<P.ev.length&&P.ev[P.i].t<showT+.32){const e=P.ev[P.i++];if(e.t<showT-.12&&e.k!=='a')continue;fire(S,e,now+Math.max(0,e.t-showT)+.02);P.count++}}
  function pause(){P.paused=true;const S=P.S;if(S&&S.alive)try{S.g.gain.setTargetAtTime(0,st.ctx.currentTime,.05)}catch(e){}}   /* 3D: בלי suspend — ההקשר משותף */
  function resume(){P.paused=false;const S=P.S;if(S&&S.alive)try{S.g.gain.setTargetAtTime(1,st.ctx.currentTime,.05)}catch(e){}}
  function stop(){P.done=true;if(P.timer){clearInterval(P.timer);P.timer=null}const S=P.S;if(S)endSession(S);if(st.S===S)st.S=null;P.S=null}
  return P}
 function setVol(v){st.vol=Math.max(0,Math.min(1,v));if(st.master)st.master.gain.setTargetAtTime(masterLevel(),st.ctx.currentTime,.05);keep()}
 function setMute(m){st.mute=!!m;if(st.master)st.master.gain.setTargetAtTime(masterLevel(),st.ctx.currentTime,.03);keep()}
 /* D-542: the music and the ambience go down under the speech */
 function duck(on){const S=st.S;if(!S||!S.alive||!st.ctx)return;const t=st.ctx.currentTime;S.mus.gain.setTargetAtTime(on?.24:.62,t,on?.08:.35);S.amb.gain.setTargetAtTime(on?.3:.5,t,on?.08:.35);st.ducked=!!on}
 function level(){if(!st.ana)return 0;const a=new Float32Array(st.ana.fftSize);st.ana.getFloatTimeDomainData(a);let s=0;for(const x of a)s+=x*x;return Math.sqrt(s/a.length)}
 /* 3D: נגן שמתקדם לבד — playNow(spec | () => spec, {len, loop, onEnd}) → הנגן של play() עם stop(). המשאבה כל 100 מ"ש (הצפייה קדימה 0.32 שנ׳). */
 function playNow(spec,o){o=o||{};const mk=typeof spec==='function'?spec:()=>spec;let P=play(mk()),t0=null;const len=o.len||spec.len||null;
  const timer=setInterval(()=>{try{if(!st.ctx||P.done){clearInterval(timer);return}if(t0==null)t0=st.ctx.currentTime;const t=st.ctx.currentTime-t0;
   if(len&&t>len){if(o.loop){P.stop();P=play(mk());P.timer=null;t0=st.ctx.currentTime;wrap.cur=P}else{P.stop();clearInterval(timer);if(o.onEnd)o.onEnd();return}}P.pump(t)}catch(e){st.err=String(e&&e.message||e)}},100);
  const wrap={get cur(){return P},set cur(v){P=v},stop(){clearInterval(timer);P.stop()},pause(){P.pause()},resume(){P.resume()},get t(){return t0==null?0:st.ctx.currentTime-t0}};return wrap}
 /* audio (סבב 2): רינדור מראש ב-OfflineAudioContext — session() פתוח, והחוצצים של ההד והרעש משותפים בין ההקשרים (נבנים פעם אחת) */
 function getFx(){fxBuild();return st.noise?{ir:st.rev.buffer,noise:st.noise,white:st.white}:null}
 function setFx(f){if(!f||!st.ctx)return;try{if(!opt.revOut)st.rev.buffer=f.ir;st.noise=f.noise;st.white=f.white}catch(e){st.err=String(e&&e.message||e)}}
 return{st,ensure,session,getFx,setFx,play,playNow,setVol,setMute,level,duck,nm,melody,chord,build,compose,INST,SFX,AMB,get ctx(){return st.ctx},get vol(){return st.vol},get mute(){return st.mute}}}
