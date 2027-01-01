import{Dr as e,Ls as t,Nt as n,Qr as r,Rs as i,Ur as a,Wn as o,Yr as s,ba as c,et as l,fo as u,go as d,jr as f,ua as p}from"./three-0mocSjL5.js";import{t as m}from"./plug_texture-DSCuabT1.js";var h={dist:2.6,run:.35,pivot:1.5,shoulder:.22,elev:.15,fov:66,fovFirst:68,minDist:.3,hideDist:.66},g={uOccA:{value:new t},uOccB:{value:new t},uOccR:{value:0}},_={uOccWA:{value:new t},uOccWB:{value:new t},uOccWR:{value:0}},v=`
uniform vec3 uOccA;
uniform vec3 uOccB;
uniform float uOccR;
`,y=(e,t,n,r)=>`
if (${r} > 0.0) {
  vec3 oab = ${n} - ${t};
  float otq = clamp(dot(${e} - ${t}, oab) / max(dot(oab, oab), 1e-4), 0.0, 1.0);
  float orr = ${r} * smoothstep(0.06, 0.3, otq) * (1.0 - smoothstep(0.86, 1.0, otq));
  float odq = length(${e} - ${t} - oab * otq);
  if (odq < orr) {
    float ock = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
    if (odq < orr * 0.62 || ock < 0.5) discard;
  }
}
`,b=y(`vLoc`,`uOccA`,`uOccB`,`uOccR`);function x(e){Object.assign(e.uniforms,g),e.fragmentShader=v+e.fragmentShader.replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
`+b)}var S=`-occ1`;function C(e,t=!1){let n=e&&e.onBeforeCompile!==a.prototype.onBeforeCompile?e.onBeforeCompile:null;if(!e||e.userData.tcOcc||n&&!t)return e;e.userData.tcOcc=!0,e.onBeforeCompile=(t,r)=>{n&&n.call(e,t,r),Object.assign(t.uniforms,_),t.vertexShader=`varying vec3 vOccW;
`+t.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
vOccW = (modelMatrix * vec4(transformed, 1.0)).xyz;`),t.fragmentShader=`varying vec3 vOccW;
uniform vec3 uOccWA;
uniform vec3 uOccWB;
uniform float uOccWR;
`+t.fragmentShader.replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
`+y(`vOccW`,`uOccWA`,`uOccWB`,`uOccWR`))};let r=e.customProgramCacheKey?e.customProgramCacheKey.bind(e):()=>``;return e.customProgramCacheKey=()=>r()+`-occ1v`,e.needsUpdate=!0,e}var w=(e,t,n)=>e<t?t:e>n?n:e,T=e=>(e%=Math.PI*2,e>Math.PI?e-=Math.PI*2:e<-Math.PI&&(e+=Math.PI*2),e),E=(e,t,n,r)=>e+T(t-e)*(1-Math.exp(-n*r)),D=(e,t,n,r)=>e+(t-e)*(1-Math.exp(-n*r)),O=e=>e<.5?4*e*e*e:1-(-2*e+2)**3/2;function k(e){return e&&e.engine&&e.engine.phoneCam||(e&&e.settings?e.settings.get(`interiorCam`):null)===`first`?`first`:`behind`}function A(e,n){let r=h,i=t=>{try{return e.api(t)}catch{return null}},a=(e,t,...n)=>{let r=i(e);try{return r&&typeof r[t]==`function`?r[t](...n):void 0}catch{return}},o=n.layer|0,s={started:!1,mode:k(e),camYaw:0,bodyYaw:0,dist:r.dist,coll:99,blend:null,pos:new t,look:new t,fov:r.fov,visible:!0,hiddenBody:!1,pivot:new t,lastY:0,vy:0,lift:0,liftT:0,mir:0,mirClose:!1,mirOff:null,mirSide:0,side:0,off:0,offT:0,sh:1,shT:1,pickT:0},c=Number.isFinite(n.cut)?n.cut:.5,l={x:0,y:0,z:0,heading:0,speed:0,run:0,seat:0,seatH:.46,climb:0,layer:o,visible:!0,noShade:!!n.noShade},u=new t,d=new t,f=new t,p=new t,m={x:0,y:0,z:0,lx:0,ly:0,lz:0,fov:r.fov},v=new t,y=new t,b=0,x=55,S=!1,C=(e,t,r,i)=>{let a=n.toWorld(e,t,r,i);return a&&a!==i&&i.set(a.x,a.y,a.z),i};function T(e,t){let i=s.mirClose?1.35:2.6,a=Math.PI*.94,o=-1;for(let s of[.94,1.12,.8,1.26,.66,1.4]){let c=e.yaw+Math.PI*s,l=-Math.sin(c),u=Math.cos(c),d=e.x+Math.cos(c)*r.shoulder,f=e.z+Math.sin(c)*r.shoulder,p=t+r.pivot-(e.seated?.42:0),m=n.block(d,f,p)?e.x:d,h=m===e.x?e.z:f,g=.12;for(;g<i&&!n.block(m+l*g,h+u*g,p+g*.15);)g+=.08;if(g>o+.2&&(o=g,a=Math.PI*s),g>=1.3)break}return a}let A=[.3,.6],j=[.3,.6,.9],M=[0,.3,-.3,.6,-.6,.9,-.9],ee=[1.3,-1.3,1.75,-1.75,2.2,-2.2],N=[-.75,-.5,-.25,.25,.5,.75];function P(e,t,r,i,a){let o=a;for(;o>.02&&n.block(e.x+t*(o+.07),e.z+r*(o+.07),i);)o-=.05;return Math.max(0,o)}function F(e,t,i,a,o){let c=Math.cos(o),l=Math.sin(o),u=(e.speed||0)>.4,d=u?.9:.5,f=-1e9,p=0,m=1,h=0,g=o=>{for(let u of o)for(let o of[1,-1]){let g=t+u,_=Math.sin(g),v=Math.cos(g),y=P(e,v*o,_*o,i,r.shoulder),b=e.x+v*o*y,x=e.z+_*o*y,S=.12,C=(y-r.shoulder)*.7;for(;S<=a;S+=.12){let e=b-_*c*S,t=i+l*S,r=x+v*c*S,a=n.ceiling?n.ceiling(e,r,t):99,o=n.floor?n.floor(e,r,t):null;if(t>a-.18||o!=null&&t<o+.35||n.block(e,r,t))break}S=Math.max(0,S-.12);let w=b-_*c*S,T=i+l*S,E=x+v*c*S;for(let e of N){let t=Math.sin(g+e),r=-Math.cos(g+e),i=.15;for(;i<1.05&&!n.block(w+t*i,E+r*i,T-i*.25);)i+=.15;C-=(1.05-Math.min(i,1.05))*.32}C+=Math.min(S,2.3)-(S<r.hideDist?2.2:S<.95?.4:0)-Math.abs(u)*d-(o<0?.08:0)+(u===s.offT&&o===s.shT?.3:0),C>f&&(f=C,p=u,m=o,h=S)}};g(M),!u&&h<.95&&g(ee),s.offT=p,s.shT=m}function I(e){let t=e.y||0,r=e.yaw,i=-1;for(let a=0;a<24;a++){let o=e.yaw+Math.PI+(a%2?1:-1)*Math.ceil(a/2)*Math.PI/12,s=Math.sin(o),c=-Math.cos(o),l=2.8;for(let r of[0,-.35,.35])for(let i of[.9,1.6])for(let a=.35;a<l;a+=.1)if(n.block(e.x+s*a-c*r,e.z+c*a+s*r,t+i)){l=a;break}l>i+.25&&(i=l,r=o)}return r}function L(e,t,i){let a=e.y||0;if(i===`first`){let t=Number.isFinite(e.eyeY)?e.eyeY:a+1.62,n=Math.cos(e.pitch||0);s.pos.set(e.x,t,e.z),s.look.set(e.x+Math.sin(e.yaw)*n,t+Math.sin(e.pitch||0),e.z-Math.cos(e.yaw)*n),s.fov=r.fovFirst,s.hiddenBody=!0,s.camYaw=e.yaw,s.coll=99;return}s.mir>0&&(s.mir-=t,(e.speed||0)>.4&&(s.mir=0)),s.mir>0&&s.mirOff==null&&(s.mirOff=T(e,a)),s.camYaw=E(s.camYaw,e.yaw+(s.mir>0?s.mirOff:0),s.mir>0||s.mirBack>0?4:10,t),s.mirBack=s.mir>0?1.2:Math.max(0,(s.mirBack||0)-t);let o=s.mir>0&&s.mirClose,c=w(r.elev-(e.pitch||0)*.55+(e.tilt||0),-.12,.85),l=e.seated?.42:0;n.steer&&(s.mir>0||e.climb?(s.offT=0,s.shT=1,s.pickT=0):(s.pickT-=t)<=0&&(s.pickT=.12,F(e,e.yaw,a+r.pivot-l,r.dist+r.run*(e.run||0),c)),s.off=D(s.off,s.offT,3.5,t),s.sh=D(s.sh,s.shT,4,t));let u=s.camYaw+s.off,d=e.x+Math.cos(u)*r.shoulder,f=e.z+Math.sin(u)*r.shoulder,p=a+r.pivot-l;if(n.steer){let t=P(e,Math.cos(u)*Math.sign(s.sh||1),Math.sin(u)*Math.sign(s.sh||1),p,r.shoulder*Math.abs(s.sh))*Math.sign(s.sh||1);d=e.x+Math.cos(u)*t,f=e.z+Math.sin(u)*t}else n.block(d,f,p)&&(d=e.x,f=e.z);s.pivot.set(d,p,f);let m=o?1.25:r.dist+r.run*(e.run||0)+(e.far||0),h=e=>{let t=Math.cos(e),r=Math.sin(e),i=-Math.sin(u)*t,a=r,o=Math.cos(u)*t;for(let e=.12;e<=m+1e-6;e+=.08){let t=d+i*e,r=p+a*e,s=f+o*e,c=n.ceiling?n.ceiling(t,s,r):99,l=n.floor?n.floor(t,s,r):null;if(n.block(t,s,r)||r>c-.18||l!=null&&r<l+.35)return Math.max(0,e-.1)}return m},g,_=h(c);if(_<1.2){let e=0,t=_;for(let r of n.steer?j:A){let n=h(c+r);if(n>t+.25&&(t=n,e=r),n>=1.4)break}s.liftT=e}else s.liftT=0;s.lift=D(s.lift,s.liftT,3,t),c=Math.min(1.2,c+s.lift),g=h(c);let v=Math.cos(c),y=Math.sin(c),b=-Math.sin(u)*v,x=y,S=Math.cos(u)*v;if(s.coll=g<s.coll?g:D(s.coll,g,4,t),s.dist=Math.max(Math.min(r.minDist,g),Math.min(m,s.coll)),s.pos.set(d+b*s.dist,p+x*s.dist,f+S*s.dist),s.look.set(e.x+Math.sin(u)*2,a+(o?1.52:.95)-l*.6-Math.min(.9,(c-r.elev)*1.6)+(e.up||0),e.z-Math.cos(u)*2),s.side=D(s.side,s.mir>0?s.mirSide:0,5,t),Math.abs(s.side)>.002){let e=Math.cos(s.side),t=Math.sin(s.side),n=s.look.x-s.pos.x,r=s.look.z-s.pos.z;s.look.x=s.pos.x+n*e-r*t,s.look.z=s.pos.z+n*t+r*e}s.fov=r.fov+3*(e.run||0),s.hiddenBody=s.dist<r.hideDist+(s.hiddenBody?.08:0)}function te(e){let t=a(`render`,`camera`);t?(f.copy(t.position),p.set(0,0,-5).applyQuaternion(t.quaternion).add(t.position),s.blend={t:0,dur:e,pos:f.clone(),look:p.clone(),fov:t.fov}):s.blend=null}return{step(){e.input&&e.input.pressed&&e.input.pressed(`camera`)&&this.toggle()},toggle(){let t=k(e)===`first`?`behind`:`first`;try{e.settings.set(`interiorCam`,t)}catch{}return e.emit&&e.emit(`player:interior-cam`,{mode:t}),t},openSide:I,mirror(e=3,t=!1,n=0){s.mir>0&&s.mirClose===!!t||(s.mirOff=null),s.mir=e,s.mirClose=!!t,s.mirSide=n},mode:()=>s.mode,camera:()=>s.mode===`behind`&&s.started?s.pos:null,frame(t,r=1/60){r=w(r||1/60,5e-4,.1);let i=s.mir>0?`behind`:k(e);s.started?i!==s.mode&&(s.mode=i,te(.4)):(s.started=!0,s.mode=i,s.camYaw=t.yaw,s.bodyYaw=t.yaw,s.coll=99,s.lastY=t.y||0,s.off=s.offT=0,s.sh=s.shT=1,s.pickT=0,te(.7)),L(t,r,i),C(s.pos.x,s.pos.y,s.pos.z,u),C(s.look.x,s.look.y,s.look.z,d);let o=s.fov;if(s.blend){let e=s.blend;e.t+=r;let t=O(w(e.t/e.dur,0,1));u.lerpVectors(e.pos,u,t),d.lerpVectors(e.look,d,t),o=e.fov+(o-e.fov)*t,e.t>=e.dur&&(s.blend=null)}{let e=a(`player`,`cutNow`)||null;if(e&&(S=!!e.hard,v.set(e.x,e.y,e.z),y.set(e.lx,e.ly,e.lz),x=e.fov||55),b=S?+!!e:w(b+(e?1:-1)*r/.5,0,1),b>0){let e=O(b);u.lerp(v,e),d.lerp(y,e),o+=(x-o)*e}}m.x=u.x,m.y=u.y,m.z=u.z,m.lx=d.x,m.ly=d.y,m.lz=d.z,m.fov=o,a(`render`,`setCameraOverride`,m),i===`behind`&&!s.blend&&b<=0?(g.uOccA.value.copy(s.pos),g.uOccB.value.set(t.x,(t.y||0)+(t.seated?.85:1.2),t.z),g.uOccR.value=n.occ??c,_.uOccWA.value.copy(u),C(t.x,(t.y||0)+(t.seated?.85:1.2),t.z,_.uOccWB.value),_.uOccWR.value=c):(g.uOccR.value=0,_.uOccWR.value=0);let p=t.y||0;s.vy=D(s.vy,(p-s.lastY)/r,8,r),s.lastY=p,s.bodyYaw=E(s.bodyYaw,t.yaw,16,r);let h=t.seated&&t.seatBack||0;return C(t.x-Math.sin(t.yaw)*h,p,t.z+Math.cos(t.yaw)*h,f),l.x=f.x,l.y=f.y,l.z=f.z,l.heading=n.heading?n.heading(s.bodyYaw):s.bodyYaw,l.speed=t.seated?0:t.speed||0,l.run=t.run||0,l.seat=+!!t.seated,l.seatH=t.seatH||.46,l.climb=s.vy,l.visible=(!s.hiddenBody||b>.4||!!s.blend&&i===`behind`)&&!s.testHide,a(`player`,`puppet`,l),m},release(){g.uOccR.value=0,_.uOccWR.value=0,a(`player`,`puppet`,null),s.started=!1,s.blend=null},testHide(e){s.testHide=!!e},debug:()=>({blocked:s.mode===`behind`&&!!n.block(s.pos.x,s.pos.z,s.pos.y),mode:s.mode,floor:+s.lastY.toFixed(2),dist:+s.dist.toFixed(2),coll:+Math.min(99,s.coll).toFixed(2),body:!s.hiddenBody,cut:c,off:+s.off.toFixed(2),offT:s.offT,side:+s.sh.toFixed(2),blend:!!s.blend,cam:{x:+s.pos.x.toFixed(2),y:+s.pos.y.toFixed(2),z:+s.pos.z.toFixed(2)},pivot:{x:+s.pivot.x.toFixed(2),y:+s.pivot.y.toFixed(2),z:+s.pivot.z.toFixed(2)}})}}var j={OPEN_R:3.5,PRELOAD_R:25,REARM_R:1.5,ARRIVE:1.2,REARM_SEC:1,PUSH_SEC:.15,JUMP:1.6,OPEN_SEC:.3,SIGN_R:3.5,DEPTH:1,FACE:.35,GOAL_R:6,EDGE:.15,STUCK_SEC:1.2,STUCK_R:3,STUCK_GOAL_R:7},M=null,ee=-1e9,N=[`up`,`down`],P={up:!1,down:!1},F={},I=()=>typeof performance<`u`?performance.now():Date.now();function L(e,t,n=`enter`,r=j.ARRIVE){let i=Math.hypot(t[0],t[1])||1,a=n===`enter`?-1:1,o=a*t[0]/i,s=a*t[1]/i;return{x:e[0]+o*r,z:e[1]+s*r,dir:[o,s]}}var te=`סגור — המשטרה מחפשת אותך`,R=(e,t,n,...r)=>{try{let i=e.api(t);return i&&typeof i[n]==`function`?i[n](...r):void 0}catch{return}},z=!1,B=null,ne=NaN,re=-1e9,ie=!1,V=e=>{ie=!!e},ae=(e,t)=>{if(!ie)return!1;let n=U(e);if(!n||!Number.isFinite(n.x))return!0;let r=n.x-t.x,i=n.z-t.z,a=r*t.nx+i*t.nz,o=Math.abs(-r*t.nz+i*t.nx);return!(Math.hypot(a,Math.max(0,o-t.w))<1.6||a<-.3&&a>-25&&o<12)};function H(e,t){let n=U(e);return!!n&&Number.isFinite(n.x)&&t.some(e=>Math.hypot(e.x-n.x,e.z-n.z)<j.GOAL_R)}function U(e){if(z)return null;let t=I(),n=e.clock?e.clock.t:t;if(n!==ne||t-re>50||t<re){B=null,z=!0;try{let t=R(e,`missions`,`active`);B=t&&t.target||null}finally{z=!1,ne=n,re=t}}return B}var W=(e,t)=>(R(e,`police`,`wanted`)||0)>0&&!H(e,t)?te:``,G=new Set,oe=()=>[...G],K=new Set,se=()=>[...K];function ce(e,t){let n=1/0;for(let r of K){let i=e-r.x,a=t-r.z,o=i*r.nx+a*r.nz,s=Math.abs(-i*r.nz+a*r.nx);n=Math.min(n,Math.hypot(o,Math.max(0,s-r.w)))}return n}var q={NEAR:6,WIDE:.75,DEEP:2.4,FAR:9,LONG:5.5,STUCK:.6,LATE:4,MAX:9,SEC:.7},J={R:6,WAIT:8,TEXT:`ללכת ישר פנימה, בלי כפתור`,F:`להיכנס`},Y=new Set,le=()=>Y.size>0,ue=(e,t,n)=>{let r=Math.sin(e.heading),i=Math.cos(e.heading);return{x:e.x+r*t,z:e.z-i*t,fx:r,fz:-i,hl:n.len/2+.15,hw:n.w/2+.15}},de=(e,t,n,r=0)=>{let i=t-e.x,a=n-e.z;return Math.abs(i*e.fx+a*e.fz)<e.hl+r&&Math.abs(-i*e.fz+a*e.fx)<e.hw+r};function fe(e,t,n=q.DEEP){for(let r=0;r<=n;r+=.4)for(let n of[-q.WIDE,0,q.WIDE])if(de(t,e.x+e.nx*r-e.nz*n,e.z+e.nz*r+e.nx*n))return!0;return!1}function pe(e,t,n,r,i){if(!fe(e,ue(t,0,n),i))return 0;for(let a=.5;a<=q.MAX;a+=.5)for(let o of[-a,a]){let a=ue(t,o,n);if(!fe(e,a,i)&&r(a,o))return o}return null}var me=1.5;function he(e,t){let n=0,r=0,i=0,a=NaN,o=NaN,s=null,c=()=>{try{return!!e.input&&N.some(t=>e.input.down(t))}catch{return!1}};return(l,u,d)=>{if(s){let t=e.api(`vehicles`),n=t.get(s.id);if(!n||n.driver!==`none`){s=null;return}s.t=Math.min(1,s.t+l/q.SEC);let r=s.k*s.t*s.t*(3-2*s.t);t.teleport(s.id,{x:s.x+Math.sin(s.h)*r,z:s.z-Math.cos(s.h)*r,heading:s.h}),s.t>=1&&(s=null);return}if(d>q.FAR){r=i=0;return}i=c()&&Math.hypot(u.x-a,u.z-o)<.4*l?i+l:Math.max(0,i-l*2),a=u.x,o=u.z,r=d>q.NEAR?0:r+l;let f=i>q.STUCK;if((n+=l)<.4||r<me&&(d<=q.NEAR||!f))return;n=0;let p=e.api(`vehicles`),m=(p.list()||[]).filter(e=>Math.hypot(e.x-t.x,e.z-t.z)<22),h=M;try{h=M||e.api(`player`).lastVehicle()}catch{}for(let n of m){if(n.id!==h&&!f&&r<q.LATE||n.driver!==`none`||Math.abs(n.speed||0)>.6)continue;let i=p.spec(n.type);if(!i||i.kind===`boat`||!(i.len>0))continue;let a=(e.api(`city`).collidersNear(n.x,n.z,16)||[]).filter(e=>!(e.h<.4)),o=pe(t,n,i,t=>{if(de(t,u.x,u.z,.35))return!1;for(let e of m)if(e.id!==n.id&&Math.hypot(e.x-t.x,e.z-t.z)<t.hl+((p.spec(e.type)||{}).len||4.5)/2&&de(t,e.x,e.z,1.1))return!1;for(let n=-t.hl;n<=t.hl+.01;n+=t.hl/3)for(let r of[-t.hw,0,t.hw]){let i=t.x+t.fx*n-t.fz*r,o=t.z+t.fz*n+t.fx*r;if(e.api(`world`).isWater(i,o))return!1;for(let e of a)if(i>e.minX&&i<e.maxX&&o>e.minZ&&o<e.maxZ&&Math.abs(e.maxX-e.minX)>.9&&Math.abs(e.maxZ-e.minZ)>.9)return!1}return!0},f?q.LONG:q.DEEP);if(o){s={id:n.id,x:n.x,z:n.z,h:n.heading,k:o,t:0};return}}}}var X=new Map;function ge(e){if(X.size)for(let[t,n]of X)(Math.abs(e.x-t.x)>j.PRELOAD_R||Math.abs(e.z-t.z)>j.PRELOAD_R)&&(X.delete(t),n())}function _e(e,t){let n=Math.hypot(t.out[0],t.out[1])||1,r=t.out[0]/n,i=t.out[1]/n,a=t.side===`exit`?-1:1,o=Math.max(t.halfW||+!t.vis,t.vis?t.vis/2+j.EDGE:0),s=t.depth||j.DEPTH,c=(j.PRELOAD_R*2+o)**2,l=t.side===`exit`?null:{x:t.at[0],z:t.at[1],nx:r,nz:i,w:o,y:t.y};l&&K.add(l);let u=l&&t.clearCar!==!1?he(e,l):null,d={id:t.id,name:t.name||``,side:t.side,x:t.at[0],z:t.at[1],nx:r,nz:i,y:t.y,w:o,vis:t.vis||0,went:0,steps:0,p:null,get amount(){return T},get locked(){return E},get armed(){return C}};e.test&&G.add(d);let f=l&&t.police!==!1,p=()=>H(e,[l])||!!t.spots&&H(e,typeof t.spots==`function`?t.spots():t.spots),m=()=>(R(e,`police`,`wanted`)||0)>0,h=NaN,g=NaN,_=0,v=0,y=0,b=t=>{try{return!!(e.input&&e.input.down(t))}catch{return!1}},x=()=>{let e=!1,t=!1;for(let n of N)b(n)?P[n]?t=!0:e=!0:P[n]=!1;return e&&!t},S=()=>{try{let t=e.api(`player`),n=t&&t.positionInto&&t.positionInto(F);return!!n&&n.speed>.4&&-(Math.sin(n.heading)*r-Math.cos(n.heading)*i)>j.FACE}catch{return!1}},C=!0,w=!1,T=0,E=``,D=!1,O=!1,k=!1;function A(n,r){if(!n&&!D)return;let i=n===J.TEXT;if(!(i&&D&&k)){D=!!n;try{let a=e.api(`ui`),o=n?{keys:r?[`F`]:[],text:n,sub:t.name||``}:null;if(!a||typeof a.prompt!=`function`)return;k!==i&&a.promptLow&&a.promptLow(i?o:null),i||k&&!n||a.prompt(o),i&&!k&&a.prompt(null),k=i,i?Y.add(t.id):Y.delete(t.id)}catch{}}}let L=0;function z(e){h=NaN,L=0,T=Math.max(0,T-e/j.OPEN_SEC),D&&A(``)}let B={x:NaN,z:0,t:0};function ne(n,a,c,l,u){let d=u<j.STUCK_GOAL_R&&b(`up`)&&R(e,`player`,`controlEnabled`)!==!1?R(e,`player`,`positionInto`,F):null;if(!d||c<-s)return B.x=NaN,!1;if(u>.6){let e=Math.max(-o,Math.min(o,l)),n=t.at[0]-i*e-a.x,s=t.at[1]+r*e-a.z,c=Math.hypot(n,s)||1;if((n*Math.sin(d.heading)-s*Math.cos(d.heading))/c<.55)return B.x=NaN,!1}else if(-(Math.sin(d.heading)*r-Math.cos(d.heading)*i)<j.FACE)return B.x=NaN,!1;return Math.hypot(a.x-B.x,a.z-B.z)<=.35?(B.t+=n)<j.STUCK_SEC?!1:(B.t=0,u<j.STUCK_R||p()):(B.x=a.x,B.z=a.z,B.t=0,!1)}function re(e,t,n,a){let o=Number.isFinite(t.yaw)?t.yaw:t.heading;return!(n>0&&n<.6&&a&&b(`up`))||Number.isFinite(o)&&Math.sin(o)*r-Math.cos(o)*i<.7?(B.x=NaN,!1):Math.hypot(t.x-B.x,t.z-B.z)<=.1?(B.t+=e)>.5:(B.x=t.x,B.z=t.z,B.t=0,!1)}function V(e,t){O||(W(e,t),l&&(T>0||D?X.set(l,U):X.delete(l)))}let U=()=>V(1,null);function W(n,b){if(d.steps++,d.p=b,u&&b&&b.foot===!1&&(b.x-t.at[0])**2+(b.z-t.at[1])**2<625)try{M=e.api(`player`).vehicle()||M}catch{}if(!b||b.foot===!1||t.y!=null&&b.y!=null&&Math.abs(b.y-t.y)>1.5){z(n);return}let O=b.x-t.at[0],k=b.z-t.at[1];if(O*O+k*k>c){w=!1,C=!0,T>0||D?z(n):(h=NaN,L=0);return}let N=(O*r+k*i)*a,P=-O*i+k*r,F=Math.hypot(N,Math.max(0,Math.abs(P)-o));if(F>j.PRELOAD_R*2&&(w=!1),F>j.PRELOAD_R){z(n),C=!0;return}if(u)try{u(n,b,F)}catch{}if(!w&&(w=!0,t.preload))try{t.preload()}catch(n){e.warn&&e.warn(`דלת `+t.id+`: `+(n&&n.message))}if(l&&ie&&F<j.STUCK_GOAL_R+1&&ae(e,l)){z(n);return}(!Number.isFinite(h)||Math.hypot(b.x-h,b.z-g)>j.JUMP)&&(C=F>=j.REARM_R||I()-ee>2e3&&N>.3,_=N,v=0),h=b.x,g=b.z,!C&&F>=j.REARM_R&&(C=!0);let R=!!l&&m(),B=R&&p(),V=R&&f&&!B?te:!t.open||t.open(B);E=V===!0?``:String(V||`סגור`),T=F<j.OPEN_R&&!E?Math.min(1,T+n/j.OPEN_SEC):Math.max(0,T-n/j.OPEN_SEC);let H=!!(t.cue&&l&&!E&&F<J.R&&N>-s);L=H?L+n:0;let U=H&&L>J.WAIT&&F<j.OPEN_R&&(!t.fOk||t.fOk());if(A(E&&F<j.SIGN_R&&N>-.5?E:H?U?J.F:J.TEXT:``,U),U&&e.input&&e.input.pressed&&e.input.pressed(`action`)){e.input.consume&&e.input.consume(`action`),L=0,oe(B);return}let W=Math.abs(P)<=o,G=_>0&&N<=0&&W,K=N>_+1e-4;_=N;let se=x();C||(v+=n),y=N<=0&&W&&(C?l&&N>=-s:se)&&(l?S():!K)?y+n:0;let ce=y>=j.PUSH_SEC&&(C||v>=j.REARM_SEC),q=!E&&(l?C&&ne(n,b,N,P,F):(C||se&&v>=j.REARM_SEC)&&re(n,b,N,W));!E&&(ce||q||G&&C)&&oe(B)}function oe(n){n&&R(e,`police`,`clear`,`hidden`),d.went++,C=!1,h=NaN,y=0,ee=I();for(let e of N)P[e]=b(e);e.input&&e.input.hush&&e.input.hush(`down`);try{t.go()}catch(n){e.warn&&e.warn(`דלת `+t.id+`: `+(n&&n.message))}}return{id:t.id,step:V,get amount(){return T},get locked(){return E},get armed(){return C},dispose(){O=!0,G.delete(d),Y.delete(t.id),l&&(K.delete(l),X.delete(l)),D&&A(``)}}}var ve={paint:0,concrete:1,epoxy:2,plaster:3,wood:4,metal:5,tile:6,brick:7,fabric:8,carpet:9,rubber:10,glass:11,marble:12,carpaint:13,planks:14,block:15,rib:16,leaf:17,card:18,peg:19,glow:20,stone:21,facade:22,asphalt:23,terrazzo:24,leather:25,skin:26,chrome:27,books:28,sky:29,gold:30,grass:31,mirror:32,polish:33,goods:41,packs:40},ye=null;function be(){if(ye)return ye;let t=new Uint8Array(262144),r=7331,i=()=>(r=r*1664525+1013904223>>>0,r/4294967296),a=(e,t)=>{let n=new Float32Array(e*t);for(let e=0;e<n.length;e++)n[e]=i();let r=new Float32Array(65536),a=new Int32Array(256),o=new Int32Array(256),s=new Float32Array(256);for(let t=0;t<256;t++){let n=t/256*e,r=Math.floor(n),i=n-r;a[t]=r,o[t]=(r+1)%e,s[t]=i*i*(3-2*i)}for(let i=0;i<256;i++){let c=i/256*t,l=Math.floor(c),u=c-l,d=u*u*(3-2*u),f=l*e,p=(l+1)%t*e;for(let e=0;e<256;e++){let t=n[f+a[e]],c=n[f+o[e]],l=n[p+a[e]],u=n[p+o[e]],m=s[e];r[i*256+e]=(t+(c-t)*m)*(1-d)+(l+(u-l)*m)*d}}return r},o=a(4,4),s=a(9,9),l=a(19,19),d=a(41,41),p=a(128,128),m=a(5,40),h=a(9,96),g=a(24,24),_=a(3,128);for(let e=0;e<65536;e++){let n=o[e]*.42+s[e]*.3+l[e]*.18+d[e]*.1,r=m[e]*.55+h[e]*.45;t[e*4]=Math.max(0,Math.min(255,((n-.5)*1.9+.5)*255)),t[e*4+1]=(p[e]*.7+d[e]*.3)*255,t[e*4+2]=Math.max(0,Math.min(255,((r-.5)*1.6+.5)*255)),t[e*4+3]=Math.max(0,Math.min(255,(_[e]*.5+(g[e]>.72?(g[e]-.72)*3.2:0))*255))}let v=new n(t,256,256,c);return v.wrapS=v.wrapT=u,v.magFilter=e,v.minFilter=f,v.generateMipmaps=!0,v.anisotropy=2,v.needsUpdate=!0,ye=v,v}function xe(t){let r=.5,i=t.x0-r,a=t.z0-r,o=t.x1-t.x0+r*2,s=t.z1-t.z0+r*2,l=(t.floors||[0]).slice(0,10),u=l.length,d=Math.max(t.cell||.12,o/(t.max||512),s/(t.max||512)),f=Math.max(8,Math.ceil(o/d)),p=Math.max(8,Math.ceil(s/d)),m=f*p,h=new Float32Array(m*u),g=new Float32Array(m*u).fill(1),_=new Float32Array(m*u),v=new Float32Array(m*u),y=o/f,b=s/p,x=e=>Math.max(0,Math.min(u-1,e|0)),S=(e,t,n,r,o,s)=>{let c=Math.max(0,Math.floor((e-i)/y)),l=Math.min(f-1,Math.ceil((n-i)/y)),u=Math.max(0,Math.floor((t-a)/b)),d=Math.min(p-1,Math.ceil((r-a)/b)),h=x(o)*m;for(let e=u;e<=d;e++){let t=a+(e+.5)*b;for(let n=c;n<=l;n++)s(i+(n+.5)*y,t,h+e*f+n)}},C={lamp(e,t,{w:n=.3,d:r=.3,h:i=2.8,I:a=1,r:o=6,f:s=0,room:c=null,shape:l=!0}={}){let u=Math.max(1.3,Math.min(4.2,i)),f=n/2,p=r/2;if(S(e-f-o,t-p-o,e+f+o,t+p+o,s,(n,r,i)=>{let s=Math.max(Math.abs(n-e)-f,0),l=Math.max(Math.abs(r-t)-p,0),d=s*s+l*l;if(d>o*o)return;let m=u*u/(u*u+d),g=1-d/(o*o),_=a*m*Math.sqrt(m)*g;if(c){let e=Math.max(c[0]-n,n-c[2],0),t=Math.max(c[1]-r,r-c[3],0),i=Math.hypot(e,t);i>.02&&(_*=.35*Math.exp(-i*.9))}h[i]+=_}),l){let n=Math.max(.12,d*.8);S(e-f-n*2,t-p-n*2,e+f+n*2,t+p+n*2,s,(r,i,o)=>{let s=Math.max(Math.abs(r-e)-f,0),c=Math.max(Math.abs(i-t)-p,0),l=1-Math.hypot(s,c)/(n*2);l>0&&(v[o]=Math.max(v[o],l*l*Math.min(1,.35+a*.6)))})}return C},box(e,t,n,r,{yaw:i=0,k:a=.8,soft:o=.32,f:s=0}={}){let c=Math.cos(i),l=Math.sin(i),u=Math.hypot(n,r)+o;return S(e-u,t-u,e+u,t+u,s,(i,s,u)=>{let d=i-e,f=s-t,p=Math.abs(d*c-f*l)-n,m=Math.abs(d*l+f*c)-r,h=Math.hypot(Math.max(p,0),Math.max(m,0));if(h>=o)return;let _=1-h/o;g[u]*=1-a*_*_}),C},wall(e,t,n,r,{k:i=.42,soft:a=.75,f:o=0}={}){let s=n-e,c=r-t,l=s*s+c*c||1e-6;return S(Math.min(e,n)-a,Math.min(t,r)-a,Math.max(e,n)+a,Math.max(t,r)+a,o,(n,r,o)=>{let u=((n-e)*s+(r-t)*c)/l;u=u<0?0:u>1?1:u;let d=Math.hypot(n-e-s*u,r-t-c*u);if(d<a){let e=1-d/a;g[o]*=1-i*e*e}}),C},day(e,t,n,r,i,a,{depth:o=4,I:s=.8,sun:c=.8,len:l=2.4,sill:u=0,skew:f=.35,f:p=0}={}){let m=Math.hypot(n-e,r-t)||.001,h=(n-e)/m,g=(r-t)/m,v=o*2.2;return S(Math.min(e,n)-v,Math.min(t,r)-v,Math.max(e,n)+v,Math.max(t,r)+v,p,(n,r,p)=>{let y=n-e,b=r-t,x=y*i+b*a,S=y*h+b*g;if(x<-.12||x>v)return;let C=Math.max(x,0),w=.15+C*.55,T=Math.max(-S,S-m,0),E=s*Math.exp(-C/o)*Math.max(0,1-T/(w+.4)),D=0;if(c>0){let e=S-f*C,t=Math.max(d,.06),n=Math.min((e-.06)/t,(m-.06-e)/t,(C-u+.05)/t,(u+l-C)/(t*1.5));n>0&&(D=c*Math.min(1,n))}_[p]+=E+D}),C},size:{W:f,H:p,nf:u,cell:d},build(){let t=new Uint8Array(m*u*4);for(let e=0;e<m*u;e++)t[e*4]=Math.min(255,h[e]*127),t[e*4+1]=Math.round((1-g[e])*255),t[e*4+2]=Math.min(255,_[e]*127),t[e*4+3]=Math.min(255,v[e]*255);let r=new n(t,f,p*u,c);return r.magFilter=r.minFilter=e,r.generateMipmaps=!1,r.needsUpdate=!0,{tex:r,x0:i,z0:a,SX:o,SZ:s,nf:u,floors:l,sample(e,n,r=0){let o=Math.max(0,Math.min(f-1,Math.floor((e-i)/y))),s=Math.max(0,Math.min(p-1,Math.floor((n-a)/b))),c=(x(r)*m+s*f+o)*4;return{lamp:t[c]/127,ao:t[c+1]/255,day:t[c+2]/127}},dispose(){r.dispose()}}}};return C}var Z=null,Se=()=>(Z||(Z=new n(new Uint8Array([110,0,0,0]),1,1,c),Z.needsUpdate=!0),Z);function Ce(){return{uBk:{value:Se()},uDt:{value:be()},uBkR:{value:new i(0,0,1,1)},uBkF:{value:new i(1,3,0,0)},uBkY:{value:new Float32Array(10)},uInv:{value:new s},uDay:{value:1},uTime:{value:0},uYard:{value:new t(65,0,0)},uAmb:{value:new l(.55,.555,.57)},uAmbG:{value:new l(.34,.315,.285)},uLampC:{value:new l(1,.86,.66)},uDayC:{value:new l(.95,.97,1)},uSkyC:{value:new l(.62,.83,.94)},uGain:{value:1}}}function we(e,t,{ceil:n=3}={}){m(e.uBk,t.tex,Se()),e.uBkR.value.set(t.x0,t.z0,1/t.SX,1/t.SZ),e.uBkF.value.set(t.nf,n,0,0);for(let n=0;n<10;n++)e.uBkY.value[n]=n<t.nf?t.floors[n]:1e6}var Te=`
attribute vec4 aPar;
attribute vec2 aFac;
uniform mat4 uInv;
uniform float uBkY[10];
varying vec4 vPar;
varying vec2 vFac;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vEye;
varying vec3 vOccW;
varying vec2 vFl;
varying vec2 vSc;
`,Ee=`
vPar = aPar; vFac = aFac;
vec4 sWp = modelMatrix * vec4(transformed, 1.0);
vOccW = sWp.xyz;
vLoc = (uInv * sWp).xyz;
vNl = mat3(uInv) * (mat3(modelMatrix) * normal);
vEye = (uInv * vec4(cameraPosition, 1.0)).xyz;
float vk = floor(aPar.x + 0.5);
vSc = vk == 4.0 || vk == 14.0 ? vec2(0.5, 1.7) : vk == 5.0 || vk == 27.0 || vk == 30.0 ? vec2(0.4, 2.0) : vk == 8.0 || vk == 9.0 || vk == 25.0 || vk == 10.0 ? vec2(1.7) : vk == 24.0 ? vec2(1.1) : vec2(0.3);
vFl = vec2(0.0, uBkY[0]);
for (int i = 1; i < 10; i++) { if (vLoc.y > uBkY[i] - 0.35) vFl = vec2(float(i), uBkY[i]); }
`,De=`
uniform sampler2D uBk;
uniform sampler2D uDt;
uniform vec4 uBkR;
uniform vec4 uBkF;
uniform float uDay;
uniform vec3 uYard;
uniform float uTime;
uniform float uGain;
uniform vec3 uAmb;
uniform vec3 uAmbG;
uniform vec3 uLampC;
uniform vec3 uDayC;
uniform vec3 uSkyC;
uniform vec3 uOccWA;
uniform vec3 uOccWB;
uniform float uOccWR;
varying vec4 vPar;
varying vec2 vFac;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vEye;
varying vec3 vOccW;
varying vec2 vFl;
varying vec2 vSc;
float sh1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec4 bk(vec2 q) { vec2 t = clamp((q - uBkR.xy) * uBkR.zw, 0.004, 0.996); return textureLod(uBk, vec2(t.x, (t.y + floor(vFl.x + 0.5)) / uBkF.x), 0.0); }
// קו בין אריחים: 1 על הקו. fw — רוחב פיקסל (מטרים)
float seam(vec2 uv, vec2 s, float w, float fw) { vec2 f = fract(uv / s) * s; vec2 d = min(f, s - f); float m = min(d.x, d.y); float ww = max(w, fw); return (1.0 - smoothstep(ww * 0.4, ww, m)) * min(1.0, w / ww * 1.4); }
`,Oe=`
float k = floor(vPar.x + 0.5);
vec3 base = diffuseColor.rgb;
vec3 N = normalize(vNl);
vec2 uv = abs(N.y) > 0.6 ? vLoc.xz : vec2(dot(vLoc.xz, normalize(vec2(-N.z, N.x) + 1e-5)), vLoc.y);
if (vPar.w > 0.5) uv = uv.yx;
float px = length(fwidth(uv)) + 1e-5;
float y = vLoc.y - vFl.y;
vec4 ta = texture2D(uDt, uv * vSc); // דגימה אחת לכל פיקסל: ענן, גרגר, סיבים, הברשה — בקנה המידה של החומר
float gl = 0.0;     // ברק (השתקפות)
float mt = 0.0;     // מתכת: ההשתקפות בצבע החומר
vec3 emis = vec3(0.0);
if (k < 0.5) { base *= 0.97 + 0.06 * ta.r; gl = 0.10; }
else if (k < 1.5) { // בטון: כתמים, גרגר, תפרים כל 4 מ'
  base *= 0.72 + 0.5 * ta.r; base *= 0.9 + 0.2 * ta.g; base *= 1.0 - 0.18 * smoothstep(0.55, 0.85, ta.a);
  base *= 1.0 - 0.4 * seam(uv, vec2(4.0), 0.012, px); gl = 0.10 * (0.4 + ta.r);
} else if (k < 2.5) { // אפוקסי מבריק: עננים עדינים, סימני צמיגים
  base *= 0.88 + 0.2 * ta.r; base *= 0.97 + 0.06 * ta.g; float w = smoothstep(0.5, 0.9, ta.b) * ta.r; base *= 1.0 - 0.25 * w; gl = 0.55 - 0.3 * w;
} else if (k < 3.5) { // טיח: גלי יד עדינים, לכלוך למטה
  base *= 0.93 + 0.1 * ta.r + 0.05 * (ta.g - 0.5); base *= 1.0 - 0.16 * exp(-y * 3.2) * (0.4 + ta.r); gl = 0.0;
} else if (k < 4.5) { // עץ (רהיטים)
  float fb = ta.b; base *= 0.7 + 0.5 * fb; base *= 0.94 + 0.12 * ta.b; gl = 0.22;
} else if (k < 5.5) { base *= 0.86 + 0.24 * ta.a; gl = 0.5; mt = 0.75; }
else if (k < 6.5) { // אריחים 30 ס"מ
  base *= 0.93 + 0.12 * sh1(floor(uv / 0.3)); base *= 0.96 + 0.08 * ta.r; base = mix(base, base * 0.62 + 0.04, seam(uv, vec2(0.3), 0.006, px)); gl = 0.42;
} else if (k < 7.5) { // לבנים
  vec2 q = uv; float r = floor(q.y / 0.075); q.x += mod(r, 2.0) * 0.12; base *= 0.72 + 0.45 * sh1(vec2(floor(q.x / 0.24), r)); base *= 0.85 + 0.3 * ta.g; base = mix(base, vec3(0.42, 0.4, 0.37), 0.8 * seam(q, vec2(0.24, 0.075), 0.01, px));
} else if (k < 8.5) { base *= 0.86 + 0.2 * ta.r + 0.14 * (ta.g - 0.5); }
else if (k < 9.5) { base *= 0.78 + 0.3 * ta.r + 0.35 * (ta.g - 0.5); }
else if (k < 10.5) { base *= 0.8 + 0.4 * ta.g; gl = 0.07; }
else if (k < 11.5) { gl = 0.8; }
else if (k < 12.5) { float v = ta.r + 0.35 * (ta.r - 0.5); base *= 0.94 + 0.1 * ta.r; base *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.035, abs(v - 0.52))) - 0.14 * (1.0 - smoothstep(0.0, 0.02, abs(v - 0.36))); base *= 1.0 - 0.25 * seam(uv, vec2(1.2), 0.005, px); gl = 0.6; }
else if (k < 13.5) { gl = 0.7; }
else if (k < 14.5) { // פרקט: לוחות 16 ס"מ
  float r = floor(uv.y / 0.16), s = sh1(vec2(r, 1.7)) * 1.5, c = floor((uv.x + s) / 1.5); base *= 0.78 + 0.34 * sh1(vec2(c, r)); base *= 0.74 + 0.5 * ta.b; base *= 1.0 - 0.5 * seam(vec2(uv.x + s, uv.y), vec2(1.5, 0.16), 0.004, px); gl = 0.34;
} else if (k < 15.5) { // בלוקים צבועים
  vec2 q = uv; float r = floor(q.y / 0.2); q.x += mod(r, 2.0) * 0.2; base *= 0.95 + 0.08 * sh1(vec2(floor(q.x / 0.4), r)) + 0.08 * (ta.g - 0.5); base *= 1.0 - 0.22 * seam(q, vec2(0.4, 0.2), 0.012, px); base *= 0.92 + 0.12 * ta.r; base *= 1.0 - 0.2 * exp(-y * 3.0) * (0.4 + ta.r); gl = 0.05;
} else if (k < 16.5) { float f = fract(uv.y / 0.1); float s = px > 0.05 ? 0.0 : 1.0 - smoothstep(0.02, 0.05, px); base *= mix(0.85, 0.62 + 0.5 * smoothstep(0.0, 0.35, f) * (1.0 - smoothstep(0.75, 1.0, f)), s); base *= 0.92 + 0.14 * ta.r; gl = 0.25; mt = 0.4; }
else if (k < 17.5) { base *= 0.55 + 0.8 * ta.g; }
else if (k < 18.5) { base *= 0.9 + 0.16 * ta.b; base = mix(base, base * 1.22, (1.0 - smoothstep(0.02, 0.028, abs(vFac.x - vPar.y * 0.5))) * step(0.12, vPar.y) * 0.8); }
else if (k < 19.5) { vec2 h = fract(uv / 0.05) - 0.5; float s = 1.0 - smoothstep(0.012, 0.03, px); base *= 1.0 - 0.5 * s * (1.0 - smoothstep(0.14, 0.2, length(h))); base *= 0.92 + 0.14 * ta.r; }
else if (k < 20.5) { emis = base; }
else if (k < 21.5) { // אבן ירושלמית
  float r = floor(uv.y / 0.3), len = 0.45 + 0.3 * sh1(vec2(r, 3.1)), s = sh1(vec2(r, 9.7)) * len; base *= 0.84 + 0.26 * sh1(vec2(floor((uv.x + s) / len), r)); base *= 0.8 + 0.3 * ta.r + 0.14 * ta.g; base *= 1.0 - 0.35 * seam(vec2(uv.x + s, uv.y), vec2(len, 0.3), 0.012, px);
} else if (k < 22.5) { // חזית ממול (מבעד לדלת): חלונות
  vec2 q = uv / vec2(2.6, 3.0), w = fract(q); float win = step(0.28, w.x) * step(w.x, 0.72) * step(0.3, w.y) * step(w.y, 0.78); base *= 0.85 + 0.25 * ta.r; base *= mix(0.12, 1.0, uDay); base = mix(base, vec3(0.13, 0.19, 0.24) * uDay, win); emis = vec3(1.0, 0.75, 0.42) * win * (1.0 - uDay) * step(0.5, sh1(floor(q))) * 0.8 + base * 0.75;
} else if (k < 23.5) { base *= 0.8 + 0.3 * ta.r + 0.25 * (ta.g - 0.5); vec2 yd = vec2(mod(vLoc.x + uYard.x * 0.5, uYard.x) - uYard.x * 0.5, (vLoc.z - uYard.y) * 0.62); vec3 yl = vec3(1.0, 0.8, 0.54) * uYard.z * (1.0 - uDay) / (1.0 + dot(yd, yd) * 0.0045); emis = base * 0.7 * (vec3(mix(0.12, 1.0, uDay)) + yl); base *= mix(0.12, 1.0, uDay); }
else if (k < 24.5) { // טרצו
  float c = ta.g; base *= 0.93 + 0.1 * ta.r; base *= 1.0 - 0.3 * smoothstep(0.62, 0.7, c); base *= 1.0 + 0.14 * smoothstep(0.38, 0.3, c); base *= 1.0 - 0.3 * seam(uv, vec2(1.2), 0.006, px); gl = 0.55;
} else if (k < 25.5) { base *= 0.82 + 0.3 * ta.g; gl = 0.24; }
else if (k < 26.5) { gl = 0.05; }
else if (k < 27.5) { gl = 0.95; mt = 1.0; }
else if (k < 28.5) { // גבי ספרים: רוחב וגוון לכל ספר, פס זהב
  float c = floor(uv.x / 0.045), h = sh1(vec2(c, floor(vLoc.y * 2.0))); base *= 0.55 + 0.9 * h; base = mix(base, base * vec3(1.25, 0.75, 0.6), step(0.7, h)); float f = fract(uv.x / 0.045); base *= 0.55 + 0.6 * sin(f * 3.1416); float b = vPar.z > 0.05 ? vFac.y / vPar.z : 0.5; base = mix(base, vec3(0.62, 0.45, 0.16), (step(0.72, b) * step(b, 0.78) + step(0.2, b) * step(b, 0.24)) * 0.75); gl = 0.12;
} else if (k < 29.5) { emis = mix(vec3(0.02, 0.035, 0.07), uSkyC * (0.75 + 0.35 * clamp(1.0 - vLoc.y / 40.0, 0.0, 1.0)), uDay); }
else if (k < 30.5) { gl = 0.8; mt = 1.0; base *= 0.9 + 0.2 * ta.a; }
else if (k < 31.5) { base *= 0.6 + 0.6 * ta.r + 0.3 * ta.g; base *= mix(0.12, 1.0, uDay); emis = base * 0.6; }
else if (k > 32.5 && k < 33.5) { // אבן מלוטשת: לוחות בחצי הזזה, גוון קל לכל לוח
  float r = floor(uv.y / 0.6), u = uv.x + mod(r, 2.0) * 0.6; base *= 0.95 + 0.09 * sh1(vec2(floor(u / 1.2), r)); base *= 0.95 + 0.1 * ta.r; base *= 1.0 - 0.2 * seam(vec2(u, uv.y), vec2(1.2, 0.6), 0.005, px);
} else if (k > 39.5 && k < 40.5) { // מדף מוצרים: גוון, תווית וגובה לכל אריזה; ביניהן — צל המדף
  float w = max(vPar.w, 0.05), c = floor(uv.x / w), r = floor(vLoc.y * 3.0), h = sh1(vec2(c, r)), h2 = sh1(vec2(floor(c / 3.0), r + 7.0)), f = fract(uv.x / w), v = vPar.z > 0.05 && abs(N.y) < 0.6 ? vFac.y / vPar.z : 0.5, near = 1.0 - smoothstep(0.35, 0.9, px / w);
  base = mix(base, base.brg, step(0.62, h2)); base = mix(base, vec3(0.62, 0.58, 0.5), step(0.82, h2)); base *= 0.75 + 0.5 * h;
  float lab = step(0.16, f) * step(f, 0.84) * step(0.3, v) * step(v, 0.62); base = mix(base, mix(vec3(0.7, 0.67, 0.6), base.gbr * 0.6, step(0.5, h)), lab * 0.75 * near);
  base *= mix(0.85, 0.55 + 0.6 * sin(f * 3.1416), near); base *= mix(1.0, 0.12, max(step(0.78 + 0.24 * h, v), 1.0 - step(0.05, f)) * near); gl = 0.2;
}
else if (k > 40.5) { // מוצרים: לכל תא על המדף צללית, צבע ותווית; סביבם — גב המדף
  float ty = floor(vPar.w + 0.001), w = max(vPar.w - ty, 0.05); vec2 ug = uv.yx; float c = floor(ug.x / w), r = floor(vLoc.y * 3.0), f = fract(ug.x / w) - 0.5, hh = max(vPar.z, 0.06), v = abs(N.y) < 0.6 ? vFac.y / hh : 0.4, h = sh1(vec2(c, r)), h2 = sh1(vec2(c * 1.7 + 3.0, r + 7.0));
  float aa = clamp(px / w, 0.02, 0.5), a = abs(f), y1 = v * hh / w, hw = 0.4, top = 0.55 + 0.35 * h, lab = 0.0, cap = 0.0; vec3 g0 = base;
  g0 = mix(g0, g0.brg, step(0.6, h2)); g0 = mix(g0, g0.gbr, step(0.8, h)); g0 = mix(g0, vec3(0.55, 0.5, 0.4), step(0.86, h2)) * (0.8 + 0.5 * h);
  if (ty < 1.5) { hw = v < top * 0.62 ? 0.36 : v < top * 0.7 ? 0.36 - (v - top * 0.62) / (top * 0.08) * 0.22 : 0.13; cap = step(top * 0.86, v); lab = step(0.12, v) * step(v, top * 0.42); }
  else if (ty < 2.5) { top = 0.92; if (h2 < 0.36) { vec2 b = vec2(f, y1 - 0.34); hw = 0.0; float d = min(length(b) - 0.32, min(length(vec2(a - 0.0, y1 - 0.82)) - 0.22, length(vec2(a - 0.2, y1 - 1.0)) - 0.09)); hw = d < 0.0 ? 1.0 : 0.0; g0 = vec3(0.36, 0.2, 0.09) * (0.8 + 0.5 * h); lab = 1.0 - smoothstep(0.12, 0.17, length(vec2(f, y1 - 0.32))); } else if (h2 < 0.6) { hw = length(vec2(f, y1 - 0.42)) < 0.42 ? 1.0 : 0.0; lab = step(abs(y1 - 0.42 + f * 0.5), 0.1); } else { top = 0.85; hw = 0.45; lab = step(a, 0.3) * step(0.22, v) * step(v, 0.66); } }
  else if (ty < 3.5) { hw = 0.45; top = 0.7 + 0.25 * h; lab = step(a, 0.26) * step(0.3, v) * step(v, 0.58); cap = step(v, 0.12); }
  else if (ty < 4.5) { if (h2 < 0.55) { hw = 0.44; top = 0.5 + 0.4 * h; lab = step(0.34 * top, v) * step(v, 0.66 * top); } else { hw = v < top * 0.7 ? 0.32 : 0.2; cap = step(top * 0.72, v); lab = step(0.14, v) * step(v, top * 0.5); } }
  else if (ty < 5.5) { if (h2 < 0.4) { top = 0.42; hw = a > 0.3 && f > 0.0 ? (abs(v - 0.22) < 0.11 ? 0.42 : 0.3) : 0.3; lab = step(abs(v - 0.2), 0.05); } else if (h2 < 0.7) { top = 0.86; float q = v / top; hw = 0.16 + 0.2 * sin(q * 4.2 + 0.4); } else { hw = length(vec2(f, y1 - 0.55)) < 0.33 ? 1.0 : (y1 < 0.24 ? 0.24 : 0.0); g0 = mix(g0, vec3(0.2, 0.42, 0.6), step(0.24, y1)); lab = step(0.24, y1) * step(0.55, sh1(floor(vec2(f, y1) * 9.0) + c)) * 0.6; } }
  else { top = 0.4 + 0.2 * h; hw = 0.46 * sqrt(max(0.0, 1.0 - pow(v / top, 2.0))); g0 = vec3(0.52, 0.27, 0.1) * (0.75 + 0.5 * h2); lab = step(0.5, fract(f * 7.0 + v * 3.0)) * 0.25; }
  float ins = (1.0 - smoothstep(hw - aa * 0.4, hw + aa * 0.4, a)) * step(v, top), rd = 0.55 + 0.55 * sqrt(max(0.0, 1.0 - pow(min(a / max(hw, 0.05), 1.0), 2.0)));
  g0 = mix(g0, vec3(0.72, 0.68, 0.58), clamp(lab, 0.0, 1.0) * 0.85); g0 = mix(g0, vec3(0.5, 0.36, 0.12), cap); vec3 bk0 = vec3(0.2, 0.15, 0.1) * (0.45 + 0.7 * v);
  float near = 1.0 - smoothstep(0.28, 0.6, px / w); base = mix(mix(bk0, g0, 0.55), mix(bk0, g0 * rd, ins), near); if (N.y > 0.6) base = bk0; gl = 0.12;
}
else { gl = 1.0; mt = 1.0; }

// ---- הצללה ----
float ao = 1.0;
vec2 q = vLoc.xz + N.xz * 0.2;
vec4 b = bk(q);
float up = N.y;
ao *= 1.0 - b.g * (up > 0.5 ? exp(-max(y, 0.0) * 4.2) : up < -0.5 ? 0.25 : exp(-max(y, 0.0) * 1.7) * 0.85);
float ed = 0.0;
if (vPar.y < -0.01) { // משטח של חדר: פינות
  vec2 d = min(vFac, -vPar.yz - vFac);
  ao *= 1.0 - 0.34 * exp(-max(d.x, 0.0) * 2.4); ao *= 1.0 - 0.34 * exp(-max(d.y, 0.0) * 2.6);
} else if (vPar.y > 0.01) { // פאה של חפץ: שפה מעוגלת
  vec2 d = min(vFac, vPar.yz - vFac); float w = clamp(min(vPar.y, vPar.z) * 0.09, 0.004, 0.022), ww = max(w, px * 0.9);
  ed = (1.0 - smoothstep(ww * 0.45, ww, min(d.x, d.y))) * min(1.0, w / ww * 1.5);
  if (up < 0.5) ao *= 1.0 - 0.14 * exp(-max(vFac.y, 0.0) * 5.0);
}
if (up < -0.5) ao *= 0.9;
// אור: כללי (מלמעלה/מהרצפה), מנורות, יום
float hc = clamp(y / uBkF.y, 0.0, 1.2);
float lampK = up > 0.5 ? 1.0 : up < -0.5 ? 0.32 : 0.62 + 0.5 * smoothstep(0.1, 0.7, hc) * (1.0 - smoothstep(0.85, 1.1, hc));
float dayK = up > 0.5 ? exp(-max(y, 0.0) * 0.35) : up < -0.5 ? 0.35 : 0.75 * exp(-max(y, 0.0) * 0.22);
float key = 0.86 + 0.14 * dot(N, vec3(0.45, 0.55, -0.7));
vec3 E = mix(uAmbG, uAmb, 0.5 + 0.5 * up) * (0.72 + 0.28 * uDay) * key;
E += uLampC * b.r * 2.5 * lampK * key;
E += uDayC * b.b * 3.6 * dayK * uDay;
vec3 c = base * E * ao;
c *= 1.0 + 0.5 * ed * (0.35 + max(up, 0.0));
c += ed * 0.02 * E;
// ---- השתקפות: התקרה והמנורות (קרן מוחזרת → נקודה על התקרה → צורת המנורות במפה) ----
if (k > 32.5 && k < 33.5) { // רצפה מלוטשת: הקרן המוחזרת עד התקרה, או עד קיר החלונות
  vec3 V = normalize(vEye - vLoc), R = reflect(-V, N);
  float fr = 1.0 - clamp(dot(N, V), 0.0, 1.0); fr *= fr; fr *= fr;
  float tc = (uBkF.y - y) / max(R.y, 0.02);
  vec4 hb = bk(vLoc.xz + R.xz * tc);
  float lr = hb.a * (1.0 - smoothstep(18.0, 60.0, tc));
  vec3 env = uAmb * (0.5 + 0.9 * hb.r) * (0.75 + 0.35 * uDay);
  if (uBkF.z > 0.0) {
    float so = step(0.0, R.z), tw = (so * uBkF.z - vLoc.z) / (abs(R.z) > 1e-4 ? R.z : 1e-4);
    if (tw > 0.0 && tw < tc) { // שורת החלונות: מוטות כל 3 מ' ושתי קורות רוחב; הקצוות מתרככים עם המרחק
      vec2 h = vec2(vLoc.x + R.x * tw, y + R.y * tw); float air = step(24.5, vLoc.z), sf = 0.08 + tw * 0.014;
      float on = mix(1.0 - air, max(air, step(abs(vLoc.x + R.x * tw * 0.4), 20.0)), so);
      float mb = 1.5 - abs(fract((h.x + mix(150.0, 207.5, so)) / 3.0) - 0.5) * 3.0, hb2 = min(abs(h.y - mix(4.2, 5.2, so)), abs(h.y - mix(8.2, 10.4, so)));
      float bar = 1.0 - smoothstep(0.06, 0.06 + sf, min(mb, hb2)); lr = 0.0;
      on *= 1.0 - smoothstep(-0.4, 0.4, h.y - mix(12.0, 15.4, so));
      env = mix(uAmbG * vec3(0.95, 0.85, 0.7), mix(mix(vec3(0.04, 0.06, 0.1), uSkyC * 1.1, uDay), uAmbG * 0.45, bar * 0.8), on);
    }
  }
  c = mix(c, env, clamp(0.05 + 0.62 * fr, 0.0, 1.0) * (0.55 + 0.45 * ao));
  c += uLampC * lr * (0.07 + 0.5 * fr);
} else if (gl > 0.16) {
  vec3 V = normalize(vEye - vLoc);
  vec3 R = reflect(-V, N);
  float fr = 1.0 - clamp(dot(N, V), 0.0, 1.0); fr *= fr; fr *= fr;
  float F = mt > 0.0 ? mix(0.5, 1.0, fr) : 0.05 + 0.75 * fr;
  vec3 env; float lr = 0.0;
  if (R.y > 0.02) {
    float th = (uBkF.y - y) / R.y; vec2 hit = vLoc.xz + R.xz * min(th, 14.0);
    vec4 hb = bk(hit);
    lr = hb.a * (1.0 - smoothstep(9.0, 14.0, th)); // מעבר ל-14 מ' הפגיעה מקורבת — בלי השתקפות מנורות (אחרת פסים מעוקלים)
    env = uAmb * (0.55 + 0.5 * hb.r * 2.0) * (0.8 + 0.4 * uDay) + uDayC * hb.b * 0.4 * uDay;
    env = mix(uAmb * 0.75, env, smoothstep(0.02, 0.3, R.y));
  } else env = uAmbG * 0.8;
  vec3 tint = mix(vec3(1.0), base * 1.7 + 0.04, mt);
  c = mix(c, env * tint, clamp(F * gl, 0.0, 1.0) * (0.6 + 0.4 * ao));
  c += uLampC * tint * lr * gl * (mt > 0.0 ? 0.9 : 0.22 + 1.1 * fr);
}
if (k > 19.5 && k < 20.5) c = emis * 1.15; else if (k > 28.5 && k < 29.5) c = emis; else c += emis;
diffuseColor.rgb = c * uGain;
`;function ke(e,{side:t=0}={}){let n=new r({vertexColors:!0,side:t});return n.fog=!1,n.onBeforeCompile=t=>{Object.assign(t.uniforms,e,_),t.vertexShader=Te+t.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
`+Ee),t.fragmentShader=De+t.fragmentShader.replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
`+y(`vOccW`,`uOccWA`,`uOccWB`,`uOccWR`)).replace(`#include <color_fragment>`,`#include <color_fragment>
`+Oe)},n.customProgramCacheKey=()=>`tc3d-surf-1`+S,n}function Ae(e,t,n,r,i,a,o,s,c,l){let u=Math.cos(c||0),d=Math.sin(c||0),f=e.p,p=e.n,m=e.f,h=e.q;for(let c=t;c<e.count;c++){let e=f[c*3]-n,t=f[c*3+2]-i,g=e*u-t*d+a/2,_=e*d+t*u+o/2,v=f[c*3+1]-r,y=p[c*3],b=p[c*3+1],x=p[c*3+2],S,C,w=v,T=s;Math.abs(b)>.6?(S=g,C=a,w=_,T=o):Math.abs(y*u-x*d)>.7?(S=_,C=o):(S=g,C=a),m[c*2]=S,m[c*2+1]=w,h[c*4]=l,h[c*4+1]=Math.max(.011,C),h[c*4+2]=Math.max(.011,T),h[c*4+3]=Math.abs(b)>.6?+(Math.abs(u)>.7?o>a:a>o):+(s>C)}}function je(e,t,n){for(let r=t;r<e.count;r++)e.q[r*4]=n,e.q[r*4+1]=0,e.q[r*4+2]=0,e.q[r*4+3]=0}function Me(e,t){let n=e.p,r=t*3,i=n[r],a=n[r+1],o=n[r+2],s=n[r+3],c=n[r+4],l=n[r+5],u=n[r+6],d=n[r+7],f=n[r+8],p=(s-i)**2+(c-a)**2+(l-o)**2,m=(u-s)**2+(d-c)**2+(f-l)**2,h=(i-u)**2+(a-d)**2+(o-f)**2;return p>m?p>h?p:h:m>h?m:h}function Ne(e,t=2.6){let n=Pe(e,t),r;do r=n.next();while(!r.done);return r.value}function*Pe(e,t=2.6){let n=e.count,r=t*t,i=new Uint8Array(n/3),a=0;for(let t=0,o=0;t<n;t+=3,o++)Me(e,t)>r&&(i[o]=1,a++);yield;let o=n-a*3,s=(e,t)=>{let r=new Float32Array(n*t),a=t*3,s=0,c=o*t;for(let t=0,o=0;t<n/3;t++)if(i[t])for(let t=0;t<a;t++)r[c++]=e[o++];else for(let t=0;t<a;t++)r[s++]=e[o++];return r};for(let[t,n]of[[`p`,3],[`n`,3],[`c`,3],[`f`,2],[`q`,4]])e[t]=s(e[t],n),yield;return e.cap=n,yield*e.buildSteps()}function Fe(e,{layer:n=0,y:i=.02}={}){let a=e.filter(e=>!e.exit&&e.mark!==!1);if(!a.length)return null;let c=new d(.3,.36,28);c.rotateX(-Math.PI/2);let u=new r({color:16762442,transparent:!0,opacity:.4,depthWrite:!1,toneMapped:!1,fog:!1}),f=new o(c,u,a.length);f.name=`interior-action-marks`,f.renderOrder=2,f.frustumCulled=!1,f.castShadow=!1,f.userData.shadow=!1,f.userData.tcShadowSet=!0;let m=new s,h=new t,g=new p,_=new t,v=new l;n&&f.layers.set(n);let y=-2,b=e=>{e!==y&&(y=e,a.forEach((t,n)=>{let r=n===e;f.setColorAt(n,v.setRGB(r?1.5:.8,r?1.15:.62,r?.45:.26))}),f.instanceColor.needsUpdate=!0)};return a.forEach((e,t)=>{_.set(e.x,(Number.isFinite(e.y)?e.y:0)+i,e.z),h.setScalar(1),f.setMatrixAt(t,m.compose(_,g,h))}),u.color.set(16777215),b(-1),{mesh:f,update(e,t){u.opacity=.34+.16*Math.sin(e*2.2),b(t?a.indexOf(t):-1)},dispose(){c.dispose(),u.dispose(),f.dispose()}}}var Q=null,Ie=0,$=null;function Le(e,t){if(!e)return;!(Q&&Q.parent&&Q.material&&Q.material.name===`yosef-onepass`)&&++Ie%6==1&&(Q=null,e.traverse(e=>{!Q&&e.isMesh&&e.material&&e.material.name===`yosef-onepass`&&(Q=e)}));let n=Q&&Q.parent?Q.material:null,r=n&&n.userData.fill;r&&($&&$.m===n||($={m:n,fill:r.value,env:n.envMapIntensity}),r.value=$.fill+.3*t,n.envMapIntensity=$.env*(1-.75*t))}function Re(){$&&=($.m.userData.fill.value=$.fill,$.m.envMapIntensity=$.env,null)}export{S as C,y as D,A as E,C as O,_e as S,_ as T,se as _,Fe as a,W as b,Ce as c,Ae as d,je as f,H as g,ce as h,Pe as i,x as k,Re as l,le as m,we as n,xe as o,L as p,Ne as r,ke as s,ve as t,Le as u,V as v,g as w,ge as x,oe as y};