// זמני
import * as THREE from 'three';
export const IMPL = Object.fromEntries(['plow', 'seeder', 'sprayer', 'harvester'].map((k) => [k, { width: 4.4, back: 3, name: k }]));
export function createImplement() { const g = new THREE.BoxGeometry(4.4, 0.4, 1).toNonIndexed(); g.translate(0, 0.4, 2.8); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.4), 3)); return { body: g }; }
