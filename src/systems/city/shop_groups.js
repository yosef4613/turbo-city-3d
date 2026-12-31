// קבוצות של חנויות לפי מה שקונים בהן: רשימת המקומות במפה (ui/placelist.js) והעסקים בטלפון (ui/apps/business.js). בלי ייבוא.
// שורה: מזהה, שם, סמל (ui/icons.js), גוון, המותגים
const L = [
  ['market', 'מכולות וסופרים', 'shop', 'green', 'corner rimon kolbo market shibolet shefa stationk lakek farmmarket'],
  ['fresh', 'ירקות, בשר וגבינות', 'shop', 'green', 'yarkan katzav gvina mazon'],
  ['fish', 'דגים', 'fish', 'teal', 'fishmarket dagat'],
  ['spice', 'תבלינים, פיצוחים ויין', 'shop', 'sand', 'tavlin pitzuh zayit dvash cellar'],
  ['bakery', 'מאפיות וקונדיטוריות', 'shop', 'orange', 'bakery kemah mapheh pitot konditor'],
  ['cafe', 'בתי קפה', 'shop', 'orange', 'cafe kumkum simta shaar terminalcafe lakec coastcafe driverscafe kliya'],
  ['rest', 'מסעדות', 'shop', 'red', 'table bistro gahelet savta marak hummus'],
  ['fast', 'פיצה, פלאפל ושווארמה', 'shop', 'red', 'falafel shawarma pizza salatim'],
  ['ice', 'גלידה ומיצים', 'shop', 'pink', 'icecream shleg mitzim'],
  ['pharmacy', 'בתי מרקחת', 'cross', 'green', 'vine beitmir hadas'],
  ['barber', 'מספרות', 'shop', 'blue', 'haircut misparaim kikar'],
  ['wear', 'בגדים וכובעים', 'shop', 'steel', 'dept halifa hultza banim hats'],
  ['shoes', 'נעליים', 'shop', 'sand', 'sole tzaad sandlar'],
  ['care', 'כביסה ותפירה', 'shop', 'blue', 'mahbesa hayat'],
  ['watch', 'משקפיים ושעונים', 'eye', 'steel', 'eyes bahir shaon'],
  ['books', 'ספרים וכתיבה', 'book', 'gold', 'books seferdaf sfarim et'],
  ['holy', 'תשמישי קדושה', 'book', 'gold', 'judaica stam kesef nerot'],
  ['gifts', 'מתנות וצעצועים', 'shop', 'pink', 'matanot toys tzatzua kubia degem misgeret'],
  ['home', 'לבית', 'home', 'orange', 'homeware rahitim mizron shatiah teura kadar zgagit'],
  ['tech', 'חשמל, טלפונים ומחשבים', 'gear', 'blue', 'hashmal alektro mahshev antenna tikun tzilum'],
  ['build', 'כלים, צבע ובנייה', 'toolbox', 'steel', 'tools binyan manul tzeva'],
  ['flower', 'פרחים ומשתלות', 'flower', 'green', 'flowers nitzan mishtala'],
  ['auto', 'רכב ואופניים', 'wrench', 'gold', 'garage tzmig avizar shtifa ofnaim rental taxi fuel'],
  ['sea', 'דיג וסירות', 'anchor', 'teal', 'fishing coastfishing boatrental marina'],
  ['play', 'טיולים, מוזיקה וחיות', 'paw', 'orange', 'bags mahane tzlil hayot'],
  ['bank', 'בנקים', 'coin', 'green', 'bay sela'],
  ['post', 'דואר', 'msg', 'red', 'post'],
  ['office', 'משרדים ושירותים', 'briefcase', 'steel', 'misrad hetek nesiot tivuch bituah shinaim'],
  ['hotel', 'מלונות', 'bed', 'sand', 'hotel hotel2 seahotel hostel gan maayan orhim'],
];
export const SHOP_GROUPS = L.map(([id, name, icon, tone, b]) => ({ id, name, icon, tone, brands: b.split(' ') }));
const OF = new Map(); for (const g of SHOP_GROUPS) for (const b of g.brands) OF.set(b, g);
/** הקבוצה של מותג: { id, name, icon, tone } או null */
export const groupOf = (brand) => OF.get(brand) || null;
