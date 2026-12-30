// הרכבים באולם של סוכנות הרכב (r7-dealer): בדיוק הרכבים של הכביש — אותם בונים ואותם חומרים (צבע עם לכה, זכוכית שרואים דרכה את המושבים, חישוקים, פנסים).
// העלות: קריאת ציור אחת לצבע של כל רכב, ועוד ארבע לכולם יחד (זכוכית, פרטים וגלגלים, פנסים, צל מגע). הבמה המסתובבת — קבוצה משלה, באותו מבנה.
// הגאומטריה נבנית ב-Worker (dealer_carsgeo.js).
import * as THREE from 'three';
import { mkInfo } from '../../vehicles/specs.js';
import { LOOK } from '../../vehicles/geo.js';
import { paintMaterial, glassMaterial, detailMaterial, lightMaterial } from '../../vehicles/materials.js';
import { offload } from '../../../core/interior_offload.js';

/** list: [{type, color, at: [x, z, yaw], y}] (yaw של ערכת החדרים). env — מפת הסביבה של render. sync — בלי Worker (בדיקות). מחזיר {group, tris, calls, dispose} */
export async function realCars(list, { env, sync = false, pause = async () => {} }) {
  const args = { list: list.map((q) => ({ type: q.type, at: q.at, y: q.y || 0 })) }, G = sync ? (await import('./dealer_carsgeo.js')).carsGeo(args.list) : await offload('dealer.cars', args); await pause();
  const group = new THREE.Group(), own = []; group.name = 'dealer-cars';
  const add = (geo, mat, name, order, shared) => { const me = new THREE.Mesh(geo, mat); me.name = 'dealer-' + name; me.renderOrder = order; me.matrixAutoUpdate = false; group.add(me); own.push(geo); if (!shared) own.push(mat); return me; };
  G.cars.forEach((c, i) => {
    if (c.look && !LOOK.has(c.id)) LOOK.set(c.id, c.look); // המרווחים והקשתות לחומר הצבע — חושבו ב-Worker
    const paint = paintMaterial(new THREE.Color(list[i].color), env, c.id); if (paint.userData.U && paint.userData.U.uOcc) paint.userData.U.uOcc.value = 0; // בלי נהג
    add(c.shell, paint, c.id, 0).matrix.fromArray(c.m);
  });
  await pause(); add(G.detail, detailMaterial(env), 'detail', 0, true); /* חומר הפרטים משותף לכל רכבי המשחק */ add(G.lights, lightMaterial(env, 'dealer'), 'lights', 0); add(G.glass, glassMaterial(env), 'glass', 2);
  const sh = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); sh.name = 'dealer-shadow'; add(G.shadow, sh, 'shadow', 1);
  return { group, tris: G.tris, calls: group.children.length, dispose() { for (const o of own) o.dispose(); group.removeFromParent(); } };
}
export const carInfo = (type) => mkInfo(type);
