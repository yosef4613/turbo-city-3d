// סימון הכניסה לבית של יוסף (r2-unstuck, "הדלת של הבית"): שלט בתחילת השביל (מול הרחוב) עם חץ אל הדלת, לוחית שם ליד
// הדלת, והילת אור סביב הפנסים ועל המפתן — נראות רק בלילה. השטיח, הפנסים ונורת הגגון — בגיאומטריה של הבית (exterior.js).
// מהמשחק הקודם (030_B4 houseType + 074zz8_home_in doorMarks): פנס ליד הדלת עם הילה ‎rgba(255,225,160,.25) בלילה, שלט מספר
// בכחול ‎#2f4a6a עם אותיות לבנות, ו-"F · הבית" ליד הדלת. כאן — בתלת־ממד, בטקסטורות שמצוירות בקוד (בלי קובצי תמונה).
// הכול במרחב המקומי של קבוצת הבית (group): X/Z מקומיים, Y מעל הבסיס (Hb).
import * as THREE from 'three';

function canvasTex(w, h, draw) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// השלט בתחילת השביל: "הבית של יוסף · הנביאים 5" + חץ אל הדלת (arrowDir: 1 = ימינה, ‎-1 = שמאלה)
function signTexture(arrowDir) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2f4a6a'; roundRect(g, 0, 0, w, h, 26); g.fill();
    g.strokeStyle = '#f4efe6'; g.lineWidth = 10; roundRect(g, 12, 12, w - 24, h - 24, 18); g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = '700 64px Arial, sans-serif';
    g.fillText('הבית של יוסף', w / 2 + 30 * arrowDir * -1, 92);
    g.font = '600 40px Arial, sans-serif';
    g.fillStyle = '#d7e4f2';
    g.fillText('הנביאים 5 · הכניסה', w / 2 + 30 * arrowDir * -1, 172);
    // חץ
    const ax = arrowDir > 0 ? w - 70 : 70, ay = h / 2;
    g.fillStyle = '#ffe08a';
    g.beginPath();
    g.moveTo(ax + 36 * arrowDir, ay); g.lineTo(ax - 10 * arrowDir, ay - 40); g.lineTo(ax - 10 * arrowDir, ay - 16);
    g.lineTo(ax - 40 * arrowDir, ay - 16); g.lineTo(ax - 40 * arrowDir, ay + 16); g.lineTo(ax - 10 * arrowDir, ay + 16);
    g.lineTo(ax - 10 * arrowDir, ay + 40); g.closePath(); g.fill();
  });
}
function plateTexture() {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f4efe6'; roundRect(g, 0, 0, w, h, 14); g.fill();
    g.strokeStyle = '#2c5a8a'; g.lineWidth = 6; roundRect(g, 8, 8, w - 16, h - 16, 10); g.stroke();
    g.fillStyle = '#2c5a8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = '700 40px Arial, sans-serif'; g.fillText('משפחת יוסף', w / 2, 50);
    g.font = '600 26px Arial, sans-serif'; g.fillText('ברוכים הבאים', w / 2, 92);
  });
}
function glowTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,236,190,1)');
    r.addColorStop(0.35, 'rgba(255,225,160,0.55)');
    r.addColorStop(1, 'rgba(255,225,160,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

// door: {x, z, ry} (מקומי) · sign: {x, z, y, ry, arrow} — מיקום השלט מול הרחוב · doorY: גובה המפתן (0)
export function buildEntrance({ door, sign }) {
  const root = new THREE.Group();
  root.name = 'home-entrance';
  const mats = [], texs = [], glows = [];
  const add = (m) => { mats.push(m); return m; };

  // --- השלט בתחילת השביל: עמוד, מסגרת, לוח עם טקסט (שני הצדדים) ---
  if (sign) {
    const g = new THREE.Group();
    g.position.set(sign.x, sign.y, sign.z);
    g.rotation.y = sign.ry;
    g.scale.setScalar(1.35); // קריא מהרחוב
    const postM = add(new THREE.MeshStandardMaterial({ color: 0x3a3f3c, roughness: 0.6, metalness: 0.5 }));
    for (const px of [-0.72, 0.72]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.08), postM);
      post.position.set(px, 1.05, 0);
      g.add(post);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.82, 0.05), postM);
    back.position.set(0, 1.62, 0);
    g.add(back);
    const st = signTexture(sign.arrow || 1); if (st) texs.push(st);
    const faceM = add(new THREE.MeshBasicMaterial({ map: st, color: 0xffffff, toneMapped: false }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), faceM);
    face.position.set(0, 1.62, 0.03);
    g.add(face);
    const st2 = signTexture(-(sign.arrow || 1)); if (st2) texs.push(st2);
    const faceM2 = add(new THREE.MeshBasicMaterial({ map: st2, color: 0xffffff, toneMapped: false }));
    const face2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), faceM2);
    face2.position.set(0, 1.62, -0.03);
    face2.rotation.y = Math.PI;
    g.add(face2);
    // פנס קטן מעל השלט
    const capM = add(new THREE.MeshBasicMaterial({ color: 0xfff2d8, toneMapped: false }));
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.12), capM);
    cap.position.set(0, 2.08, 0.06);
    g.add(cap);
    g.userData.faces = [faceM, faceM2];
    g.userData.cap = capM;
    root.add(g);
    root.userData.sign = g;
    glows.push({ x: sign.x + Math.sin(sign.ry) * 0.25, y: sign.y + 1.9, z: sign.z + Math.cos(sign.ry) * 0.25, s: 1.6, k: 0.75 });
  }

  // --- ליד הדלת (במסגרת הדלת: ‎+z = החוצה) ---
  if (door) {
    const dg = new THREE.Group();
    dg.position.set(door.x, 0, door.z);
    dg.rotation.y = door.ry;
    const pt = plateTexture(); if (pt) texs.push(pt);
    const plateM = add(new THREE.MeshBasicMaterial({ map: pt, color: 0xffffff, toneMapped: false }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), plateM);
    plate.position.set(0.85, 1.42, 0.03); // מתחת לפנס הימני (בצד השמאלי יש חלון)
    dg.add(plate);
    dg.userData.plate = plateM;
    root.add(dg);
    root.userData.door = dg;
    // ההילות — בעולם המקומי של הבית
    const c = Math.cos(door.ry), s = Math.sin(door.ry);
    const loc = (x, z) => ({ x: door.x + x * c + z * s, z: door.z - x * s + z * c });
    for (const lx of [0.85, -0.85]) { const p = loc(lx, 0.2); glows.push({ x: p.x, y: 1.97, z: p.z, s: 1.3, k: 1 }); }
    const pc = loc(0, 0.62); glows.push({ x: pc.x, y: 2.35, z: pc.z, s: 1.0, k: 0.7 });
    // אור על המפתן והשטיח (כתם על הרצפה)
    const gt = glowTexture(); if (gt) texs.push(gt);
    const poolM = add(new THREE.MeshBasicMaterial({ map: gt, color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), poolM);
    pool.rotation.x = -Math.PI / 2;
    const pp = loc(0, 0.5);
    pool.position.set(pp.x, 0.115, pp.z);
    pool.rotation.z = door.ry;
    pool.renderOrder = 2;
    root.add(pool);
    root.userData.pool = poolM;
  }

  // הילות (Sprite, חיבור אור) — רק בלילה
  if (glows.length) {
    const gt = glowTexture(); if (gt) texs.push(gt);
    const spM = add(new THREE.SpriteMaterial({ map: gt, color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    for (const q of glows) {
      const sp = new THREE.Sprite(spM);
      sp.position.set(q.x, q.y, q.z);
      sp.scale.set(q.s, q.s, 1);
      sp.renderOrder = 3;
      root.add(sp);
    }
    root.userData.halo = spM;
  }

  return {
    group: root,
    // nf: 0 (יום) … 1 (לילה)
    update(nf) {
      const u = root.userData;
      if (u.halo) u.halo.opacity = 0.85 * nf;
      if (u.pool) u.pool.opacity = 0.55 * nf;
      // ביום הלוחות "מוארים" פחות (חומר בסיסי בלי תאורה) — כדי שלא ייראו זוהרים בשמש
      const day = 0.78 + 0.22 * nf;
      if (u.sign) { for (const m of u.sign.userData.faces) m.color.setScalar(day); u.sign.userData.cap.color.setRGB(0.55 + 0.45 * nf, 0.53 + 0.42 * nf, 0.5 + 0.35 * nf); }
      if (u.door) u.door.userData.plate.color.setScalar(day);
    },
    dispose() {
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
