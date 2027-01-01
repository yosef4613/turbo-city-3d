// שדה התעופה החי — הצי (ציור המטוסים).
// api:
//   createFleet({ ctx, root, layout }) → fleet
//   fleet.add(type, livery) → handle (מספר)          type: 'AC-NB-01' | 'AC-MW-01' | 'AC-RJ-01' | 'AC-TP-01' | 'AC-CG-01'
//                                                     livery: מספר (אינדקס בטבלה — fleet.liveries()) או מזהה 'aurelia:0'
//                                                     תעופה כללית ('AC-BJ-01' | 'AC-PR-01'): 'private:0'..'private:3' (או מספר) — צבועות בשיידר, בלי שורה באטלס
//   fleet.remove(handle)
//   fleet.set(handle, pose)   pose: { x, y, z  — מרכז הגלגלים הראשיים על הקרקע (נקודת הסיבוב בהמראה),
//                                     heading (0 צפון, עם כיוון השעון), pitch (אף למעלה +), roll (ימין למטה +),
//                                     gear 0..1 (1 = למטה), lights: { nav, beacon, strobe, landing, taxi } (בוליאני), visible }
//   fleet.frame(cam {x,y,z}, night 0..1, t שניות) — LOD, מטריצות, אורות
//   fleet.liveries() → מזהי העטיפות ; fleet.stats() → { calls, tris } ; fleet.dispose()
//   fleet.preload() → Promise — השחקן מתחיל ליד הרחבה: טעינת הלוגואים כבר עכשיו (בזמן מסך הטעינה), בלי לחכות לפריים
//   fleet.near(x, z) → האם הנקודה בטווח הטעינה של הלוגואים (D_LOAD מהרחבה)
// האטלס מצויר כולו (בלי לוגואים) ועולה לכרטיס כבר בבנייה (init, מאחורי מסך הטעינה); אחר כך — רק העלאות חלקיות (tex_patch.js).
//
// המימוש: InstancedMesh לכל (סוג × רמת פירוט) עם חומר אחד (MeshStandardMaterial + onBeforeCompile): אטלס עטיפות אחד 2048×2048
// (שורה לכל עטיפה: הגליל של הפיוזלאז׳, ריבועי צבע, הזנב משני הצדדים — livery_q.js) ותכונת מופע aLiv לשורה.
// הגלגלים והרגליים — שני InstancedMesh לכל הצי (צמיגים, רגליים) עם קיפול לפי gear; המדחפים — אחד; האורות — THREE.Points אחד.
// הפרטים (חלונות, דלתות, קווי כנף, מאוורר, זכוכית) — בשיידר לפי aDet, אותם פרטים בשתי הרמות (בלי קפיצה בחלונות).
// רמות פירוט: מלא עד ~300 מ', פשוט עד ~3 ק"מ, מעבר לזה — מוסתר (אלא אם אורות הנחיתה דולקים).
// מספר כשהעטיפה לא מתאימה לסוג (מטען / נוסעים) — נבחרת עטיפה מהקבוצה הנכונה לפי אותו מספר.
import * as THREE from 'three';
import { PLANE_INFO } from './layout.js';
import { gearParts, unitGeos, ROW } from './fleet_mesh.js';
import { TABLE, RH, TYPES, kindData } from './fleet_job.js';
import { paintRow, loadLogos, logosLoaded } from './livery_q.js';
import { canvas as makeCanvas } from '../../../../quarry/brands/rects.js';
import { loadRows } from './fleet_rows.js';
import { createPatcher } from './tex_patch.js';
import { setFast, setBusy, drivingFast } from './logo_decode.js';
import { paintTurboRow } from './turbo_livery.js';

const CARGO_TYPES = { 'AC-CG-01': 1, 'AC-HC-01': 1, 'AC-TB-01': 1 };
// r10-ga: העטיפות הפרטיות — השיידר צובע לפי גובה הנקודה על הגוף (fleet_mesh.js: mapGA), בלי אטלס ובלי טקסטורה.
// c: [בסיס, פס, קו דק, סנפיר] ; p: [גובה הפס (שבר מגובה הגוף), כמה הוא עולה עד הזנב, היכן מתחיל לעלות, חצי רוחב — שלילי: הצבע ממלא את כל מה שמתחת]
const PRIV = [
  { he: 'לבן, כחול כהה וזהב', c: [0xf3f4f2, 0x14284f, 0xc39a4a, 0x14284f], p: [0.3, 0.62, 0.42, 0.06] },
  { he: 'כסף ובורדו', c: [0xb3babf, 0x6a1526, 0xf1f2f2, 0x6a1526], p: [0.27, 0.8, 0.36, -1] },
  { he: 'לבן וירוק', c: [0xf3f4f2, 0x17603f, 0x8fbf6a, 0xf3f4f2], p: [0.22, 0.62, 0.42, 0.08] },
  { he: 'כחול כהה וקו לבן', c: [0x16294c, 0xf1f3f4, 0x86b4dc, 0x16294c], p: [0.33, 0.55, 0.45, 0.024] },
];
const GA_TYPES = { 'AC-BJ-01': 1, 'AC-PR-01': 1 };
// אותיות הרישום: 5×7 נקודות, שתי שורות סיביות לכל אות (4 השורות העליונות, 3 התחתונות)
const GLYPHS = ['11111 00100 00100 00100 00100 00100 00100', '01111 10000 10000 10000 10000 10000 01111', '00000 00000 00000 11111 00000 00000 00000', '00111 00001 00001 00001 00001 10001 01110', '11110 10001 10001 11110 10000 10000 10000',
  '01110 10001 10001 10001 10001 10001 01110', '00100 01100 00100 00100 00100 00100 01110', '01110 10001 00001 00110 01000 10000 11111', '11110 00001 00001 01110 00001 00001 11110', '10010 10010 10010 11111 00010 00010 00010', '11111 10000 11110 00001 00001 10001 01110', '01110 10000 11110 10001 10001 10001 01110', '11111 00001 00010 00100 00100 00100 00100', '01110 10001 10001 01110 10001 10001 01110', '01110 10001 10001 01111 00001 00001 01110']
  .map((g) => { const b = g.replace(/ /g, ''); let lo = 0, hi = 0; for (let i = 0; i < 35; i++) if (b[i] === '1') { if (i < 20) lo |= 1 << i; else hi |= 1 << (i - 20); } return new THREE.Vector2(lo, hi); });
const ROWS = TABLE.length, ATLAS_H = ROWS * RH;
// D_LOAD — הלוגואים נטענים רק כשמתקרבים לרחבה (היה 3000 — כמעט כל העיר, ולכן הטעינה התחילה אצל כל שחקן אחרי 5 שנ׳)
const D_FULL = 150, D_FULL_LOW = 115, D_LOD = 3000, D_LOD_LOW = 900, D_GEAR = 900, D_GEAR_FULL = 140, HYST = 15, D_LOAD = 900, D_BOOT = 450; // D_BOOT — מתחילים ממש ליד הרחבה (city/airport/index.js)

// ---------- השיידר של הצי: הפרטים מצוירים לפי aDet (planes_q.js) — חדים מקרוב, ומרחוק מתמזגים לממוצע (בלי הבהוב) ----------
// קו ברוחב w (מטרים) במרחק d ממנו; px — גודל פיקסל באותן יחידות: קו דק מפיקסל — חלש יותר, לא נעלם ומופיע
const DET_FNS = `
float tcLine( float d, float w, float px ) { return ( 1.0 - smoothstep( w, w + px, abs( d ) ) ) * min( 1.0, 2.0 * w / px + 0.12 ); }
float tcBox( vec2 p, vec2 h, float r ) { vec2 q = abs( p ) - h + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
`;
// העטיפה הפרטית: m = vMapUv (x — האזור, y — ‏8 × מספר העטיפה ועוד 2 ועוד הגובה) ; fw — גודל פיקסל
const PRIV_FNS = `
uniform vec3 uPriv[16]; uniform vec4 uPrivP[4]; uniform vec2 uGlyph[15];
float tcBit( int g, ivec2 c ) {
  if ( c.x < 0 || c.x > 4 || c.y < 0 || c.y > 6 ) return 0.0;
  int k = c.y * 5 + c.x; return float( ( int( k < 20 ? uGlyph[ g ].x : uGlyph[ g ].y ) >> ( k < 20 ? k : k - 20 ) ) & 1 );
}
vec3 tcPriv( vec2 m, vec2 fw ) {
  int i = int( m.y / 8.0 ), L = i % 4; float h = m.y - 8.0 * float( i ) - 2.0;
  vec3 A = uPriv[ L * 4 ], B = uPriv[ L * 4 + 1 ], C = uPriv[ L * 4 + 2 ], D = uPriv[ L * 4 + 3 ]; vec4 P = uPrivP[ L ];
  if ( m.x > -3.5 ) {          // הגוף: פס לאורך, שעולה אל הזנב, ומעליו קו דק
    float u = -2.0 - m.x, s = max( 0.0, ( u - P.z ) / ( 1.0 - P.z ) ), w = abs( P.w ) * ( 1.0 + 2.2 * s * s ), px = fw.y + fw.x * 2.0 * P.y * s / ( 1.0 - P.z );
    float d = h - P.x - P.y * s * s, lo = P.w < 0.0 ? 1.0 : smoothstep( -w - 0.5 * px, -w + 0.5 * px, d ), g = ( P.w < 0.0 ? 0.0 : w ) + 0.035, t = 0.011 * ( 1.0 + s );
    vec3 c = mix( A, B, lo * ( 1.0 - smoothstep( g - 0.035 - 0.5 * px, g - 0.035 + 0.5 * px, d ) ) );
    return mix( c, C, ( 1.0 - smoothstep( t, t + px, abs( d - g ) ) ) * min( 1.0, 2.0 * t / px + 0.15 ) );
  }
  if ( m.x > -5.5 ) {          // הסנפיר: שני פסים אלכסוניים
    float d = ( -4.0 - m.x ) * 0.9 + h * 0.75 - 0.86, px = fw.x * 0.9 + fw.y * 0.75;
    vec3 c = mix( D, D == A ? B : A, 1.0 - smoothstep( 0.075, 0.075 + px, abs( d ) ) );
    return mix( c, C, 1.0 - smoothstep( 0.018, 0.018 + px, abs( d - 0.125 ) ) );
  }
  return m.x > -6.5 || ( m.x < -7.5 && m.x > -8.5 ) ? A : B;
}
// הרישום TC-J12: הכול נקודות, עם החלקה בין הנקודות כדי שהאותיות ייצאו עגולות
float tcReg( vec2 p, float s, int i ) {
  vec2 q = vec2( p.x, -p.y ) / abs( s ) + vec2( 17.5, 3.5 ); float px = max( fwidth( q.x ), fwidth( q.y ) ); int k = int( floor( q.x / 6.0 ) );
  if ( k < 0 || k > 5 ) return 0.0;
  int g = k == 0 ? 0 : k == 1 ? 1 : k == 2 ? 2 : k == 3 ? ( s < 0.0 ? 4 : 3 ) : k == 4 ? 6 + i % 4 : 5 + ( i / 4 ) % 10;
  q.x -= 6.0 * float( k ); q -= 0.5; ivec2 c = ivec2( floor( q ) ); vec2 f = q - vec2( c );
  float v = mix( mix( tcBit( g, c ), tcBit( g, c + ivec2( 1, 0 ) ), f.x ), mix( tcBit( g, c + ivec2( 0, 1 ) ), tcBit( g, c + ivec2( 1, 1 ) ), f.x ), f.y );
  return smoothstep( 0.44 - 0.35 * min( 1.0, px ), 0.52 + 0.45 * min( 1.0, px ), v );
}
`;
const DET_COLOR = `
  float tcWin = 0.0, tcLit = 0.0, tcGl = 0.0, tcMet = 0.0, tcLogo = 0.0, tcIn = 0.0;
  {
    vec2 tcF = fwidth( vDet.xy ) + 1e-5;
    float tcK = vDet.z;
    if ( tcK > 0.5 && tcK < 1.5 ) {          // חלונות נוסעים
      vec2 hs = vDet.w > 0.9 ? vec2( 0.2, 0.2 ) : vec2( 0.135, 0.2 ), p = vec2( ( fract( vDet.x ) - 0.5 ) * vDet.w, vDet.y );
      float px = max( tcF.x * vDet.w, tcF.y ), d = tcBox( p, hs, vDet.w > 0.9 ? 0.15 : 0.1 );
      float far = smoothstep( 0.22, 0.5, tcF.x );
      float cell = floor( vDet.x ), h = fract( sin( cell * 12.9898 ) * 43758.5453 );
      float one = 1.0 - smoothstep( -0.5 * px, 0.5 * px, d );
      float avg = ( 2.0 * hs.x / vDet.w ) * ( 1.0 - smoothstep( hs.y - 0.5 * tcF.y, hs.y + 0.5 * tcF.y, abs( vDet.y ) ) ) * min( 1.0, 2.0 * hs.y / tcF.y );
      tcWin = mix( one, avg, far );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.45, 0.48 ), 0.6 * ( 1.0 - smoothstep( 0.022, 0.022 + px, abs( d - 0.02 ) ) ) * ( 1.0 - far ) );   // מסגרת בהירה — החלון נקרא גם על פס כהה
      float shade = step( 0.87, h ) * ( 1.0 - far ) * step( -0.02, p.y );   // תריס מורד בחלק מהחלונות
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.018, 0.028, 0.042 ), vec3( 0.22, 0.23, 0.24 ), shade ), tcWin );
      tcLit = tcWin * mix( 0.45 + 0.55 * step( 0.28, h ), 0.8, far ) * ( 1.0 - 0.75 * shade );
      tcWin *= 1.0 - shade;
    } else if ( tcK > 1.5 && tcK < 2.5 ) {   // דלת: קו מתאר, אשנב וידית
      float hw = floor( vDet.w + 0.01 ) * 0.05, hh = fract( vDet.w + 0.01 ) * 2.0 - 0.02, px = max( tcF.x, tcF.y );
      float ln = tcLine( tcBox( vDet.xy, vec2( hw, hh ), 0.13 ), 0.014, px );
      if ( hh > 0.7 && hw < 0.6 ) {
        float w = 1.0 - smoothstep( -0.5 * px, 0.5 * px, tcBox( vDet.xy - vec2( 0.0, hh * 0.36 ), vec2( 0.09, 0.14 ), 0.07 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.018, 0.028, 0.042 ), w ); tcWin = w; tcLit = w * 0.8;
        ln = max( ln, tcLine( tcBox( vDet.xy - vec2( hw * 0.55, -hh * 0.1 ), vec2( 0.1, 0.025 ), 0.02 ), 0.008, px ) );
      }
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.25 + 0.02, ln * 0.8 );
    } else if ( tcK > 2.5 && tcK < 3.5 ) {   // זכוכית תא הטייס
      // שמשה: מסגרת מתכת, אטם שחור, ובפנים — לוח מחוונים ומשענות ראש כהות מאחורי הזכוכית
      float gw = abs( vDet.w ); vec2 q = min( vDet.xy, 1.0 - vDet.xy ) * vec2( gw, 1.0 ); if ( vDet.w < 0.0 ) q.x = ( 1.0 - vDet.x ) * gw;
      float e = min( q.x, q.y ), px = max( tcF.x * gw, tcF.y ), rim = 1.0 - smoothstep( 0.045 - 0.5 * px, 0.045 + 0.5 * px, e ), sl = 1.0 - smoothstep( 0.08 - 0.5 * px, 0.08 + 0.5 * px, e );
      float dash = 1.0 - smoothstep( 0.2, 0.26, vDet.y + 0.03 * sin( vDet.x * 9.0 ) ), hd = 1.0 - smoothstep( 0.0, 0.05, length( ( vDet.xy - vec2( 0.55, 0.42 ) ) * vec2( gw, 1.25 ) ) - 0.2 );
      diffuseColor.rgb *= 1.0 - 0.75 * max( dash, hd );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.006 ), sl );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.19, 0.205, 0.22 ), rim );
      tcGl = 1.0 - sl; tcMet = rim * 0.8; tcIn = max( dash * 0.75, hd * 0.6 );
    } else if ( tcK > 3.5 && tcK < 4.5 ) {   // כנף ומייצב: מדפים, מאזנות, ספוילרים, סלאטים
      float s = vDet.x, c = vDet.y, m = abs( vDet.w ), top = step( 0.0, vDet.w ), px = tcF.y * m, ps = tcF.x;
      float ln = tcLine( ( c - 0.72 ) * m, 0.016, px ) * step( s, 0.96 );
      float back = step( 0.72, c ), fr = step( c, 0.13 ) * top;
      vec4 sp = abs( vec4( s ) - vec4( 0.36, 0.7, 0.95, 0.03 ) );
      ln = max( ln, back * tcLine( min( min( sp.x, sp.y ), min( sp.z, sp.w ) ), 0.0009, ps ) );
      ln = max( ln, top * step( 0.05, s ) * tcLine( ( c - 0.13 ) * m, 0.012, px ) );
      ln = max( ln, fr * step( 0.05, s ) * tcLine( abs( fract( s * 5.0 ) - 0.5 ) / 5.0, 0.0008, ps ) );
      float sz = top * step( 0.56, c ) * step( c, 0.72 ) * step( 0.1, s ) * step( s, 0.62 );
      ln = max( ln, 0.7 * sz * max( tcLine( ( c - 0.565 ) * m, 0.012, px ), tcLine( abs( fract( s * 10.0 ) - 0.5 ) / 10.0, 0.0008, ps ) ) );
      diffuseColor.rgb *= 1.0 - 0.09 * top * back - 0.05 * sz;
      diffuseColor.rgb *= 1.0 - 0.62 * ln;
      tcMet = 0.55 * smoothstep( 0.0, 0.01, 0.13 - c ) * top;
    } else if ( tcK > 4.5 && tcK < 5.5 ) {   // סנפיר — אור הלוגו בלילה
      tcLogo = 1.0 - 0.55 * clamp( vDet.x, 0.0, 1.0 );
    } else if ( tcK > 5.5 && tcK < 6.5 ) {   // מאוורר
      float r = length( vDet.xy ), a = atan( vDet.y, vDet.x ) * vDet.w / 6.2831853 + r * 1.7, px = max( tcF.x, tcF.y ) * vDet.w / 6.2831853 / max( r, 0.1 );
      float bl = mix( smoothstep( 0.0, 0.75, fract( a ) ) * ( 1.0 - smoothstep( 0.86, 0.98, fract( a ) ) ), 0.42, clamp( px * 1.6, 0.0, 1.0 ) );
      diffuseColor.rgb *= ( 0.18 + 1.9 * bl ) * ( 1.0 - 0.55 * smoothstep( 0.62, 1.0, r ) );
      tcMet = 0.5 * bl;
    } else if ( tcK > 7.5 && tcK < 8.5 ) {   // מעטפת המנוע: תפר הכונס, דלתות המהפך, הקו התחתון והסגרים
      float n = vDet.w, a = abs( fract( vDet.y + 0.75 ) - 0.5 ) * 2.0, pa = max( fwidth( a ) * n * 0.6, 1e-4 ), px = tcF.x * n;   // a — ‏0 למטה, 1 למעלה
      float ln = max( tcLine( ( vDet.x - 0.235 ) * n, 0.012, px ), tcLine( ( vDet.x - 0.56 ) * n, 0.014, px ) );
      ln = max( ln, step( 0.235, vDet.x ) * max( tcLine( a * n * 0.6, 0.012, pa ), 0.8 * tcLine( ( a - 0.86 ) * n * 0.6, 0.01, pa ) ) );
      ln = max( ln, step( 0.235, vDet.x ) * step( vDet.x, 0.8 ) * step( a * n, 0.18 ) * tcLine( ( abs( fract( vDet.x * 9.0 ) - 0.5 ) - 0.1 ) * n / 9.0, 0.01, px ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.3 + 0.015, 0.75 * ln );
    } else if ( tcK > 9.5 ) {                // רישום של מטוס פרטי
      int i = int( vMapUv.y / 8.0 );
      diffuseColor.rgb = mix( diffuseColor.rgb, uPriv[ ( i % 4 ) * 4 + 1 ], tcReg( vDet.xy, vDet.w, i ) );
    } else if ( tcK > 8.5 ) {   // חרוט המאוורר: ספירלה לבנה
      float d = abs( fract( vDet.y + vDet.x * 0.85 ) - 0.5 ), w = 0.07 + 0.05 * vDet.x, px = fwidth( vDet.y );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8 ), ( 1.0 - smoothstep( w, w + max( 0.02, min( px, 0.2 ) ), d ) ) * step( 0.12, vDet.x ) );
    } else if ( tcK > 6.5 ) tcMet = 1.0;
  }
`;
// האור: חלונות מוארים בלילה, אור הלוגו על הסנפיר, אור הרחבה, ואור שחוזר מהבטון אל הבטן ביום; בזכוכית — השתקפות שמיים (גם ב-low)
const DET_LIGHT = `
  {
    vec3 tcN = inverseTransformDirection( normal, viewMatrix );
    float day = 1.0 - uNight;
    totalEmissiveRadiance += tcLit * uNight * vec3( 1.0, 0.76, 0.46 ) * 1.25;
    totalEmissiveRadiance += diffuseColor.rgb * ( tcLogo * uNight * 0.55 + uNight * ( 0.05 + 0.05 * tcN.y ) + day * 0.2 * max( 0.0, -tcN.y ) );
    if ( tcGl > 0.5 ) {
      vec3 tcR = inverseTransformDirection( reflect( -normalize( vViewPosition ), normal ), viewMatrix );
      vec3 sky = mix( vec3( 0.10, 0.12, 0.13 ), mix( vec3( 0.52, 0.66, 0.80 ), vec3( 0.12, 0.27, 0.52 ), clamp( tcR.y * 1.3, 0.0, 1.0 ) ), smoothstep( -0.06, 0.05, tcR.y ) );
      float fr = ( 1.0 - tcIn ) * 0.3 + 0.6 * pow( 1.0 - max( 0.0, dot( normalize( vViewPosition ), normal ) ), 3.0 );
      totalEmissiveRadiance += sky * fr * day + vec3( 0.075, 0.06, 0.042 ) * uNight * ( 1.0 + 2.0 * tcIn );
    }
  }
`;
// האף הנפתח (planes_q.js: אורך הנורמל 2 — האף, 3 — הכבש, 4 — קצה כנף מתקפל: 0 זקוף, 1 פרוש). aLiv = השורה באטלס + חצי מהפתיחה (0..0.5); בשאר המטוסים הנורמל באורך 1 והכול כרגיל
const OPEN_NORMAL = `vec3 objectNormal = normal;
  float tcLen = dot( normal, normal ), tcOp = fract( aLiv ) * 2.0, tcA = 0.0; vec2 tcP = vec2( 0.0 );
  vec2 tcF = vec2( 0.0 ); if ( tcLen > 12.0 ) { tcF = vec2( sign( position.x ), tcOp * 1.5708 ); float fc = cos( tcF.y ), fs = sin( tcF.y ); objectNormal = vec3( normal.x * fc + tcF.x * normal.y * fs, normal.y * fc - tcF.x * normal.x * fs, normal.z ); }
  else if ( tcLen > 2.0 ) { if ( tcLen < 6.0 ) { tcA = tcOp * 1.86; tcP = uVis.xy; } else { tcA = -tcOp * 1.85; tcP = uVis.zw; }
    float c = cos( tcA ), s = sin( tcA ); objectNormal = vec3( normal.x, normal.y * c - normal.z * s, normal.y * s + normal.z * c ); }`;
const OPEN_POS = `vec3 transformed = vec3( position );
  if ( tcLen > 12.0 ) { vec2 h = vec2( tcF.x * uFold.x, uFold.y ), q = transformed.xy - h; float fc = cos( tcF.y ), fs = sin( tcF.y ); transformed.xy = h + vec2( q.x * fc + tcF.x * q.y * fs, q.y * fc - tcF.x * q.x * fs ); }
  else if ( tcLen > 2.0 ) { vec2 q = transformed.yz - tcP; if ( tcLen > 6.0 ) q *= mix( 1.0, 2.381, tcOp );
    float c = cos( tcA ), s = sin( tcA ); transformed.yz = tcP + vec2( q.x * c - q.y * s, q.x * s + q.y * c ); }`;
// (שער הביצועים) low: מפת הצל מגיעה עד 110 מ' עומק (render/shadows.js) — SH_FAR עם מרווח; בלילה (ירח) — לפי מרחק
const SH_FAR = 115, SH_NIGHT = 240, SH_PLANE_LEN = 400;

// pre — הנתונים מה-Worker (fleet_job.buildFleetData) או null: מחשבים כאן, אותה תוצאה
// finals — השורות הגמורות של האטלס, עם הלוגואים (fleet_rows.js), או null: מציירים כאן, אותה תוצאה; rowsP — הן בדרך (preload מחכה להן)
export function createFleet({ ctx, root, layout, pre = null, finals = null, rowsP = null }) {
  const group = new THREE.Group();
  group.name = 'airport-fleet';
  root.add(group);
  const test = !!(ctx && (ctx.sync ?? ctx.test)); // ?test&budget — כמו במשחק
  const born = performance.now(); let since = 0; if (ctx && ctx.api) setBusy(drivingFast(ctx));
  // 5 שנ׳ אחרי שהמשחק התחיל (לא אחרי הבנייה: במחשב חלש הן עוברות עוד במסך הטעינה)
  const playing = () => { const E = ctx && ctx.engine, t = performance.now(); if (!E || E.ready === undefined) return t - born > 5000; if (!E.ready) return false; if (!since) since = t; return t - since > 5000; };
  let frameNo = 0;

  // ---------- האטלס ----------
  const atlas = makeCanvas(ROW.W, ATLAS_H);
  const g2 = atlas.getContext('2d', { willReadFrequently: true }); // r4-stall-drive: ראו city/airport/signs.js
  g2.fillStyle = '#f2f4f6'; g2.fillRect(0, 0, ROW.W, ATLAS_H);
  const tex = new THREE.CanvasTexture(atlas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // העדכונים לכרטיס: רק השורה שצוירה (texSubImage2D), והמיפמפים — פעם אחת כשהאטלס מתייצב (ראו flush)
  const getR = () => { const R = ctx && ctx.api && ctx.api('render'); return R && R.renderer ? R.renderer() : null; };
  const patcher = createPatcher(tex, getR);
  const rowState = TABLE.map(() => ({ painted: false, logos: false, final: false })); // final — השורה הגמורה מה-Worker כבר בקנבס
  let loadStarted = !!finals, loadDone = !!finals, loadP = finals ? Promise.resolve() : null;
  const dirtyRows = () => { let n = 0; for (let r = 0; r < ROWS; r++) { const st = rowState[r]; if (st.brand) continue; if (!st.final && (!st.painted || st.logos !== (!!finals || logosLoaded(TABLE[r].id)))) n++; } return n; };
  function paintDirty(max) {
    let n = 0;
    for (let r = 0; r < ROWS && n < max; r++) {
      const st = rowState[r], fin = finals && finals[r], has = !!fin || logosLoaded(TABLE[r].id);
      if (st.brand) continue; // השורה בעטיפה של טורבו (brand)
      if (st.final || (st.painted && st.logos === has)) continue;
      // הלוגו הגיע לשורה שכבר צוירה בלי הסמלים — רק הסמלים והזנבות (בלי לחשב שוב את שדה הצבע)
      const marksOnly = st.painted && !st.logos && has;
      if (fin) { g2.putImageData(new ImageData(fin, ROW.W, RH), 0, r * RH); finals[r] = null; st.final = true; } // 1.5 מ"ב — כבר בקנבס
      else {
      g2.save();
      if (!marksOnly) g2.clearRect(0, r * RH, ROW.W, RH);
      paintRow(g2, TABLE[r].id, 0, r * RH, ROW.W, RH, ROW.FUS, ROW.TAIL, marksOnly, pre && pre.rows[r]);
      g2.restore();
      }
      st.painted = true; st.logos = has; n++;
      if (started && !test) patcher.queue(0, r * RH, ROW.W, RH); else patcher.patch(0, r * RH, ROW.W, RH);   // לפני ההעלאה הראשונה — כלום (היא תיקח את הקנבס כמו שהוא)
    }
    // המיפמפים: פעם אחת, כשאין עוד שורות לצייר ואין לוגואים בדרך (ולא אחרי כל שורה)
    if (patcher.stale() && !patcher.pending() && (!loadStarted || loadDone) && !dirtyRows()) patcher.mips();
    return n;
  }
  // r5-econ: חברת התעופה של טורבו (הנכס co_air) — שורה אחת באטלס מצוירת מחדש בעטיפה של טורבו (בלי טקסטורה, חומר או קריאת
  // ציור נוספים), ובמכירה — חוזרת כמו שהייתה. ההעלאה לכרטיס: ברצועות, כמו שורה שהלוגו שלה הגיע
  function brand(id, on) {
    const r = TABLE.findIndex((e) => e.id === id);
    if (r < 0 || !!rowState[r].brand === !!on) return false;
    const st = rowState[r], y = r * RH;
    if (on) {
      st.keep = { px: g2.getImageData(0, y, ROW.W, RH), logos: st.logos };
      paintTurboRow(g2, 0, y, ROW.W, RH, ROW.FUS, ROW.TAIL);
      st.brand = true;
    } else {
      g2.putImageData(st.keep.px, 0, y);
      st.logos = st.keep.logos; st.keep = null; st.brand = false;
    }
    if (started && !test) patcher.queue(0, y, ROW.W, RH); else patcher.patch(0, y, ROW.W, RH);
    return true;
  }
  // רואים עכשיו מטוס בעטיפה הזאת? (cam — המצלמה): מחליפים רק כשלא. הטרמינל מסתיר למי שעומד ברחוב לפניו (מבפנים — רואים מהחלונות)
  function hidden(c, p) {
    const T = layout && layout.terminal;
    if (!T || c.z > T.zFace - 72) return false;
    const t = (T.zFace - c.z) / (p.z - c.z || 1), x = c.x + (p.x - c.x) * t, y = c.y + (p.y + 13 - c.y) * t;
    return t > 0 && t < 1 && x > T.x0 + 5 && x < T.x1 - 5 && y < layout.ground + T.h;
  }
  const bFr = new THREE.Frustum(), bM = new THREE.Matrix4(), bS = new THREE.Sphere();
  function seen(id, cam) {
    const r = TABLE.findIndex((e) => e.id === id);
    if (!cam || r < 0) return false;
    cam.updateMatrixWorld(); bM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); bFr.setFromProjectionMatrix(bM, cam.coordinateSystem, cam.reversedDepth);
    for (const it of items.values()) {
      if (it.row !== r || !it.pose.visible) continue;
      bS.center.set(it.pose.x, it.pose.y + 5, it.pose.z); bS.radius = 40;
      if (bS.center.distanceToSquared(cam.position) < D_LOD * D_LOD && bFr.intersectsSphere(bS) && !hidden(cam.position, it.pose)) return true;
    }
    return false;
  }
  function startLoad(all = false) {
    if (loadStarted) return loadP;
    loadStarted = true;
    loadP = loadLogos(TABLE.map((e) => e.id), all)
      .catch((e) => { if (ctx && ctx.warn) ctx.warn('הצי: הלוגואים לא נטענו — ' + (e && e.message)); })
      .then(() => { loadDone = true; });
    return loadP;
  }
  const apronC = () => (layout ? [(layout.apron.x0 + layout.apron.x1) / 2, (layout.apron.z0 + layout.apron.z1) / 2] : null);
  function near(x, z, r = D_BOOT) { const a = apronC(); return !a || Math.hypot(x - a[0], z - a[1]) < r; }
  // ליד הרחבה כבר בעלייה (נקרא בזמן מסך הטעינה — index.js): הלוגואים נטענים מיד, בלי ההפסקות שבין לוגו ללוגו;
  // אם הם מוכנים לפני הפריים הראשון — השורות מצוירות ועולות לכרטיס (והמיפמפים) עוד מאחורי מסך הטעינה
  let started = false;
  function preload() {
    if (loadStarted) return loadP;
    loadStarted = true;
    return (loadP = (rowsP || loadRows()).catch(() => null).then((rows) => {
      if (rows) { finals = rows; loadDone = true; if (!started) paintDirty(ROWS); prime(); return null; }
      loadStarted = false; setFast(true); // בלי Worker / OffscreenCanvas — הלוגואים והציור כאן
      return startLoad(true).then(() => { setFast(false); if (!started) paintDirty(ROWS); prime(); });
    }));
  }
  // בבנייה (init — מסך הטעינה מוצג): כל שורות האטלס (בלי לוגואים) מצוירות, והאטלס עולה לכרטיס פעם אחת, עם מיפמפים.
  // במשחק נשארות רק העלאות של שורות בודדות (כשהלוגואים מגיעים) ובניית מיפמפים אחת בסוף.
  const tPaint = performance.now();
  paintDirty(ROWS);
  const paintMs = Math.round(performance.now() - tPaint);
  if (pre) pre.rows = []; // ~13 מ"ב — כבר בקנבס
  // השורות הגמורות בדרך (rowsP) — ההעלאה מחכה להן (preload): אחרת כל 18 המ"ב עולים פעמיים, בזמן שהכרטיס עסוק בהידור
  const prime = () => { if (!patcher.uploaded()) patcher.prime(); };
  if (!rowsP) prime();

  // ---------- החומרים ----------
  const uNight = { value: 0 }, uVis = { value: new THREE.Vector4() }, uFold = { value: new THREE.Vector2() }; // uVis — ציר האף הנפתח (y, z) וציר הכבש (y, z) של המטען הכבד
  const uPriv = { uPriv: { value: PRIV.flatMap((l) => l.c.map((c) => new THREE.Color(c))) }, uPrivP: { value: PRIV.map((l) => new THREE.Vector4(...l.p)) }, uGlyph: { value: GLYPHS } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.36, metalness: 0.12 });
  const detail = (sh) => { // הפרטים, החלונות והאורות — אותו דבר למופעים ולאצווה של חניון המטוסים
    sh.uniforms.uNight = uNight; Object.assign(sh.uniforms, uPriv);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying vec4 vDet;\n' + DET_FNS + PRIV_FNS)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, clamp( vMapUv, vec2( 0.0 ), vec2( 1.0 ) ) );
  if ( vMapUv.x < 0.0 ) sampledDiffuseColor = vec4( 1.0 );
  diffuseColor *= sampledDiffuseColor;
  vec2 tcPw = fwidth( vMapUv );
  if ( vMapUv.x < -1.5 ) diffuseColor.rgb *= tcPriv( vMapUv, tcPw );
#endif
${DET_COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix( roughnessFactor, 0.1, max( tcGl, tcWin ) ); roughnessFactor = mix( roughnessFactor, 0.2, tcMet );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix( metalnessFactor, 0.75, tcMet );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + DET_LIGHT);
  };
  mat.onBeforeCompile = (sh) => {
    detail(sh); sh.uniforms.uVis = uVis; sh.uniforms.uFold = uFold;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLiv;\nattribute vec4 aDet;\nuniform vec4 uVis;\nuniform vec2 uFold;\nvarying vec4 vDet;')
      .replace('#include <beginnormal_vertex>', OPEN_NORMAL).replace('#include <begin_vertex>', OPEN_POS)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = uv.x < -1.5 ? vec2(uv.x, uv.y + 8.0 * (floor(aLiv) - ${ROWS.toFixed(1)})) : uv.x < 0.0 ? vec2(-1.0) : vec2(uv.x, (floor(aLiv) + uv.y) / ${ROWS.toFixed(1)});\n  vDet = aDet;`);
  };
  mat.customProgramCacheKey = () => 'tc-airport-fleet-6';
  // חניון המטוסים (park_draw.js): אותו אטלס ואותם פרטים ב-BatchedMesh. השורה של כל מופע — בטקסטורה קטנה (uLiv). הנורמלים באורך 1, האף סגור והקצות זקופים
  const batchMaterial = (livTex) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.36, metalness: 0.12 });
    m.onBeforeCompile = (sh) => {
      detail(sh); sh.uniforms.uLiv = { value: livTex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aDet;\nuniform sampler2D uLiv;\nvarying vec4 vDet;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = uv.x < 0.0 ? vec2(-1.0) : vec2(uv.x, (texelFetch(uLiv, ivec2(int(getIndirectIndex(gl_DrawID) + 0.5), 0), 0).r + uv.y) / ${ROWS.toFixed(1)});\n  vDet = aDet;`);
    };
    m.customProgramCacheKey = () => 'tc-airport-park-1';
    return m;
  };
  const gearMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xa7adb3, roughness: 0.35, metalness: 0.6 });
  const propMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });

  // ---------- הרשתות לכל סוג (בעצלות) ----------
  const kinds = new Map();   // type → { lv: [pool full, pool lod], gear, props, anchors, mainZ }
  function pool(geo, tris, cap) {
    const aLiv = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    aLiv.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aLiv', aLiv);
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.visible = false;
    mesh.matrixAutoUpdate = false; // r6-cpu: בראשית (המיקומים — במטריצות המופעים)
    mesh.userData.tcShadowSet = true; mesh.receiveShadow = true; mesh.castShadow = true; // castShadow: ב-low — false (frame)
    group.add(mesh);
    // src / row / sph — כל המופעים של הפריים (לפני הגיזום של low): מטריצה, שורת עטיפה, כדור חוסם
    return { geo, tris, cap, mesh, aLiv, n: 0, src: new Float32Array(cap * 16), row: new Float32Array(cap), sph: new Float32Array(cap * 4), sh: shadowMesh(geo, cap) };
  }
  function growPool(p) {
    group.remove(p.mesh); p.mesh.dispose();
    group.remove(p.sh); p.sh.dispose();
    const np = pool(p.geo, p.tris, p.cap * 2);
    np.src.set(p.src); np.row.set(p.row); np.sph.set(p.sph); np.n = p.n;
    Object.assign(p, np);
  }
  function kindOf(type) {
    let k = kinds.get(type);
    if (k) return k;
    const [full, lod, far] = (pre && pre.kinds[type]) || kindData(type);
    if (pre) delete pre.kinds[type];
    const gp = gearParts(full.gear);
    if (full.fold) uFold.value.set(full.fold.x, full.fold.y);
    if (full.visor) uVis.value.set(full.visor.y, full.visor.z, full.visor.fy, full.visor.fz - .3);
    k = {
      type, lv: [pool(full.geo, full.tris, 16), pool(lod.geo, lod.tris, 16)],
      far, eng: full.eng, gear: gp, props: full.props, anchors: full.anchors, mainZ: (PLANE_INFO[type] || PLANE_INFO['AC-NB-01']).mainZ,
      fixed: !!(PLANE_INFO[type] && PLANE_INFO[type].fixed),
      tyreR: full.gear.tyres.length ? full.gear.tyres[0].r : 0.5,
    };
    kinds.set(type, k);
    return k;
  }

  // ---------- (שער הביצועים) low: מציירים רק מטוסים שרואים, ומטילים צל רק מאלה שהצל שלהם יכול להגיע לתמונה ----------
  // התמונה זהה: מטוס מחוץ לחרוט הראייה לא משאיר פיקסל, ומפת הצל של low מגיעה רק עד 110 מ'.
  // הצל — ברשת נפרדת שמצוירת רק במעבר הצל (count 0 במעבר הראשי); הרשת הראשית לא מטילה צל.
  let split = false;
  function shadowMesh(geo, cap) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.visible = false; m.matrixAutoUpdate = false;
    m.userData.tcShadowSet = true; m.castShadow = true; m.receiveShadow = true;
    m.layers.mask = 0; // רק ביטי הצל (render/shadows.js מדליק אותם)
    // גם אם מישהו מדליק שכבה (הטרמינל מבפנים) — במעבר הראשי אין כאן אף מופע
    let keep = 0;
    m.onBeforeRender = () => { keep = m.count; m.count = 0; };
    m.onAfterRender = () => { m.count = keep; };
    group.add(m);
    return m;
  }
  // הצל של המטוס (כדור שנמתח לאורך קרן השמש) נוגע בחלק של התמונה שיש בו צל (עד SH_FAR מ')?
  const shFr = new THREE.Frustum(), shM = new THREE.Matrix4(), shC = new THREE.Vector3(), shFwd = new THREE.Vector3();
  function shadowFrustum(cam) {
    cam.updateMatrixWorld();
    shM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    shFr.setFromProjectionMatrix(shM, cam.coordinateSystem, cam.reversedDepth);
    cam.getWorldDirection(shFwd);
  }
  function shadowNear(p, i, cam, sun, groundY) {
    const x = p.sph[i * 4], y = p.sph[i * 4 + 1], z = p.sph[i * 4 + 2], r = p.sph[i * 4 + 3];
    const c = cam.position;
    const h = Math.max(0, y - groundY) + 10; // עד ראש הזנב (מרכז הכדור בערך בחצי הגובה)
    if (!sun || !(sun.y > 0.05)) return Math.hypot(x - c.x, z - c.z) < SH_NIGHT + r + Math.min(SH_PLANE_LEN, h * 3); // לילה: בלי כיוון
    const L = Math.min(SH_PLANE_LEN, h / sun.y); // אורך הקרן עד הקרקע
    const dx = -sun.x * L, dy = -sun.y * L, dz = -sun.z * L;
    shC.set(x, y, z);
    // שתי הקצוות של הקטע מחוץ לאותו מישור — הצל לא נכנס
    for (let k = 0; k < 6; k++) {
      const P = shFr.planes[k], n = P.normal, da = n.dot(shC) + P.constant;
      if (da < -r && da + n.x * dx + n.y * dy + n.z * dz < -r) return false;
    }
    const fa = (x - c.x) * shFwd.x + (y - c.y) * shFwd.y + (z - c.z) * shFwd.z;
    return Math.min(fa, fa + dx * shFwd.x + dy * shFwd.y + dz * shFwd.z) < SH_FAR + r;
  }
  const put = (p, mesh, j, i) => { const a = mesh.instanceMatrix.array, s = p.src; for (let k = 0; k < 16; k++) a[j * 16 + k] = s[i * 16 + k]; };
  // הגיזום (ראשי וצל) — ב-scene.onBeforeRender: לפי המצלמה של הציור עצמו (אחרי עדכון, לפני ההעלאה לכרטיס), בלי איחור
  const fr = new THREE.Frustum(), frM = new THREE.Matrix4(), sph = new THREE.Sphere();
  let sunNow = null, groundNow = 0;
  function cullMain(cam) {
    shadowFrustum(cam);
    frM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    fr.setFromProjectionMatrix(frM, cam.coordinateSystem, cam.reversedDepth);
    for (const k of kinds.values()) for (const p of k.lv) {
      if (!p.n) continue;
      let j = 0;
      for (let i = 0; i < p.n; i++) {
        sph.center.set(p.sph[i * 4], p.sph[i * 4 + 1], p.sph[i * 4 + 2]); sph.radius = p.sph[i * 4 + 3];
        if (!fr.intersectsSphere(sph)) continue;
        put(p, p.mesh, j, i); p.aLiv.array[j] = p.row[i]; j++;
      }
      p.mesh.count = j; p.mesh.visible = j > 0;
      if (j) { p.mesh.instanceMatrix.needsUpdate = true; p.aLiv.needsUpdate = true; p.mesh.computeBoundingSphere(); }
      // הצל
      const sm = p.sh;
      let n = 0;
      for (let i = 0; i < p.n; i++) if (shadowNear(p, i, cam, sunNow, groundNow)) put(p, sm, n++, i);
      sm.count = n; sm.visible = n > 0;
      if (n) {
        sm.instanceMatrix.needsUpdate = true; sm.computeBoundingSphere();
        // render/shadows.js כבר רץ בפריים הזה — אם הרשת הייתה ריקה הוא כיבה לה את ביטי הצל; מחזירים את המותרים
        sm.layers.mask |= sm.userData.tcShadowMask | 0;
      }
    }
    // גלגלים, רגליים ומדחפים (חלקים קטנים — כדור של 6 מ' סביב כל אחד)
    for (const I of [tyres, struts, propsI]) {
      if (!I.n) continue;
      const a = I.mesh.instanceMatrix.array, src = I.src;
      let j = 0;
      for (let i = 0; i < I.n; i++) {
        const o = i * 16;
        sph.center.set(src[o + 12], src[o + 13], src[o + 14]); sph.radius = 6;
        if (!fr.intersectsSphere(sph)) continue;
        for (let k = 0; k < 16; k++) a[j * 16 + k] = src[o + k];
        j++;
      }
      I.mesh.count = j; I.mesh.visible = j > 0;
      if (j) { I.mesh.instanceMatrix.needsUpdate = true; I.mesh.computeBoundingSphere(); }
    }
  }
  let hookedScene = null, gone = false;
  function installHook(R) {
    const scene = R && R.scene ? R.scene() : null;
    if (!scene || scene === hookedScene) return !!scene;
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = function (ren, sc, cam, rt) {
      if (!gone && split && group.visible && cam === R.camera()) cullMain(cam);
      if (prev) prev.call(this, ren, sc, cam, rt);
    };
    hookedScene = scene;
    return true;
  }

  // ---------- גלגלים, רגליים, מדחפים ----------
  const U = unitGeos();
  function inst(geo, m, cap) {
    const mesh = new THREE.InstancedMesh(geo, m, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.visible = false;
    mesh.userData.tcShadowSet = true; mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return { mesh, cap, n: 0, geo, m, src: new Float32Array(cap * 16) }; // src — כל המופעים (לפני הגיזום)
  }
  const tyres = inst(U.tyre, gearMat, 128), struts = inst(U.strut, strutMat, 96), propsI = inst(U.prop, propMat, 48);
  const tyreTris = U.tyre.index ? U.tyre.index.count / 3 : U.tyre.attributes.position.count / 3;
  const strutTris = U.strut.index ? U.strut.index.count / 3 : U.strut.attributes.position.count / 3;
  const propTris = U.prop.attributes.position.count / 3;
  function growInst(I) {
    group.remove(I.mesh); I.mesh.dispose();
    const ni = inst(I.geo, I.m, I.cap * 2);
    ni.src.set(I.src); ni.n = I.n;
    Object.assign(I, ni);
  }
  const pushInst = (I, m4) => { if (I.n >= I.cap) growInst(I); m4.toArray(I.src, I.n++ * 16); };
  const pushMany = (I, a) => { const n = a.length / 16; while (I.n + n > I.cap) growInst(I); I.src.set(a, I.n * 16); I.n += n; };

  // ---------- האורות ----------
  const MAXL = 512;
  const lPos = new Float32Array(MAXL * 3), lCol = new Float32Array(MAXL * 3), lSize = new Float32Array(MAXL), lMin = new Float32Array(MAXL);
  const lGeo = new THREE.BufferGeometry();
  const aP = new THREE.BufferAttribute(lPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aC = new THREE.BufferAttribute(lCol, 3).setUsage(THREE.DynamicDrawUsage);
  const aS = new THREE.BufferAttribute(lSize, 1).setUsage(THREE.DynamicDrawUsage);
  const aM = new THREE.BufferAttribute(lMin, 1).setUsage(THREE.DynamicDrawUsage);
  lGeo.setAttribute('position', aP); lGeo.setAttribute('aCol', aC); lGeo.setAttribute('aSize', aS); lGeo.setAttribute('aMin', aM);
  lGeo.setDrawRange(0, 0);
  const uScale = { value: 360 };
  const lMat = new THREE.ShaderMaterial({
    uniforms: { uScale },
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aCol; attribute float aSize; attribute float aMin;
uniform float uScale;
varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mv;
  float px = aSize * projectionMatrix[1][1] * uScale / max( 0.5, -mv.z );
  float s = max( px, aMin );
  // נקודה קטנה מהמינימום — חלשה יותר (כדי שלא תהבהב), גדולה — בעוצמה מלאה
  vCol = aCol * clamp( px / max( 0.001, aMin ), 0.35, 1.0 );
  gl_PointSize = min( s, 96.0 );
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vCol;
void main() {
  #include <logdepthbuf_fragment>
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot( d, d );
  if ( r2 > 1.0 ) discard;
  float a = exp( -r2 * 4.5 ) + 0.6 * exp( -r2 * 22.0 );
  gl_FragColor = vec4( vCol * a, 1.0 );
  // בלי טון (toneMapped:false); הקידוד ל-sRGB — בציור הישיר ב-low (במאגר של postfx — כלום)
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const lights = new THREE.Points(lGeo, lMat);
  lights.frustumCulled = false;
  lights.renderOrder = 5;
  lights.userData.shadow = false;
  lights.matrixAutoUpdate = false;
  group.add(lights);

  // ---------- המטוסים ----------
  const items = new Map();
  let next = 1;
  let serial = 0;
  function rowFor(type, livery) {
    if (GA_TYPES[type]) {   // 'private:n' / מספר; מעל השורות של האטלס: ROWS + העטיפה + ‏4 × הספרה האחרונה של הרישום
      let n = typeof livery === 'number' ? Math.abs(Math.floor(livery)) || 0 : 0;
      if (typeof livery === 'string') { const m = /^private:(\d+)$/.exec(livery); if (m) n = +m[1]; else for (const ch of livery) n = (n * 31 + ch.charCodeAt(0)) >>> 0; }
      return ROWS + n % PRIV.length + 4 * (serial++ * 7 % 10);
    }
    const cargo = !!CARGO_TYPES[type];
    const ok = (r) => TABLE[r].cargo === cargo;
    if (typeof livery === 'string') {
      let r = TABLE.findIndex((e) => e.id === livery);
      if (r < 0) { const air = livery.split(':')[0]; r = TABLE.findIndex((e) => e.id.split(':')[0] === air); }
      if (r >= 0 && ok(r)) return r;
      let h = 0; for (const ch of livery) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      livery = h;
    }
    const n = Number.isFinite(livery) ? Math.abs(Math.floor(livery)) : 0;
    if (n < ROWS && ok(n)) return n;
    const set = TABLE.map((e, i) => i).filter(ok);
    return set[n % set.length];
  }

  const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4(), tmpM3 = new THREE.Matrix4();
  const tmpE = new THREE.Euler(0, 0, 0, 'YXZ'), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const qa = new THREE.Quaternion(), ax = new THREE.Vector3();

  function api_add(type, livery) {
    const t = TYPES.includes(type) ? type : 'AC-NB-01';
    const k = kindOf(t);
    const h = next++;
    items.set(h, {
      k, row: rowFor(t, livery), pose: { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, gear: 1, lights: {}, visible: false },
      M: new THREE.Matrix4(), lvl: -1, spin: 0, prop: Math.random() * 6, last: null,
    });
    return h;
  }

  let calls = 0, tris = 0, lastT = null;
  const LCOL = { red: [1, 0.08, 0.04], green: [0.1, 1, 0.25], white: [1, 0.97, 0.9], land: [1, 0.95, 0.85] };
  const fwd = new THREE.Vector3(), toCam = new THREE.Vector3();

  function frame(cam, night, t, seen = true) { // seen=false — הצי מחוץ לתמונה: רק הטעינה והציור של האטלס ממשיכים
    night = Math.max(0, Math.min(1, Number(night) || 0));
    uNight.value = night;
    const dt = lastT == null ? 0 : Math.max(0, Math.min(0.5, t - lastT));
    lastT = t;
    const cx = cam ? cam.x : 0, cy = cam ? cam.y : 0, cz = cam ? cam.z : 0;
    if (!started) { started = true; setFast(false); if (!loadStarted && cam && near(cx, cz)) startLoad(); }   // מתחילים ליד הרחבה — מיד (בלי לחכות 5 שנ׳)
    // הלוגואים: רק כשהמצלמה קרובה לשדה (בבדיקות — מיד)
    if (!loadStarted) {
      // הלוגואים: רק כשהמצלמה קרובה לרחבה (D_LOAD), ולא ב-5 השניות הראשונות (ליד הרחבה בעלייה — preload, כבר בטעינה)
      if (test || (playing() && near(cx, cz, D_LOAD))) startLoad();
    }
    // ציור שורות האטלס (שדה הצבע — חישוב לכל פיקסל): שורה אחת כל 6 פריימים, כדי לא לתקוע פריים;
    // כל שורה עולה לכרטיס לבד (2048×192), והמיפמפים — פעם אחת בסוף
    if (patcher.pending()) patcher.pump(); // r4-stall-drive: רצועה לפריים, ורק אחריה שורה חדשה
    else if (items.size && (test || (frameNo++ % 6) === 0)) paintDirty(test ? ROWS : 1);
    if (!seen) { for (const it of items.values()) it.last = null; return; }
    let dLod = D_LOD, low = false;
    const groundY = layout && Number.isFinite(layout.ground) ? layout.ground : 0;
    try {
      const R = ctx && ctx.api && ctx.api('render'); const c = R && R.canvas && R.canvas(); if (c && c.height) uScale.value = (R.sceneHeight ? R.sceneHeight() : c.height) / 2;
      // r6-cpu (בקשה מ-HANDOFF): ב-low — מטוסים על הקרקע מעבר ל-900 מ' לא מצוירים (מהגשר התלוי, 1.25 ק"מ: 3 קריאות ו-35k
      // משולשים בשביל כמה פיקסלים בערפל). מטוס בנחיתה עם אורות — נשאר
      if (R && R.quality && R.quality() === 'low') { dLod = D_LOD_LOW; low = installHook(R); }
      if (low) sunNow = R.sunDirection ? R.sunDirection() : null;
    } catch { /* מתעלמים */ }
    for (const k of kinds.values()) for (const p of k.lv) p.n = 0;
    tyres.n = 0; struts.n = 0; propsI.n = 0;
    let nl = 0;
    const light = (k, it, a, col, size, min, inten) => {
      if (nl >= MAXL) return;
      tmpV.set(a[0], a[1], a[2]).applyMatrix4(it.M);
      lPos[nl * 3] = tmpV.x; lPos[nl * 3 + 1] = tmpV.y; lPos[nl * 3 + 2] = tmpV.z;
      lCol[nl * 3] = col[0] * inten; lCol[nl * 3 + 1] = col[1] * inten; lCol[nl * 3 + 2] = col[2] * inten;
      lSize[nl] = size; lMin[nl] = min; nl++;
    };
    for (const it of items.values()) {
      const p = it.pose, k = it.k;
      if (!p.visible) { it.lvl = -1; it.last = null; continue; }
      const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
      const L = p.lights || {};
      let lvl;
      const dFull = (low ? D_FULL_LOW : D_FULL) + (it.lvl === 0 ? HYST : -HYST);
      // מעבר ל-dLod: מטוס באוויר (או בנחיתה עם אורות) — נשאר, ברמה הרחוקה; על הקרקע — לא מצויר
      if (d < dFull) lvl = 0; else if (d < dLod || L.landing || (dLod < D_LOD && p.y > groundY + 15)) lvl = 1; else lvl = -1;
      it.lvl = lvl;
      // תנועה (לסיבוב הצמיגים)
      if (it.last) { const mv = Math.hypot(p.x - it.last[0], p.z - it.last[2]); if (mv < 50) it.spin += mv / k.tyreR; }
      it.last = [p.x, p.y, p.z];
      if (lvl < 0) continue;
      const pl = k.lv[lvl];
      if (pl.n >= pl.cap) growPool(pl);
      it.M.toArray(pl.src, pl.n * 16);
      pl.row[pl.n] = it.row + (p.open ? Math.min(1, p.open) * 0.499 : 0);
      { // הכדור החוסם של הדגם עצמו, במקום ובכיוון של המטוס (+1 מ' מרווח)
        if (!pl.geo.boundingSphere) pl.geo.computeBoundingSphere();
        const bs = pl.geo.boundingSphere, o = pl.n * 4;
        tmpV.copy(bs.center).applyMatrix4(it.M);
        pl.sph[o] = tmpV.x; pl.sph[o + 1] = tmpV.y; pl.sph[o + 2] = tmpV.z; pl.sph[o + 3] = bs.radius + 1;
      }
      pl.n++;
      // הגלגלים
      const gr = k.fixed ? 1 : Math.max(0, Math.min(1, p.gear == null ? 1 : p.gear));
      if (gr > 0.02 && d < D_GEAR) {
        const fold = (1 - gr) * Math.PI * 0.5, gl = d < D_GEAR_FULL ? 0 : 1;   // מעבר ל-140 מ׳ — כן נסע פשוט (gearParts)
        // r9-planes: מטוס שלא זז — מטריצות הגלגלים מהפריים הקודם (רוב הצי חונה, ולכל מטוס עד 40 חלקי גלגל)
        const G = it.wheels || (it.wheels = { gl: -1, gr: -1, spin: NaN, m: new Float32Array(16), t: null, s: null }), Me = it.M.elements;
        let same = G.gl === gl && G.gr === gr && G.spin === it.spin; for (let i = 0; same && i < 16; i++) if (G.m[i] !== Math.fround(Me[i])) same = false;
        if (same) { pushMany(tyres, G.t); pushMany(struts, G.s); }
        const t0 = tyres.n, s0 = struts.n;
        if (!same) k.gear.legs.forEach((leg, li) => {
          // ציר הקיפול: הראשיים — פנימה (סביב z), האף — קדימה (סביב x)
          if (leg.nose) ax.set(1, 0, 0), qa.setFromAxisAngle(ax, fold);
          else ax.set(0, 0, 1), qa.setFromAxisAngle(ax, leg.x < 0 ? fold : -fold);
          tmpM2.compose(tmpV.set(leg.x, leg.top, leg.z), qa, one).premultiply(it.M);
          for (const part of k.gear.parts) {
            if (part.leg !== li || part.lv !== gl) continue;
            if (part.kind === 'tyre') {
              tmpQ.setFromAxisAngle(ax.set(1, 0, 0), -it.spin);
              tmpM3.compose(tmpV.set(part.pos[0], part.pos[1], part.pos[2]), tmpQ, ax.set(part.sc[0], part.sc[1], part.sc[2]));
              pushInst(tyres, tmpM.multiplyMatrices(tmpM2, tmpM3));
            } else pushInst(struts, tmpM.multiplyMatrices(tmpM2, part.local));
          }
        });
        if (!same) { G.gl = gl; G.gr = gr; G.spin = it.spin; G.m.set(Me); G.t = tyres.src.slice(t0 * 16, tyres.n * 16); G.s = struts.src.slice(s0 * 16, struts.n * 16); }
      }
      // המדחפים: מסתובבים כשהמנועים פועלים (ה-beacon דולק)
      if (k.props.length && d < dLod) {
        if (L.beacon) it.prop += dt * Math.PI * 2 * 4.3;
        for (const pr of k.props) for (let b = 0; b < (pr.n || 3); b++) {   // זוגות להבים: 3 בטורבו־פרופ, אחד במטוס קל
          tmpQ.setFromAxisAngle(ax.set(0, 0, 1), (pr.x < 0 ? it.prop : -it.prop) + b * Math.PI / 3);
          tmpM3.compose(tmpV.set(pr.x, pr.y, pr.z - 0.02), tmpQ, ax.set(pr.r, pr.r, pr.r));
          pushInst(propsI, tmpM.multiplyMatrices(it.M, tmpM3));
        }
      }
      // האורות
      const A = k.anchors;
      const sNav = 0.6 + 0.5 * night, iNav = 0.35 + 3 * night, mNav = 1.5 + 2.6 * night;
      if (L.nav) {
        light(k, it, A.navL, LCOL.red, sNav, mNav, iNav);
        light(k, it, A.navR, LCOL.green, sNav, mNav, iNav);
        light(k, it, A.tail, LCOL.white, sNav * 0.8, mNav * 0.8, iNav * 0.8);
      }
      if (L.beacon) {
        const ph = (t + it.row * 0.37) % 1.05;
        const on = ph < 0.12 ? 1 - ph / 0.12 : 0;
        if (on > 0) {
          const ib = (0.8 + 4 * night) * on;
          light(k, it, A.beaconTop, LCOL.red, 0.9, 2 + 2.5 * night, ib);
          light(k, it, A.beaconBot, LCOL.red, 0.9, 2 + 2.5 * night, ib);
        }
      }
      if (L.strobe) {
        const ph = (t + it.row * 0.21) % 1.3;
        if (ph < 0.05 || (ph > 0.14 && ph < 0.19)) {
          const is = 2.5 + 7 * night;
          light(k, it, A.strobeL, LCOL.white, 1.4, 3 + 3 * night, is);
          light(k, it, A.strobeR, LCOL.white, 1.4, 3 + 3 * night, is);
          light(k, it, A.tail, LCOL.white, 1.0, 2 + 2 * night, is * 0.6);
        }
      }
      if (L.landing || L.taxi) {
        // כיווני: חזק כשמסתכלים מקדימה
        fwd.set(0, 0, -1).transformDirection(it.M);
        toCam.set(cx - p.x, cy - p.y, cz - p.z).normalize();
        const f = Math.max(0, fwd.dot(toCam)), beam = Math.pow(f, 6);
        if (L.landing) {
          const il = (0.6 + 2.2 * night) * (0.25 + 4 * beam);
          const sz = 1.2 + 2.6 * beam, mn = 2 + (4 + 8 * beam) * (0.35 + 0.65 * night);
          light(k, it, A.landL, LCOL.land, sz, mn, il);
          light(k, it, A.landR, LCOL.land, sz, mn, il);
          if (gr > 0.5) light(k, it, A.nose, LCOL.land, sz * 0.8, mn * 0.8, il * 0.8);
        }
        if (L.taxi && gr > 0.5) light(k, it, A.nose, LCOL.white, 0.8 + 1.2 * beam, 1.5 + 4 * beam * night, (0.4 + 1.6 * night) * (0.3 + 3 * beam));
      }
    }
    // ---- סיכום ----
    calls = 0; tris = 0;
    for (const k of kinds.values()) for (const p of k.lv) {
      for (let i = 0; i < p.n; i++) { put(p, p.mesh, i, i); p.aLiv.array[i] = p.row[i]; }
      p.mesh.count = p.n; p.mesh.visible = p.n > 0;
      if (p.n) { p.mesh.instanceMatrix.needsUpdate = true; p.aLiv.needsUpdate = true; p.mesh.computeBoundingSphere(); calls++; tris += p.n * p.tris; }
      p.mesh.castShadow = !low; // ב-low הצל מהרשת הנפרדת (אחרת — כמו קודם: render מדליק צל לרשת)
      if (!low || !p.n) { p.sh.count = 0; p.sh.visible = false; } // ב-low — הרשימה נבנית בציור (cullMain)
    }
    split = low; groundNow = groundY;
    for (const [I, tt] of [[tyres, tyreTris], [struts, strutTris], [propsI, propTris]]) {
      { const a = I.mesh.instanceMatrix.array; for (let i = 0, e = I.n * 16; i < e; i++) a[i] = I.src[i]; }
      I.mesh.count = I.n; I.mesh.visible = I.n > 0;
      if (I.n) { I.mesh.instanceMatrix.needsUpdate = true; I.mesh.computeBoundingSphere(); calls++; tris += I.n * tt; }
    }
    lGeo.setDrawRange(0, nl);
    lights.visible = nl > 0;
    if (nl) { aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true; aM.needsUpdate = true; calls++; }
  }

  const fleet = {
    add: api_add,
    remove(h) { items.delete(h); },
    set(h, p) {
      const it = items.get(h); if (!it || !p) return;
      const q = it.pose;
      q.x = +p.x || 0; q.y = +p.y || 0; q.z = +p.z || 0;
      q.heading = +p.heading || 0; q.pitch = +p.pitch || 0; q.roll = +p.roll || 0;
      q.gear = p.gear == null ? 1 : +p.gear; q.lights = p.lights || {}; q.visible = p.visible !== false; q.open = +p.open || 0;
      // המטריצה: מרכז הגלגלים הראשיים → (רוטציה YXZ) → הרשת (גלגל האף ב-0 — ולכן הזזה של ‎-mainZ)
      tmpE.set(q.pitch, -q.heading, -q.roll, 'YXZ');
      tmpQ.setFromEuler(tmpE);
      it.M.compose(tmpV.set(q.x, q.y, q.z), tmpQ, one);
      it.M.multiply(tmpM.makeTranslation(0, 0, -it.k.mainZ));
    },
    frame,
    liveries: () => TABLE.map((e) => e.id),
    preload, prime,
    near,
    brand, seen, kind: kindOf, rowFor, batchMaterial, unit: U, // חניון המטוסים
    stats: () => ({ calls, tris: Math.round(tris) }),
    dispose() {
      gone = true;
      root.remove(group);
      for (const k of kinds.values()) for (const p of k.lv) { p.mesh.dispose(); p.sh.dispose(); p.geo.dispose(); }
      for (const I of [tyres, struts, propsI]) I.mesh.dispose();
      U.tyre.dispose(); U.strut.dispose(); U.prop.dispose(); lGeo.dispose();
      mat.dispose(); gearMat.dispose(); strutMat.dispose(); propMat.dispose(); lMat.dispose(); tex.dispose(); patcher.dispose();
      items.clear(); kinds.clear();
      if (globalThis.__airportFleet === fleet) delete globalThis.__airportFleet;
    },
  };
  if (test) {   // לבדיקות בלבד (tests/airport/fleet_shots.mjs)
    fleet.debug = () => ({ rows: rowState.map((r, i) => ({ id: TABLE[i].id, ...r })), items: items.size, loadStarted, loadDone, stale: patcher.stale(), uploaded: patcher.uploaded(), paintMs });
    globalThis.__airportFleet = fleet; globalThis.__airportLayout = layout;
  }
  return fleet;
}
