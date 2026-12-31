// הסימונים בעולם (תלת־ממד, בקוד בלבד — בלי תמונות): עמוד אור ועיגול על הקרקע לנקודות התחלה ולמטרה,
// שער טבעת זהוב לנקודות ביקורת במירוץ, דפי יומן מרחפים (נייר בקנבס), וסימון עדין לרמפות הקפיצה.
// הכול בחומרים "מוארים מעצמם" עם חיבור אור (additive) — נראה טוב ביום ובלילה, ונותן זוהר (bloom) כשיש.
import * as THREE from 'three';

const VERT = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;

// שיידר אחד לשלושת הסוגים (uKind: ‏0 עמוד אור, 1 טבעת על הקרקע, 2 הילה) — תוכנית אחת במקום שלוש
const BEAM = 0, RING = 1, GLOW = 2;
const FRAG = `
uniform vec3 uColor; uniform float uTime; uniform float uAlpha; uniform float uDash; uniform int uKind;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  if (uKind == 0) {
    float h = vUv.y;
    float fall = pow(1.0 - h, 2.4);
    float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float bands = 0.82 + 0.18 * sin(uTime * 2.2 - h * 26.0);
    float a = fall * (0.18 + 0.82 * edge * edge) * bands * uAlpha;
    gl_FragColor = vec4(uColor * (1.2 + 0.8 * (1.0 - h)), a);
  } else if (uKind == 1) {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    if (r > 1.0) discard;
    float ring = smoothstep(0.80, 0.90, r) * (1.0 - smoothstep(0.94, 1.0, r));
    float inner = (1.0 - smoothstep(0.0, 0.86, r)) * 0.10;
    float ang = atan(p.y, p.x);
    float dash = mix(1.0, step(0.0, sin(ang * 18.0 + uTime * 1.6)), uDash);
    float pulse = 0.75 + 0.25 * sin(uTime * 3.0);
    float wave = smoothstep(0.06, 0.0, abs(r - fract(uTime * 0.45))) * 0.35;
    float a = (ring * dash * pulse + inner + wave * (1.0 - r)) * uAlpha;
    gl_FragColor = vec4(uColor * 1.4, a);
  } else {
    float r = length(vUv * 2.0 - 1.0);
    float a = pow(max(0.0, 1.0 - r), 2.2) * uAlpha;
    gl_FragColor = vec4(uColor * 1.5, a);
  }
  // כל הענפים: בלי טון (toneMapped:false), הקידוד ל-sRGB — בציור הישיר ב-low (במאגר של postfx — כלום)
  #include <colorspace_fragment>
}`;

// ניצוץ מעל דפי היומן (בקשת הבעלים: "ניצוץ מעל הדפים" — שיראו אותם מרחוק): נקודות (Points) — קריאת ציור אחת לכולם,
// כוכב בן 6 קרניים שמנצנץ; הגודל במסך לא יורד מתחת ל-5 פיקסלים, כך שגם דף במרחק 600 מ' נראה כנקודת אור.
const SPARK_MAX = 16;
const SPARK_VERT = `
attribute float aPh; uniform float uTime; uniform float uPx; varying float vTw;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vTw = 0.62 + 0.38 * sin(uTime * 3.4 + aPh * 6.28) * sin(uTime * 1.3 + aPh * 2.0 + 1.0);
  gl_PointSize = clamp(uPx * 2.4 / max(1.0, -mv.z), 5.0, 54.0) * (0.85 + 0.3 * vTw);
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_FRAG = `
varying float vTw;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  // שש קרניים (לא ארבע — כוכב של ארבע נראה בלילה כמו צלב): המרחק מהציר הקרוב מבין ששת הכיוונים
  float off = r * abs(sin(3.0 * (atan(q.y, q.x) - 1.5708))) / 3.0;
  float rays = (1.0 - smoothstep(0.0, 0.1, off)) * (1.0 - smoothstep(0.2, 0.95, r));
  float core = pow(max(0.0, 1.0 - r * 1.6), 2.0);
  float halo = pow(max(0.0, 1.0 - r), 3.0) * 0.45;
  float a = clamp(rays * 0.85 + core + halo, 0.0, 1.0) * vTw;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(1.0, 0.82, 0.42), vec3(1.0, 0.98, 0.9), core) * 1.5 * a, a);
  #include <colorspace_fragment>
}`;

function mat(kind, color, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uAlpha: { value: 1 }, uDash: { value: 0 }, uKind: { value: kind }, ...extra },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// נייר היומן: קלף, שורות "כתב יד", חותמת עגולה של "הנשר"
function pageTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 128, 160);
  grd.addColorStop(0, '#f3e6c4');
  grd.addColorStop(1, '#d9c191');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 160);
  g.strokeStyle = 'rgba(120,80,30,0.35)';
  g.lineWidth = 3;
  g.strokeRect(4, 4, 120, 152);
  g.strokeStyle = 'rgba(60,40,20,0.75)';
  g.lineWidth = 1.6;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 26; y < 128; y += 11) {
    g.beginPath();
    let x = 112;
    g.moveTo(x, y);
    while (x > 18) { const w = 6 + rnd() * 14; g.quadraticCurveTo(x - w / 2, y - 2.5 - rnd() * 2, x - w, y + rnd() * 1.5); x -= w + 3 + rnd() * 4; g.moveTo(x, y); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(150,40,30,0.8)';
  g.lineWidth = 2.5;
  g.beginPath(); g.arc(34, 136, 13, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(24, 138); g.lineTo(34, 128); g.lineTo(44, 138); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const WHITE = new THREE.Color(1, 1, 1);

// שלט מעל נקודת התחלה: "G" בעיגול + שם המשימה (קנבס → Sprite, מתעדכן רק כשהטקסט משתנה)
function labelTexture(text, color) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = '600 34px system-ui, "Noto Sans Hebrew", Arial, sans-serif';
  g.font = font;
  const w = Math.min(900, Math.ceil(g.measureText(text).width) + 110);
  c.width = w; c.height = 64;
  g.font = font;
  g.fillStyle = 'rgba(12,16,24,0.78)';
  const r = 30;
  g.beginPath(); g.moveTo(r, 2); g.arcTo(w - 2, 2, w - 2, 62, r); g.arcTo(w - 2, 62, 2, 62, r); g.arcTo(2, 62, 2, 2, r); g.arcTo(2, 2, w - 2, 2, r); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(w - 34, 32, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#10141c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('G', w - 34, 34);
  g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.direction = 'rtl'; g.fillText(text, w - 68, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, aspect: w / 64 };
}

export function createMarkers3d(heightAt) {
  const root = new THREE.Group();
  root.name = 'missions-markers';
  const time = { value: 0 };
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  const ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const gateGeo = new THREE.TorusGeometry(1, 0.035, 10, 72);
  const iconGeo = new THREE.OctahedronGeometry(0.7, 0).scale(0.8, 1.35, 0.8);
  const pageGeo = new THREE.PlaneGeometry(0.62, 0.78);
  const glowGeo = new THREE.PlaneGeometry(2, 2);
  let pageTex = null;
  const pools = { beacon: [], gate: [], page: [], chev: [] };
  // הניצוצות מעל הדפים
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(SPARK_MAX * 3), sparkPh = new Float32Array(SPARK_MAX);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('aPh', new THREE.BufferAttribute(sparkPh, 1).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setDrawRange(0, 0);
  const sparkPx = { value: 720 };
  const sparks = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({
    vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, uniforms: { uTime: time, uPx: sparkPx },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  sparks.name = 'journal-sparks';
  sparks.frustumCulled = false;
  sparks.renderOrder = 7;
  root.add(sparks);
  let sparkN = 0;
  // חץ על הכביש לפני רמפה ("^" שטוח, מצביע קדימה = ‎-z המקומי) — בקשת הבעלים: "מאיזה צד צריך להגיע"
  const chevGeo = (() => {
    const sh = new THREE.Shape([[-2.4, -1.1], [0, 1.3], [2.4, -1.1], [2.4, -2.1], [0, 0.3], [-2.4, -2.1]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
  })();
  function chev() {
    const m = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.renderOrder = 2;
    root.add(m);
    return m;
  }
  const heights = new Map();

  const H = (x, z) => {
    const k = Math.round(x) * 8192 + Math.round(z);
    if (heights.has(k)) return heights.get(k);
    const h = heightAt(x, z) || 0;
    if (heights.size > 400) heights.clear();
    heights.set(k, h);
    return h;
  };

  function beacon() {
    const g = new THREE.Group();
    const beamM = mat(BEAM, '#fff');
    beamM.uniforms.uTime = time;
    const ringM = mat(RING, '#fff');
    ringM.uniforms.uTime = time;
    const beam = new THREE.Mesh(beamGeo, beamM);
    // ליבה דקה ובהירה בתוך ההילה
    const coreM = mat(BEAM, '#fff');
    coreM.uniforms.uTime = time;
    const core = new THREE.Mesh(beamGeo, coreM);
    const ring = new THREE.Mesh(ringGeo, ringM);
    ring.position.y = 0.12;
    // "שלולית אור" רכה על הקרקע
    const poolM = mat(GLOW, '#fff');
    const pool = new THREE.Mesh(ringGeo, poolM);
    pool.position.y = 0.08;
    const iconM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, toneMapped: false });
    const icon = new THREE.Mesh(iconGeo, iconM);
    beam.renderOrder = core.renderOrder = ring.renderOrder = pool.renderOrder = 5;
    // (r8-fast: הקנה מידה במטריצה ולא בשיידר, אז three חותכת לפי התמונה: קודם עמוד שמאחורי המצלמה נשלח לכרטיס)
    const labelM = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
    const label = new THREE.Sprite(labelM);
    label.renderOrder = 8;
    label.visible = false;
    g.add(pool, beam, core, ring, icon, label);
    g.userData = { beam, core, ring, pool, icon, label, labelKey: '' };
    root.add(g);
    return g;
  }
  function gate() {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const torus = new THREE.Mesh(gateGeo, m);
    const glowM = mat(GLOW, '#ffcc55');
    const ringM = mat(RING, '#ffcc55');
    ringM.uniforms.uTime = time;
    ringM.uniforms.uDash.value = 1;
    const ring = new THREE.Mesh(ringGeo, ringM);
    ring.position.y = 0.12;
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.14, 72), glowM);
    g.add(torus, glow, ring);
    g.userData = { torus, glow, ring, m };
    root.add(g);
    return g;
  }
  function page() {
    if (!pageTex) pageTex = pageTexture();
    const g = new THREE.Group();
    const p = new THREE.Mesh(pageGeo, new THREE.MeshBasicMaterial({ map: pageTex, side: THREE.DoubleSide, toneMapped: false }));
    const glowM = mat(GLOW, '#ffe2a0');
    const glow = new THREE.Mesh(glowGeo, glowM);
    glow.scale.setScalar(1.3);
    g.add(glow, p);
    g.userData = { p, glow };
    root.add(g);
    return g;
  }

  function take(kind, i, make) {
    const pool = pools[kind];
    while (pool.length <= i) pool.push(make());
    const o = pool[i];
    o.visible = true;
    return o;
  }

  // vis = engine.visuals(); cam = {x,y,z}
  function update(vis, cam, t, night) {
    time.value = t;
    const used = { beacon: 0, gate: 0, page: 0, chev: 0 };
    const placeBeacon = (x, z, color, radius, height, opts = {}) => {
      const g = take('beacon', used.beacon++, beacon);
      const { beam, core, ring, pool, icon } = g.userData;
      const y = H(x, z);
      g.position.set(x, y, z);
      const d = Math.hypot(cam.x - x, cam.z - z);
      // קרוב מאוד — העמוד שקוף (לא מסנוור); רחוק — נעלם בהדרגה
      const near = Math.min(1, Math.max(0.12, (d - 5) / 30));
      const far = Math.min(1, Math.max(0, (1100 - d) / 400));
      const k = (night ? 0.75 : 1) * far;
      beam.material.uniforms.uColor.value.set(color);
      beam.material.uniforms.uAlpha.value = 0.55 * near * k;
      beam.scale.set(radius * 0.6, height, radius * 0.6);
      core.material.uniforms.uColor.value.set(color).lerp(WHITE, 0.45);
      core.material.uniforms.uAlpha.value = 0.9 * near * k;
      core.scale.set(radius * 0.16, height * 0.85, radius * 0.16);
      pool.material.uniforms.uColor.value.set(color);
      pool.material.uniforms.uAlpha.value = 0.45 * k;
      pool.scale.setScalar(radius * 1.9);
      ring.material.uniforms.uColor.value.set(color);
      ring.material.uniforms.uAlpha.value = 0.9 * k;
      ring.scale.setScalar(radius);
      ring.visible = pool.visible = d < 240; beam.visible = far > 0; core.visible = far > 0 && d < 800; // מרחוק רואים רק את העמוד (r4-crit-look: עד 4 קריאות פחות)
      const { label } = g.userData;
      label.visible = !!opts.label && d < 260;
      if (label.visible) {
        const key = opts.label + '|' + color;
        if (g.userData.labelKey !== key) {
          const L = labelFor(opts.label, color);
          label.material.map = L.tex; label.material.needsUpdate = true;
          g.userData.labelKey = key; g.userData.aspect = L.aspect;
        }
        const s = Math.min(3.2, Math.max(1, d / 28));
        label.scale.set(1.1 * s * g.userData.aspect, 1.1 * s, 1);
        label.position.y = 5.2 + s * 0.9;
      }
      icon.visible = !!opts.icon && d < 320;
      if (icon.visible) {
        icon.material.color.set(color);
        icon.position.y = 3.4 + Math.sin(t * 2) * 0.25;
        icon.rotation.y = t * 1.4;
        // ממש ליד המצלמה (תא המטען, 5 מ') — קטן ונמוך: בגודל מלא הוא כיסה חצי מסך
        const s = d < 16 ? Math.max(0.22, d / 32) : d < 32 ? 0.5 + (d - 16) / 32 : Math.max(1, d / 60);
        if (d < 16) icon.position.y -= 1.1 * (1 - d / 16);
        icon.scale.setScalar(Math.min(s, 6));
      }
    };
    for (const s of vis.starts) placeBeacon(s.x, s.z, s.color, s.kind === 'story' ? 3.2 : 2.6, s.kind === 'story' ? 70 : 45, { icon: true, label: vis.quiet ? '' : s.title });
    if (vis.target && !vis.target.checkpoint) placeBeacon(vis.target.x, vis.target.z, vis.target.vehicle ? '#7fd3ff' : '#f2c14e', Math.min(14, Math.max(2.2, vis.target.radius * 0.6)), 60, { icon: !vis.target.vehicle });
    for (const it of vis.items) placeBeacon(it.x, it.z, '#f2c14e', 2.2, 35, { icon: true });
    for (const r of vis.ramps) {
      placeBeacon(r.ramp.x, r.ramp.z, '#ff8a3d', 1.6, 18, { label: r.real && r.name ? `${r.name} · ${r.minSpeed} קמ"ש` : null });
      // 7 חצים על הכביש עד הרמפה, נדלקים בגל לכיוון הנסיעה
      const hp = Number.isFinite(r.ramp.pad) ? r.ramp.pad : r.ramp.heading;
      if (!Number.isFinite(hp) || Math.hypot(cam.x - r.ramp.x, cam.z - r.ramp.z) > 320) continue;
      const fx = Math.sin(hp), fz = -Math.cos(hp);
      for (let k = 0; k < 7; k++) {
        const back = 6 + (6 - k) * 7;
        const x = r.ramp.x - fx * back, z = r.ramp.z - fz * back;
        const c = take('chev', used.chev++, chev);
        c.position.set(x, H(x, z) + 0.3, z);
        c.rotation.set(0, -hp, 0);
        const w = ((t * 1.6 - k / 7) % 1 + 1) % 1;
        c.material.opacity = 0.6 + 0.4 * Math.max(0, 1 - w * 3);
      }
    }
    // שערים במירוץ
    const placeGate = (cp, color, alpha, nextCp) => {
      const g = take('gate', used.gate++, gate);
      const { torus, glow, ring, m } = g.userData;
      const y = H(cp.x, cp.z);
      const R = cp.built ? 3.6 : Math.min(9, (cp.radius || 18) * 0.5);
      torus.visible = glow.visible = !cp.built; // יש שם שער אמיתי (r8-north, הראלי) — רק הטבעת על הקרקע מסמנת מי הבא
      g.position.set(cp.x, y, cp.z);
      const h = cp.heading != null ? cp.heading : nextCp ? Math.atan2(nextCp.x - cp.x, -(nextCp.z - cp.z)) : 0;
      torus.rotation.set(0, -h, 0);
      torus.position.y = R + 0.4;
      torus.scale.setScalar(R);
      glow.rotation.set(0, -h, 0);
      glow.position.y = R + 0.4;
      glow.scale.setScalar(R);
      m.color.set(color);
      m.opacity = 0.9 * alpha;
      glow.material.uniforms.uColor.value.set(color);
      glow.material.uniforms.uAlpha.value = 0.55 * alpha * (0.8 + 0.2 * Math.sin(t * 4));
      ring.material.uniforms.uColor.value.set(color);
      ring.material.uniforms.uAlpha.value = 0.8 * alpha;
      ring.scale.setScalar(R * 1.3);
    };
    if (vis.target && vis.target.checkpoint) placeGate(vis.target, '#ffcc55', 1, vis.next);
    if (vis.next) placeGate(vis.next, '#ffffff', 0.35, null);
    // דפי היומן
    vis.pages.sort((a, b) => (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 - ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2));
    for (const pg of vis.pages.slice(0, 6)) {
      const g = take('page', used.page++, page);
      const y = H(pg.x, pg.z);
      g.position.set(pg.x, y + 1.25 + Math.sin(t * 1.8 + pg.num) * 0.12, pg.z);
      g.userData.p.rotation.set(Math.sin(t * 1.3 + pg.num) * 0.18, t * 0.9 + pg.num, 0);
      // ההילה קצת מאחורי הדף (מצד המצלמה הרחוק) — לא חוצה אותו
      const dx = pg.x - cam.x, dz = pg.z - cam.z, dl = Math.hypot(dx, dz) || 1;
      g.userData.glow.position.set((dx / dl) * 0.5, 0, (dz / dl) * 0.5);
      g.userData.glow.lookAt(cam.x, g.position.y, cam.z);
      g.userData.glow.material.uniforms.uAlpha.value = 0.7 + 0.2 * Math.sin(t * 3 + pg.num);
    }
    // הניצוצות: מעל כל דף שלא נאסף עד 650 מ' (גם מעבר לטווח של הדף עצמו), גבוה יותר ככל שרחוק
    sparkN = 0;
    if (vis.sparks && vis.sparks.length) {
      const list = vis.sparks.length > SPARK_MAX ? vis.sparks.slice().sort((a, b) => (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 - ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2)) : vis.sparks;
      for (const pg of list) {
        if (sparkN >= SPARK_MAX) break;
        const d = Math.hypot(pg.x - cam.x, pg.z - cam.z);
        const i = sparkN++;
        sparkPos[i * 3] = pg.x; sparkPos[i * 3 + 1] = H(pg.x, pg.z) + 2.3 + Math.min(10, d / 45) + Math.sin(t * 1.5 + pg.num) * 0.15; sparkPos[i * 3 + 2] = pg.z;
        sparkPh[i] = (pg.num || i) * 0.137;
      }
      if (sparkN) { sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.aPh.needsUpdate = true; }
    }
    sparkGeo.setDrawRange(0, sparkN);
    sparks.visible = sparkN > 0;
    if (cam.h) sparkPx.value = cam.h;
    for (const k of Object.keys(pools)) for (let i = used[k]; i < pools[k].length; i++) pools[k][i].visible = false;
    return used.beacon + used.gate * 2 + used.page * 2;
  }

  // הטקסטורות של השלטים — לפי הטקסט (לא נבנות מחדש כשהסדר של הנקודות משתנה)
  const labelCache = new Map();
  function labelFor(text, color) {
    const k = text + '|' + color;
    let L = labelCache.get(k);
    if (!L) {
      if (labelCache.size > 24) { for (const v of labelCache.values()) v.tex.dispose(); labelCache.clear(); }
      L = labelTexture(text, color);
      labelCache.set(k, L);
    }
    return L;
  }

  // יצירה מראש, מוסתרים (r6-flow): עמודי אור (אחד עם שלט ו"G" — לגרסת השיידר עם טקסטורה), שער ודפי יומן.
  // החימום של הליבה (render.prewarm) מקמפל גם אובייקטים מוסתרים — כך אין קומפילציית שיידר כשסוג חדש מופיע
  // לראשונה באמצע נסיעה (הקפיצה של 126 מ"ש בנמל: השער/הדף/השלט הראשונים)
  function precreate() {
    for (let i = 0; i < 3; i++) take('beacon', i, beacon);
    for (let i = 0; i < 2; i++) take('gate', i, gate);
    for (let i = 0; i < 2; i++) take('page', i, page);
    const b = pools.beacon[0].userData;
    const L = labelFor('G', '#f2c14e');
    b.label.material.map = L.tex; b.label.material.needsUpdate = true;
    b.labelKey = 'G|#f2c14e'; b.aspect = L.aspect;
    for (const k of Object.keys(pools)) for (const o of pools[k]) o.visible = false;
  }
  precreate();

  // חימום נוסף משלנו (אם המערכת עלתה אחרי החימום של הליבה): הכול גלוי לרגע, renderer.compile, ושוב מוסתר
  function prewarm(renderer, camera, scene = null) {
    if (!renderer || !camera || typeof renderer.compile !== 'function') return false;
    const shown = [];
    root.traverse((o) => { if (!o.visible && o !== root) { shown.push(o); o.visible = true; } });
    root.updateMatrixWorld(true);
    let ok = true;
    try { renderer.compile(root, camera, scene || null); } catch { ok = false; }
    for (const o of shown) o.visible = false;
    return ok;
  }

  function dispose() {
    for (const v of labelCache.values()) v.tex.dispose();
    labelCache.clear();
    root.traverse((o) => {
      if (o.material) { if (o.material.map && !o.isSprite) o.material.map.dispose(); o.material.dispose(); }
    });
    for (const g of [beamGeo, ringGeo, gateGeo, iconGeo, pageGeo, glowGeo, sparkGeo]) g.dispose();
    if (pageTex) pageTex.dispose();
  }

  return { root, update, dispose, prewarm, count: () => pools.beacon.length + pools.gate.length + pools.page.length, sparks: () => sparkN };
}
