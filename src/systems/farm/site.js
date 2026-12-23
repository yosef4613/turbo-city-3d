// זמני: בלי מבנים עד שהאתר המלא מוכן
import * as THREE from 'three';
export function createSite() { const group = new THREE.Group(); return { build() {}, frame() {}, ready: true, group, statics: [], doors: {}, setDoor() {}, setApples() {}, setOwned() {}, dispose() {} }; }
