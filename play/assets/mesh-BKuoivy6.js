import{t as e}from"./rolldown-runtime-DK3Fl9T5.js";import{Fo as t,Ls as n,Un as r,V as i,Wn as a,Xn as o,Zt as s,fn as c,oi as l}from"./three-0mocSjL5.js";function u(e,t,n){let i=n*4,a=new Float32Array(t.length*i),c=new r(a,4);c.setUsage(s),t.forEach((t,n)=>{let r=new o(c,4,n*i);Object.defineProperty(r,"array",{value:a.subarray(n*i,(n+1)*i)}),e.setAttribute(t,r)})}var d=e({F:()=>m,HELMET:()=>h,P:()=>f,PED_ATTRS:()=>U,POSE:()=>_,STYLE:()=>g,makePedMaterial:()=>H,makePedMeshes:()=>q,pedBody:()=>W,putPed:()=>K}),f={TORSO:0,HEAD:1,LEGL:2,LEGR:3,FOOTL:4,FOOTR:5,ARL:6,ARR:7,CART:8,UMB:9,SKIRT:10,HAT:11,HELD:12,CANE:13,PHONE:14,SHADOW:15,BIKE:16},p={SKIN:0,TOP:1,PANTS:2,SHOE:3,HEAD:4,ACC:5,SHADOW:6,METAL:7,COLLAR:8,BLACK:9,SLEEVE:10,SKIRT:11,HAT:12,HAIR:13,PACK:14,PELV:15,HAND:16,HELD:17,NECK:18,BOOK:19,WOOD:20,FRAME:21,BIKE:22},m={HAT:1,CAP:2,KIPPAH:4,BEARD:8,BAG:16,PACK:32,CART:64,UMB:128,JACKET:256,COAT:512,VEST:1024,SWEATER:2048,BEANIE:4096,GLASSES:8192,PEOT:16384,TZITZIT:32768,PHONE:65536,CANE:131072,BOOK:262144,SHOPBAG:524288,FLATCAP:1048576,LONG:2097152,TUCK:4194304},h=m.HAT|m.CAP,g={PLAIN:0,TIE:1,HIVIS:2,SPORT:3},_={NONE:0,SIT:1,UP:2,CART:3,WAVE:4,TALK:5,CARRY:6,KNEEL:7,ARRANGE:8,BIKE:9,PUSH:10,CALL:11,POINT:12,SITTALK:13,HOLDHAND:14},v=.9,y=.48,b=.085,x=1.385,S=.17,C=1.115,w=1.5,T=e=>Math.max(0,Math.min(1,e)),E=(e,t,n)=>{let r=T((n-e)/(t-e));return r*r*(3-2*r)};function D(e,t,n,r,i,a,o){let s=Math.abs(n),c=1;if(t===p.TOP)c*=1-.42*E(.12,.17,s)*E(1,1.12,r)*(1-E(1.22,1.34,r)),c*=1-.3*E(1.43,1.49,r),c*=1-.12*(1-E(.96,1.08,r));else if(t===p.PELV)c*=.72+.28*E(.8,.94,r);else if(t===p.SKIRT)c*=1-.25*E(.12,.17,s);else if(t===p.PANTS){let e=T(-Math.sign(n)*a);c*=1-.5*e*E(.35,.85,r),c*=1-.28*E(.72,.88,r),c*=1-.15*(1-E(.08,.2,r))}else if(e===f.ARL||e===f.ARR){let e=T(-Math.sign(n)*a);c*=1-.48*e*(1-E(1.24,1.38,r)),t===p.HAND&&(c*=.94)}else t===p.NECK?c*=.62+.1*E(1.5,1.46,r):t===p.HEAD?(c*=.6+.4*E(1.515,1.575,r),o<-.6&&(c*=.8)):t===p.SHOE&&(c*=.75+.25*E(0,.05,r));return c}var O=class{constructor(){this.pos=[],this.nrm=[],this.data=[],this.idx=[]}get n(){return this.pos.length/3}loft(e,t,n,r,{bot:i=null,top:a=null,open:o=!1,ao:s=null}={}){let c=this.n,l=r[0].length,u=[],d=[];for(let e of r)for(let t of e)u.push(t);let f=o?l-1:l;for(let e=0;e+1<r.length;e++)for(let t=0;t<f;t++){let n=(t+1)%l,r=e*l+t,i=e*l+n,a=(e+1)*l+n,o=(e+1)*l+t;d.push([r,i,a],[r,a,o])}if(a){let e=u.length,t=(r.length-1)*l;u.push(a);for(let n=0;n<f;n++)d.push([t+n,t+(n+1)%l,e])}if(i){let e=u.length;u.push(i);for(let t=0;t<f;t++)d.push([(t+1)%l,t,e])}let p=u.map(()=>[0,0,0]);for(let[e,t,n]of d){let r=u[e],i=u[t],a=u[n],o=i[0]-r[0],s=i[1]-r[1],c=i[2]-r[2],l=a[0]-r[0],d=a[1]-r[1],f=a[2]-r[2],m=s*f-c*d,h=c*l-o*f,g=o*d-s*l;for(let r of[e,t,n])p[r][0]+=m,p[r][1]+=h,p[r][2]+=g}u.forEach((r,i)=>{let a=p[i],o=Math.hypot(a[0],a[1],a[2])||1,c=a[0]/o,l=a[1]/o,u=a[2]/o;this.pos.push(r[0],r[1],r[2]),this.nrm.push(c,l,u),this.data.push(e,t,n,s??D(e,t,r[0],r[1],r[2],c,l))});for(let e of d)this.idx.push(c+e[0],c+e[1],c+e[2]);return this}box(e,t,n,r,i,a,o,s,c,{tx:l=1,tz:u=1,faces:d=`fblrtd`,ao:f=1}={}){let p=(r+i)/2,m=(s+c)/2,h=(e,t,n)=>t?[p+(e-p)*l,o,m+(n-m)*u]:[e,a,n],g={f:[h(r,0,c),h(i,0,c),h(i,1,c),h(r,1,c)],b:[h(i,0,s),h(r,0,s),h(r,1,s),h(i,1,s)],r:[h(i,0,c),h(i,0,s),h(i,1,s),h(i,1,c)],l:[h(r,0,s),h(r,0,c),h(r,1,c),h(r,1,s)],t:[h(r,1,c),h(i,1,c),h(i,1,s),h(r,1,s)],d:[h(r,0,s),h(i,0,s),h(i,0,c),h(r,0,c)]};for(let r of d)this.poly(e,t,n,g[r],f)}poly(e,t,n,r,i=1){let[a,o,s]=r,c=this.n,l=o[0]-a[0],u=o[1]-a[1],d=o[2]-a[2],f=s[0]-a[0],p=s[1]-a[1],m=s[2]-a[2],h=u*m-d*p,g=d*f-l*m,_=l*p-u*f,v=Math.hypot(h,g,_)||1;for(let a of r)this.pos.push(a[0],a[1],a[2]),this.nrm.push(h/v,g/v,_/v),this.data.push(e,t,n,i);for(let e=1;e+1<r.length;e++)this.idx.push(c,c+e,c+e+1)}geometry(){let e=new i;return e.setAttribute(`position`,new c(this.pos,3)),e.setAttribute(`normal`,new c(this.nrm,3)),e.setAttribute(`aData`,new c(this.data,4)),e.setIndex(this.idx),e.boundingSphere=new t(new n(0,1,0),2.2),e}};function k(e,t,n,r,i=r,a=0,o=0,s=2,c=0){let l=[];for(let u=0;u<e;u++){let d=(u+c)/e*Math.PI*2,f=Math.sin(d),p=Math.cos(d),m=Math.sign(f)*Math.abs(f)**(2/s),h=Math.sign(p)*Math.abs(p)**(2/s);l.push([a+(Math.abs(m)<1e-6?0:m)*n,t,o+h*(h>0?r:i)])}return l}var A=[[[.078,1.692],[.132,1.694],[.132,1.699],[.087,1.705],[.087,1.703],[.084,1.768],[.066,1.812],[0,1.8]],[[.078,1.698],[.084,1.694],[.085,1.699],[.086,1.701],[.086,1.699],[.081,1.745],[.053,1.78],[0,1.79]],[[.078,1.676],[.088,1.676],[.09,1.68],[.089,1.712],[.086,1.712],[.081,1.752],[.052,1.788],[0,1.798]],[[.078,1.698],[.084,1.695],[.085,1.7],[.085,1.703],[.092,1.703],[.108,1.735],[.08,1.768],[0,1.774]],[[.074,1.722],[.0745,1.722],[.075,1.723],[.075,1.724],[.075,1.722],[.064,1.757],[.037,1.777],[0,1.784]],[[.06,1.748],[.0605,1.748],[.061,1.749],[.061,1.749],[.061,1.747],[.05,1.768],[.029,1.778],[0,1.782]],[[.08,1.7],[.08,1.7],[.0828,1.7],[.0828,1.7],[.0828,1.7],[.075,1.735],[.06,1.752],[0,1.774]],[[.08,1.69],[.098,1.688],[.099,1.694],[.093,1.7],[.093,1.699],[.09,1.762],[.058,1.806],[0,1.817]]];function j(){let e=e=>e.toFixed(4),t=[];for(let n of A){let r=(e,t)=>{let r=n[t][0]-n[e][0],i=n[t][1]-n[e][1],a=Math.hypot(r,i)||1;return[i/a,-r/a]};for(let i=0;i<8;i++){let a;if(i<2)a=[0,-1];else if(i<4)a=[.12,.99];else if(i===7)a=[0,1];else{let e=i>4?r(i-1,i):r(i,i+1),t=r(i,i+1),n=e[0]+t[0],o=e[1]+t[1],s=Math.hypot(n,o)||1;a=[n/s,o/s]}t.push(`vec4(${e(n[i][0])},${e(n[i][1])},${e(a[0])},${e(a[1])})`)}}return`const vec4 HATP[64] = vec4[64](${t.join(`,`)});`}var M=m.HAT|m.CAP|m.KIPPAH|m.BEANIE|m.FLATCAP;function N(e,t,n,r=M){let i=e=>{let n=[];for(let r=0;r<t;r++){let i=r/t*Math.PI*2;n.push([Math.sin(i),e,Math.cos(i)])}return n};for(let t of n){let n=t[t.length-1]===7?[0,7,0]:null;e.loft(f.HAT,p.HAT,r,t.filter(e=>e!==7).map(i),{top:n,ao:t[0]===0?.45:1})}}function P(){let e=new O;e.loft(f.TORSO,p.PELV,0,[k(12,.845,.148,.098,.112,0,0,2.4),k(12,.962,.163,.106,.108,0,0,2.3)],{bot:[0,.8,0]}),e.loft(f.TORSO,p.TOP,0,[k(12,.958,.166,.11,.11,0,0,2.3),k(12,1.06,.163,.11,.103,0,0,2.3),k(12,1.18,.168,.119,.112,0,0,2.3),k(12,1.3,.175,.121,.122,0,0,2.4),k(12,1.386,.169,.098,.11,0,0,2.2),k(12,1.44,.12,.074,.09,0,-.004,2),k(12,1.488,.062,.052,.062,0,-.006,2)]),e.loft(f.SKIRT,p.SKIRT,-m.TUCK,[k(12,0,1,1,1,0,0,2.3),k(12,.5,1,1,1,0,0,2.3),k(12,1,1,1,1,0,0,2.3)],{ao:.92});for(let[t,n,r]of[[-1,f.LEGL,f.FOOTL],[1,f.LEGR,f.FOOTR]]){let i=(e,n,r,i,a,o=0)=>k(8,e,n,r,i,t*a,o,2.15);e.loft(n,p.PANTS,0,[i(.07,.05,.056,.058,.09,-.004),i(.29,.056,.052,.064,.089),i(.46,.058,.063,.058,.087),i(.56,.063,.068,.064,.086),i(.76,.078,.086,.088,.084),i(.905,.074,.08,.092,.08)]);let a=t*.14,o=(e,n,r,i)=>[[0,.172],[.036,.138],[.045,.06],[.034,-.05],[0,-.082],[-.034,-.05],[-.043,.06],[-.032,.138]].map(([o,s])=>{let c=o*n,l=-.02+(s+.02)*r;return[t*.09+c*Math.cos(a)+l*Math.sin(a),i?e-Math.max(0,s)*i:e,l*Math.cos(a)-c*Math.sin(a)]});e.loft(r,p.SHOE,0,[o(0,1,1),o(.045,.97,.97,.05),o(.115,.8,.52)])}for(let[t,n]of[[-1,f.ARL],[1,f.ARR]]){let r=(e,n,r,i,a,o=0)=>k(e,n,i,a,a,t*r,o,2);e.loft(n,p.SLEEVE,0,[r(6,.875,.22,.03,.035,.004),r(6,1.07,.21,.038,.044),r(6,1.16,.203,.041,.047),r(6,1.29,.187,.045,.053),r(6,1.368,.17,.044,.056,-.002),r(6,1.408,.15,.034,.044,-.005)],{top:[t*.12,1.428,-.005]}),e.loft(n,p.HAND,0,[r(6,.733,.2195,.0115,.026,.011),r(6,.758,.2205,.0145,.036,.01),r(6,.825,.223,.018,.04,.006),r(6,.895,.22,.021,.026,.002)],{bot:[t*.219,.725,.011]});let i=(e,n,r,i)=>[[t*n,e,r+i],[t*n+i*.8,e,r-i*.6],[t*n-i*.8,e,r-i*.6]];e.loft(n,p.HAND,0,[i(.8,.206,.045,.0085),i(.862,.214,.026,.013)],{bot:[t*.206,.788,.047],ao:.92})}e.loft(f.TORSO,p.NECK,0,[k(6,1.45,.056,.054,.06,0,0),k(6,1.55,.052,.052,.058,0,.004)]);{let t=k(8,1.472,.074,.068,.07,0,-.004),n=k(8,1.514,.06,.058,.064,0,-.002);t[0][1]=1.452,t[0][2]=.074,n[0][1]=1.464,n[0][2]=.066,n[1][1]=n[7][1]=1.507,e.loft(f.TORSO,p.COLLAR,0,[t,n],{ao:.95})}F(e,14,[[1.521,.03,.074,.004],[1.548,.051,.089,.045],[1.59,.064,.091,.076],[1.63,.0705,.0905,.088],[1.664,.0745,.0875,.095],[1.7,.0745,.0915,.097],[1.734,.0655,.08,.088],[1.757,.044,.056,.062]],1.765);{let t=[0,1.656,.086],n=[0,1.6135,.1085],r=[-.0165,1.606,.088],i=[.0165,1.606,.088],a=[0,1.6035,.09],o=e.n;for(let[o,s,c]of[[t,[0,.35,.94],1],[r,[-.5,.05,.86],.9],[i,[.5,.05,.86],.9],[n,[0,.05,1],1.06],[a,[0,-.9,.4],.6]])e.pos.push(...o),e.nrm.push(...s),e.data.push(f.HEAD,p.SKIN,0,c);e.idx.push(o,o+1,o+3,o,o+3,o+2,o+3,o+1,o+4,o+3,o+4,o+2)}for(let t of[-1,1]){let n=[[.071,1.671,-.004],[.073,1.65,.006],[.069,1.619,.004],[.071,1.617,-.01],[.073,1.644,-.024],[.072,1.67,-.022]].map(([e,n,r])=>[t*e,n,r]);t<0&&n.reverse(),e.loft(f.HEAD,p.SKIN,0,[n],{top:[t*.086,1.649,-.013],ao:.9})}N(e,14,[[0,1],[2,3],[4,5,6,7]]);for(let t of[-1,1]){let n=(e,n,r,i)=>[[t*n+i,e,r+i*.7],[t*n,e,r-i],[t*n-i,e,r+i*.7]];e.loft(f.HEAD,p.HAIR,m.PEOT,[n(1.575,.08,.018,.0085),n(1.645,.075,.02,.0065)],{bot:[t*.078,1.525,.03],ao:.9})}return e.loft(f.TORSO,p.PACK,m.PACK,[k(8,1.02,.135,.07,.075,0,-.185,3.2),k(8,1.33,.13,.075,.055,0,-.175,3.2)],{bot:[0,.99,-.18],top:[0,1.42,-.15],ao:.95}),I(e,!0),e.geometry()}function F(e,t,n,r){let i=n.map(([e,n,r,i])=>k(t,e,n,r,i,0,0,2.15).map(t=>{let n=(t[2]>.045?E(1.69,1.735,e):E(t[2]>-.01?1.64:1.56,t[2]>-.01?1.68:1.61,e))*.009,r=Math.hypot(t[0],t[2])||1;return[t[0]*(1+n/r),e,t[2]*(1+n/r)]}));e.loft(f.HEAD,p.HEAD,0,i,{bot:[0,n[0][0]-.004,.036],top:[0,r+.006,-.008]})}function I(e,t){{let n=1.02,r=-.88,i=.92;for(let[a,o]of t?[[.018,1],[-.018,-1]]:[[0,1],[0,-1]])e.poly(f.BIKE,p.BIKE,0,o>0?[[a,0,i],[a,0,r],[a,n,r],[a,n,i]]:[[a,0,r],[a,0,i],[a,n,i],[a,n,r]]);t&&e.box(f.BIKE,p.BLACK,0,-.25,.25,1,1.028,.37,.4,{faces:`fbtlr`}),t&&e.box(f.BIKE,p.BLACK,0,-.07,.07,.86,.91,-.34,-.08,{faces:`fbtlr`}),e.box(f.BIKE,p.ACC,0,-.21,.21,.74,1.14,-.86,-.44,{faces:`fbtlr`})}if(t){e.box(f.CART,p.METAL,m.CART,-.2,.2,.42,.84,.5,1.02,{tx:1.25,tz:1.12,faces:`fblrd`}),e.box(f.CART,p.ACC,m.CART,-.21,.21,.6,.78,.54,1,{tx:1.02,tz:1.02,faces:`t`});for(let[t,n,r,i]of[[.46,.8,1.02,.25],[.55,.02,.44,.2],[.96,.02,.44,.2]])for(let a of[1,-1])e.poly(f.CART,p.FRAME,m.CART,[[-i*a,n,t],[i*a,n,t],[i*a,r,t],[-i*a,r,t]]);e.loft(f.UMB,p.ACC,m.UMB,[k(8,1.99,.56,.56,.56,.1,.12),k(8,2.15,.33,.33,.33,.1,.12)],{top:[.1,2.22,.12],ao:1}),e.loft(f.UMB,p.ACC,m.UMB,[k(8,1.99,.56,.56,.56,.1,.12)],{bot:[.1,2.17,.12],ao:.45}),e.loft(f.UMB,p.BLACK,m.UMB,[k(3,1.17,.009,.009,.009,.19,.31),k(3,2.2,.007,.007,.007,.1,.12)],{ao:1}),e.loft(f.CANE,p.WOOD,m.CANE,[k(3,-1,.009,.009,.009),k(3,0,.012,.012,.012)],{ao:1}),e.box(f.CANE,p.WOOD,m.CANE,-.013,.013,0,.026,-.06,.055,{faces:`lrt`}),e.box(f.HELD,p.HELD,m.BAG|m.SHOPBAG,-.5,.5,-1,0,-.5,.5,{tx:.8,tz:.94,faces:`fblrt`}),e.box(f.HELD,p.BLACK,m.BAG|m.SHOPBAG,-.06,.06,0,.3,-.2,.2,{faces:`lr`}),e.box(f.PHONE,p.BLACK,m.PHONE,-.036,.036,-.07,.075,-.005,.005,{faces:`fbrt`}),e.box(f.TORSO,p.BOOK,m.BOOK,-.218,-.178,.985,1.21,0,.17,{faces:`fblrt`})}else e.box(f.CART,p.METAL,m.CART,-.21,.21,.3,.84,.5,1.02,{tx:1.2,faces:`flrt`}),e.loft(f.UMB,p.ACC,m.UMB,[k(6,1.99,.56,.56,.56,.1,.12)],{top:[.1,2.22,.12],ao:1}),e.box(f.HELD,p.HELD,m.BAG|m.SHOPBAG,-.5,.5,-1,0,-.5,.5,{faces:`flr`})}function L(){let e=new O,t=(e,t,n,r,i=0,a=2.3)=>k(8,e,t,n,r,0,i,a);e.loft(f.TORSO,p.TOP,0,[t(.958,.166,.112,.112),t(1.18,.17,.122,.116),t(1.32,.177,.124,.125),t(1.405,.16,.09,.104),t(1.5,.056,.05,.058)]),e.loft(f.SKIRT,p.SKIRT,0,[k(8,0,1,1,1,0,0,2.3),k(8,1,1,1,1,0,0,2.3)],{ao:.92});for(let[t,n,r]of[[-1,f.LEGL,f.FOOTL],[1,f.LEGR,f.FOOTR]]){let i=(e,n,r,i)=>k(4,e,n*1.18,r*1.18,r*1.18,t*i,0,2.6,.5);e.loft(n,p.PANTS,0,[i(.07,.052,.058,.09),i(.48,.06,.064,.087),i(.88,.076,.086,.082)]);let a=t*.09,o=t*.02,s=(e,t,n,r,i)=>[[a+o+i,t,n],[a+i,e,r],[a-i,e,r],[a+o-i,t,n]];e.loft(r,p.SHOE,0,[s(0,0,.155,-.075,.04),s(.115,.05,.13,-.055,.034)],{ao:.95,top:[a+o*.4,.105,.02]})}for(let[t,n]of[[-1,f.ARL],[1,f.ARR]]){let r=(e,n,r,i=4)=>k(i,e,r,r*1.12,r,t*n,0,2.6,.5);e.loft(n,p.HAND,0,[r(.735,.22,.018),r(.8,.22,.03),r(.89,.22,.028)]),e.loft(n,p.SLEEVE,0,[r(.88,.22,.04),r(1.115,.206,.049),r(1.33,.182,.056),r(1.395,.16,.046)],{top:[t*.125,1.428,0]})}return e.loft(f.HEAD,p.HEAD,0,[k(8,1.505,.04,.064,.04,0,0,2.1),k(8,1.565,.062,.094,.066,0,0,2.1),k(8,1.64,.076,.095,.094,0,0,2.1),k(8,1.703,.079,.096,.103,0,0,2.1)]),N(e,8,[[2,3],[4,5,6,7]],0),e.loft(f.TORSO,p.PACK,m.PACK,[k(4,1.02,.17,.09,.1,0,-.17,2,.5),k(4,1.37,.16,.09,.08,0,-.16,2,.5)],{ao:.95}),I(e,!1),e.geometry()}var R=e=>e.toFixed(3),z=`
attribute vec4 aData;    // חלק, משבצת, דגל (שלילי = מוסתר כשהדגל דלוק), הצללה אפויה
attribute vec4 iShirt;   // rgb חולצה, w = דוגמה (0 חלק, 1 פסים דקים, 2 משבצות, 3 פסים רחבים, 4 יוקה)
attribute vec4 iPants;   // rgb מכנסיים, w = יחס אורך הרגליים (1 = מבוגר)
attribute vec4 iSkin;    // rgb עור, w = גוון השיער (0 שחור .. 1 לבן; 1..2 חום .. ג'ינג'י)
attribute vec4 iAcc;     // rgb אביזר (כיפה, כובע, תיק, מטרייה), w = דגלים
attribute vec4 iAnim;    // שלב ההליכה, משרעת, תנוחה (0 הליכה/עמידה, 1 ישיבה, 2 ידיים למעלה, 3 עגלה, 4 נפנוף), סיבוב הראש
attribute vec4 iCoat;    // rgb בגד עליון (או הצבע השני של החולצה), w = סגנון (STYLE)
attribute vec4 iBody;    // רוחב, כרס (מ'), גודל ראש, כפיפות הגב (רדיאן)
uniform float uPedTime;
varying vec3 vPedA;
varying vec3 vPedB;
varying vec4 vPedR;      // המיקום במנוחה + הצללה
flat varying highp ivec3 vPedI; // משבצת, דגלים, סגנון + 8 × דוגמה
${j()}
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
`,B=`
  vec3 pp = position; vec3 nn = normal;
  int fl = int(iAcc.w + 0.5);
  int need = int(floor(aData.z + 0.5));
  int part = int(aData.x + 0.5), tile = int(aData.y + 0.5);
  float ph = iAnim.x, amp = iAnim.y, sPh = sin(ph);
  int pose = int(iAnim.z + 0.5);
  bool sit = pose == 1 || pose == 13, bike = pose == 9, kneel = pose == 7;
  float wid = iBody.x, belly = iBody.y, hs = iBody.z, stoop = iBody.w, lr = iPants.w;
  float seed = fract(iSkin.x * 13.7 + iPants.x * 7.1 + iBody.x * 31.0 + iShirt.y * 5.3) * 6.2831;
  float still = 1.0 - clamp(amp * 2.5, 0.0, 1.0);
  bool outer = (fl & ${m.JACKET|m.COAT}) != 0;
  float puff = outer ? 1.055 : ((fl & ${m.SWEATER|m.VEST}) != 0 ? 1.035 : 1.0);
  vec3 rest = pp;
  bool hide = need > 0 ? (fl & need) == 0 : (need < 0 && (fl & -need) != 0);

  // ---- הרגליים: זוויות לכל רגל, והאגן יורד לפי כף הרגל הנמוכה ----
  vec2 lp = vec2(ph, ph + 3.14159);
  vec2 ls = sin(lp);
  vec2 th = amp * (0.40 * ls + 0.05) / mix(1.0, lr, 0.6);
  vec2 kn = amp * (0.84 * pow(max(vec2(0.0), sin(lp + 1.9)), vec2(1.4)) + 0.2 * max(vec2(0.0), -sin(2.0 * lp)) * step(0.0, ls) + 0.05) + 0.02;
  vec2 fw = amp * (0.26 * pow(max(vec2(0.0), ls), vec2(5.0)) - 0.72 * pow(max(vec2(0.0), sin(lp - 3.28)), vec2(3.0)));
  float shiftW = sin(uPedTime * 0.45 + seed) * still * (sit ? 0.0 : 1.0); // העברת משקל בעמידה
  th += still * vec2(0.05, -0.02) * sin(seed); kn += still * 0.09 * max(vec2(0.0), vec2(shiftW, -shiftW));
  float TL = ${R(.42000000000000004)} * lr, SL = ${R(.39499999999999996)} * lr;
  float lift = 0.0;
  if (sit) { th = vec2(1.5, 1.47); kn = vec2(1.42, 1.5) + 0.1 * sin(seed); fw = vec2(0.0); }
  else if (kneel) { th = vec2(1.42, 0.10); kn = vec2(1.40, 1.66); fw = vec2(0.0, -1.0); }
  if (bike) { // הרגליים על הדוושות: שתי עצמות אל נקודת הדוושה
    vec2 pf = vec2(0.235) + 0.165 * cos(lp), pd = vec2(0.66) + 0.165 * sin(lp), d2 = pf * pf + pd * pd, dd = sqrt(d2);
    kn = acos(clamp((d2 - TL * TL - SL * SL) / (2.0 * TL * SL), -1.0, 1.0));
    th = atan(pf, pd) + acos(clamp((TL * TL + d2 - SL * SL) / (2.0 * TL * dd), -1.0, 1.0));
    fw = vec2(-0.15); lift = 0.13;
  } else if (!sit) {
    vec2 sole = ${R(b)} * cos(fw) + max(vec2(0.075) * sin(fw), vec2(-0.12) * sin(fw));
    vec2 low = TL * cos(th) + SL * cos(th - kn) + sole;
    lift = max(low.x, low.y) - ${R(v)};
  }
  float HYe = ${R(.8150000000000001)} * lr + ${R(b)};
  float comp = 1.765 / (HYe + 0.6 + 0.265 * hs);

  // ---- מורף הגוף: רוחב, כרס, נפח הבגד ----
  float bellW = exp(-pow((pp.y - 1.05) / 0.13, 2.0));
  float wUp = mix(wid, 1.0 + (wid - 1.0) * 0.45, smoothstep(1.2, 1.42, pp.y));
  float shX = ${R(S)} * (1.0 + (wid - 1.0) * 0.5) * (puff > 1.0 ? 1.03 : 1.0);
  float breath = sin(uPedTime * 1.5 + seed) * 0.0035 * still;

  // ---- עמוד השדרה: סיבוב נגדי של אגן וכתפיים, כפיפות ----
  float lean = 0.035 * amp + (sit ? -0.03 : 0.0) + stoop + (bike ? 0.42 : pose == 10 ? 0.50 : kneel ? 0.34 : pose == 8 ? 0.10 : 0.0);
  float twP = 0.10 * amp * sPh, twS = -0.15 * amp * sPh;
  if (bike) { twP = 0.0; twS = 0.0; }
  #define SPINE(q, nq) { float t_ = smoothstep(0.92, 1.38, q.y); mat3 r_ = rX(lean * t_) * rY(mix(twP, twS, t_)); vec3 pv_ = vec3(0.0, 0.95, 0.0); q = pv_ + r_ * (q - pv_); nq = r_ * nq; }

  // הכתף: נורמל אחד לחזה ולשרוול (אליפסואיד סביב מפרק הכתף), אחרת ההצללה נשברת בקו החיבור והזרוע נראית מודבקת
  if (tile == ${p.TOP} || tile == ${p.SLEEVE}) {
    float s_ = sign(position.x);
    vec3 d_ = (position - vec3(s_ * 0.10, 1.25, 0.0)) * vec3(1.0, 0.9, 2.2);
    nn = normalize(mix(nn, normalize(d_ + vec3(0.0, 1e-4, 0.0)), smoothstep(1.26, 1.35, position.y) * smoothstep(0.07, 0.13, abs(position.x)) * 0.9));
  }

  if (part == ${f.TORSO}) {
    if (tile == ${p.TOP} || tile == ${p.PELV}) {
      pp.x *= wUp * (1.0 + belly * 0.7 * bellW);
      pp.z *= mix(1.0, wUp, 0.75);
      pp.z += belly * bellW * smoothstep(-0.03, 0.09, pp.z) + breath * smoothstep(0.0, 0.08, pp.z);
      if (tile == ${p.TOP}) pp.xz *= mix(puff, 1.0, smoothstep(1.43, 1.48, pp.y));
      nn = normalize(nn + vec3(0.0, belly * 2.2 * (pp.y - 1.05) / 0.13 * bellW * step(0.02, pp.z), 0.0));
    } else if (tile == ${p.PACK} || tile == ${p.BOOK}) { pp.x *= wUp; pp.z *= mix(1.0, wUp, 0.75) * puff; }
    SPINE(pp, nn)
  } else if (part == ${f.HEAD} || part == ${f.HAT}) {
    if (part == ${f.HAT}) {
      int k = int(position.y + 0.5);
      int ty = (fl & ${m.HAT|m.CAP}) == ${m.HAT|m.CAP} ? 7 : (fl & ${m.HAT}) != 0 ? 0 : (fl & ${m.CAP}) != 0 ? 1 : (fl & ${m.BEANIE}) != 0 ? 2 : (fl & ${m.FLATCAP}) != 0 ? 3 : (fl & ${m.KIPPAH}) == 0 ? 6 : (fl & ${m.LONG}) != 0 || hs > 1.1 ? 4 : 5;
      bool farHat = need == 0; // ברמה הרחוקה הכיפה מצוירת על כיפת הראש
      if (farHat && ty > 3 && ty < 7) ty = 6;
      vec4 h = HATP[ty * 8 + k];
      vec2 d = position.xz;
      pp = vec3(d.x * h.x * (hs > 1.12 ? 1.06 : 1.0), h.y, d.y * h.x * 1.2);
      nn = normalize(vec3(d.x * h.z, h.w, d.y * h.z));
      bool rim = k == 1 || k == 2;
      if (ty == 0) { if (rim) { pp.y += 0.016 * d.x * d.x - 0.006 * d.y * d.y; pp.z -= d.y * 0.016; } if (k == 6) pp.x *= 1.0 - 0.22 * max(0.0, d.y); if (farHat) { if (k == 3) pp.y += 0.016; if (rim) pp.y -= 0.004; } }
      if (rim && (ty == 1 || ty == 3 || ty == 7)) { float v = smoothstep(0.55, 0.85, d.y); pp.z += v * (ty == 1 ? 0.078 : ty == 3 ? 0.05 : 0.034); pp.y -= v * 0.016; pp.x *= 1.0 - 0.12 * v; }
      if (ty == 3 && k > 3) { pp.z += 0.008; pp.y -= 0.010 * d.y; }
      if (ty == 4 || ty == 5) { pp.y += (position.z > 0.0 ? -0.004 : 0.016) * d.y; pp.z -= 0.014; }
      rest = pp;
    } else if ((fl & ${m.BEARD}) != 0 && tile == ${p.HEAD}) {
      // זקן: הלסת והסנטר מתנפחים; זקן מלא גם יורד
      float b = smoothstep(1.615, 1.565, pp.y) * smoothstep(-0.02, 0.035, pp.z);
      bool lg = (fl & ${m.LONG}) != 0;
      pp += nn * b * (lg ? 0.013 : 0.007);
      if (lg) { float c = smoothstep(1.57, 1.517, pp.y) * smoothstep(-0.02, 0.05, pp.z); pp.y -= 0.075 * c; pp.z += 0.012 * c; pp.x *= 1.0 - 0.1 * c; }
    }
    if (hs > 1.12 && need == ${m.PEOT}) { pp.y = 1.648 - (1.648 - pp.y) * 0.5; pp.xz = mix(vec2(sign(pp.x) * 0.074, 0.018), pp.xz, 0.5); } // ילד: פאות דקות וקצרות (הראש שלו גדול פי 1.4 — הן נראו כמו שיער עד הלסת)
    if (hs > 1.12 && part == ${f.HEAD}) pp.x *= 1.0 + 0.07 * smoothstep(1.52, 1.60, pp.y); // ילד: פנים עגולות
    if (tile == ${p.HEAD} && (fl & ${m.HAT|m.CAP|m.BEANIE|m.FLATCAP}) != 0) { float c = smoothstep(1.665, 1.70, position.y); pp.xz *= 1.0 - 0.13 * c; pp.y -= 0.02 * smoothstep(1.71, 1.75, position.y); } // השיער נכנס מתחת לכובע
    vec3 pv = vec3(0.0, ${R(w)}, 0.0), nb = pv, dum = vec3(0.0);
    SPINE(nb, dum)
    float yaw = iAnim.w + still * 0.22 * sin(uPedTime * 0.31 + seed * 2.0) * step(abs(iAnim.w), 0.01);
    float pit = stoop * 0.35 + (bike || pose == 10 ? -0.36 : kneel ? 0.10 : pose == 8 ? 0.12 : 0.0) + ((fl & ${m.PHONE}) != 0 ? 0.30 : 0.02);
    mat3 r = rY(yaw) * rX(pit);
    pp = nb + vec3(0.0, -0.012, 0.004) + r * (pp - pv) * hs * 1.05; nn = r * nn;
  } else if (part >= ${f.LEGL} && part <= ${f.FOOTR}) {
    bool left = part == ${f.LEGL} || part == ${f.FOOTL};
    float a = left ? th.x : th.y, b = left ? kn.x : kn.y, f = left ? fw.x : fw.y;
    float sx = left ? -1.0 : 1.0;
    vec3 hip = vec3(sx * 0.086 * mix(1.0, wid, 0.8), ${R(v)}, 0.0);
    float lw = mix(1.0, wid, 0.8);
    pp.x = hip.x + (pp.x - sx * 0.086) * lw; pp.z *= lw;
    float Y = pp.y - ${R(v)};
    vec3 q = vec3(pp.x - hip.x, 0.0, pp.z);
    mat3 rt = rX(-a), rs = rX(-(a - b)); // ירך, שוק
    vec3 knee = hip + rt * vec3(0.0, -TL, 0.0);
    vec3 ank = knee + rs * vec3(0.0, -SL, 0.0);
    if (part >= ${f.FOOTL}) { mat3 r = rX(-f); pp = ank + r * vec3(q.x, pp.y - ${R(b)}, pp.z); nn = r * nn; }
    else {
      float wk = smoothstep(${R(.5549999999999999)}, ${R(.40499999999999997)}, pp.y), wh = smoothstep(0.93, 0.80, pp.y);
      vec3 t = hip + rt * vec3(q.x, Y * lr, q.z), s = knee + rs * vec3(q.x, (pp.y - ${R(y)}) * lr, q.z);
      vec3 h0 = hip + vec3(q.x, Y * lr, q.z);
      pp = mix(mix(h0, t, sit ? 1.0 : wh), s, wk);
      nn = normalize(mix(rt * nn, rs * nn, wk));
    }
  } else if (part == ${f.SKIRT}) {
    // שולי הבגד: 0 = השוליים התחתונים, 1 = המותן. עוקבים אחרי הירכיים
    float u = position.y;
    bool coat = (fl & ${m.COAT}) != 0;
    bool tuck = (fl & ${m.TUCK}) != 0;               // רק ברמה הרחוקה: האגן
    float hem = tuck ? 0.835 : coat ? 0.47 : (outer ? 0.79 : 0.855);
    float zs = position.z;
    if (sit) hem = coat && zs > 0.2 ? 0.56 : mix(0.80, 0.955, smoothstep(-0.3, 0.7, zs)); // בישיבה: מאחור תלוי, מלפנים על הברכיים / מתקפל
    float y = mix(hem, 0.972, u);
    float flare = coat ? 0.022 : 0.004;
    float bw = exp(-pow((y - 1.05) / 0.13, 2.0));
    vec2 rr = vec2(0.1665, 0.1105) + (1.0 - u) * flare + 0.007 * smoothstep(0.0, 0.5, 1.0 - u);
    pp = vec3(position.x * rr.x * wid * (1.0 + belly * 0.7 * bw), y, position.z * rr.y * mix(1.0, wid, 0.75) + belly * bw * smoothstep(-0.03, 0.09, position.z * 0.11));
    pp.xz *= puff + 0.004;
    nn = normalize(vec3(position.x / rr.x, coat ? 0.25 : 0.0, position.z / rr.y));
    rest = pp;
    float side = mix(th.x, th.y, smoothstep(-0.09, 0.09, pp.x));
    float fb = position.z > 0.0 ? max(th.x, th.y) : min(th.x, th.y);
    float a = mix(side, fb, 0.75 * abs(position.z)) * smoothstep(0.96, 0.80, y);
    if (sit) a = coat ? 1.5 * smoothstep(0.985, 0.88, y) * smoothstep(-0.1, 0.4, zs) : 0.0;
    vec3 hip = vec3(0.0, ${R(v)}, 0.0);
    mat3 r = rX(-a);
    vec3 q = pp - hip; q.y *= mix(1.0, lr, step(q.y, 0.0));
    pp = hip + r * q; nn = r * nn;
    if (sit && coat) { // כנפות המעיל מונחות על הירכיים ונשפכות לצדדים
      float d = (1.0 - u) * smoothstep(-0.1, 0.4, zs), e = smoothstep(0.10, 0.17, abs(position.x) * 0.17);
      pp.y -= d * (0.048 + 0.10 * e); pp.x *= 1.0 + 0.05 * d * e; nn = normalize(nn + vec3(sign(position.x) * e * d * 1.4, 0.0, 0.0));
    }
    if (y > 0.9) SPINE(pp, nn)
  } else if (part == ${f.SHADOW}) {
    pp.x *= wid; pp.z *= 0.82;
    if (bike) { pp.x *= 0.8; pp.z *= 3.4; } if (kneel) pp.z *= 1.5;
    if (sit) { pp.z += 0.24; pp.y = ${R(v)} - 0.45 / (length(instanceMatrix[1].xyz) * comp); } // הקרקע מתחת לספסל
  } else if (part == ${f.BIKE}) {
    hide = !bike; pp.y *= 1.0 / comp; pp.xz *= 1.0 / comp; pp.y -= lift;
  } else if (part != ${f.CART}) {
    // ---- זרועות ומה שבידיים ----
    bool right = part == ${f.ARR} || part == ${f.UMB} || (part == ${f.HELD} && (fl & ${m.UMB}) == 0 && pose != 4);
    float sd = right ? 1.0 : -1.0;
    float sw = right ? sPh : -sPh;
    float ar = 0.34 * amp * sw - 0.03, el = 0.20 + amp * (0.22 + 0.22 * sw), inw = 0.35, abd = 0.035 + (wid - 1.0) * 0.25;
    ar += still * 0.03 * sin(uPedTime * 0.8 + seed + sd);
    bool umb = (fl & ${m.UMB}) != 0;
    // עומדים בלי חפצים: שליש שלובי ידיים מלפנים, והשאר במרפק רפוי — לא כולם באותה עמידה זקופה
    if (pose == 0 && (fl & ${m.UMB|m.BAG|m.SHOPBAG|m.PHONE|m.CANE|m.BOOK|m.CART}) == 0) { float hc = still * step(4.2, seed); ar = mix(ar + 0.05 * still, 0.02 + 1.6 * belly, hc); el = mix(el + 0.10 * still, 0.98, hc); inw = mix(inw, 0.92, hc); abd = mix(abd, 0.13, hc); }
    if ((fl & ${m.BAG|m.SHOPBAG}) != 0 && right != (umb || pose == 4) && pose != 2) { ar *= 0.45; el = 0.08; }
    if (sit) { ar = 0.15 + 0.03 * sd; el = 0.99; inw = 0.42; abd = 0.10; }
    if (!right && (fl & ${m.PHONE}) != 0) { ar = 0.34 + 0.04 * sPh * amp; el = 1.62; inw = 0.62; }
    if (!right && (fl & ${m.CANE}) != 0 && !sit) { ar = 0.20 + 0.16 * amp * sw; el = 0.42; inw = 0.0; }
    if (!right && (fl & ${m.BOOK}) != 0) { ar = -0.10; el = 1.38; inw = 0.28; }
    if (right && umb) { ar = 0.18; el = 1.95; inw = 0.25; }
    if (pose == 2) { ar = 2.45; el = 0.45; abd = 0.3; inw = 0.0; }
    if (pose > 4) {
      float tk = uPedTime + seed * 3.0, w_ = smoothstep(-0.25, 0.35, sin(tk * 0.62)); // מדבר, נח, מדבר
      if (pose == 5) { ar = mix(ar, 0.30 + 0.14 * sin(tk * 2.3 + sd), w_); el = mix(el, 1.30 + 0.30 * sin(tk * 3.1 + sd * 0.9), w_); inw = 0.12; abd += 0.08 * w_; }
      else if (pose == 13) { ar = right ? mix(0.20, 0.42 + 0.12 * sin(tk * 2.3), w_) : 0.42; el = right ? mix(0.99, 1.38 + 0.28 * sin(tk * 3.0), w_) : 0.99 + 1.02 * smoothstep(0.80, 0.97, sin(tk * 0.37)); inw = right ? 0.10 : 0.42; abd = 0.10; }
      else if (pose == 6) { ar = 0.26; el = 1.22; inw = 0.10; abd = 0.10; }
      else if (kneel) { ar = 0.62 + 0.10 * sin(tk * 1.9 + sd * 1.2); el = 0.48 + 0.14 * sin(tk * 2.4 + sd); inw = 0.24; abd = 0.06; }
      else if (pose == 8) { float u_ = 0.5 + 0.5 * sin(tk * 1.7 + (right ? 0.0 : 2.4)); ar = mix(0.55, 1.50, u_); el = mix(1.05, 0.42, u_); inw = 0.10; }
      else if (bike) { ar = 1.02; el = 0.42; inw = 0.0; abd = 0.12; }
      else if (pose == 10) { ar = 1.62; el = 0.22; inw = 0.05; abd = 0.07; }
      else if (pose == 11 && right) { ar = 0.86; el = 2.30; inw = 0.30; abd = 0.24; }
      else if (pose == 12 && right) { ar = 1.46 + 0.04 * sin(tk * 2.0); el = 0.06; inw = 0.0; abd = 0.12; }
      else if (pose == 14 && !right) { ar = 0.10; el = 0.10; inw = 0.0; abd = 1.02; }
    }
    if ((pose == 3 || (fl & ${m.CART}) != 0) && !sit) { ar = 0.52; el = 0.72; inw = 0.34; }
    if (pose == 4 && right) { ar = 2.35; el = 0.55; abd = 0.35 + 0.28 * sin(uPedTime * 9.0); inw = 0.0; }
    bool cart = (pose == 3 || (fl & ${m.CART}) != 0) && !sit;
    // יד שאוחזת (עגלה, תיק, מקל, טלפון, מטרייה): האצבעות מקופלות לאגרוף ולא מושטות לאורך החפץ
    bool grip = cart || (!sit && (fl & ${m.BAG|m.SHOPBAG}) != 0 && right != (umb || pose == 4) && pose != 2) || (!right && (fl & ${m.PHONE|m.CANE}) != 0) || (right && umb);
    if (tile == ${p.HAND} && grip) { float g_ = smoothstep(0.83, 0.77, pp.y); pp.y += g_ * (0.812 - pp.y) * 0.62; pp.x = sd * 0.218 + (pp.x - sd * 0.218) * (1.0 + 0.9 * g_); pp.z = 0.012 + (pp.z - 0.012) * (1.0 - 0.12 * g_); }
    vec3 S0 = vec3(sd * ${R(S)}, ${R(x)}, 0.0), E0 = vec3(sd * 0.206, ${R(C)}, 0.0);
    vec3 S1 = vec3(sd * shX, ${R(x)}, 0.0), dum = vec3(0.0);
    SPINE(S1, dum)
    mat3 ru = rX(-ar) * rZ(sd * abd), rf = ru * rY(-sd * inw) * rX(-el);
    vec3 eW = S1 + ru * (E0 - S0);
    vec3 hand = eW + rf * (vec3(sd * 0.221, 0.800, 0.012) - E0);
    if (part == ${f.ARL} || part == ${f.ARR}) {
      if (tile == ${p.SLEEVE}) { float cx = sd * mix(0.220, 0.176, smoothstep(0.87, 1.38, pp.y)); float k = puff * (outer ? 1.03 : 1.0) * mix(1.0, wid, 0.5); pp.x = cx + (pp.x - cx) * k; pp.z *= k; }
      float we = smoothstep(${R(1.165)}, ${R(1.065)}, pp.y);
      vec3 up = S1 + ru * (pp - S0), lo = eW + rf * (pp - E0);
      pp = mix(up, lo, we); nn = normalize(mix(ru * nn, rf * nn, we));
    } else if (part == ${f.HELD}) {
      bool shop = (fl & ${m.SHOPBAG}) != 0;
      vec3 sz = shop ? vec3(0.17, 0.33, 0.27) : vec3(0.075, 0.25, 0.36);
      vec3 q = position; float tp = shop ? 0.10 : 0.035;
      if (tile == ${p.BLACK}) q = vec3(q.x * 0.12, q.y * tp / 0.3 , q.z * (shop ? 0.4 : 0.3)); else q *= sz;
      q.y -= tp; rest = position;
      if (sit) hand = vec3(sd * 0.31, ${R(v)} - 0.46 / (length(instanceMatrix[1].xyz) * comp) + sz.y + tp, 0.26); // יושב: התיק על הקרקע לידו
      mat3 r = rX(sit ? 0.0 : -0.35 * min(ar + 0.03, 0.5)); pp = hand + r * q; nn = r * nn;
      if ((umb || pose == 4) && (fl & ${m.CANE|m.BOOK|m.PHONE}) != 0) hide = true; // היד השנייה תפוסה
    } else if (part == ${f.CANE}) {
      float gy = lift + ${R(v)};                 // גובה האגן מעל הקרקע ביחידות הדמות
      float drop = hand.y - (${R(v)} - gy);
      vec3 q = position; float t = clamp(-q.y, 0.0, 1.0);
      if (sit) hide = true;
      pp = hand + vec3(q.x, q.y < 0.0 ? q.y * drop : q.y, q.z + t * 0.05); 
    } else if (part == ${f.PHONE}) {
      mat3 r = rX(-0.75) * rY(3.14159); pp = hand + r * position + vec3(0.0, 0.05, -0.015); nn = r * nn;
    } else if (part == ${f.UMB}) { pp += hand - vec3(0.182, 1.265, 0.298); }
  }
  // נדנוד צד אל הרגל שעליה עומדים, והעברת משקל (גזירה — כפות הרגליים נשארות במקום)
  if (!sit) pp.x += (0.018 * amp * cos(ph) + 0.022 * shiftW) * clamp(pp.y / 0.9, 0.0, 1.0) * float(part != ${f.SHADOW} && part != ${f.CART});
  if (part != ${f.SHADOW} && part != ${f.CART}) pp.y += lift;
  pp *= part == ${f.CART} ? 1.0 : comp;
  if (hide) pp = vec3(0.0, 1.0, 0.0);
  if (tile == ${p.HEAD} && hs > 1.12) { rest.y = mix(1.655 + (rest.y - 1.643) * 0.90, rest.y, smoothstep(1.67, 1.71, rest.y)); rest.x *= 0.93; } // ילד: עיניים גדולות ונמוכות יותר

  // ---- צבעים: A ראשי, B משני (לפי המשבצת) ----
  float ht = iSkin.w;
  vec3 hairC = ht <= 1.0 ? mix(vec3(0.030, 0.024, 0.020), vec3(0.74, 0.73, 0.71), ht) : mix(vec3(0.075, 0.040, 0.022), vec3(0.38, 0.15, 0.045), ht - 1.0);
  bool over = (fl & ${m.JACKET|m.COAT|m.SWEATER|m.VEST}) != 0;
  vec3 A = iShirt.rgb, B = iCoat.rgb;
  if (tile == ${p.SKIN} || tile == ${p.HAND}) A = iSkin.rgb;
  else if (tile == ${p.NECK}) { A = iSkin.rgb; }
  else if (tile == ${p.HEAD} || tile == ${p.HAIR}) { A = iSkin.rgb; B = hairC; }
  else if (tile == ${p.TOP}) { if (over) { A = iCoat.rgb; B = iShirt.rgb; } }
  else if (tile == ${p.SKIRT}) { if (over) { A = iCoat.rgb; B = outer ? iPants.rgb : iShirt.rgb; } }
  else if (tile == ${p.SLEEVE}) { if (over && (fl & ${m.VEST}) == 0) { A = iCoat.rgb; B = iShirt.rgb; } }
  else if (tile == ${p.PANTS} || tile == ${p.PELV}) { A = iPants.rgb; B = iSkin.rgb; }
  else if (tile == ${p.ACC} || tile == ${p.HAT} || tile == ${p.HELD}) { A = iAcc.rgb; }
  else if (tile == ${p.BIKE}) A = vec3(0.55, 0.05, 0.03);
  else if (tile == ${p.PACK}) { A = outer ? iAcc.rgb : iCoat.rgb; }
  else if (tile == ${p.BOOK}) A = vec3(0.20, 0.045, 0.035);
  else if (tile == ${p.SHOE}) A = vec3(fract(seed * 1.7) * 0.35);
  bool farK = false;
  if (tile == ${p.HAT}) {
    if ((fl & ${m.HAT|m.CAP}) == ${m.HAT}) A = vec3(0.028, 0.028, 0.032);
    else if (need == 0 && (fl & ${M}) == 0) { A = (int(iCoat.w + 0.5) & 4) != 0 ? iSkin.rgb : hairC; tile = ${p.HAIR}; B = A; }
    else if (need == 0 && (fl & ${m.KIPPAH}) != 0) { B = hairC; farK = true; }
  }
  if (tile == ${p.SKIRT} && (fl & ${m.TUCK}) != 0) { tile = ${p.PELV}; A = iPants.rgb; }
  vPedA = A; vPedB = B;
  float ao = aData.w;
  if (outer && tile == ${p.PANTS}) ao *= 1.0 - 0.3 * smoothstep((fl & ${m.COAT}) != 0 ? 0.36 : 0.68, (fl & ${m.COAT}) != 0 ? 0.5 : 0.8, rest.y);
  if (tile == ${p.HEAD} && (fl & ${m.HAT|m.CAP|m.FLATCAP}) != 0) ao *= 1.0 - 0.35 * smoothstep(1.655, 1.70, rest.y);
  vPedR = vec4(rest, ao);
  vPedI = ivec3(tile, fl, int(iCoat.w + 0.5) + 8 * int(iShirt.w + 0.5) + (farK ? 64 : 0));
  vec3 objectNormal = nn;
`,V=`
varying vec3 vPedA;
varying vec3 vPedB;
varying vec4 vPedR;
flat varying highp ivec3 vPedI;
uniform float uPedGlow;
float pedRough = 0.85;
// ציור הבגדים והפנים לפי המיקום במנוחה (מ'). fw — גודל פיקסל: הקווים מתרככים ונעלמים ממרחק
vec3 pedPaint() {
  int tile = vPedI.x, fl = vPedI.y, style = vPedI.z & 3, pat = (vPedI.z >> 3) & 7;
  vec3 p = vPedR.xyz, A = vPedA, B = vPedB, c = A;
  float ax = abs(p.x), fw = max(max(fwidth(p.x), fwidth(p.y)), 1e-4) * 0.75;
  float near = 1.0 - smoothstep(0.004, 0.012, fw); // פרטים דקים
  #define IN(d) smoothstep(-fw, fw, (d))
  #define LINE(d, w) (IN((w) - abs(d)) * near)
  bool front = p.z > 0.0;
  if (tile == ${p.HEAD}) {
    pedRough = 0.7;
    bool bald = (vPedI.z & 4) != 0;
    // קו השיער: מצח, רקות, מעל האוזן, עורף
    float hl = p.z > 0.0 ? mix(1.652, 1.708 + 0.10 * ax, smoothstep(0.012, 0.055, p.z)) : mix(1.652, 1.572, smoothstep(0.0, -0.045, p.z));
    float hair = IN(p.y - hl);
    if (bald) hair *= 1.0 - IN(p.y - 1.70 - 0.02 * smoothstep(0.0, -0.09, p.z));
    c = A;
    c = mix(c, c * vec3(1.10, 0.86, 0.82), 0.55 * smoothstep(0.03, 0.0, length(vec2(ax - 0.042, p.y - 1.612))) * step(0.03, p.z)); // לחיים
    if (p.z > 0.02) {
      // ממרחק 4–8 מ' עין היא פיקסל אחד ונמרחת: תווי הפנים גדלים מעט עם גודל הפיקסל (big), והפנים נשארות קריאות
      float big = 1.0 + 0.75 * smoothstep(0.0016, 0.0050, fw), bx = (ax - 0.0295) / mix(1.0, big, 0.6), ey = (p.y - 1.6555) / big;
      c *= 1.0 - 0.22 * smoothstep(0.026, 0.008, length(vec2(bx, (p.y - 1.659) * 1.3)));            // שקע העין
      float e = 1.0 - length(vec2(bx / 0.0135, (ey + 0.0005) / 0.0060));                             // לובן
      float ew = fw / 0.008;
      float white = smoothstep(-ew, ew, e);
      c = mix(c, vec3(0.56, 0.54, 0.51), white);
      float ir = 0.0064 - length(vec2(bx + 0.0005, ey));
      c = mix(c, vec3(0.035, 0.022, 0.016), IN(ir) * white);
      c = mix(c, A * 0.22, LINE(p.y - 1.6618 + bx * bx * 18.0, 0.0014) * step(abs(bx), 0.0145));     // עפעף
      float bwL = 0.0032 - 0.0009 * smoothstep(0.0, 0.018, abs(bx));
      c = mix(c, B * 0.8 + 0.004, IN(bwL * big - abs(p.y - 1.6745 - 0.0045 * (big - 1.0) + bx * bx * 14.0)) * step(abs(bx), 0.0185) * 0.88); // גבות
      float my = p.y - 1.5835 - ax * ax * 5.0;
      c = mix(c, A * vec3(0.82, 0.58, 0.54), IN(0.0058 * mix(1.0, big, 0.4) - abs(my)) * IN(0.021 - ax) * (0.75 + 0.12 * (big - 1.0)));          // שפתיים
      c = mix(c, A * 0.22, LINE(my, 0.0011) * IN(0.021 - ax));
      c *= 1.0 - 0.25 * smoothstep(0.008, 0.0, abs(p.y - 1.5985)) * smoothstep(0.02, 0.004, ax);     // צל מתחת לאף
    }
    if ((fl & ${m.BEARD}) != 0) {
      bool lg = (fl & ${m.LONG}) != 0;
      float ck = mix(1.600, 1.660, smoothstep(0.076, 0.012, p.z)) - (lg ? 0.0 : 0.006);              // קו הלחי
      float b = IN(ck - p.y) * smoothstep(-0.022, -0.008, p.z);
      float mth = IN(1.0 - length(vec2(ax / 0.0195, (p.y - 1.583) / 0.0062)) - 0.0) ;
      float mth2 = smoothstep(-0.2 - fw * 60.0, 0.2 + fw * 60.0, 1.0 - length(vec2(ax / 0.0195, (p.y - 1.583) / 0.0068)));
      float mus = IN(1.6035 - p.y + ax * 0.10) * step(p.y, 1.6);                                        // שפם
      b = max(b * IN(1.600 - ax * 0.0 - p.y + smoothstep(0.02, 0.04, ax) * 0.08), mus * IN(0.045 - ax) * step(0.03, p.z));
      b *= 1.0 - mth2;
      float st = 1.0 - (B.r > 0.3 ? 0.03 : 0.12) * (1.0 + sin(p.x * 900.0 + sin(p.y * 260.0) * 2.0)) * near;
      c = mix(c, B * st * (lg ? 1.0 : 1.25), b * (lg ? 0.98 : 0.9));
    }
    float hs = 1.0 - (B.r > 0.3 ? 0.025 : 0.11) * (1.0 + sin(p.x * 520.0 + sin(p.z * 160.0) * 1.6)) * near;
    c = mix(c, B * hs, hair);
    if ((fl & ${m.GLASSES}) != 0) {
      vec2 g = vec2(ax - 0.0305, p.y - 1.654);
      float r = max(abs(g.x) / 0.0215, abs(g.y) / 0.0165), r2 = length(vec2(abs(g.x) / 0.0215, abs(g.y) / 0.0165));
      float d = (mix(r, r2, 0.55) - 1.0) * 0.018;
      float frame = IN(0.0021 - abs(d)) * step(0.03, p.z);
      frame = max(frame, IN(0.0016 - abs(p.y - 1.660)) * step(ax, 0.010) * step(0.03, p.z));
      frame = max(frame, IN(0.0018 - abs(p.y - 1.660)) * step(p.z, 0.066) * step(-0.012, p.z) * step(0.045, ax));
      c = mix(c, c * 0.88 + 0.05, IN(-d) * step(0.03, p.z));
      c = mix(c, vec3(0.018), frame * 0.95);
    }
    if (hair > 0.5) pedRough = 0.62;
  } else if (tile == ${p.TOP} || tile == ${p.SKIRT}) {
    bool jk = (fl & ${m.JACKET}) != 0, coat = (fl & ${m.COAT}) != 0, sw = (fl & ${m.SWEATER}) != 0, vs = (fl & ${m.VEST}) != 0;
    bool plain = !(jk || coat || sw || vs);
    // קפלים עדינים במותן ובבית השחי
    c *= 1.0 - 0.07 * near * (0.5 + 0.5 * sin(p.y * 118.0 + p.x * 34.0 + sin(p.x * 40.0) * 1.5)) * smoothstep(1.16, 1.0, p.y) * (coat ? 0.4 : 1.0);
    vec3 sh = plain ? A : B; // החולצה
    if (plain) {
      if (pat == 1) c = mix(c, B, 0.55 * near * smoothstep(0.55, 0.8, sin(p.x * 330.0)));
      else if (pat == 2) { float q = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.x * 190.0)), r = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.y * 190.0)); c = mix(c, B, 0.27 * mix(1.0, q + r, near)); }
      else if (pat == 3) c = mix(c, B, IN(sin(p.y * 62.0) * 0.016 - 0.004));
      else if (pat == 4) c = mix(c, B, IN(p.y - 1.27));
      if (front && pat != 3 && pat != 4) {
        c *= 1.0 - 0.30 * LINE(ax - 0.0165, 0.0013);                                                  // פס הכפתורים
        float by = mod(p.y - 0.03, 0.088) - 0.044;
        c = mix(c, A * 0.42 + 0.02, IN(0.0052 - length(vec2(p.x, by))) * near);
        float pk = max(abs(p.x - 0.082) - 0.036, abs(p.y - 1.245) - 0.042);                           // כיס
        if (tile == ${p.TOP}) c *= 1.0 - 0.22 * LINE(pk, 0.0013);
      }
      if (tile == ${p.TOP}) c = mix(c, A, IN(p.y - 1.462) * 0.6);
    } else if (sw || vs) {
      if (style == ${g.HIVIS}) {
        float bnd = max(IN(0.024 - abs(p.y - 1.05)), IN(0.024 - abs(p.y - 1.19)) );
        bnd = max(bnd, IN(0.020 - abs(ax - 0.095)) * step(1.05, p.y));
        c = mix(c, vec3(0.60, 0.62, 0.62), bnd);
        if (front) c *= 1.0 - 0.4 * LINE(p.x, 0.002);
        c = mix(c, B, front ? IN((p.y - 1.33) * 0.42 - ax) : 0.0);
      } else if (style == ${g.SPORT} || style == ${g.TIE}) {                                  // ז'קט עם רוכסן
        if (style == ${g.SPORT}) { c = mix(c, B, IN(p.y - 1.315 - ax * 0.12)); c = mix(c, vec3(0.75), IN(0.006 - abs(p.y - 1.308 - ax * 0.12))); }
        if (front) { c = mix(c, vec3(0.30), LINE(p.x, 0.0035)); c *= 1.0 - 0.35 * LINE(abs(p.x) - 0.006, 0.0015); }
        if (front && tile == ${p.TOP}) c *= 1.0 - 0.35 * LINE((ax - 0.10) - (p.y - 1.05) * 0.35, 0.002) * step(abs(p.y - 1.05), 0.05);
      } else {                                                                                       // סוודר / אפודה סרוגה: צווארון וי
        float v = (p.y - (vs ? 1.22 : 1.31)) * 0.40 - ax;
        if (front) { c = mix(c, A * 0.72, IN(v + 0.013)); c = mix(c, B, IN(v)); if (vs) { float by = mod(p.y, 0.075) - 0.0375; c *= 1.0 - 0.3 * LINE(p.x, 0.0015) * step(v, 0.0); } }
        else c = mix(c, B, IN(p.y - 1.468));
        c *= 1.0 - 0.10 * near * smoothstep(0.2, 0.9, sin(p.x * 420.0)) * (front ? step(v, 0.0) : 1.0);
        if (tile == ${p.SKIRT}) c *= 1.0 - 0.18 * IN(0.895 - p.y);
      }
    } else {
      float lo = coat ? 1.20 : 1.10;                                                                  // הכפתור העליון
      float v = (p.y - lo) * (coat ? 0.24 : 0.23) - ax;                                              // המפתח בחזית
      if (front) {
        float lap = v + mix(0.0, 0.050, smoothstep(lo, lo + 0.14, p.y));
        c = mix(c, A * 1.35 + 0.006, IN(lap) * step(lo, p.y));                                        // דש
        c *= 1.0 - 0.55 * LINE(lap, 0.0022) * step(lo, p.y);
        c *= 1.0 - 0.5 * LINE(p.y - 1.375 + (ax - 0.09) * 0.55, 0.002) * IN(lap) * step(1.3, p.y);   // החריץ בדש
        vec3 s2 = B;
        s2 *= 1.0 - 0.25 * LINE(ax - 0.014, 0.0012);
        s2 = mix(s2, B * 0.4, IN(0.0045 - length(vec2(p.x, mod(p.y, 0.085) - 0.0425))) * near);
        if (style == ${g.TIE}) s2 = mix(s2, vec3(0.035, 0.04, 0.075), IN(0.012 + 0.016 * smoothstep(1.44, 1.15, p.y) - ax));
        s2 *= 0.80 + 0.20 * smoothstep(0.0, 0.03, v);
        if (tile == ${p.TOP}) c = mix(c, s2, IN(v) * step(lo, p.y));
        c *= 1.0 - 0.55 * LINE(p.x - 0.010, 0.0022) * step(p.y, lo);                                  // סגירת המעיל
        float by = coat ? mod(p.y - lo, 0.13) : p.y - (lo - 0.012);
        if (p.y < lo && p.y > 0.7) c = mix(c, A * 0.3 + 0.03, IN(0.0085 - length(vec2(ax - (coat ? 0.045 : 0.0), coat ? by - 0.065 : (p.y > 1.0 ? by : p.y - 0.985)))) * near);
        c *= 1.0 - 0.45 * LINE(p.y - 0.955 - (ax - 0.11) * 0.15, 0.003) * step(0.065, ax) * step(ax, 0.150);  // כיס
        if (jk && tile == ${p.SKIRT}) c = mix(c, B * 0.55, IN((0.925 - p.y) * 0.42 - ax));            // הז'קט נפתח למטה
      } else {
        c = mix(c, B, IN(p.y - 1.478));
        c *= 1.0 - 0.4 * LINE(p.x, 0.0018) * step(p.y, coat ? 0.95 : 0.93);                           // שסע בגב
      }
    }
    if ((fl & ${m.PACK}) != 0 && front) c = mix(c, vec3(0.035), IN(0.017 - abs(ax - 0.105)) * IN(p.y - 1.08)); // רצועות התרמיל
  } else if (tile == ${p.SLEEVE}) {
    bool over = (fl & ${m.JACKET|m.COAT|m.SWEATER}) != 0;
    c *= 1.0 - 0.13 * near * (0.5 + 0.5 * sin(p.y * 150.0 + p.z * 60.0)) * smoothstep(0.09, 0.0, abs(p.y - 1.11)); // קפלי המרפק
    if (!over) {
      if (pat == 1 && (fl & ${m.VEST}) == 0) c = mix(c, B, 0.45 * near * smoothstep(0.55, 0.8, sin(p.z * 330.0)));
      else if (pat == 2 && (fl & ${m.VEST}) == 0) { float q = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.z * 190.0)), r = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(p.y * 190.0)); c = mix(c, B, 0.27 * mix(1.0, q + r, near)); }
      else if (pat == 3) c = mix(c, B, IN(sin(p.y * 62.0) * 0.016 - 0.004));
      c *= 1.0 - 0.25 * LINE(p.y - 0.925, 0.0016);
    } else {
      if (style == ${g.SPORT} && (fl & ${m.SWEATER}) != 0) c = mix(c, vec3(0.75), IN(0.007 - abs(p.z)) * step(0.19, ax));
      if ((fl & ${m.JACKET|m.COAT}) != 0) c = mix(c, B, IN(0.889 - p.y));                           // חפת לבנה
      else c *= 1.0 - 0.2 * IN(0.915 - p.y);
    }
  } else if (tile == ${p.PELV}) {
    float belt = IN(p.y - 0.930);
    c = mix(c, vec3(0.020, 0.017, 0.015), belt);
    if (front) c = mix(c, vec3(0.42, 0.40, 0.36), belt * IN(0.018 - ax) * IN(0.011 - abs(p.y - 0.946)));
    if (front) c *= 1.0 - 0.35 * LINE(p.x, 0.0015);
  } else if (tile == ${p.PANTS}) {
    float cx = ax - 0.088;
    c *= 1.0 + 0.10 * near * LINE(cx, 0.003) * step(0.0, p.z);                                        // קפל הגיהוץ
    float wr = smoothstep(0.10, 0.0, abs(p.y - 0.48)) + 1.2 * smoothstep(0.24, 0.08, p.y);
    c *= 1.0 - 0.13 * near * wr * (0.5 + 0.5 * sin(p.y * 135.0 + p.x * 70.0 + p.z * 30.0));
    c *= 1.0 - 0.35 * LINE((ax - 0.125) - (p.y - 0.83) * 0.3, 0.002) * step(0.77, p.y) * step(0.0, p.z);
    if ((fl & ${m.TZITZIT}) != 0) {                                                                   // ציציות בצדדים
      float tx = p.z - 0.040 - 0.004 * sin(p.y * 46.0) - (p.y - 0.8) * 0.12;
      float t = max(IN(0.0019 - abs(tx)), max(IN(0.0017 - abs(tx - 0.0075 - (0.86 - p.y) * 0.06)), IN(0.0017 - abs(tx + 0.0065 + (0.86 - p.y) * 0.05))));
      c = mix(c, vec3(0.62, 0.61, 0.57), t * step(0.10, ax) * IN(p.y - 0.70) * near);
    }
  } else if (tile == ${p.SHOE}) {
    pedRough = 0.45;
    bool sport = (fl & ${m.TUCK|m.JACKET|m.COAT}) == 0;
    c = sport ? (A.r > 0.24 ? vec3(0.33, 0.33, 0.34) : A.r > 0.10 ? vec3(0.10, 0.065, 0.04) : vec3(0.045, 0.048, 0.06)) : vec3(0.022, 0.019, 0.017);
    c = mix(c, sport ? vec3(0.48) : vec3(0.012), IN(0.017 - p.y));
    if (sport && p.z > 0.02 && p.z < 0.11) c = mix(c, vec3(0.5), 0.6 * LINE(mod(p.z, 0.022) - 0.011, 0.002) * step(0.05, p.y));
  } else if (tile == ${p.HAND}) {
    pedRough = 0.7;
    float fz = mod(p.z + 0.0095, 0.0175) - 0.00875;
    c *= 1.0 - 0.35 * LINE(fz, 0.0014) * step(p.y, 0.783);                                            // אצבעות
  } else if (tile == ${p.SKIN} || tile == ${p.NECK}) {
    pedRough = 0.7;
  } else if (tile == ${p.HAT}) {
    if ((fl & ${m.HAT|m.CAP}) == ${m.HAT|m.CAP}) { pedRough = 0.35; c *= 1.0 + 0.12 * near * IN(0.012 - ax) * step(1.71, p.y) - 0.3 * IN(1.699 - p.y); } // קסדה: רכס באמצע, שוליים
    else if ((fl & ${m.HAT}) != 0) {
      pedRough = 0.72;
      float rb = IN(p.y - 1.702) * IN(1.726 - p.y) * step(length(p.xz * vec2(1.0, 0.833)), 0.0895);
      c = mix(c, vec3(0.006), rb);
    } else if ((fl & ${m.CAP}) != 0) { c *= 1.0 - 0.25 * LINE(ax - 0.028, 0.0015); if (p.z > 0.1) c *= 0.7; }
    else if ((fl & ${m.BEANIE}) != 0) c *= 1.0 - 0.22 * near * smoothstep(0.0, 0.8, sin(atan(p.x, p.z) * 46.0)) - 0.12 * IN(1.712 - p.y);
    else if ((fl & ${m.FLATCAP}) != 0) c *= 1.0 - 0.18 * near * smoothstep(0.3, 0.9, sin(p.x * 260.0) * sin(p.z * 260.0));
    else {
      float r = length(vec2(p.x, (p.z + 0.016) * 0.833)), R = (fl & ${m.LONG}) != 0 ? 0.074 : 0.060;
      c = mix(c, c * 0.6 + 0.07, 0.55 * near * IN(r - R + 0.009));
      if (vPedI.z >= 64) c = mix(c, B, max(IN(r - R), IN(1.704 - p.y)));
    }
  } else if (tile == ${p.HAIR}) c = B;
  else if (tile == ${p.PACK}) {
    c *= 1.0 - 0.4 * LINE(p.y - 1.20 - 0.02 * cos(p.x * 12.0), 0.004);
    if (p.z < -0.2) c *= 1.0 - 0.4 * LINE(max(ax - 0.09, abs(p.y - 1.11) - 0.05), 0.003);
    pedRough = 0.75;
  } else if (tile == ${p.HELD}) {
    if ((fl & ${m.SHOPBAG}) != 0) { c = mix(vec3(0.72, 0.71, 0.68), A, IN(0.16 - abs(p.y + 0.55)) * step(abs(p.z), 0.52)); }
    else { c = vec3(0.045, 0.026, 0.016); c *= 1.0 - 0.45 * LINE(p.y + 0.34, 0.012); c = mix(c, vec3(0.5, 0.42, 0.2), IN(0.03 - length(vec2(p.z, p.y + 0.36))) * near); pedRough = 0.5; }
  } else if (tile == ${p.BOOK}) {
    c = mix(c, vec3(0.70, 0.66, 0.55), step(ax, 0.213) * step(0.183, ax));
    c = mix(c, vec3(0.55, 0.40, 0.14), LINE(max(abs(p.y - 1.10) - 0.085, abs(p.z - 0.085) - 0.06), 0.003));
  } else if (tile == ${p.METAL}) {
    float g = max(IN(0.006 - abs(mod(p.y, 0.05) - 0.025)), IN(0.006 - abs(mod(p.x + p.z, 0.05) - 0.025)));
    c = mix(vec3(0.09), vec3(0.55, 0.57, 0.60), mix(0.42, g, near)); pedRough = 0.45;
  } else if (tile == ${p.WOOD}) c = vec3(0.13, 0.062, 0.028);
  else if (tile == ${p.FRAME}) { // מסגרת העגלה: מוטות, ידית וגלגלים
    bool up = p.y > 0.7;
    if (up ? (p.y < 0.985 && abs(ax - 0.215) > 0.012) : (ax < 0.172 && abs(p.y - 0.13) > 0.012)) discard;
    c = up || p.y < 0.10 ? vec3(0.02) : vec3(0.42, 0.44, 0.46);
  } else if (tile == ${p.BIKE}) { // האופניים: צללית מצוירת על לוח (גלגלים, חישורים, שלדה) — השאר חתוך
    vec2 q = p.zy; const vec2 W0 = vec2(-0.52, 0.335), W1 = vec2(0.56, 0.335), CR = vec2(-0.04, 0.29), ST = vec2(-0.20, 0.86), HD = vec2(0.40, 0.88);
    #define SEG(a, b) length(q - (a) - ((b) - (a)) * clamp(dot(q - (a), (b) - (a)) / dot((b) - (a), (b) - (a)), 0.0, 1.0))
    vec2 dw = abs(q.x + 0.52) < abs(q.x - 0.56) ? q - W0 : q - W1; float rw = length(dw), t = max(0.0, fw * 0.8);
    float tyre = abs(rw - 0.315) - 0.022, rim = abs(rw - 0.285) - 0.008, hub = rw - 0.032;
    float spoke = max(rw - 0.29, abs(sin(atan(dw.y, dw.x) * 6.0 + 0.0)) * rw - 0.0045);
    float fr = min(min(SEG(CR, ST), SEG(CR, HD)), min(SEG(ST, HD), min(SEG(W0, CR), SEG(W0, ST - vec2(0.0, 0.10))))) - 0.017;
    fr = min(fr, min(SEG(W1, HD + vec2(-0.02, 0.10)) - 0.015, length(q - CR) - 0.075));
    float all = min(min(tyre, rim), min(hub, min(spoke, fr)));
    if (all > t) discard;
    c = fr <= min(tyre, rim) && fr < t ? A : tyre < t ? vec3(0.02) : vec3(0.45, 0.46, 0.48); pedRough = 0.5;
  } else if (tile == ${p.HAND}) { // קווי האצבעות והציפורניים — ציור בלבד
    float z = p.z - 0.010, k = smoothstep(0.800, 0.780, p.y) * near;
    c *= 1.0 - 0.34 * k * (1.0 - smoothstep(0.0007, 0.0024, abs(abs(z) - 0.0165) - 0.0002)) - 0.34 * k * (1.0 - smoothstep(0.0009, 0.0026, abs(z)));
    c *= mix(vec3(1.0), vec3(1.06, 0.93, 0.90), smoothstep(0.80, 0.74, p.y));
  } else if (tile == ${p.BLACK}) c = vec3(0.022);
  else if (tile == ${p.SHADOW}) {
    float r = length(p.xz) / 0.3;
    float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (r > 0.72 + 0.28 * d) discard;
    return vec3(0.075, 0.078, 0.09);
  }
  return c * vPedR.w;
}
`;function H(){let e=new l({color:16777215,roughness:.82,metalness:0});return e.name=`peds`,e.userData.glow={value:0},e.userData.time={value:0},e.onBeforeCompile=t=>{t.uniforms.uPedGlow=e.userData.glow,t.uniforms.uPedTime=e.userData.time,t.vertexShader=z+t.vertexShader.replace(`#include <beginnormal_vertex>`,B).replace(`#include <begin_vertex>`,`vec3 transformed = pp;`),t.fragmentShader=V+t.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
 vec3 pedC = pedPaint(); diffuseColor.rgb *= pedC;`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
 roughnessFactor = pedRough;`).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
 totalEmissiveRadiance += pedC * uPedGlow;`)},e.customProgramCacheKey=()=>`peds-v2`,e}var U=[`iShirt`,`iPants`,`iSkin`,`iAcc`,`iAnim`,`iCoat`,`iBody`];function W(e){let t=e.kind===`kid`||e.h<1.45,n=e.kind===`old`,r=!t&&(e.kind===`teen`||e.kind===`bochur`||e.kind===`bachur`),i=e.h*971.3%1,a=e.h*377.7%1,o=T((e.h-1.08)/.34);return e.broad??=t?1.02-o*.12+i*.06:r?.84+i*.12:.92+i*.2,e.belly??=!t&&!r&&a>.55?.02+i*.055:0,e.head??=t?1.42-o*.2:r?1.03:1,e.leg??=t?.82+o*.08:n?.95:1,e.stoop??=n?.06+a*.14:0,e.coat??=e.acc,e.style??=0,e.pat??=0,e.hip=1.5885/(.815*e.leg+.085+.6+.265*e.head),e}var G=(e,t,n,r,i,a)=>{let o=e.array,s=t*4;o[s]=n,o[s+1]=r,o[s+2]=i,o[s+3]=a};function K(e,t,n,r=0,i=0,a=0,o=0){n.hip===void 0&&W(n),G(e.iShirt,t,n.shirt[0],n.shirt[1],n.shirt[2],n.pat),G(e.iPants,t,n.pants[0],n.pants[1],n.pants[2],n.leg),G(e.iSkin,t,n.skin[0],n.skin[1],n.skin[2],n.hair),G(e.iAcc,t,n.acc[0],n.acc[1],n.acc[2],n.flags),G(e.iCoat,t,n.coat[0],n.coat[1],n.coat[2],n.style),G(e.iBody,t,n.broad,n.belly,n.head,n.stoop),G(e.iAnim,t,r,i,a,o)}function q(e,t,n=`peds`){let r=H(),i=(e,t,n)=>{u(e,U,t);let i=new a(e,r,t);return i.instanceMatrix.setUsage(s),i.count=0,i.frustumCulled=!1,i.userData.shadow=!1,i.castShadow=!1,i.receiveShadow=!0,i.name=n,i};return{near:i(P(),e,n+`-near`),far:i(L(),t,n+`-far`),material:r}}export{g as a,d as c,u as d,_ as i,W as l,h as n,H as o,U as r,q as s,m as t,K as u};