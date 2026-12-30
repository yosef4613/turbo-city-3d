// בית השכן (גרסה 7) מבחוץ: הנתונים (data/home/n7_near.nv, ‏n7_far.nv) → גאומטריות לחומר של הבית (../material.js): צבע לקודקוד, סוג חומר, אור חלון.
// near — אבן, גג, מעקות, פרגולות, חצר וריהוט · glass — חלונות ווילונות (מוסתרים כשהשחקן בפנים) · far — מרחוק, רשת אחת.
import * as THREE from 'three';
import { heightAt } from '../../../shared/terrain.js';
import { SITE, lotDist } from '../../../shared/homesite.js';
import { read, readIndex } from './decode.js';

// תחתית הקירות התומכים יורדת אל הקרקע: דרך הגבעה המיושרת (r5-player-fix) עוברת מדרום למגרש כ־5 מ' מתחת לחצר,
// והקירות של הדגם נגמרים 2–2.8 מ' מתחתיה. האבן מצוירת לפי המקום, ולכן אין מתיחה
function footings(pos) {
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] > -0.5 || Math.abs(lotDist(pos[i], pos[i + 2])) > 1.6) continue;
    let g = 0; for (const [a, b] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8], [1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) g = Math.min(g, heightAt(SITE.ox + pos[i] + a, SITE.oz + pos[i + 2] + b) - SITE.base);
    pos[i + 1] = Math.min(pos[i + 1], g - 0.6);
  }
}

export function extGeometry(P, name) {
  const q = 1 / P.H.m[name], pos = read(P, name + '.p', Float32Array, { f: (v) => v * q }), n = pos.length / 3, g = new THREE.BufferGeometry();
  if (name !== 'glass') footings(pos);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(read(P, name + '.n', Int8Array), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(read(P, name + '.c', Uint16Array, { signed: false, f: (v) => (v * v / 65025) * 65535 }), 3, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(read(P, name + '.k', Uint8Array), 1));
  g.setAttribute('aBake', new THREE.BufferAttribute(read(P, name + '.b', Uint8Array, { signed: false }), 1, true));
  g.setIndex(new THREE.BufferAttribute(readIndex(P, name + '.i', n), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
