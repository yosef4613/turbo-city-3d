// "בובה" של עצם מהסצנה (קומפילציה וציור ראשון מאחורי מסך הטעינה): אותם גאומטריה, חומר, מטריצות ו-userData, בלי ילדים ובלי הורה.
// לא Object.create(o): עצם שמשמש אב־טיפוס מקבל ב-V8 מבנה פנימי (map) משלו לתמיד. אחרי מסך הטעינה היו כך ~590 מבנים שונים בסצנה
// במקום ~27, וכל לולאה עליה (projectObject של three, מטריצות, צל) רצה בלי המטמון של V8 — פי 3 זמן בכל פריים, לאורך כל המשחק.
import * as THREE from 'three';

const OWN = new Set(['modelViewMatrix', 'normalMatrix', 'parent', 'children', 'tcMw', 'tcSh']);
export function meshProxy(o) {
  const p = Object.create(Object.getPrototypeOf(o));
  for (const k of Reflect.ownKeys(o)) if (!OWN.has(k)) Object.defineProperty(p, k, Object.getOwnPropertyDescriptor(o, k));
  // כמו ב-Object3D: לא ניתנות להחלפה, אבל לבובה יש משלה — הציור שלה לא כותב על המטריצות של המקור
  Object.defineProperties(p, { modelViewMatrix: { value: new THREE.Matrix4() }, normalMatrix: { value: new THREE.Matrix3() } });
  p.parent = null; p.children = [];
  return p;
}
