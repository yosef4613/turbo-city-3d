// ארבע חברות ההשכרה במגרש של שדה התעופה (r10-landside): שורה לכל חברה, הדגמים, המחיר לשעה והפיקדון. בלי three.
// RENT_CARS[i] — החברה והמחיר של הרכב שבמקום i במגרש (landside/layout.js: rentLot.stalls[i]); נכתב כשהפריסה נבנית (setRentCars).
export const COMPANIES = [
  { row: 100, name: 'השכרת הרכב', say: 'קטנים וחסכוניים', hue: '#7a1f12', c: ['#3a1410', '#ffc53a', '#fdf1e4'], cars: [['micro', 7, 50], ['polo', 9, 60], ['hatch', 9, 60], ['compact', 11, 75], ['evhatch', 12, 80]], colors: ['#f1f1ee', '#c9ccd0', '#2f86b8', '#c8312b', '#f0a22a'] },
  { row: 101, name: 'טורבו רנט', say: 'משפחתיים ונוחים', hue: '#c8312b', c: ['#4a120e', '#ff6a4d', '#fff3df'], cars: [['sedan', 13, 90], ['crossover', 15, 100], ['liftback', 14, 95], ['wagon', 14, 95], ['ev', 17, 120]], colors: ['#f1f1ee', '#aeb4ba', '#4a4f55', '#24476b', '#f1f1ee'] },
  { row: 102, name: 'דרך חופשית', say: 'גדולים, לטיול ולשטח', hue: '#1f4f8a', c: ['#10294a', '#6fb6ff', '#e8f1ff'], cars: [['suv', 19, 140], ['minivan', 22, 160], ['jeep', 18, 140], ['offroader', 24, 180], ['midsuv', 18, 130]], colors: ['#f1f1ee', '#15181c', '#355e3b', '#aeb4ba', '#8a5a33'] },
  { row: 103, name: 'כנף זהב', say: 'יוקרה וספורט', hue: '#17181c', c: ['#17161c', '#d8b24a', '#f2ede2'], cars: [['sport', 40, 300], ['cabrio', 38, 280], ['gt', 46, 340], ['exec', 34, 260], ['luxsuv', 44, 330], ['sportsedan', 42, 310]], colors: ['#15181c', '#aeb4ba', '#c8312b', '#f5b700', '#f1f1ee'] },
];
export const RENT_CARS = [];
/** מי עומד במקום i: דגמים אחידים בקבוצות של שלושה־ארבעה, כמו מגרש אמיתי */
export function rentCar(row, n, i) { const co = COMPANIES.findIndex((c) => c.row === row), K = COMPANIES[co < 0 ? 0 : co], [type, rate, dep] = K.cars[Math.floor(n / 4) % K.cars.length], color = K.colors[(n * 3 + Math.floor(n / 4)) % K.colors.length]; RENT_CARS[i] = { co: co < 0 ? 0 : co, type, rate, dep }; return { type, color }; }
