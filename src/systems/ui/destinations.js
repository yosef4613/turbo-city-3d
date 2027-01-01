// "לאן נוסעים?" — כל המקומות שנכנסים אליהם, מתוך הרישומים של המשחק (לא רשימה כתובה ביד):
//   · המבנים הגדולים — city.rooms().places(): מקום חדש (קובץ ‎*.place.js‎) מופיע כאן לבד
//   · חנויות הרחוב — city.inside().open(): הדלתות שבאמת נפתחות
//   · ולחוד — מקומות עם דלת משלהם, ב-SPECIAL שלמטה (מקום אחד קטן; מוסיפים כאן שורה)
// מקום בלי פנים לא נכנס לרשימה. מקום שהרישום מסמן secret, או שעוד לא נפתח בסיפור (locked), לא מוצג.
import { nearestRoad } from './mapdata.js';
import { HOTEL } from '../city/rooms/hotel_plan.js';
import { BUILD, farmW } from '../../shared/farm.js';
import { groupOf } from '../city/shop_groups.js';

export const CATS = [
  ['all', 'הכול'], ['shops', 'חנויות'], ['food', 'אוכל'], ['homes', 'בתים ווילות'], ['hotels', 'מלונות'],
  ['city', 'שירותי העיר'], ['fun', 'בילוי ומוזיאונים'], ['transport', 'תחבורה'], ['fuel', 'דלק ומוסך'], ['mine', 'הנכסים שלי'],
];
const CAT_NAME = Object.fromEntries(CATS);

// המבנים הגדולים: מזהה (או תחילתו) → קטגוריות, סמל, צבע. מקום שלא כאן — "שירותי העיר" עם סמל דלת
const ROOM_LOOK = [
  [/_shul$|^yeshiva$/, ['city'], 'shul', 'gold'], // r8-shuls
  [/^fuel_/, ['fuel'], 'fuel', 'gold'],
  [/^apt_/, ['homes'], 'home', 'green'],
  [/^casa_/, ['homes'], 'home', 'orange'], // r9-homes
  [/^off_/, ['city'], 'briefcase', 'steel'],
  [/^hotel$|^palmhotel$/, ['hotels'], 'bed', 'sand'],
  [/^station/, ['transport'], 'train', 'blue'],
  [/^ferry/, ['transport'], 'boat', 'teal'],
  [/^cruise$/, ['fun', 'transport'], 'anchor', 'blue'],
  [/^summit$/, ['food', 'fun'], 'cablecar', 'orange'],
  [/^market$/, ['shops', 'food'], 'shop', 'orange'],
  [/^mega$/, ['fuel', 'shops'], 'car', 'red'],
  [/^metal$/, ['fuel'], 'toolbox', 'steel'],
  [/^museum$/, ['fun'], 'civic', 'blue'],
  [/^aquarium$/, ['fun'], 'fish', 'blue'],
  [/^expo$/, ['fun'], 'expo', 'green'],
  [/^radio$/, ['fun'], 'mic', 'orange'],
  [/^lighthouse$/, ['fun'], 'lighthouse', 'gold'],
  [/^marina$/, ['fun'], 'anchor', 'teal'],
  [/^twins$/, ['fun'], 'skytower', 'steel'],
  [/^tech$/, ['fun'], 'gear', 'blue'],
  [/^hospital$/, ['city'], 'cross', 'red'],
  [/^police$/, ['city'], 'badge', 'blue'],
  [/^fire$/, ['city'], 'fire', 'orange'],
  [/^archive$/, ['city'], 'book', 'sand'],
  [/^cityhall$/, ['city'], 'civic', 'sand'],
  [/^port$/, ['city'], 'crane', 'steel'],
  [/^customs$/, ['city'], 'crane', 'blue'],
  [/^distribution$/, ['city'], 'crane', 'orange'],
  [/^hq$/, ['city'], 'briefcase', 'gold'],
  [/^bakery$/, ['food', 'fun'], 'shop', 'orange'],
  [/^icefactory$/, ['food', 'fun'], 'shop', 'pink'],
  [/^choco$/, ['food', 'fun'], 'shop', 'sand'],
  [/^printhouse$/, ['city', 'fun'], 'book', 'blue'],
  [/^library$/, ['city', 'fun'], 'book', 'gold'],
  [/^busstation$/, ['transport'], 'car', 'blue'],
  [/^pitstop$/, ['fuel', 'fun'], 'wrench', 'red'],
  [/^carpentry$/, ['city', 'fun'], 'toolbox', 'sand'],
  [/^squaretower$/, ['city', 'fun'], 'skytower', 'teal'],
  [/^aircargo$/, ['transport', 'fun'], 'plane', 'blue'],
  [/^power$/, ['city', 'fun'], 'gear', 'gold'],
  [/^community$/, ['fun', 'city'], 'home', 'orange'],
  [/^university$/, ['city', 'fun'], 'book', 'red'],
  [/^court$/, ['city'], 'civic', 'gold'],
  [/^plant$/, ['fuel', 'fun'], 'gear', 'orange'],
  [/^rental$/, ['fuel', 'transport'], 'car', 'teal'],
];
// חנויות הרחוב: לפי סוג החדר (city/inside/rooms)
const SHOP_LOOK = {
  bakery: [['food', 'shops'], 'shop', 'orange'], grocery: [['food', 'shops'], 'shop', 'green'], fish: [['food', 'shops'], 'fish', 'teal'], cellar: [['food', 'shops'], 'shop', 'sand'],
  cafe: [['food'], 'shop', 'orange'], restaurant: [['food'], 'shop', 'red'], icecream: [['food'], 'shop', 'pink'],
  hotel: [['hotels'], 'bed', 'sand'], garage: [['fuel'], 'wrench', 'gold'], fuelshop: [['fuel'], 'fuel', 'gold'],
  greengrocer: [['food', 'shops'], 'shop', 'green'], bank: [['city'], 'coin', 'green'], post: [['city'], 'msg', 'red'], taxi: [['transport'], 'car', 'gold'],
};
const SHOP_DEFAULT = [['shops'], 'shop', 'pink'];
// ולפי הקבוצה (city/shop_groups.js), כשלחדר אין שורה למעלה
const GROUP_CAT = { market: ['food', 'shops'], fresh: ['food', 'shops'], fish: ['food', 'shops'], spice: ['food', 'shops'], bakery: ['food', 'shops'], cafe: ['food'], rest: ['food'], fast: ['food'], ice: ['food'], auto: ['fuel', 'shops'], hotel: ['hotels'], office: ['city'], bank: ['city'], post: ['city'] };

// ===== מקומות עם דלת משלהם (לא בשני הרישומים למעלה) =====
// כל פונקציה מחזירה רשומה, רשימה, או כלום (המקום לא קיים במשחק הזה / עוד לא נבנה)
const DIVE = { x: 603, z: 1975 }; // חוף האי שממנו צוללים
const at = (d) => d && Number.isFinite(d.x) && Number.isFinite(d.z);
const SPECIAL = [
  // חוות טורבו (r7-farm): פתח חנות התוצרת, שפונה אל החצר
  (A) => { if (!(A('farm', 'markets') || []).length) return null; const b = BUILD.shop, [x, z] = farmW(b.u, b.v + b.d / 2), [ox, oz] = farmW(b.u, b.v + b.d / 2 + 1); return { id: 'farm', name: 'החווה — חוות טורבו', note: 'חיות, רכיבה על סוסים, שדות וחנות התוצרת', tags: 'סוס פרה כבשה עז תרנגולת ברווז חמור עגלה טרקטור פינת חי', cat: ['fun', 'shops'], icon: 'flower', tone: 'green', x, z, nx: ox - x, nz: oz - z }; },
  // הצפון (r8-north): החנויות של הכפר ושל האגם נכנסות לרשימה לבד (הדלתות שלהן); כאן המקומות בלי דלת
  (A) => [['north_village', 'כפר האגם', 'home', 'orange', 'בתים, מכולת וקפה על האגם'], ['north_lake', 'אגם הצפון', 'fish', 'blue', 'רציף דיג ושביל הליכה'], ['north_lookout', 'מצפה הרכס', 'eye', 'green', 'משקפות ונוף'], ['north_rally', 'ראלי היער', 'flag', 'red', 'מסלול עפר נגד השעון']].map(([id, name, icon, tone, outdoor]) => { const p = A('world', 'poi', id); return p && { id, name, cat: ['fun'], icon, tone, outdoor, x: p.x, z: p.z }; }).filter(Boolean),
  // החניונים והרציפים (r9-depots)
  (A) => [['truck_depot', 'חניון המשאיות', 'crane', 'orange', 'נכנסים למשאית ונוהגים · דלק, קפה ושטיפה', 'סמיטריילר מכלית משאית הובלה'], ['bus_depot', 'חניון האוטובוסים', 'car', 'gold', 'נכנסים לאוטובוס ונוהגים · מוסך ושטיפה', 'אוטובוס מיניבוס'], ['bus_platforms', 'הרציפים של התחנה המרכזית', 'car', 'blue', '8 רציפים, לוח יציאות ואוטובוסים', 'אוטובוס תחנה מרכזית רציף']].map(([id, name, icon, tone, outdoor, tags]) => { const p = A('world', 'poi', id); return p && { id, name, cat: ['transport'], icon, tone, outdoor, tags, x: p.x, z: p.z }; }).filter(Boolean),
  // החניונים של שדה התעופה (r10-landside)
  (A) => [['air_p1', 'car', 'blue', 'חניון קצר, צמוד לטרמינל'], ['air_p2', 'car', 'green', 'חניון ארוך · הסעה לטרמינל'], ['air_p3', 'car', 'blue', 'חניון ארוך · הסעה לטרמינל'], ['air_p4', 'car', 'orange', 'חניון ארוך · נכנסים גם מכביש הטבעת'], ['air_p5', 'car', 'pink', 'החניון הזול · הסעה לטרמינל'], ['air_staff', 'car', 'steel', 'מחסום עם כרטיס עובד'], ['air_buses', 'car', 'gold', 'נכנסים לאוטובוס ונוהגים'], ['air_platforms', 'car', 'teal', 'ארבעה רציפים מקורים'], ['air_rent', 'key', 'orange', 'שוכרים לשעות, ומחזירים למגרש']].map(([id, icon, tone, outdoor]) => { const p = A('world', 'poi', id); return p && { id, name: p.name, cat: ['transport'], icon, tone, outdoor, x: p.x, z: p.z }; }).filter(Boolean),
  // אזור התובלה, חניון המטוסים והמצפה (189)
  (A) => [['air_cargo', 'crane', 'teal', ['transport'], 'מכולות, גוררים ורכבת המשא', 'נכנסים בשער המשאיות'], ['air_park', 'plane', 'steel', ['transport'], '47 עמדות למטוסים', 'השער שבגדר'], ['air_park_view', 'eye', 'green', ['fun', 'transport'], 'רואים את המטוסים מלמעלה', 'סוללת תצפית']].map(([id, icon, tone, cat, note, outdoor]) => { const p = A('world', 'poi', id); return p && { id, name: p.name, note, cat, icon, tone, outdoor, x: p.x, z: p.z }; }).filter(Boolean),
  // ספארי טורבו (r8-safari): השער הגדול, בסוף דרך הכרמים
  (A) => { const g = A('safari', 'gate'); return at(g) && { id: 'safari', name: 'ספארי טורבו', note: "אריות, פילים וג'ירפות", cat: ['fun'], icon: 'paw', tone: 'orange', outdoor: 'נוסעים בין החיות', x: g.x, z: g.z, nx: 0, nz: -1 }; },
  // הצלילה (r8-reef): חוף האי, מול השונית (דרומית לנמל הדייגים). אפשר לצלול גם מכל סירה שעומדת במים עמוקים
  (A) => A('sealife', 'fish') && A('world', 'poi', 'island_harbor') && { id: 'dive', name: 'צלילה לשונית', note: 'גם מסירה שעומדת במים עמוקים', cat: ['fun'], icon: 'anchor', tone: 'teal', outdoor: 'F על קו המים', x: DIVE.x, z: DIVE.z },
  // הבתים: קו הסף שלהם; אם עוד אין — נקודת הדלת שב-POI
  (A, U) => { const sill = A('home', 'sill'); const n = U.ctx.api('home')?.neighbor?.sill(0); return (A('home', 'pois') || []).map((q) => {
    const mine = q.id === 'player_home', s = mine ? sill : n, p = s || q.door;
    return at(p) && { id: q.id, name: mine ? 'הבית שלי' : q.name, cat: ['homes'], mine, icon: mine ? 'home' : 'key', tone: mine ? 'green' : 'sand', x: p.x, z: p.z, nx: s?.out[0], nz: s?.out[1] };
  }).filter(Boolean); },
  (A) => (A('growth', 'interior')?.places() || []).map((p) => { const g = p.gates && p.gates[0], q = g ? g.sill : p.door; return at(q) && { id: 'garage_' + p.id, name: p.name, cat: ['fuel'], mine: true, icon: 'wrench', tone: 'gold', x: q.x, z: q.z, nx: g?.out[0], nz: g?.out[1] }; }).filter(Boolean),
  // התחזוקה של שדה התעופה (r10-cargo): מגיעים לרחבה שמול שתי הדלתות הפתוחות
  (A) => { const p = A('world', 'poi', 'air_maint'); return p && { id: 'air_maint', name: p.name, note: 'האנגרים, מטוס על מגבהים ובדיקת מנוע', cat: ['transport', 'fun'], icon: 'wrench', tone: 'teal', outdoor: 'נכנסים בדלתות הפתוחות', x: p.x, z: p.z }; },
  (A) => { const g = A('city', 'mall')?.gates(); return g && g.length && { id: 'mall', name: 'קניון טורבו', cat: ['shops', 'fun'], icon: 'shop', tone: 'pink', x: g[0].x, z: g[0].z, nx: g[0].out[0], nz: g[0].out[1] }; },
  (A) => { const s = A('city', 'terminal')?.sills(); return s && s.length && { id: 'terminal', name: 'נמל התעופה', cat: ['transport'], icon: 'plane', tone: 'blue', x: s[0].x, z: s[0].z, nx: s[0].out[0], nz: s[0].out[1] }; },
  (A) => A('city', 'terminal') && { id: 'control_tower', name: 'מגדל הפיקוח', note: 'משקיפים על כל השדה, או עושים משמרת', tags: 'מטוסים שדה תעופה פיקוח בקר תצפית משקפת', cat: ['transport', 'fun'], icon: 'eye', tone: 'teal', outdoor: 'נכנסים ברגל בשער הכחול', x: 2250, z: 3397.5, nx: 0, nz: -1 },
  (A) => { const s = A('city', 'synagogue')?.sill(); return at(s) && { id: 'synagogue', name: 'בית הכנסת הגדול', cat: ['city'], icon: 'shul', tone: 'gold', x: s.x, z: s.z, nx: s.out[0], nz: s.out[1] }; },
  (A) => { const s = A('city', 'skytower')?.sill(); return at(s) && { id: 'skytower', name: 'מגדל הרקיע', cat: ['fun'], icon: 'skytower', tone: 'gold', x: s.x, z: s.z, nx: s.out[0], nz: s.out[1] }; },
  // מלון המפרש: הלובי פתוח בהליכה מהגשר (hotel_exterior.js); במערכת החדרים הדלת שלו מוסתרת, ולכן כאן
  (A) => A('city', 'rooms')?.has('hotel') && { id: 'hotel', name: 'מלון המפרש', cat: ['hotels'], icon: 'bed', tone: 'teal', x: HOTEL.door.x, z: HOTEL.door.z, nx: 1, nz: 0 },
  (A) => { const d = A('city', 'island')?.light()?.door?.(); return at(d) && { id: 'baylight', name: d.name, cat: ['fun'], icon: 'lighthouse', tone: 'orange', x: d.x, z: d.z, nx: d.nx, nz: d.nz }; },
  (A) => { const d = A('city', 'clocktower')?.info().door; return at(d) && { id: 'clocktower', name: 'מגדל השעון', cat: ['fun'], icon: 'clocktower', tone: 'sand', x: d.x, z: d.z }; },
  (A) => { const K = A('city', 'funpark'); return K && { id: 'funpark', name: K.park.name, note: 'רכבת הרים, גלגל ענק ודוכנים', cat: ['fun', 'food'], icon: 'ferris', tone: 'red', outdoor: 'נכנסים בשער', x: K.park.gate.x, z: K.park.gate.z, nx: 1, nz: 0 }; }, // r8-park
  // השמיים (r9-sky)
  (A) => (A('sky', 'spots') || []).length ? [
    { id: 'sky_mast', name: 'ספינת האוויר "רוח טורבו"', note: 'סיבוב מעל העיר, רצפת זכוכית', cat: ['fun', 'transport'], icon: 'plane', tone: 'gold', outdoor: 'עולים במעלית שבמגדל', x: 917, z: 1860 },
    { id: 'sky_field', name: 'שדה הכדורים הפורחים', note: 'שיט מודרך, מירוץ, כדור משלך', cat: ['fun'], icon: 'plane', tone: 'orange', outdoor: 'ניגשים לביתן', x: 1662, z: 268 },
    { id: 'sky_school', name: 'בית הספר לצניחה', note: 'קורס קצר חינם', cat: ['fun', 'transport'], icon: 'plane', tone: 'blue', outdoor: 'ניגשים לדוכן', x: 2334, z: 3452 }] : null,
  (A) => A('world', 'poi', 'net_pier') && { id: 'net_pier', name: 'רציף הרשת — ספינת הדיג', note: 'מפליגים לדוג ברשת, ומוכרים בשוק הדגים של הנמל', cat: ['fun', 'transport'], icon: 'fish', tone: 'blue', outdoor: 'הולכים לרציף', x: 464.2, z: 1803.5 },
  (A) => A('world', 'poi', 'import_lot') && { id: 'import_lot', name: 'מגרש היבוא', note: 'רכבים, מסחריות, משאיות ואוטובוסים', cat: ['shops'], icon: 'car', tone: 'blue', outdoor: 'נכנסים בשער', x: 1393, z: 2856, nx: 0, nz: -1 }, // r9-import
  (A) => [['import_vans', 'ואנים וטנדרי עבודה', 'car', 'blue', 'ואן מסחרית מסחריות טנדר עבודה יבוא'], ['import_trucks', 'משאיות חדשות, ישר מהאונייה', 'crane', 'orange', 'משאית משאיות סמיטריילר מכלית גרר יבוא'], ['import_buses', 'עירוניים, בינעירוניים ומיניבוסים', 'car', 'gold', 'אוטובוס אוטובוסים מיניבוס יבוא']].map(([id, note, icon, tone, tags]) => { const p = A('world', 'poi', id); return p && { id, name: p.name, note, cat: ['shops'], icon, tone, tags, outdoor: 'נכנסים בשער', x: p.x, z: p.z, nx: Math.sin(p.heading + Math.PI), nz: -Math.cos(p.heading + Math.PI) }; }).filter(Boolean), // r9-import-heavy
  // המבצר: ברכב מגיעים לתחתית שביל הנחש; הפנים (בור המים והארמון) — ברגל משם
  (A) => { const F = A('city', 'fortress'); const d = F && F.spot('foot'); return at(d) && { id: 'fortress', name: 'מבצר הצוק', note: 'עולים ברגל', cat: ['fun'], icon: 'fortress', tone: 'sand', x: d.x, z: d.z }; },
  // הרכבל: פתח אולם התחנה (31.3 מ' לאורך הציר), ולא הנקודה שלפניו — שם עובר בתחנה העליונה מעקה של מרפסת התצפית
  (A) => { const C = A('city', 'cablecar'); return C && [['top', 'הרכבל — התחנה העליונה'], ['bottom', 'הרכבל — התחנה התחתונה']].map(([k, name]) => { const e = C.platform(k, 31.3, 0), f = C.platform(k, 41, 0); return { id: 'cable_' + k, name, cat: ['transport'], icon: 'cablecar', tone: 'teal', x: e.x, z: e.z, nx: f.x - e.x, nz: f.z - e.z }; }); },
];

// מילים שמחפשים ואינן בשם (r8-play): המקום נמצא גם לפיהן
const TAGS = [
  [/^air_maint$/, 'האנגר מטוסים תיקון מטוס טכנאי מנוע מוסך שדה תעופה'],
  [/^air_p\d$/, 'חניה חנייה חניון מגרש שדה תעופה טרמינל נתב מכונית'], [/^air_rent$/, 'לשכור רכב השכרה שדה תעופה מגרש'], [/^air_(buses|platforms)$/, 'אוטובוס אוטובוסים הסעה שאטל שדה תעופה'], [/^air_staff$/, 'עובדים חניה שדה תעופה'],
  [/^import_lot$/, 'רכבים חדשים יבוא נמל אונייה מכוניות קנייה הנחה מגרש'], [/^funpark$/, 'שעשועים לונה פארק גלגל ענק ענקי מתקנים קרוסלה רכבת הרים מתנגשות מגדל נפילה מזח'], [/^safari$/, 'חיות גן חיות אריה אריות פיל פילים גירפה גירפות זברה קרנף ג׳יפ'],
  [/^air_cargo$/, 'מטען אווירי מכולות תובלה משאיות מטוסים רכבת משא'], [/^air_park(_view)?$/, 'מטוסים חניון שדה תעופה תצפית'], [/^net_pier$/, 'דיג רשת דייגים אונייה אוניית ספינה סירה דגים נמל אי ים'], [/^dive$/, 'צלילה לצלול צולל שונית אלמוגים מתחת למים שנורקל אונייה טבועה'], [/^north_/, 'צפון יער אגם כפר טבע טיול'], [/^north_rally$/, 'מירוץ מרוץ עפר שטח'], [/^north_lookout$/, 'תצפית נוף הר טלסקופ'],
  [/^sky_mast$/, 'צפלין ספינת אוויר טיסה נוף מצנח'], [/^sky_field$/, 'כדור פורח בלון כדורים טיסה'], [/^sky_school$/, 'צניחה מצנח צנחן קפיצה'],
  [/^room_aquarium$/, 'דגים ים כרישים צבים מנהרה'], [/^room_library$/, 'ספרים לקרוא'], [/^room_choco$/, 'שוקולד ממתקים מפעל'], [/^room_icefactory$/, 'גלידה מפעל'], [/^room_printhouse$/, 'דפוס עיתון הדפסה'], [/^room_pitstop$/, 'צמיגים מוסך מירוץ'],
  [/^room_university$/, 'אוניברסיטה מעבדה ניסוי טלסקופ כוכבים חידון לימודים'], [/^room_court$/, 'משפט שופט קנס דוח ערעור'], [/^room_plant$/, 'נפט דלק מפעל מכלית זיקוק'], [/^room_rental$/, 'לשכור רכב השכרה לשעה'],
  [/^room_busstation$/, 'אוטובוס אוטובוסים תחנה'], [/^room_carpentry$/, 'נגר עץ רהיטים'], [/^room_power$/, 'חשמל טורבינה'], [/^room_squaretower$/, 'חלונות מגדל'], [/^room_community$/, 'חוגים מתנס'], [/^room_bakery$/, 'לחם חלות מאפים'], [/^farm$/, 'סוסים פרות חיות טרקטור'],
];
const tagsOf = (id) => TAGS.filter((t) => t[0].test(id)).map((t) => t[1]).join(' ');
const look = (id) => ROOM_LOOK.find((r) => r[0].test(id));

/** כל המקומות: [{id, group, name, cat[], icon, tone, x, z, nx?, nz?, district, mine, sign?, shut, note?, src, ref}] */
export function collect(U) {
  const A = (id, fn, ...a) => U.api(id, fn, ...a);
  const out = [];
  const wanted = (A('police', 'wanted') || 0) > 0;
  const push = (r) => { if (!at(r)) return; const n = Math.hypot(r.nx, r.nz); if (n) { r.nx /= n; r.nz /= n; } out.push(r); };

  for (const f of SPECIAL) {
    try { for (const r of [].concat(f(A, U) || [])) push({ ...r, group: r.id, src: 'special', ref: r.id, mine: !!r.mine, shut: wanted ? 'המשטרה מחפשת אותך' : '' }); } catch { /* מקום שעוד לא נבנה */ }
  }

  // נכסים שלך שנכנסים אליהם דרך מבנה (walkin ב-economy/assets.js): המבנה מסומן במפה
  const own = (A('economy', 'businesses') || []).filter((b) => b.owned && b.walkin);
  for (const [id, w] of [['terminal', 'terminal'], ['farm', 'farm']]) { const m = out.find((q) => q.id === id), b = own.find((q) => q.walkin === w); if (m && b) m.sign = b.name + ' — שלך'; }
  for (const [id, biz] of [['safari', 'safari'], ['sky_field', 'balloons'], ['net_pier', 'trawler']]) { const m = out.find((q) => q.id === id); if (m && A('economy', 'own', biz)) m.sign = 'שלך'; }
  { const f = out.find((q) => q.id === 'funpark'), F = A('city', 'funpark'); if (f && F && F.own('park')) f.sign = 'שלך'; } // בלי פנים: השער עצמו מסומן

  const rooms = A('city', 'rooms');
  if (rooms) {
    const homes = new Map((A('economy', 'businesses', 'home') || []).map((b) => [b.id, b]));
    const props = (rooms.bizProps ? rooms.bizProps() : []) || [];
    for (const p of rooms.places()) {
      const d = p.doors.find((q) => !q.hidden);
      if (!d || p.secret || p.live) continue; // live — הדלת זזה (ספינת האוויר): הנקודה במפה היא התורן, sky_mast
      const L = look(p.id) || [null, ['city'], 'door', 'steel'];
      push({ id: 'room_' + p.id, group: 'room_' + p.id, src: 'rooms', ref: p.id, name: p.name, cat: L[1], icon: L[2], tone: L[3],
        x: p.at ? p.at.x : d.sill[0], z: p.at ? p.at.z : d.sill[1], nx: p.at ? p.at.nx : d.out[0], nz: p.at ? p.at.nz : d.out[1], // at — מקום שהדלת שלו לא על הקרקע (אונייה)
        ...(homes.has(p.id) ? { note: homes.get(p.id).owned ? 'הבית שלך' : 'למכירה · ' + homes.get(p.id).type, tags: 'בית וילה למכירה לקנות לגור לישון' } : null),
        mine: !!(homes.get(p.id) || {}).owned || props.some((q) => q.place === p.id && A('economy', 'own', q.econ || q.id)) || own.some((b) => b.walkin === p.id), shut: p.shut || '' });
    }
  }

  // הקומות שמעל הלובי והגגות (r9-inside): אחד מכל סוג; נכנסים בלובי ועולים במעלית
  for (const q of (rooms && rooms.showcase && rooms.showcase()) || []) push({ id: 'up_' + q.key, group: 'up_' + q.key, src: 'rooms', ref: q.lobby, name: q.name, note: 'במעלית, מהלובי', tags: 'קומה מעלית משרד דירה שכן גג נוף', cat: q.kind === 'flat' ? ['homes', 'fun'] : ['city', 'fun'], icon: q.kind === 'flat' ? 'home' : q.kind === 'roof' ? 'eye' : 'briefcase', tone: q.kind === 'flat' ? 'green' : q.kind === 'roof' ? 'blue' : 'steel', x: q.x, z: q.z, nx: q.out[0], nz: q.out[1], shut: wanted ? 'המשטרה מחפשת אותך' : '' });

  const inside = A('city', 'inside');
  if (inside && inside.open) {
    const mine = new Set(); let inMall = 0; // הבניינים של הסניפים שלך; ובתוך הקניון (bid 'mall') — כמה
    for (const b of A('economy', 'businesses') || []) if (b.owned) for (const q of A('economy', 'branches', b.id) || []) if (q.mine) { mine.add(q.bid); if (q.bid === 'mall') inMall++; }
    const M = out.find((r) => r.id === 'mall'); // sign — מה ששלך במקום שלא כולו שלך: גם הוא מסומן במפה
    if (M) { M.mine = !!A('economy', 'own', 'mall'); M.sign = M.mine ? 'שלך' : inMall ? (inMall === 1 ? 'סניף אחד שלך' : inMall + ' סניפים שלך') : ''; }
    for (const d of inside.open()) {
      const G = groupOf(d.brand), L = SHOP_LOOK[d.room] || (G ? [GROUP_CAT[G.id] || ['shops'], G.icon, G.tone] : SHOP_DEFAULT);
      // הסף: כמו ב-city/inside (0.35 מ' לפני השלט)
      push({ id: 'shop_' + d.bid, group: 'shop_' + d.brand, brand: d.brand, kind: G, tags: G ? G.name + ' ' + (d.kind || '') : '', src: 'shop', ref: d.bid, name: d.name, cat: L[0], icon: L[1], tone: L[2],
        x: d.x - d.nx * 0.35, z: d.z - d.nz * 0.35, nx: d.nx, nz: d.nz, mine: mine.has(d.bid), shut: wanted ? 'המשטרה מחפשת אותך' : '' });
    }
  }
  // מקומות שיש להם רק תווית במפה (מועדון הטיסה, חנות הסירות…): מופיעים בחיפוש בלבד — extra. מקום שכבר יש לו דלת ברשימה — לא פעמיים
  for (const p of (U.map && U.map.pois) || []) {
    if (!p.name || !at(p) || out.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < 60 || r.name === p.name)) continue;
    push({ id: 'poi_' + p.id, group: 'poi_' + p.id, src: 'poi', ref: p.id, name: p.name, cat: [], icon: p.icon || 'eye', tone: p.tone || 'steel', x: p.x, z: p.z, mine: false, shut: '', outdoor: 'על המפה', extra: true });
  }
  return out;
}

const districts = new Map(), walks = new Map();
/** כמה מ' מהכביש הקרוב עד הדלת (רחבה, גשר או שביל) — את זה הולכים */
export function walkOf(U, r) {
  if (!U.map) return 0;
  let w = walks.get(r.id);
  if (w === undefined) { const q = nearestRoad(U.map, r.x, r.z, 600); w = q ? q.d : 0; walks.set(r.id, w); }
  return w;
}
export function districtOf(U, r) {
  let d = districts.get(r.id);
  if (d === undefined) { const q = U.district(r.x, r.z); d = q ? q.name : ''; districts.set(r.id, d); }
  return d;
}
export const catsOf = (r) => (r.mine ? r.cat.concat('mine') : r.cat);

// חיפוש: בלי ניקוד, גרשיים ומקפים; כל המילים צריכות להופיע (בשם, ברובע או בקטגוריה)
const norm = (s) => String(s || '').toLowerCase().replace(/[\u0591-\u05c7"'`׳״]/g, '').replace(/[-־—–]/g, ' ');
export function matches(U, r, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  const name = norm(r.name);
  const own = norm([r.name, r.tags, tagsOf(r.id)].join(' ')).split(/[^\p{L}\d]+/u); if (words.every((w) => w.length > 2 && own.includes(w))) return 3; // מילה שלמה: "גלגל" הוא הגלגל הענק, ורק אחריו "שני גלגלים"
  if (words.every((w) => name.includes(w))) return 2; // בשם — לפני רובע וקטגוריה
  const hay = name + ' ' + norm([districtOf(U, r), ...catsOf(r).map((c) => CAT_NAME[c]), r.note, r.outdoor, r.tags, tagsOf(r.id)].join(' '));
  return words.every((w) => hay.includes(w)) ? 1 : 0;
}

/** היעד ל-GPS: הדלת עצמה, ו-via — הנקודה בכביש שלפני הדלת, כדי שהמסלול לא ייגמר מאחורי הבניין */
export function gpsTargetOf(U, r) {
  const t = { x: r.x, z: r.z, label: r.name };
  if (U.map && Number.isFinite(r.nx)) {
    const plain = nearestRoad(U.map, r.x, r.z, 600), front = nearestRoad(U.map, r.x + r.nx * 9, r.z + r.nz * 9, 200);
    if (plain && front && Math.hypot(front.x - r.x, front.z - r.z) <= plain.d + 14) t.via = { x: front.x, z: front.z };
  }
  return t;
}
