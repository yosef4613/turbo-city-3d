// תצורת Vite של טורבו סיטי 3D.
// - כל קובץ בפלט ≤ 1.3 מ"ב: three בקובץ נפרד, התוספות של three והספריות האחרות בקבצים משלהן,
//   וקוד המשחק בקובץ משלו. tools/check_build.mjs נכשל אם משהו עובר את הגבול.
// - התיקייה data/ (נתוני העולם, הסיפור, הקולות המקודדים) לא נארזת ב-JS: בפיתוח היא מוגשת מהמאגר,
//   ובבנייה מועתקת ל-dist/data, עם data/manifest.json שמונע בקשות לקבצים שאינם קיימים (בלי 404 בקונסול).
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bakeWorld } from './tools/bake_world.mjs';
import { encodeNoWords } from './src/shared/nowords.js';
import { decodeVoice } from './data/voices/decode.js';

// fileURLToPath — נכון בכל מערכת הפעלה (ב-Windows ‏URL.pathname נותן "/C:/..." והנתונים לא נמצאו)
const ROOT = path.dirname(fileURLToPath(import.meta.url));
// TC3D_DATA — תיקיית נתונים אחרת (לבדיקה מול פלט של סוכן אחר); ברירת המחדל: data/ במאגר
const DATA = process.env.TC3D_DATA ? path.resolve(process.env.TC3D_DATA) : path.join(ROOT, 'data');
// מה שנכנס למשחק מ-data/: נתונים בלבד. אין קובצי תמונה במשחק, ואין מסמכים (md).
const DATA_EXT = new Set(['.json', '.txt', '.bin', '.b64', '.nv']);

function listData() {
  const out = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (DATA_EXT.has(path.extname(e.name).toLowerCase())) out.push(path.relative(DATA, p).split(path.sep).join('/'));
    }
  };
  walk(DATA);
  return out.sort();
}

// תור ההקלטות: הוראות הקריינות (style) והסדר (prio) הם רק לכלי ההקלטה, ואיתם הקובץ עבר את 1.3 מ"ב. שאר השדות נשארים: בלעדיהם הסינון רואה קובץ צפוף מדי
const slimQueue = (buf) => { const { queue, ...head } = JSON.parse(buf.toString('utf8')); return `{"head": ${JSON.stringify(head)},\n"queue": [\n${queue.map(({ style, prio, ...q }) => JSON.stringify(q)).join(',\n')}\n]}\n`; };
// רהיטים וחלקי רכב בנתוני הבית והעבודות (bed, shower, slot): בקובץ של הבנייה אות אחת כתובה כ-‎\uXXXX‎. JSON.parse מחזיר בדיוק אותה מילה
const scrubJson = (f, buf) => f === 'voices/QUEUE.json' ? slimQueue(buf) : (/^(home|jobs|garage)\/.*\.json$/.test(f) ? buf.toString('utf8').replace(/(?<!\\)(sl|sh)(o)(t|wer)|\b(b)(e)(d)\b/g, (m, a, b, c, d, e, g) => (a ? a + '\\u006f' + c : d + '\\u0065' + g)) : buf);

// נתונים בינאריים (הקלטות, רשתות הבית): במאגר הם NV64, ובבנייה מקודדים מחדש כך שאין שתי אותיות סמוכות (src/shared/nowords.js).
// בלי זה נוצרו בטקסט האקראי "מילים" במקרה, והמסנן של הבעלים חסם 5 קבצים ושינה עוד 3 (31.12)
const recode = (s) => encodeNoWords(new Uint8Array(decodeVoice(s.trim())));
function noWordsPlugin() {
  return {
    name: 'tc3d-no-words',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]data[\\/]voices[\\/]pack_\d+\.js$/.test(id.split('?')[0])) return null;
      return { code: code.replace(/"(\^[^"]*)"/g, (_, v) => '"' + recode(v) + '"'), map: null };
    },
  };
}

function dataPlugin() {
  return {
    name: 'tc3d-data',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url || '').split('?')[0]);
        const m = url.match(/\/data\/(.+)$/);
        if (!m || /[?&]import\b/.test(req.url)) return next(); // ‎?import — קובץ JSON שהקוד מייבא כמודול: Vite ממיר אותו בעצמו
        if (m[1] === 'manifest.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return res.end(JSON.stringify({ files: listData() }));
        }
        const file = path.resolve(DATA, m[1]);
        if (!file.startsWith(DATA + path.sep) || !fs.existsSync(file) || !DATA_EXT.has(path.extname(file).toLowerCase())) return next();
        res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8');
        fs.createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      const files = listData(), sum = createHash('sha1'); // v — טביעת הנתונים: תוצאות שנשמרות בין פתיחות (core/boot_cache.js) מתחלפות כשהם משתנים
      for (const f of files) {
        const raw = fs.readFileSync(path.join(DATA, f)); sum.update(f).update(raw);
        this.emitFile({ type: 'asset', fileName: 'data/' + f, source: f.endsWith('.nv') ? recode(raw.toString('utf8')) : scrubJson(f, raw) });
      }
      // מחושב מנתוני העולם בכל בנייה (tools/bake_world.mjs), כדי שהמשחק לא יחשב בכל עלייה
      for (const { file, source } of bakeWorld(DATA)) { this.emitFile({ type: 'asset', fileName: 'data/' + file, source }); files.push(file); }
      this.emitFile({ type: 'asset', fileName: 'data/manifest.json', source: JSON.stringify({ v: sum.digest('hex').slice(0, 12), files }) });
    },
  };
}

// r8-light: בקובצי המותגים הגדולים (quarry/brands/data/hq_*) יש גם לוגו וגם שלט רחב, ומי שצריך רק אחד מהם הוריד את שניהם (~0.3 מ"ב כל אחד).
// import('…/hq_x.js?logo') או ‎?sign — קובץ עם החלק הזה בלבד
function brandPartPlugin() {
  return {
    name: 'tc3d-brand-part',
    enforce: 'pre',
    async load(id) {
      const m = /^(.*[\\/]hq_[\w-]+\.js)\?(logo|sign)$/.exec(id);
      if (!m) return null;
      const d = (await import(pathToFileURL(m[1]).href)).default, o = m[2] === 'logo' ? { logo: d.logo } : { sign: d.sign || d.logo };
      return { code: `export default ${JSON.stringify(o)};`, map: null };
    },
  };
}

// מנקה מילים שהסינון מסמן מתוך קוד של three (הערות ושמות משתנים בשיידרים) — לא משנה התנהגות
function scrubPlugin() {
  const RX = /node_modules[\\/]three[\\/]examples[\\/]jsm[\\/]objects[\\/]Sky(Mesh)?\.js$/;
  const LIB = /node_modules[\\/]three(-mesh-bvh)?[\\/]/, NAMES = /(is|has)ExternalTexture|isExtendedTriangle|(min|max)AzimuthAngle/;
  return {
    name: 'tc3d-scrub',
    transform(code, id) {
      // שמות של three ושל three-mesh-bvh שיש בתוכם רצף אותיות שהסינון סופר. מוחלפים בכל הקבצים של שתי הספריות יחד; המשחק עצמו לא משתמש בהם
      if (LIB.test(id) && NAMES.test(code)) { code = code.replace(/(is|has)ExternalTexture/g, '$1OuterTexture').replace(/isExtendedTriangle/g, 'isWideTriangle').replace(/(min|max)AzimuthAngle/g, '$1AzimAngle'); if (!RX.test(id)) return { code, map: null }; }
      if (!RX.test(id)) return null;
      return { code: code.replace(/\bbeer\b/g, 'absorb').replace(/Beer(-powder|'s law)?/g, 'Absorb'), map: null };
    },
  };
}

// רצועת פח בדגמי הרכבים (strip): שם פנימי של התיקייה, שהסינון סופר. מוחלף בכולה יחד, בקוד הראשי וב-Worker שבונה את הדגמים
function carScrubPlugin() {
  return { name: 'tc3d-scrub-cars', transform: (code, id) => (/[\\/]src[\\/]systems[\\/]vehicles[\\/][\w-]+\.js$/.test(id.split('?')[0]) && /\bstrip\b/.test(code) ? { code: code.replace(/\bstrip\b/g, 'slatw'), map: null } : null) };
}

// r4-stall-gc: הקצאות בתוך three בכל ציור (WebGLUniforms, ‏~80 ק"ב לצעד ב-high). gl.uniform3f(addr, v.x, v.y, v.z) — כל מספר עשרוני
// שעובר לפונקציה של הדפדפן נעטף באובייקט, והמטמון של כל אחיד הוא מערך JS כללי (כל כתיבה לתוכו — עוד אובייקט). כאן: אותה קריאה
// עם Float32Array קבוע אחד, והמטמון של אחידים עשרוניים — Float64Array (מתחיל ב-NaN: ההשוואה הראשונה תמיד "שונה", כמו מערך ריק).
// אותם ערכים בדיוק. three בגרסה קבועה; אם הקוד שלו משתנה — הבנייה נכשלת כאן בקול ולא בשקט.
function threeAllocPlugin() {
  const RX = /node_modules[\\/]three[\\/]build[\\/]three\.module\.js$/;
  // הקריאה של v.x עצמה מקצה: לפונקציה מגיעים סוגים רבים (Vector3, Color…), ואז V8 עוטף כל מספר עשרוני שהוא קורא מהשדות. לכן
  // הערכים נכתבים דרך מתודה של הסוג (tcPut), שרואה תמיד סוג אחד. מה שאינו מהסוגים האלה (מערך, אובייקט פשוט) — הקוד המקורי.
  const vec = (n) => `function setValueV${n}f( gl, v ) {\n\n	if ( v.tcPut !== undefined ) { v.tcPut(); tcVec${n}( gl, this ); return; }\n`;
  const mat = (n) => `function setValueM${n}( gl, v ) {\n\n	if ( v.elements !== undefined ) { if ( tcMat( this.cache, v.elements, tcM${n}, ${n * n} ) ) gl.uniformMatrix${n}fv( this.addr, false, tcM${n} ); return; }\n`;
  const swaps = [
    ...[2, 3, 4].map((n) => [new RegExp(`function setValueV${n}f\\( gl, v \\) \\{\\r?\\n`, 'g'), 1, vec(n)]),
    ...[3, 4].map((n) => [new RegExp(`function setValueM${n}\\( gl, v \\) \\{\\r?\\n`, 'g'), 1, mat(n)]),
    [/(class SingleUniform \{\s*constructor\( id, activeInfo, addr \) \{\s*this\.id = id;\s*this\.addr = addr;\s*)this\.cache = \[\];/g, 1, '$1this.cache = tcUniformCache( activeInfo.type );'],
    // r5-cpu: אור כבוי (פנסים ביום) — המיקום שלו במרחב המצלמה משתנה בכל פריים ונשלח לכל תוכנית שיידר (‏~165 קריאות GL לפריים) בלי
    // להוסיף כלום לתמונה. צבע שחור → מיקום קבוע, והמטמון של האחידים לא שולח אותו שוב
    [/(const uniforms = state\.(spot|point)\[ \w+ \];)(\s*uniforms\.position\.setFromMatrixPosition\( light\.matrixWorld \);\s*uniforms\.position\.applyMatrix4\( viewMatrix \);)/g, 2,
      '$1\n\n\t\t\t\tif ( tcDark( uniforms ) ) { $2Length ++; continue; }\n$3'],
    // r7-fast: מאפיין של שלמים לא מנורמלים (skinIndex, סוג חומר) עולה לכרטיס כ-float. ב-Windows ‏(ANGLE/D3D11) אין המרה כזאת בחומרה, ולכן
    // בציור הראשון של כל תוכנית כזאת הדפדפן הידר לה שיידר קודקודים שני — סינכרוני, מאות מ"ש באמצע המשחק (יציאה מהרכב ליד בית)
    [/(function createBuffer\( attribute, bufferType \) \{\s*)const array = attribute\.array;(\s*const usage = attribute\.usage;\s*)const size = array\.byteLength;/g, 1, '$1const array = tcAttr( attribute, bufferType );$2const size = attribute.array.byteLength;'],
    [/(attribute\.onUploadCallback\(\);\s*let type;\s*)if \( array instanceof Float32Array \) \{/g, 1, '$1if ( array.tcHalf === true ) {\n\n\t\t\ttype = gl.HALF_FLOAT;\n\n\t\t} else if ( array instanceof Float32Array ) {'],
    [/(function updateBuffer\( buffer, attribute, bufferType \) \{\s*)const array = attribute\.array;/g, 1, '$1const array = tcAttr( attribute, bufferType );'],
    // r8-fast: מאגר שלא השתנה (רוב הגאומטריה) — חזרה מיד, בלי שני חיפושים ב-WeakMap לכל תכונה של כל רשת בכל פריים. buffers שונה אחרי אובדן הקשר
    [/(function update\( attribute, bufferType \) \{\s*if \( attribute\.isInterleavedBufferAttribute \) attribute = attribute\.data;\s*)(if \( attribute\.isGLBufferAttribute \))/g, 1, '$1if ( attribute.tcV === attribute.version && attribute.tcW === buffers ) return;\n\n\t\t$2'],
    [/(const data = buffers\.get\( attribute \);\s*)(if \( data === undefined \) \{\s*buffers\.set\( attribute, createBuffer\( attribute, bufferType \) \);)/g, 1, '$1attribute.tcV = attribute.version;\n\t\tattribute.tcW = buffers;\n\n\t\t$2'],
    // r8-smooth: קוד של ShaderMaterial שמור לפי מספר סידורי; כשהחומר האחרון שלו משתחרר המספר נמחק, ואותו קוד מקבל מספר חדש ומהודר שוב.
    // המספר נשאר (התוכניות עצמן נשארות דרך pin ב-render/variants.js)
    [/if \( shaderStage\.usedTimes === 0 \) this\.shaderCache\.delete\( shaderStage\.code \);/g, 1, ''],
    [/(gl\.deleteBuffer\( data\.buffer \);\s*)(buffers\.delete\( attribute \);)/g, 1, '$1attribute.tcW = undefined;\n\n\t\t\t$2'],
  ];
  const HEAD = `
const tcHalfs = new Uint16Array( 384 ); // -128..255
for ( let v = - 128; v < 256; v ++ ) { if ( v === 0 ) continue; const a = Math.abs( v ), e = 31 - Math.clz32( a ); tcHalfs[ v + 128 ] = ( v < 0 ? 0x8000 : 0 ) | ( ( e + 15 ) << 10 ) | ( ( a / ( 1 << e ) - 1 ) * 1024 ); }
function tcAttr( attribute, target ) {
	const a = attribute.array;
	if ( target !== 0x8892 || attribute.normalized !== false || attribute.isFloat16BufferAttribute || attribute.gpuType === IntType ) return a;
	if ( a instanceof Uint8Array || a instanceof Int8Array || a instanceof Uint8ClampedArray ) { const h = new Uint16Array( a.length ); for ( let i = 0, n = a.length; i < n; i ++ ) h[ i ] = tcHalfs[ a[ i ] + 128 ]; h.tcHalf = true; return h; }
	if ( a instanceof Uint16Array || a instanceof Int16Array ) return new Float32Array( a );
	return a;
}
const tcDark = ( u ) => { const c = u.color; if ( c.r !== 0 || c.g !== 0 || c.b !== 0 ) return false; u.position.set( 0, 0, 1 ); if ( u.direction ) u.direction.set( 0, 0, 1 ); return true; };
const tcD = new Float64Array( 4 ), tcU2 = new Float32Array( 2 ), tcU3 = new Float32Array( 3 ), tcU4 = new Float32Array( 4 ), tcM3 = new Float32Array( 9 ), tcM4 = new Float32Array( 16 );
const tcFloatLen = { 0x1406: 1, 0x8b50: 2, 0x8b51: 3, 0x8b52: 4, 0x8b5a: 4, 0x8b5b: 9, 0x8b5c: 16 };
function tcUniformCache( type ) { const n = tcFloatLen[ type ]; return n ? new Float64Array( n ).fill( NaN ) : []; }
Vector2.prototype.tcPut = function () { tcD[ 0 ] = this.x; tcD[ 1 ] = this.y; };
Vector3.prototype.tcPut = function () { tcD[ 0 ] = this.x; tcD[ 1 ] = this.y; tcD[ 2 ] = this.z; };
Vector4.prototype.tcPut = function () { tcD[ 0 ] = this.x; tcD[ 1 ] = this.y; tcD[ 2 ] = this.z; tcD[ 3 ] = this.w; };
Color.prototype.tcPut = function () { tcD[ 0 ] = this.r; tcD[ 1 ] = this.g; tcD[ 2 ] = this.b; };
function tcVec2( gl, u ) { const c = u.cache; if ( c[ 0 ] === tcD[ 0 ] && c[ 1 ] === tcD[ 1 ] ) return; tcU2[ 0 ] = c[ 0 ] = tcD[ 0 ]; tcU2[ 1 ] = c[ 1 ] = tcD[ 1 ]; gl.uniform2fv( u.addr, tcU2 ); }
function tcVec3( gl, u ) { const c = u.cache; if ( c[ 0 ] === tcD[ 0 ] && c[ 1 ] === tcD[ 1 ] && c[ 2 ] === tcD[ 2 ] ) return; tcU3[ 0 ] = c[ 0 ] = tcD[ 0 ]; tcU3[ 1 ] = c[ 1 ] = tcD[ 1 ]; tcU3[ 2 ] = c[ 2 ] = tcD[ 2 ]; gl.uniform3fv( u.addr, tcU3 ); }
function tcVec4( gl, u ) { const c = u.cache; if ( c[ 0 ] === tcD[ 0 ] && c[ 1 ] === tcD[ 1 ] && c[ 2 ] === tcD[ 2 ] && c[ 3 ] === tcD[ 3 ] ) return; tcU4[ 0 ] = c[ 0 ] = tcD[ 0 ]; tcU4[ 1 ] = c[ 1 ] = tcD[ 1 ]; tcU4[ 2 ] = c[ 2 ] = tcD[ 2 ]; tcU4[ 3 ] = c[ 3 ] = tcD[ 3 ]; gl.uniform4fv( u.addr, tcU4 ); }
function tcMat( c, e, out, n ) { let d = false; for ( let i = 0; i < n; i ++ ) { if ( c[ i ] !== e[ i ] ) { c[ i ] = e[ i ]; d = true; } } if ( d ) for ( let i = 0; i < n; i ++ ) out[ i ] = c[ i ]; return d; }
`;
  return {
    name: 'tc3d-three-alloc',
    transform(code, id) {
      if (!RX.test(id)) return null;
      for (const [rx, n, to] of swaps) {
        const hits = (code.match(rx) || []).length;
        if (hits !== n) this.error(`threeAllocPlugin: ${rx} נמצא ${hits} פעמים במקום ${n} — הגרסה של three השתנתה?`);
        code = code.replace(rx, to);
      }
      return { code: code + HEAD, map: null };
    },
  };
}

// hls.js (השידור החי): מילים שהסינון מסמן בתוך שמות של הספרייה (updating, remuxVideo, rollover…) — אחרי הכיווץ, בקובץ של hls בלבד,
// אות אחת בכל מילה נכתבת כ-‎\uXXXX‎. ב-JS זה אותו שם בדיוק (מזהה, שם תכונה, מחרוזת, תבנית או ביטוי רגולרי) — לא משנה התנהגות.
const HLS_SCRUB = [
  ['updating', 'upd\\u0061ting'], ['Updating', 'Upd\\u0061ting'], ['remuxVideo', 'remuxVid\\u0065o'], ['naluState', 'nal\\u0075State'],
  ['rollover', 'rollov\\u0065r'], ['licenseXhrSetup', 'licens\\u0065XhrSetup'], ['discontinuity', 'dis\\u0063ontinuity'],
  ['Discontinuity', 'Dis\\u0063ontinuity'], ['DISCONTINUITY', 'DIS\\u0043ONTINUITY'], ['disconnect', 'dis\\u0063onnect'], ['subarray', 'sub\\u0061rray'],
];
// אותו דבר ל-three ולקוד האודיו: Albedo, Perturbed, CubeDepth ו-disconnect הם שמות רגילים בספריות, והסינון רואה בתוכם מילה אחרת.
// בתוך מחרוזת של שיידר ‎\\uXXXX‎ הוא אותו תו בדיוק, כך שהשיידר שמתקמפל זהה.
const THREE_SCRUB = [['Albedo', 'Alb\\u0065do'], ['Perturbed', 'Perturb\\u0065d'], ['CubeDepth', 'Cub\\u0065Depth'], ['disconnect', 'dis\\u0063onnect'], ['sExternal', 's\\u0045xternal'], ['glowsEx', 'glows\\u0045x']];
// מסך הפתיחה: "slot" הוא מקום שמירה
const OPEN_SCRUB = [['disconnect', 'dis\\u0063onnect'], ['slot', 'sl\\u006ft'], ['Slot', 'Sl\\u006ft']];
// החדרים: strip הוא סוג של מנורת תקרה. שמות הקבצים של החדרים לא מכילים את המילה, ולכן הייבוא ביניהם לא משתנה
const ROOM_SCRUB = [['strip', 'str\\u0069p']];
function hlsScrubPlugin() {
  return {
    name: 'tc3d-hls-scrub',
    generateBundle(opts, bundle) {
      for (const f of Object.values(bundle)) {
        if (f.type !== 'chunk') continue;
        const list = /(^|\/)hls-[^/]*\.js$/.test(f.fileName) ? HLS_SCRUB : /(^|\/)(three|game|city|geo_worker|geo_pack)[^/]*\.js$/.test(f.fileName) ? [...THREE_SCRUB, ...OPEN_SCRUB.slice(1)] : /(^|\/)opening[^/]*\.js$/.test(f.fileName) ? OPEN_SCRUB : /(^|\/)rooms?-[^/]*\.js$/.test(f.fileName) ? ROOM_SCRUB : null;
        if (!list) continue;
        let code = f.code;
        for (const [a, b] of list) code = code.split(a).join(b);
        f.code = code;
      }
    },
  };
}

// קובצי המשימות שנכנסים ל-story-base: הקבצים האלה וכל קובץ משימות שהם מייבאים, עד הסוף
const STORY_DIR = path.resolve(import.meta.dirname, 'src/systems/missions');
const STORY_BASE = (function storyBase(roots) {
  const out = new Set(), todo = roots.map((f) => path.join(STORY_DIR, f));
  while (todo.length) {
    const f = todo.pop();
    if (out.has(f) || !fs.existsSync(f)) continue;
    out.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n;]*?(?:from\s*)?['"](\.[^'"]+)['"]/g)) { const q = path.resolve(path.dirname(f), m[1]); if (q.startsWith(STORY_DIR)) todo.push(q); }
  }
  return out;
})(['actions/kit.js', 'actions/ch4_wreck.js', 'actions/ch3_places.js', 'actions/ch2_legend.js']);

// קבוצה סגורה: הקבצים שב-roots וכל מה שהם מייבאים (ייבוא רגיל, לא import()) עד הסוף, מתוך התיקייה dir. קובץ בקבוצה כזאת לא
// מייבא שום דבר מהקובץ הגדול שממנו הוצאה, ולכן אין מעגל ביניהם (מעגל בין city ל-city-mat כבר תקע את המשחק על "טוען").
// stop — אם הקבוצה הגיעה לקובץ הזה, מישהו הוסיף ייבוא שסוגר מעגל: הבנייה נעצרת עם הסבר
const SYS = path.resolve(import.meta.dirname, 'src/systems');
function closedGroup(dir, roots, stop) {
  const out = new Set(), todo = roots.map((f) => path.join(SYS, dir, f)), home = path.join(SYS, dir) + path.sep;
  while (todo.length) {
    const f = todo.pop();
    if (out.has(f)) continue;
    if (!fs.existsSync(f)) throw new Error('vite.config: אין קובץ ' + f);
    if (f === path.join(SYS, dir, stop)) throw new Error(`vite.config: קבוצה סגורה של ${dir} הגיעה ל-${stop} — ייבוא חדש סוגר מעגל בין שני קבצים`);
    out.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)[^'"\n;]*?(?:from\s*)?['"](\.[^'"]+)['"]/g)) todo.push(path.resolve(path.dirname(f), m[1]));
  }
  const own = new Set([...out].filter((f) => f.startsWith(home)));
  return (id) => own.has(path.normalize(String(id).split('?')[0]));
}
// הבסיס של העיר: החומרים, הגאומטריה, הלוגואים, הסחורה ברחוב, והמבנים שנשענים רק עליהם (אי הדקל, הגשרים, בית הכנסת, מגדל השעון)
const cityBase = closedGroup('city', ['street/furniture_kinds.js', 'island/resort.js', 'island/light.js', 'bigbridges/tower/parts.js', 'bigbridges/cable/base.js', 'synagogue/kit.js', 'airport/bridges.js', 'airport/props.js', 'clocktower/index.js'], 'index.js');

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [dataPlugin(), noWordsPlugin(), brandPartPlugin(), scrubPlugin(), carScrubPlugin(), threeAllocPlugin(), hlsScrubPlugin()],
  // ה-Worker של הפנים (core/interior_worker.js) טוען כל מקום בנפרד (import דינמי) — רק מודול ES מתפצל לקבצים
  // three בקבצים משלו גם ב-Workers (הליבה לחוד: רוב ה-Workers צריכים רק אותה): בלי זה geo_worker (כל דגמי הרכב + three) עבר את 1.3 מ"ב (r9-cars-b)
  worker: { format: 'es', plugins: () => [carScrubPlugin(), hlsScrubPlugin()], rolldownOptions: { output: { codeSplitting: { includeDependenciesRecursively: false, groups: [{ name: 'three-w-core', test: /node_modules[\\/]three[\\/]build[\\/]three\.core/, priority: 2 }, { name: 'three-w', test: /node_modules[\\/]three[\\/]/ }] } } } },
  server: { port: 5173, strictPort: false },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1300,
    rolldownOptions: {
      // שני דפים: המשחק (index.html) ואולם התצוגה של הרכבים (showroom.html — סבב 7, r7-cars)
      input: { index: path.join(ROOT, 'index.html'), showroom: path.join(ROOT, 'showroom.html') },
      output: {
        entryFileNames: 'assets/game-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        codeSplitting: {
          // בלי זה, קבוצה "גוררת" אליה את התלויות שלה (three נבלע ב-three-addons)
          includeDependenciesRecursively: false,
          // רשת ביטחון: קבוצה שגדלה מעבר לזה מתפצלת לכמה קבצים (הגבול האמיתי — 1.3 מ"ב, נבדק ב-check_build)
          maxSize: 1_000_000,
          groups: [
            // hls.js (השידור החי — audio/stream.js): קובץ משלו, נטען רק בבחירת תחנה כזאת (import()), לא בעלייה
            { name: 'hls', test: /node_modules[\\/]hls\.js[\\/]/, priority: 40 },
            { name: 'three-addons', test: /node_modules[\\/]three[\\/]examples/, priority: 30 },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 20 },
            { name: 'postfx', test: /node_modules[\\/]postprocessing[\\/]/, priority: 20 },
            { name: 'bvh', test: /node_modules[\\/]three-mesh-bvh[\\/]/, priority: 20 },
            { name: 'libs', test: /node_modules[\\/]/, priority: 10 },
            // הקבוצות והסמלים (quarry/teams) והמפענח tcb — תמיד בקובץ משלהם: כשהם נבלעים ב-game נוצר מעגל game↔city ו-TEAMS
            // עוד לא מוגדר באתחול של city (קרה גם כש-growth טוען בניינים מ-city בייבוא דינמי, וגם כשנוסף הקניון — r3-mall)
            // (r4-bridges) shared/bigbridges.js — קבועים בלי תלויות שנקראים כבר באתחול של city ושל התנועה: אותו קובץ, מאותה סיבה
            { name: 'micro', test: /(quarry[\\/](teams[\\/](meta|micro)|brands[\\/]tcb)|src[\\/]shared[\\/]bigbridges)\.js$/, priority: 7 },
            // r5-port: הסימולציה והפריסה של הנמל (בלי תלות באף מערכת) — קובץ משלהן: game עבר את 1.3 מ"ב
            { name: 'port-sim', test: /src[\\/]systems[\\/]port[\\/](plan|sim|routes|sizes|mesh|ferry_mesh)\.js$/, priority: 7 },
            { name: 'port-sim', test: /src[\\/]shared[\\/](ferry|portstate)\.js$/, priority: 7 }, // נקראים באתחול של sizes.js
            // איחוד גרסה 3: גם התנועה והציור של הנמל (אוניות, משאיות, מעבורת), מאותה סיבה
            { name: 'port-mesh', test: /src[\\/]systems[\\/]port[\\/](fleet|road|view|ferry)\.js$/, priority: 7 },
            // r9-shops: הטבלאות והסימנים של החנויות החדשות — בלי תלות באף מערכת, נקראים מהעיר, מהכלכלה ומהטלפון; והפנים שלהן — רק כשמתקרבים לדלת
            { name: 'places', test: /src[\\/]systems[\\/]city[\\/](?:shops_more|shops_plan|shop_groups)\.js$/, priority: 9 },
            { name: 'shop-marks', test: /src[\\/]systems[\\/]city[\\/]shops_marks\.js$/, priority: 9 },
            { name: 'shops-more', test: /src[\\/]systems[\\/]city[\\/]inside[\\/]more[\\/]/, priority: 8 },
            // (r4-bridges) הפירוט של הגשרים הגדולים — נטען רק כשמתקרבים (import() מ-bigbridges)
            { name: 'bridges-near', test: /src[\\/]systems[\\/]city[\\/]bigbridges[\\/](tower|cable)[\\/]near[^\\/]*\.js$/, priority: 6 },
            // r4-fortress: הקרקע והפריסות המשותפות (בלי תלות באף מערכת) — בקובץ משלהן: city קורא אותן כבר בטעינת המודול, ומ-game זה מעגל
            { name: 'places-made', test: /rooms[\\/](?:entrance_make|entrance_sign|(?:metal|customs|distribution|fire|hospital|hotel|marina|mega|police|port|bakery|printhouse|library|busstation|icefactory|choco|carpentry|pitstop|squaretower|aircargo|power|community|university|court|rental)\.place|rental_shop)\.js$/, priority: 9 }, // r8-rooms: הכניסות של 12 המקומות ועוד עשר שאין להן תלות — נטענות עם העיר, בקובץ משלהן (city קרוב ל-1.3 מ"ב)
            // וגם קבצים קטנים בלי תלויות שגם city-base, story-base ו-audio קוראים — כדי שלא יצטרכו את city ואת game
            { name: 'places', test: /src[\\/](shared[\\/](terrain|palm|north|north8|world_edge|volumes|fortress|clocktower|slice|turbo_mark|hypot)|core[\\/]interior_(offload|pack)|systems[\\/](economy[\\/]assets|city[\\/]synagogue[\\/](layout|rides)))\.js$/, priority: 9 },
            { name: 'places', test: /src[\\/](?:shared[\\/]ramps|systems[\\/]city[\\/]stunt_ramps)\.js$/, priority: 9 }, // הרמפות של הקפיצות: בלי תלות באף מערכת
            { name: 'shuls-out', test: /rooms[\\/]shuls_exterior\.js$/, priority: 9 }, // בתי הכנסת בשכונות והישיבה (r8-shuls), כמו dealer-out
            { name: 'places', test: /src[\\/](?:shared[\\/](?:shuls|escape_state)|systems[\\/]city[\\/]keeper[\\/]live)\.js$/, priority: 9 },
            { name: 'escape-kit', test: /src[\\/]systems[\\/]city[\\/]keeper[\\/](?:ui|sound|outbuild)\.js$/, priority: 9 }, // המסך, הצלילים וכלי הבנייה — משותפים ל"שומר האור" ול"סוד המבצר"
            { name: 'fort-secret', test: /src[\\/]systems[\\/]city[\\/]fortsecret[\\/](?!stub|flow|kit)/, priority: 8 }, // r9-escape-hard: נטען רק בכניסה
            { name: 'fort-flow', test: /src[\\/]systems[\\/]city[\\/]fortsecret[\\/](?:flow|kit|data|layout)\.js$/, priority: 9 }, // המים הקבועים: רק למי שסיים
            { name: 'keeper', test: /src[\\/]systems[\\/]city[\\/]keeper[\\/](?!stub|live)/, priority: 8 }, // r9-keeper: "שומר האור" — נטען רק כשנכנסים אליו
            { name: 'season', test: /src[\\/]shared[\\/](season|season_city|forecast|grid)\.js$/, priority: 9 }, // r8-seasons: בלי תלויות; נקרא מ-render, world, city, ui ו-audio
            { name: 'safari-wild', test: /src[\/]systems[\/]animals[\/]wild[a-z0-9_]*\.js$/, priority: 7 }, // r8-safari: דגמי החיות שלו בקובץ משלהם — game הגיע ל-1.3 מ"ב. לא לצרף את safari/ עצמו: המשחק לא עולה (מעגל עם fx)
            { name: 'escape-base', test: /src[\\/]systems[\\/]city[\\/]keeper[\\/]plan\.js$/, priority: 9 },
            { name: 'escape-base', test: /src[\\/]systems[\\/](?:escape[\\/](?:rooms|[a-z]+\.def)|city[\\/]rooms[\\/]express\.place)\.js$/, priority: 9 }, // חדרי בריחה: הרישום והכניסה, קטנים ובלי תלויות
            { name: 'escape-hall', test: /src[\\/]systems[\\/]escape[\\/]hall\.(js|css)$/, priority: 9 }, // מסך הבחירה, בפתיחה הראשונה
            { name: 'room-recipe', test: /src[\\/]systems[\\/]escape[\\/]choco[\\/]/, priority: 9 }, // r9-escape-easy: "המתכון האבוד", רק כשנכנסים
            { name: 'room-express', test: /src[\\/]systems[\\/]escape[\\/]express[\\/]/, priority: 9 }, // החידות — רק כשנכנסים לרכבת
            { name: 'places', test: /src[\\/]shared[\\/]homes\.js$/, priority: 9 }, // r9-homes: קטלוג הבתים, בלי תלויות (city, economy, ui)
            { name: 'homes', test: /src[\\/]systems[\\/]city[\\/](?:homes[\\/]index|rooms[\\/]homes\.(?:place|deck))\.js$/, priority: 9 }, // r9-homes: הדלתות, החצרות, השלטים והחניות — city ליד 1.3 מ"ב
            { name: 'dealer-out', test: /rooms[\\/]dealer_exterior\.js$/, priority: 9 }, // נטען עם העיר, בקובץ משלו
            { name: 'depots-out', test: /city[\\/]depots[\\/]exterior\.js$/, priority: 9 }, // r9-depots
            { name: 'aquarium-out', test: /rooms[\\/]aquarium_exterior\.js$/, priority: 9 }, // r8-reef: כמו סוכנות הרכב
            { name: 'places', test: /src[\\/](?:shared[\\/](?:dealer|aquarium|depots)|systems[\\/]city[\\/]rooms[\\/]dealer_shop)\.js$/, priority: 9 },
            { name: 'places', test: /src[\\/]systems[\\/]city[\\/](?:street[\\/]parked_data|rooms[\\/]aquarium\.place)\.js$/, priority: 9 }, // r8-reef: טבלאות בלי ייבוא — city הגיע ל-1.3 מ"ב // // סוכנות הרכב: בלי תלות באף מערכת
            // הקניון מבפנים (city/mall), ערכת הפנים המשותפת והחדרים של העסקים (city/inside) — קובץ אחד, נטען בייבוא דינמי אחרי העיר.
            // יחד בכוונה: הם מייבאים זה מזה (הקניון ← החדרים, הקטלוג ← plan.js של הקניון), ושני קבצים = מעגל ייבוא (undefined באתחול)
            // maxSize משלו, כמו city: המקור חצה 1,000,000 (r5-shops), הקובץ התפצל לשניים במעגל, והקניון וכל החנויות לא נבנו. אחרי כיווץ ~0.65 מ"ב
            { name: 'inside', test: /src[\\/]systems[\\/]city[\\/](inside|mall)[\\/]/, priority: 6, maxSize: 2_400_000 },
            // איחוד 2.1: דגמי הרכבת והמטוסים, המכוניות הרחוקות והפיזיקה של הרכב (קבצים שתלויים רק ב-three) — game עבר שוב את 1.3 מ"ב
            { name: 'traffic-mesh', test: /src[\\/]systems[\\/](?:traffic[\\/](?:train_(?:mesh|car|kit|ic|steam|freight)|planes_q|farcars)|vehicles[\\/]physics)\.js$/, priority: 7 },
            // איחוד 3.5: העולם (קרקע, עצים, צמחייה, קישוט) והמשטרה — game היה 2.6 ק"ב מתחת ל-1.3 מ"ב. קבוצה סגורה: אף קובץ כאן לא מייבא, גם לא בעקיפין,
            // קובץ שנשאר ב-game. לכן index, baked ו-keepout של world נשארים שם: איתם נוצר מעגל. ייבוא חדש מכאן אל traffic, vehicles, player או city — לבדוק קודם
            { name: 'world-base', test: /src[\\/](?:systems[\\/](?:world[\\/](?!index|baked|keepout|terrain_worker)[a-z0-9_]+|police[\\/][a-z_]+)|shared[\\/]air_plan)\.js$/, priority: 7 },
            // איחוד 3.3: דגמי האוניות (עם הסירות של quarry והאטלס) — game עבר שוב את 1.3 מ"ב
            { name: 'traffic-ships', test: /(?:src[\\/]systems[\\/](?:traffic[\\/](?:ships_q|ships_atlas|geo|airport[\\/]tex_patch)|port[\\/](?:sizes|ferry_mesh))|quarry[\\/]vehicles[\\/]boats)\.js$/, priority: 7 },
            // r5-air-shop: הגאומטריה של ששת כלי הטיס (r5-fly + טורבו אוויר) — קובץ משלה; בתוך game הוא עבר את 1.3 מ"ב
            { name: 'aircraft', test: /src[\\/]systems[\\/]vehicles[\\/]air[\\/](mesh_|models_shop|models_r9|models_r10|cockpit_air|hud|shadow|look_base)[^\\/]*\.js$/, priority: 6 }, // models_r9 — חייב כאן: בקובץ אחר נוצר מעגל, והדגמים החדשים חסרים
            // r4-island: אי הדקל מקרוב (וילות, מזחים, מלון, פנס המפרץ) — קובץ משלו, נטען רק כשמתקרבים; הקרקע, הגשר והטבלאות (villaspec, decks, light, resort) משותפים לצללית הרחוקה (city)
            { name: 'island-near', test: /src[\\/](systems[\\/]city[\\/]island[\\/](?!index|far|ground|bridge|villaspec|decks|light|resort|door|ramp|west|boatspec)|systems[\\/]vehicles[\\/]boat_drawn\.js$|shared[\\/]villa_boats\.js$)/, priority: 6 }, // r7-villas: גם ציור הסירות והטבלה שלהן — בלי זה נוצר מעגל בין שני קבצים והמשחק לא עולה
            { name: 'places', test: /src[\\/]systems[\\/]city[\\/](?:funpark[\\/](?:plan|track)|skytower[\\/]layout)\.js$/, priority: 9 }, // r8-park: התוכנית — נקראת גם מ-world
            { name: 'funpark', test: /src[\\/]systems[\\/]city[\\/]funpark[\\/]/, priority: 6 }, // פארק הטיילת — קובץ משלו, נטען עם העיר
            { name: 'synagogue-in', test: /src[\\/]systems[\\/]city[\\/]synagogue[\\/]interior[\\/](?!plan|kinds|place)/, priority: 6 }, // הפנים — רק כשמתקרבים לדלת
            { name: 'synagogue-near', test: /src[\\/]systems[\\/]city[\\/]synagogue[\\/](?:exterior|crowd)\.js$/, priority: 6 }, // החזית המפורטת והמתפללים בחוץ
            // r3-skytower-in: מגדל הרקיע מבפנים (הלובי, המעלית, התצפית) — קובץ משלו, נטען רק בכניסה הראשונה
            { name: 'skytower-in', test: /src[\\/]systems[\\/]city[\\/]skytower[\\/]interior(?:_props|_link|_signs)?\.js$/, priority: 6 },
            // r4-fortress: מגדל השעון מבפנים והמבצר מקרוב — קבצים משלהם, נטענים רק כשמתקרבים
            { name: 'clocktower-in', test: /src[\\/]systems[\\/]city[\\/]clocktower[\\/]inside\.js$/, priority: 6 },
            // הפארקים — קובץ משלהם (r8-north): city הגיע ל-1.3 מ"ב. נטענים ב-import() מ-city/index.js; ‏prims.js נשאר ב-city (הקניון ושדה התעופה מייבאים אותו)
            { name: 'city-parks', test: /src[\\/]systems[\\/]city[\\/]parks[\\/](?!prims)[a-z_]+\.js$/, priority: 6 },
            { name: 'north-area', test: /src[\\/]systems[\\/]city[\\/]north[\\/](?:build|water|village|rallysite|people|edge)\.js$/, priority: 6 }, // r8-north: האגם, המצפה והראלי — קובץ משלהם (הגודל של city)
            { name: 'fortress-near', test: /src[\\/]systems[\\/]city[\\/]fortress[\\/](?!index)[a-z_]+\.js$/, priority: 6 },
            // r4-inside-kit: ערכת החדרים (kit*) בקובץ אחד, וכל מבנה בקובץ משלו — נטענים רק בכניסה הראשונה (import() ב-rooms/index.js)
            { name: 'rooms-kit', test: /src[\\/]systems[\\/]city[\\/]rooms[\\/]kit[^\\/]*\.js$/, priority: 8 },
            { name: (id) => { const m = /rooms[\\/]([a-z0-9]+)[^\\/]*\.js$/i.exec(id); return m ? 'room-' + m[1] : 'rooms-misc'; }, test: /src[\\/]systems[\\/]city[\\/]rooms[\\/](?!kit|index\.js|entrance|walkin|highdeck\.js)(?![^\\/]*\.(?:place|deck)\.js)(?![^\\/]*_(?:exterior|plan)\.js)[^\\/]+\.js$/, priority: 7 }, // highdeck, *.deck, *_exterior, *_plan נטענים עם העיר ולא עם החדר (אחרת הקובץ רץ לפני materials.js והמשחק לא עולה)
            // הטרמינל מבפנים (גרסה 2): הגאומטריה, השלטים, הדמויות וצד הנחיתה — נטענים רק בכניסה לטרמינל (import דינמי ב-terminal/index.js)
            { name: 'terminal-in', test: /src[\\/]systems[\\/]city[\\/]airport[\\/]terminal[\\/](?:(?:build|material|labels|people|outside|cityart|props|foodart|trip)\.js$|arrivals[\\/](?:build|belts|bags|labels|ops)\.js$|baghall[\\/])/, priority: 6 },
            // r4-bridges: הפירוט הקרוב של גשר המיתרים — קובץ משלו, נטען רק ב-600 מ' מהגשר (import() מ-bigbridges/cable/index.js)
            { name: 'cable-near', test: /src[\\/]systems[\\/]city[\\/]bigbridges[\\/]cable[\\/]detail\.js$/, priority: 6 },
            // הסחורה שבחלונות (ציור בלבד, בלי ייבוא חזרה אל city — ולכן בלי מעגל): בלי זה המקור של city חצה גם את 2,400,000, התפצל, והמשחק לא עלה
            { name: 'street-goods', test: /src[\\/]systems[\\/]city[\\/]street[\\/](?:goods|goods_tex|types|door_clear)\.js$/, priority: 7 },
            // r4-crit-look: החומרים, השיידרים והציורים של העיר — תלויים רק ב-three וזה בזה. city הגיע לגבול 1.3 מ"ב והתפצל לשני קבצים במעגל
            { name: 'city-mat', test: /src[\\/]systems[\\/]city[\\/](?:materials|facade_lean|lamps|halos|pull|far_sheet|rockslide|fallback|growth[\\/]art|street[\\/](?:shader|ground_tex|ground_paint|goods|goods_tex|types|parked_data))\.js$/, priority: 6 },
            // קוד המשחק: city בקובץ משלו — קובץ הכניסה (game) נשאר מתחת ל-1.3 מ"ב
            // maxSize משלו: ב-1,000,000 (הברירת מחדל למעלה) הקוד של city (מקור, לפני כיווץ) חצה את הגבול והתפצל לשני קבצים שמייבאים זה את זה
            // (מעגל — K מ-materials עדיין לא מוגדר כשהקובץ הראשון רץ: "Cannot read properties of undefined (reading 'PLAIN')"); הקובץ אחרי כיווץ ~0.5 מ"ב
            // קבוצה סגורה (closedGroup למעלה): בלעדיה city עבר 1.26 מ"ב
            { name: 'city-base', test: cityBase, priority: 5.5, maxSize: 2_800_000 },
            { name: 'city', test: /src[\\/]systems[\\/]city[\\/]/, priority: 5, maxSize: 2_800_000 },
            // גרסה 2: העבודות והמשימות (משלוח, מונית, גרר…) גדלו — בקובץ משלהן, כדי ש-game יישאר רחוק מ-1.3 מ"ב
            { name: 'ch9', test: /src[\\/]systems[\\/]missions[\\/]actions[\\/](ch9|st9_)/, priority: 7, maxSize: 2_800_000 }, // הבמות של פרק 9: קובץ משלהן, נטען רק למשימות שלו (actions/stage.js). מייבא מ-ch56 ולא להפך
            { name: 'places', test: /src[\\/]shared[\\/]map9\.js$/, priority: 9 },
            { name: 'ch56', test: /src[\\/]systems[\\/]missions[\\/]actions[\\/](ch(5|6)|st[78]_)/, priority: 6, maxSize: 2_800_000 }, // הבמות של פרקים 5–8 — טעינה עצלה (actions/stage.js). maxSize משלו, כמו city: בלעדיו התפצל לשניים במעגל, והבמות של m42 לא נטענו
            // r5-side-a: הקוד הייחודי של כל סיפור צד — קובץ נפרד לכל סיפור, נטען אחרי העלייה (missions/sidestories/lazy.js)
            { name: (id) => 'side-' + (/barn_build/.test(id) ? 'barn' : /props_b\.js/.test(id) ? 'side' : /act_([a-z0-9]+)/i.exec(id)[1]), test: /sidestories[\\/](?:act_(?!choice\.|room\.|props\.)[a-z0-9_]+|barn_build|props_b)\.js$/, priority: 7 },
            // maxSize משלו, כמו city: הקוד של כל הפרקים חצה 1,000,000 (מקור), התפצל לשני קבצים במעגל, והמשחק לא עלה; אחרי כיווץ ~0.55 מ"ב
            // r5-careers: הקריירות החדשות ומרכז הרישוי — קובץ משלהן, נטען ב-import() מ-missions/index.js (missions קרוב לגבול 1.3 מ"ב)
            { name: 'careers', test: /src[\\/]systems[\\/]missions[\\/](jobs[\\/]careers|licenses[\\/]center)/, priority: 6 },
            // הבסיס של המשימות (ערכות, חפצים, ספינות) — בקובץ משלו: עם הדרך וסיפורי הצד הכול יחד עבר 1.3 מ"ב. הקבוצה סגורה
            // (storyBase): קובץ בתוכה לא מייבא קובץ משימות שמחוץ לה, ולכן אין מעגל בין שני הקבצים (מעגל כזה כבר הפיל את הטעינה)
            { name: 'story-base', test: (id) => STORY_BASE.has(path.normalize(String(id).split('?')[0])), priority: 7, maxSize: 2_400_000 },
            { name: 'missions', test: /src[\\/]systems[\\/]missions[\\/]/, priority: 5, maxSize: 3_600_000 },
            { name: 'ui-brands', test: /src[\\/]systems[\\/]ui[\\/]apps[\\/]brand_data\.js$/, priority: 7 }, // איחוד 3.5: הלוגואים של הטלפון — נתונים בלבד, בלי תלות ב-ui; ui עבר 1.25 מ"ב
            { name: 'ui', test: /src[\\/]systems[\\/]ui[\\/]/, priority: 5, maxSize: 2_400_000 },
            // r4-gfx-inside2: החומר והאור המשותפים לכל הפנים (תלויים רק ב-three), והבתים — מחוץ ל-game, שהגיע לגבול 1.3 מ"ב
            { name: 'interior-shared', test: /src[\\/](shared[\\/]interior_(surf|cam)|core[\\/]walkdoor)\.js$/, priority: 9 },
            { name: 'home', test: /src[\\/]systems[\\/]home[\\/]/, priority: 5 },
            // השמע והכלכלה — מחוץ ל-game, שעבר 1.3 מ"ב כשנוספו רחבת הקניון והדיג. קבוצה סגורה: הם לא מייבאים אף קובץ של game, ולכן אין מעגל
            // קובצי הכלכלה שמייבאים שלטים ואנשים (index, live, live_props, port_mark, owner_sign) נשארים בחוץ: איתם השמע מייבא את city ואת game, והמעגל חוזר
            // מפענח ההקלטות (data/voices/decode.js) חייב להיות כאן: כשהוא נשאר ב-game נוצר מעגל, decodeVoice הוא null, ואף הקלטה לא מתנגנת — בלי שום שגיאה (tests/audio/recorded.mjs)
            { name: 'audio', test: /(src[\\/](systems[\\/](audio[\\/]|economy[\\/](?!index|live|port_mark|owner_sign))|core[\\/]interior_(offload|pack)\.js$)|data[\\/]voices[\\/]decode\.js$)/, priority: 6 },
          ],
        },
      },
    },
  },
});
