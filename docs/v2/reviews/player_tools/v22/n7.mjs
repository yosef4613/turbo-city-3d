import {go,S,fs} from './pre.mjs';const [,,tag,warm='0',q='low']=process.argv;const g=await go('p_m03',{w:960,h:540});const w=g.w;
await g.ev(q=>{const T=window.__TC3D;T.settings.set('quality',q);T.setTime(12);T.api('player').teleport(3321,819.2,1.57)},q);await w(+warm+3000);
await g.ev(()=>window.__TC3D.api('player').teleport(3332.4,839.38,1.57));await w(3000);
await g.K.down('KeyW');await w(1800);await g.K.up('KeyW');for(let i=0;i<40;i++){await w(500);if(await g.ev(()=>/פעולה: לישון/.test(document.body.innerText)))break}await w(5000);
const d=await g.ev(()=>{const T=window.__TC3D;const R=T.api('render');const sc=(typeof R.scene==='function'?R.scene():R.scene)||T.scene;let m=null;sc.traverse(o=>{if(o.name==='n7-inside')m=o});if(!m)return 'לא בפנים';const G=m.geometry,A=G.attributes,I=G.index.array,L={};
 const names=Object.keys(A).map(k=>k+':'+A[k].itemSize);
 let t=null;const mat=m.material;const u=mat.uniforms||{};let tex=null;const seen=new Set();const find=(o,d)=>{if(!o||typeof o!=='object'||seen.has(o)||d>4)return;seen.add(o);if(o.isDataArrayTexture&&!tex)tex=o;for(const k in o){try{const v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&!v.isObject3D&&k!=='parent')find(v,d+1)}catch{}}};find(mat,0);
 let al=null;if(tex&&tex.image&&tex.image.data){const {data,width,height,depth}=tex.image;al=[];for(let i=0;i<depth;i++){let s=0;for(let k=0;k<200;k++)s+=data[(i*width*height+((k*997)%(width*height)))*4+3];al.push(Math.round(s/200))}}
 return {names,al,tex:!!tex}});
console.log(tag,JSON.stringify(d).slice(0,900),g.warn.slice(0,4),g.errors);await g.page.screenshot({path:S+'/live/'+tag+'.jpg',type:'jpeg',quality:80});await g.K.down('KeyS');await w(900);await g.K.up('KeyS');await w(800);await g.page.screenshot({path:S+'/live/'+tag+'b.jpg',type:'jpeg',quality:80});process.exit(0);
