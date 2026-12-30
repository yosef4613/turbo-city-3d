// משטרה — המראה: אורות מהבהבים (אדום/כחול) על הכביש סביב כל ניידת, הבזקים זוהרים, פס אורות על הגג
// (רק כש-vehicles לא מצייר אחד משלו), שני אורות נקודתיים אמיתיים לניידת הקרובה בלילה, והמסוק: גוף, רוטורים,
// אורות ניווט, וזרקור — קונוס אור, כתם על הקרקע ו-SpotLight אמיתי. הכול נוצר בקוד (Canvas/three), בלי קבצים.
// כל האובייקטים קבועים מראש (מאגר) — כמות האורות בסצנה לא משתנה, כך שאין קומפילציה מחדש של חומרים.
import * as THREE from 'three';

const RED = new THREE.Color(0xff2a2a);
const BLUE = new THREE.Color(0x2f6bff);
const WHITE = new THREE.Color(0xfff4e0);
const MAX = 10; // ניידות מצוירות (8 + מרווח)

function glowTexture(size = 128, soft = 2.2) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    grd.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t, soft).toFixed(3)})`);
  }
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// כתם הזרקור: מרכז חם, שוליים רכים וטבעת דקה — כמו פנס חזק אמיתי
function spotTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, 'rgba(255,250,235,1)');
  grd.addColorStop(0.45, 'rgba(255,246,225,0.85)');
  grd.addColorStop(0.72, 'rgba(255,240,210,0.55)');
  grd.addColorStop(0.8, 'rgba(255,236,200,0.62)');
  grd.addColorStop(0.9, 'rgba(255,230,190,0.18)');
  grd.addColorStop(1, 'rgba(255,230,190,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// הצבע של המסוק: לבן עם פס כחול כהה ו"משטרה" בשני הצדדים (טקסטורה על גוף ה-Lathe: u סביב, v לאורך)
function liveryTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  // v (y בקנבס) לאורך הגוף מהזנב (0) לחרטום (H); u (x) סביב הגוף: 0 = למטה, 0.25 = צד ימין, 0.5 = למעלה, 0.75 = שמאל
  g.fillStyle = '#F1F1EE';
  g.fillRect(0, 0, W, H);
  // בטן כהה
  g.fillStyle = '#16233F';
  g.fillRect(0, 0, W * 0.12, H);
  g.fillRect(W * 0.88, 0, W * 0.12, H);
  // פס כחול רחב בשני הצדדים + קו זהב דק
  for (const u of [0.25, 0.75]) {
    g.fillStyle = '#1E4FA3';
    g.fillRect(W * (u - 0.07), 0, W * 0.14, H);
    g.fillStyle = '#FFE08A';
    g.fillRect(W * (u + 0.075), 0, W * 0.01, H);
    g.fillRect(W * (u - 0.085), 0, W * 0.01, H);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// "משטרה" — מדבקה לצד המסוק (טקסט עברי בקנבס, RTL)
function decalTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = '#FFFFFF';
  g.font = 'bold 88px Rubik, Assistant, Heebo, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillText('משטרה', 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildHeli(envMap) {
  const root = new THREE.Group();
  root.name = 'police-heli';
  const body = new THREE.Group(); // נוטה לפי התאוצה
  root.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ map: liveryTexture(), roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMap });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.6, metalness: 0.4, envMap });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f161d, roughness: 0.06, metalness: 0.9, clearcoat: 1, envMap });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.9, envMap });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf1f1ee, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, envMap });

  // גוף: פרופיל טיפה (Lathe סביב Y, מסובב לציר Z). חרטום = ‎-Z (קדימה)
  const prof = [];
  const L = 5.2;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24; // 0 = זנב, 1 = חרטום
    const r = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.62) * (t < 0.45 ? 0.55 + t * 1.3 : 1.13) * 0.86;
    prof.push(new THREE.Vector2(Math.max(0.02, r), (t - 0.5) * L));
  }
  const lathe = new THREE.LatheGeometry(prof, 40, -Math.PI / 2, Math.PI * 2);
  lathe.rotateX(-Math.PI / 2); // Y → ‎-Z
  lathe.scale(0.92, 1.3, 1);
  // UV משלנו: u לפי הזווית סביב ציר האורך (0 = בטן, 0.25 = ימין, 0.5 = גב, 0.75 = שמאל), v לאורך
  {
    const pos = lathe.attributes.position, uv = lathe.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      uv.setXY(i, (((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2)) % 1 + 1) % 1, 0.5 - z / L);
    }
    uv.needsUpdate = true;
  }
  const fus = new THREE.Mesh(lathe, paint);
  body.add(fus);
  // חלון קדמי: קליפה כהה בחלק העליון־קדמי
  const gprof = prof.slice(14).map((p) => new THREE.Vector2(p.x * 1.025, p.y));
  const glassGeo = new THREE.LatheGeometry(gprof, 32, Math.PI * 0.15, Math.PI * 0.7);
  glassGeo.rotateX(-Math.PI / 2);
  glassGeo.scale(0.92, 1.3, 1);
  const glassMesh = new THREE.Mesh(glassGeo, glass);
  glassMesh.rotation.z = 0;
  body.add(glassMesh);
  // קורת זנב, מייצב אנכי ואופקי
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.32, 5.0, 14).rotateX(Math.PI / 2), white);
  boom.position.set(0, 0.35, 4.7);
  body.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.9), dark);
  fin.position.set(0, 0.95, 7.05);
  fin.rotation.x = -0.35;
  body.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.5), white);
  stab.position.set(0, 0.4, 6.0);
  // "משטרה" בשני הצדדים של התא
  const dmat = new THREE.MeshBasicMaterial({ map: decalTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const dgeo = new THREE.PlaneGeometry(1.7, 0.42);
  for (const side of [-1, 1]) {
    const d = new THREE.Mesh(dgeo, dmat);
    d.position.set(side * 0.93, -0.12, 0.55);
    d.rotation.y = side * Math.PI / 2;
    body.add(d);
  }
  body.add(stab);
  // מגלשיים
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8).rotateX(Math.PI / 2), metal);
    skid.position.set(s * 0.95, -1.38, -0.1);
    body.add(skid);
    for (const z of [-0.9, 0.8]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), metal);
      strut.position.set(s * 0.78, -1.05, z);
      strut.rotation.z = s * 0.45;
      body.add(strut);
    }
  }
  // תורן, ראש רוטור ו-4 להבים + דיסקת טשטוש
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 10), dark);
  mast.position.set(0, 1.35, 0.1);
  body.add(mast);
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.62, 0.1);
  const bladeGeo = new THREE.BoxGeometry(0.28, 0.035, 5.3).translate(0, 0, 2.65);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(bladeGeo, dark);
    b.rotation.y = (i * Math.PI) / 2;
    rotor.add(b);
  }
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), metal));
  body.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20262c, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); // r6-flow: מעבר אחד (שקוף דו־צדדי = שתי קריאות)
  disc.position.copy(rotor.position);
  body.add(disc);
  const tail = new THREE.Group();
  tail.position.set(0.2, 0.75, 7.15);
  const tb = new THREE.BoxGeometry(0.03, 1.15, 0.12);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(tb, dark);
    b.rotation.x = (i * Math.PI) / 2;
    tail.add(b);
  }
  body.add(tail);
  // בית הזרקור מתחת לחרטום
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.32, 12), dark);
  lamp.position.set(0.55, -1.05, -1.6);
  body.add(lamp);
  const lampFace = new THREE.Mesh(new THREE.CircleGeometry(0.17, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff4c2 }));
  lampFace.position.set(0.55, -1.22, -1.6);
  body.add(lampFace);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { root, body, rotor, tail, disc, lamp, lampFace, lampLocal: new THREE.Vector3(0.55, -1.25, -1.6) };
}

// קונוס הזרקור: חזק ליד הפנס, דועך לכיוון הקרקע, שוליים רכים לפי זווית המבט
function coneMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: WHITE.clone() }, uOpacity: { value: 0 } },
    vertexShader: `
      varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){
        vH = -position.y; // 0 בפנס, 1 בקרקע
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity;
      varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float fall = pow(1.0 - clamp(vH,0.0,1.0), 1.35) * 0.85 + 0.15;
        float a = uOpacity * edge * fall;
        gl_FragColor = vec4(uColor * a, a);
        // הטון וה-sRGB — בציור הישיר ב-low (במאגר של postfx three מבטל את שניהם)
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createPoliceFx({ envMap = null, realLights = 2, overlay = true } = {}) {
  const group = new THREE.Group();
  group.name = 'police-fx';
  const glow = glowTexture(128, 2.0);

  // 1) כתמי אור על הכביש — InstancedMesh אחד (2 לכל ניידת: אדום משמאל, כחול מימין)
  const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, MAX * 2);
  pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * 3), 3);
  pools.frustumCulled = false;
  pools.count = 0;
  pools.renderOrder = 2;
  group.add(pools);

  // 2) פס אורות על הגג (רק כשהרכב לא מצייר פס משלו): בסיס כהה + שתי עדשות
  const barGeo = new THREE.BoxGeometry(1.25, 0.1, 0.3);
  const bars = new THREE.InstancedMesh(barGeo, new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.5, metalness: 0.6 }), MAX);
  bars.frustumCulled = false;
  bars.count = 0;
  const lensGeo = new THREE.BoxGeometry(0.52, 0.13, 0.26);
  const lenses = new THREE.InstancedMesh(lensGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), MAX * 2);
  lenses.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * 3), 3);
  lenses.frustumCulled = false;
  lenses.count = 0;
  group.add(bars, lenses);

  // 3) הבזקים זוהרים — Points אחד לכל ההבזקים (ניידות + מסוק)
  const FL = MAX * 2 + 6;
  const flareGeo = new THREE.BufferGeometry();
  flareGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FL * 3), 3));
  flareGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(FL * 3), 3));
  const flares = new THREE.Points(flareGeo, new THREE.PointsMaterial({ size: 3.2, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }));
  flares.frustumCulled = false;
  flares.renderOrder = 3;
  group.add(flares);
  // r6-cpu (בקשת r4-perf45): הרשתות של המופעים יושבות בראשית (המיקום — במטריצות המופעים / בקודקודים) — בלי חישוב
  // מטריצה מקומית בכל פריים
  for (const m of [pools, bars, lenses, flares]) { m.updateMatrix(); m.matrixAutoUpdate = false; }

  // 4) אורות אמיתיים (מספר קבוע): אדום וכחול לניידת הקרובה
  const lights = [];
  for (let i = 0; i < realLights; i++) {
    const l = new THREE.PointLight(i % 2 ? BLUE : RED, 0, 26, 2);
    l.castShadow = false;
    lights.push(l);
    group.add(l);
  }

  // 5) המסוק והזרקור
  const heli = buildHeli(envMap);
  heli.root.visible = false;
  group.add(heli.root);
  const coneGeo = new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0);
  const cone = new THREE.Mesh(coneGeo, coneMaterial());
  cone.frustumCulled = false;
  cone.renderOrder = 4;
  cone.visible = false;
  group.add(cone);
  const spotTex = spotTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0xfff1d6, toneMapped: false }));
  ground.visible = false;
  ground.renderOrder = 2;
  group.add(ground);
  const spot = new THREE.SpotLight(0xfff2dc, 0, 0, 0.3, 0.55, 1.2);
  spot.castShadow = false;
  group.add(spot, spot.target);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const down = new THREE.Vector3(0, -1, 0);
  const tmpC = new THREE.Color();
  const lampW = new THREE.Vector3();
  const dir = new THREE.Vector3();

  // דפוס ההבהוב: אדום — שני הבזקים, אחריו כחול — שני הבזקים (מחזור 0.7 שנ׳), לכל ניידת היסט משלה
  // r6-cpu: התוצאה ב-flR / flB (בלי מערך וסגור לכל ניידת בכל פריים)
  let flR = 0, flB = 0;
  // אורות הניווט של המסוק — קבועים (קודם: 4 וקטורים וצבע חדשים בכל פריים)
  const NAV = [new THREE.Vector3(0, -1.28, 0.3), new THREE.Vector3(0, 1.15, 7.2), new THREE.Vector3(-0.85, 0.4, 6.0), new THREE.Vector3(0.85, 0.4, 6.0)];
  const GREEN = new THREE.Color(0x3dff7a);
  const near = { c: null, r: 0, b: 0, roofY: 0 };
  const dbl = (k, a) => {
    const u = k - a;
    if (u < 0 || u >= 0.5) return 0.12;
    return (u < 0.13) || (u >= 0.2 && u < 0.33) ? 1 : 0.35;
  };
  function flash(t, phase) {
    const k = ((t * 1.3 + phase) % 1 + 1) % 1;
    // חצי מחזור לכל צבע: שני הבזקים חזקים ו"זנב" רך ביניהם (כמו פס LED אמיתי), כמעט אף פעם לא חושך מלא
    flR = dbl(k, 0); flB = dbl(k, 0.5);
  }

  // cars: [{x,y,z,heading,h,w,siren,phase}] בפריים (אחרי אינטרפולציה); night 0..1; camera — לבחירת האור הקרוב
  function update({ t, cars, night, camera, heli: H, showOverlay }) {
    // ---- ניידות
    const nPool = Math.min(MAX, cars.length);
    let fi = 0;
    const fpos = flareGeo.attributes.position.array, fcol = flareGeo.attributes.color.array;
    const poolStrength = 0.18 + night * 0.62;
    let nearest = null, nd = Infinity;
    let bi = 0, li = 0, pi = 0;
    for (let i = 0; i < nPool; i++) {
      const c = cars[i];
      let r = 0, b = 0;
      if (c.siren) { flash(t, c.phase); r = flR; b = flB; }
      const fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
      const rx = Math.cos(c.heading), rz = Math.sin(c.heading); // ימינה
      const R = 7.5 + c.w;
      // שלוליות האור על הכביש (חיבורי — בלי צפירה הן שחורות ולא תורמות כלום): r6-cpu — רק ניידות עם צפירה
      // (פחות משולשים ומילוי ב-GPU; ניידות סיור בלי צפירה — בלי שלוליות)
      if (c.siren) for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const on = k ? b : r;
        p.set(c.x + rx * side * 2.2 + fx * 0.4, c.y + 0.06, c.z + rz * side * 2.2 + fz * 0.4);
        q.setFromAxisAngle(up, -c.heading);
        m4.compose(p, q, s.set(R, 1, R * 1.25));
        pools.setMatrixAt(pi, m4);
        tmpC.copy(k ? BLUE : RED).multiplyScalar(on * poolStrength);
        pools.setColorAt(pi++, tmpC);
      }
      // הגג: בגיבוי של vehicles הקופסה גבוהה מ-h (‎0.3 + 0.97·h); ברכב האמיתי — h
      const roofY = c.y + (showOverlay ? 0.3 + c.h * 0.97 : c.h) + 0.1;
      if (showOverlay) {
        q.setFromAxisAngle(up, -c.heading);
        m4.compose(p.set(c.x - fx * 0.15, roofY - 0.02, c.z - fz * 0.15), q, s.set(1, 1, 1));
        bars.setMatrixAt(bi++, m4);
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1;
          m4.compose(p.set(c.x - fx * 0.15 + rx * side * 0.32, roofY + 0.03, c.z - fz * 0.15 + rz * side * 0.32), q, s.set(1, 1, 1));
          lenses.setMatrixAt(li, m4);
          const on = c.siren ? (k ? b : r) : 0.05;
          tmpC.copy(k ? BLUE : RED).multiplyScalar(0.25 + on * 2.2);
          lenses.setColorAt(li++, tmpC);
        }
      }
      // הבזקים זוהרים מעל הגג
      if (c.siren) for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const on = k ? b : r;
        fpos[fi * 3] = c.x - fx * 0.15 + rx * side * 0.35;
        fpos[fi * 3 + 1] = roofY + 0.08;
        fpos[fi * 3 + 2] = c.z - fz * 0.15 + rz * side * 0.35;
        tmpC.copy(k ? BLUE : RED).multiplyScalar(on * (0.45 + night * 0.9));
        fcol[fi * 3] = tmpC.r; fcol[fi * 3 + 1] = tmpC.g; fcol[fi * 3 + 2] = tmpC.b;
        fi++;
      }
      if (camera && c.siren) {
        const d = (camera.position.x - c.x) ** 2 + (camera.position.z - c.z) ** 2;
        if (d < nd) { nd = d; near.c = c; near.r = r; near.b = b; near.roofY = roofY; nearest = near; }
      }
    }
    pools.count = pi;
    if (pi) { pools.instanceMatrix.needsUpdate = true; if (pools.instanceColor) pools.instanceColor.needsUpdate = true; } // r8-fast: בלי צפירה — בלי העלאות לכרטיס
    pools.visible = pi > 0;
    bars.count = bi;
    lenses.count = li;
    if (bi) bars.instanceMatrix.needsUpdate = true;
    if (li) { lenses.instanceMatrix.needsUpdate = true; if (lenses.instanceColor) lenses.instanceColor.needsUpdate = true; }
    bars.visible = bi > 0;
    lenses.visible = li > 0;

    // אורות אמיתיים: רק בלילה ורק לניידת הקרובה (עד 140 מ')
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (nearest && night > 0.05 && nd < 140 * 140) {
        const c = nearest.c;
        const side = i % 2 ? 1 : -1;
        l.position.set(c.x + Math.cos(c.heading) * side * 0.6, nearest.roofY + 0.4, c.z + Math.sin(c.heading) * side * 0.6);
        l.intensity = (i % 2 ? nearest.b : nearest.r) * 45 * night;
      } else l.intensity = 0;
    }

    // ---- המסוק
    const hv = !!(H && H.visible);
    heli.root.visible = hv;
    let spotOn = false;
    if (hv) {
      heli.root.position.set(H.x, H.y, H.z);
      heli.root.rotation.set(0, -H.heading, 0);
      heli.body.rotation.set(H.pitch, 0, H.roll);
      heli.rotor.rotation.y = t * 26;
      heli.tail.rotation.x = t * 60;
      heli.root.updateMatrixWorld(true);
      lampW.copy(heli.lampLocal).applyMatrix4(heli.body.matrixWorld);
      // אורות ניווט והבהוב אדום
      const beacon = ((t * 1.1) % 1) < 0.12 ? 1 : 0;
      const strobe = ((t * 0.9 + 0.5) % 1) < 0.05 ? 1 : 0;
      const add = (local, col, k) => {
        p.copy(local).applyMatrix4(heli.body.matrixWorld);
        fpos[fi * 3] = p.x; fpos[fi * 3 + 1] = p.y; fpos[fi * 3 + 2] = p.z;
        tmpC.copy(col).multiplyScalar(k);
        fcol[fi * 3] = tmpC.r; fcol[fi * 3 + 1] = tmpC.g; fcol[fi * 3 + 2] = tmpC.b;
        fi++;
      };
      const nightK = 0.35 + night * 0.9;
      add(NAV[0], RED, beacon * 1.6 * nightK);
      add(NAV[1], WHITE, strobe * 2.2 * nightK);
      add(NAV[2], RED, 0.55 * nightK);
      add(NAV[3], GREEN, 0.55 * nightK);
      // הזרקור: בלילה (night > 0.15) — קונוס, כתם ואור אמיתי
      spotOn = night > 0.15 && H.spot;
      if (spotOn) {
        dir.set(H.sx - lampW.x, H.sy - lampW.y, H.sz - lampW.z);
        const len = dir.length();
        dir.normalize();
        cone.position.copy(lampW);
        cone.quaternion.setFromUnitVectors(down, dir);
        const rr = H.sr * 0.92;
        cone.scale.set(rr, len, rr);
        cone.material.uniforms.uOpacity.value = 0.34 * night;
        ground.position.set(H.sx, H.sy + 0.15, H.sz);
        ground.scale.set(H.sr * 2.3, 1, H.sr * 2.3);
        ground.material.opacity = 0.75 * night;
        spot.position.copy(lampW);
        spot.target.position.set(H.sx, H.sy, H.sz);
        spot.angle = Math.atan2(H.sr * 1.05, len);
        spot.intensity = 260 * night; // היה 9,000: פי 25 מאור השמש — הקרקע, הרכב ויוסף נשרפו ללבן (דיווח של מכונה 67)
        spot.target.updateMatrixWorld();
      }
    }
    cone.visible = spotOn;
    ground.visible = spotOn;
    if (!spotOn) spot.intensity = 0;
    if (fi || flares.visible) {
      for (let i = fi; i < FL; i++) { fcol[i * 3] = fcol[i * 3 + 1] = fcol[i * 3 + 2] = 0; fpos[i * 3 + 1] = -1000; }
      flareGeo.attributes.position.needsUpdate = true;
      flareGeo.attributes.color.needsUpdate = true;
    }
    flareGeo.setDrawRange(0, Math.max(1, fi));
    flares.visible = fi > 0;
  }

  function dispose() {
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
      }
    });
    glow.dispose();
    spotTex.dispose();
  }

  return { group, update, dispose, overlay };
}
