#!/usr/bin/env node
// הדגמים שעוצבו מחדש ב-3.5 (r8-herd): תקציב משולשים, על הקרקע, בלי מספרים פגומים, נורמלים תקינים, צבעים, ודגם רחוק קטן. בלי דפדפן.
import * as F from '../../src/systems/animals/farm.js';
import * as N from '../../src/systems/animals/north_models.js';
import * as D from '../../src/systems/animals/dogs.js';
import * as S from '../../src/systems/animals/sea.js';
import * as P from '../../src/systems/city/parks/birds.js';
import { cow, donkey } from '../../src/systems/animals/farm_more.js';
import { zebra } from '../../src/systems/animals/wild.js';
import { monkey, gazelle } from '../../src/systems/animals/wild2.js';
import { beeEater } from '../../src/systems/animals/birds.js';
import { hoopoe } from '../../src/systems/animals/park_more.js';
import { turtle } from '../../src/systems/sealife/dive/creatures.js';
import { PROTO } from '../../src/systems/sealife/dive/reef_geo.js';
import { SPECIES } from '../../src/systems/fishing/models/species.js';
import { farShape } from '../../src/systems/animals/kit.js';
import { DOG_LOOKS, PET_LOOKS, BREED, breedOf } from '../../src/systems/animals/pet.js';
let bad = 0; const ok = (n, c, d = '') => { console.log(`${c ? '✓' : '✗'} ${n}${d ? ' — ' + d : ''}`); if (!c) bad++; };

// [שם, בונה, תקציב, הגובה הנמוך ביותר (null — לא עומד על הקרקע)]
const L = [['סוס', F.horse, 3000, 0], ['פרה', cow, 3000, 0], ['זברה', zebra, 3000, 0], ['חמור', donkey, 3000, 0], ['עז', F.goat, 2100, 0], ['כבשה', F.sheep, 2100, 0], ['סוס עבודה', F.draft, 3000, 0], ['אוח', N.owl, 1900, null], ['קיפוד', N.hedgehog, 1900, 0], ['שועל', N.fox, 1900, 0], ['עיט', N.eagle, 1900, null], ['קוף', monkey, 3000, 0], ['טרייר', D.terrier, 2100, 0], ['רועה', D.shepherd, 2100, 0], ['קורגי', D.corgi, 2100, 0], ['דולפין', S.dolphin, 3000, null], ['פרפר', S.butterfly, 800, null], ['צב ים', turtle, 3000, null], ['שרקרק', beeEater, 1800, 0]];
for (const [n, make, max, y] of L) {
  const g = make(), A = g.attributes, p = A.position.array, q = A.aPosB.array, N1 = A.normal.array; let nan = 0, y0 = 9, y1 = 9, short = 0;
  for (let i = 0; i < p.length; i++) { if (!Number.isFinite(p[i]) || !Number.isFinite(q[i]) || !Number.isFinite(N1[i])) nan++; if (i % 3 === 1) { y0 = Math.min(y0, p[i]); y1 = Math.min(y1, q[i]); } }
  for (let i = 0; i < N1.length; i += 3) if (Math.abs(Math.hypot(N1[i], N1[i + 1], N1[i + 2]) - 1) > 0.02) short++;
  const far = farShape(make).userData.tris;
  ok(`${n}: תקין ובתקציב`, !nan && !short && g.userData.tris <= max && (y == null || (Math.abs(y0) < 0.03 && y1 > -0.03)), `${g.userData.tris} משולשים, רחוק ${far}, תחתית ${y0.toFixed(3)} / ${y1.toFixed(3)}${nan ? `, ${nan} מספרים פגומים` : ''}${short ? `, ${short} נורמלים` : ''}`);
  if (make !== S.butterfly) ok(`${n}: הדגם הרחוק קטן בהרבה`, far < g.userData.tris * 0.55, `${far}`);
}
for (const [n, f, max] of [['ברבור', P.swan, 1900], ['ברווז זכר', (e) => P.duck(e, 'drake'), 1800], ['ברווזה', (e) => P.duck(e, 'hen'), 1800], ['אפרוח', (e) => P.duck(e, 'chick'), 1000], ['צב על סלע', P.turtle, 1900]]) {
  let v = 0, nan = 0, w1 = 0; f((p, q, c, w = 0) => { v++; w1 = Math.max(w1, w); if (![...p, ...q, ...c, w].every(Number.isFinite) || Math.abs(Math.hypot(...q) - 1) > 0.05 && Math.hypot(...q) > 1.6) nan++; });
  ok(`${n}: תקין, בתקציב, והצוואר זז`, !nan && v % 3 === 0 && v / 3 <= max && w1 > 0.99, `${v / 3} משולשים${nan ? `, ${nan} פגומים` : ''}`);
}
{ const g = PROTO.octopus(), t = g.index.count / 3; ok('תמנון: בתקציב', t <= 3000 && g.attributes.position.array.every(Number.isFinite), `${t} משולשים`); }
for (const k of ['FS-LK-06', 'FS-SE-12']) { const s = SPECIES[k]; ok(`${s.name || k}: הזנב נסגר לקצה`, s.fins.every((f) => f.h[f.h.length - 1] < 0.003) && s.top[s.top.length - 1][1] <= 0.004); }
ok('הדוכיפת של הצפון היא זו של הפארקים, והצבי — של הספארי', N.hoopoe === hoopoe && !F.gazelle && gazelle().userData.tris > 1500);
ok('אימוץ: שם לכל מראה, ושלושה גזעים חדשים', PET_LOOKS.length === DOG_LOOKS.length && new Set(PET_LOOKS).size === PET_LOOKS.length && Object.keys(BREED).every((b) => D.BREEDS[b] && DOG_LOOKS.some((_, i) => breedOf(i) === b)) && [0, 1, 2, 3].every((i) => breedOf(i) === null), PET_LOOKS.join(', '));
console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
