// בית השכן (גרסה 7) מבחוץ: הנתונים (data/home/n7_near.nv, ‏n7_far.nv) → גאומטריות לחומר של הבית (../material.js): צבע לקודקוד, סוג חומר, אור חלון.
// near — אבן, גג, מעקות, פרגולות, חצר וריהוט · glass — חלונות ווילונות (מוסתרים כשהשחקן בפנים) · far — מרחוק, רשת אחת.
import * as THREE from 'three';
import { read, readIndex } from './decode.js';

export function extGeometry(P, name) {
  const q = 1 / P.H.m[name], pos = read(P, name + '.p', Float32Array, { f: (v) => v * q }), n = pos.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(read(P, name + '.n', Int8Array), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(read(P, name + '.c', Uint16Array, { signed: false, f: (v) => (v * v / 65025) * 65535 }), 3, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(read(P, name + '.k', Uint8Array), 1));
  g.setAttribute('aBake', new THREE.BufferAttribute(read(P, name + '.b', Uint8Array, { signed: false }), 1, true));
  g.setIndex(new THREE.BufferAttribute(readIndex(P, name + '.i', n), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
