// נקודות על הקירות של חדר מתומן (כמו face ב-rooms/lighthouse.js): deg — 0 צפון (פנימה), 90 מזרח, 180 אל הדלת, 270 מערב · out — מטרים מהקיר · u — ימינה במבט מהמרכז
import { CZ } from '../plan.js';
export const face = (hw, deg, out = 0, u = 0) => { const a = (deg * Math.PI) / 180, d = hw - 0.08 - out; return { x: Math.sin(a) * d + Math.cos(a) * u, z: CZ - Math.cos(a) * d + Math.sin(a) * u, yaw: a + Math.PI }; };
