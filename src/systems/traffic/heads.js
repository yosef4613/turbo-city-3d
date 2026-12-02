// תנועה — ראשי הרמזור המוארים. city המלאה מציירת עמודים וראשים משלה (ושואלת את traffic.signal) — אז כאן לא מציירים כלום.
// כש-city בגיבוי או עוד stub: עמוד עם זרוע וראש בן 3 עדשות לכל זרוע נכנסת, Instanced (4 קריאות ציור לכל העיר).
// העדשה הדולקת זוהרת (MeshBasic, בלי tone mapping — ה-bloom תופס אותה בלילה); העדכון — 6 פעמים בשנייה, רק עד 380 מ'.
import * as THREE from 'three';

const ON = { red: new THREE.Color(5.5, 0.35, 0.25), yellow: new THREE.Color(5.2, 3.3, 0.35), green: new THREE.Color(0.35, 4.6, 1.6) };
const OFF = { red: new THREE.Color(0.18, 0.04, 0.03), yellow: new THREE.Color(0.17, 0.12, 0.02), green: new THREE.Color(0.03, 0.14, 0.06) };
const SLOTS = ['red', 'yellow', 'green'];

export function createHeads({ ctx, net, root, signalOf }) {
  let group = null;
  let heads = [];
  let lens = null;
  let tick = 0;
  let built = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cityDraws = () => ctx.status && ctx.status('city') === 'ok';

  function build() {
    built = true;
    heads = [];
    const H = (x, z) => ctx.api('world').heightAt(x, z) || 0;
    net.signals.forEach((sg, si) => {
      for (const arm of sg.arms) {
        // נקודת הקצה של הזרוע (קו העצירה), בצד ימין של הנכנסים
        const back = Math.max(0, arm.trim - arm.margin + 0.4);
        const rx = arm.dz, rz = -arm.dx; // ימין לכיוון הנכנס (‎-dx, ‎-dz)
        const off = arm.hw + 0.9;
        const x = sg.x + arm.dx * back + rx * off, z = sg.z + arm.dz * back + rz * off;
        heads.push({ si, phase: arm.phase, x, z, y: H(x, z) + 0.15, dx: arm.dx, dz: arm.dz, rx, rz, arm: Math.min(arm.hw - 0.6, 6.5), state: '' });
      }
    });
    const n = heads.length;
    if (!n) return;
    group = new THREE.Group();
    group.name = 'signal-heads';
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.55, metalness: 0.6 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6, metalness: 0.3 });
    // עמוד + זרוע (גאומטריה אחת, מקומית: הזרוע לכיוון ‎-x = מעל הכביש)
    const poleG = new THREE.CylinderGeometry(0.1, 0.13, 5.6, 8).translate(0, 2.8, 0);
    const armG = new THREE.BoxGeometry(1, 0.12, 0.12).translate(-0.5, 5.35, 0);
    const poles = new THREE.InstancedMesh(poleG, dark, n);
    const arms = new THREE.InstancedMesh(armG, dark, n);
    const housG = new THREE.BoxGeometry(0.36, 1.05, 0.28);
    const hous = new THREE.InstancedMesh(housG, housingMat, n * 2);
    const lensG = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12).rotateX(Math.PI / 2);
    lens = new THREE.InstancedMesh(lensG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * 6);
    let hi = 0, li = 0;
    heads.forEach((h, k) => {
      // הפנים של הראש — אל הנכנסים (כיוון הזרוע החוצה: dx,dz)
      const yaw = Math.atan2(h.dx, h.dz);
      q.setFromAxisAngle(up, yaw);
      // עמוד
      m4.compose(pos.set(h.x, h.y, h.z), q.setFromAxisAngle(up, Math.atan2(-h.rz, h.rx)), sc.set(1, 1, 1));
      poles.setMatrixAt(k, m4);
      m4.compose(pos.set(h.x, h.y, h.z), q, sc.set(h.arm, 1, 1));
      // הזרוע: מכוונת לצד שמאל של הנכנסים (אל מעל הכביש)
      const armYaw = Math.atan2(-h.rz, h.rx);
      m4.compose(pos.set(h.x, h.y, h.z), q.setFromAxisAngle(up, armYaw), sc.set(h.arm, 1, 1));
      arms.setMatrixAt(k, m4);
      h.lens = [];
      // שני ראשים: על העמוד (2.9 מ') ובקצה הזרוע (5.0 מ')
      const spots = [[h.x, h.y + 2.9, h.z], [h.x - h.rx * h.arm * 0.92, h.y + 4.75, h.z - h.rz * h.arm * 0.92]];
      for (const [px, py, pz] of spots) {
        q.setFromAxisAngle(up, yaw);
        m4.compose(pos.set(px, py, pz), q, sc.set(1, 1, 1));
        hous.setMatrixAt(hi++, m4);
        for (let j = 0; j < 3; j++) {
          // העדשות בחזית (לכיוון dx,dz)
          const yy = py + 0.32 - j * 0.32;
          m4.compose(pos.set(px + h.dx * 0.15, yy, pz + h.dz * 0.15), q, sc.set(1, 1, 1));
          lens.setMatrixAt(li, m4);
          lens.setColorAt(li, OFF[SLOTS[j]]);
          h.lens.push(li++);
        }
      }
    });
    for (const m of [poles, arms, hous, lens]) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); } // r6-cpu: סטטי
    poles.castShadow = true;
    if (lens.instanceColor) lens.instanceColor.needsUpdate = true;
    root.add(group);
  }

  function paint(h, st) {
    if (h.state === st) return false;
    h.state = st;
    for (let k = 0; k < h.lens.length; k++) {
      const slot = SLOTS[k % 3];
      lens.setColorAt(h.lens[k], slot === st ? ON[slot] : OFF[slot]);
    }
    return true;
  }

  return {
    frame(focus) {
      tick++;
      if (tick % 60 === 1) {
        const want = !cityDraws();
        if (want && !built) build();
        if (group) group.visible = want;
      }
      if (!group || !group.visible || tick % 10 !== 0) return;
      let changed = false;
      for (let i = 0; i < heads.length; i++) {
        const h = heads[i];
        if (Math.abs(h.x - focus.x) + Math.abs(h.z - focus.z) > 520) continue;
        if (paint(h, signalOf(h.si, h.phase))) changed = true;
      }
      if (changed && lens.instanceColor) lens.instanceColor.needsUpdate = true;
    },
    dispose() {
      if (group) { root.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    },
  };
}
