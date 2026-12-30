import * as THREE from 'three';
let m = null;
export const mergeColor = () => m || (m = Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide }), { name: 'dive-gear' }));
