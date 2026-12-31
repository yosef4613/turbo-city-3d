// (r4-gfx-streets) מה כל חנות מוכרת → סוג חזית אחד (0–55). משותף לשיידר הוויטרינות (הסחורה בחלון), לריהוט שלפני החנות
// ולאור שיוצא מהחלון. סדר הסוגים = סדר השכבות בטקסטורת הסחורה (goods.js): שכבה 2·t — הקיר האחורי, 2·t+1 — חלון הראווה.
import { MORE } from '../shops_more.js';
export const T = {
  GROCERY: 0, CAFE: 1, RESTAURANT: 2, BOOKS: 3, PHARMACY: 4, PHONES: 5, FLOWERS: 6, CLOTHES: 7,
  TOOLS: 8, ICECREAM: 9, BANK: 10, BARBER: 11, FISH: 12, HOTEL: 13, POST: 14, GENERIC: 15,
  HATS: 16, BAGS: 17, HOME: 18, BAKERY: 19, TOYS: 20, JUDAICA: 21, // סבב 5 (r5-shops)
  TAXI: 22, GARAGE: 23, SEA: 24, WINE: 25, SHOES: 26,
  FURN: 27, LAUNDRY: 28, MUSIC: 29, GRILL: 30, BUILD: 31, PETS: 32, OFFICE: 33, LIGHT: 34, TECH: 35, BIKES: 36, SPICE: 37, TAILOR: 38, WATCH: 39, GIFTS: 40, FRAMES: 41, // r9-shops
  MEAT: 42, CHEESE: 43, JUICE: 44, PENS: 45, CAMP: 46, LINEN: 47, DENTAL: 48, CAMERA: 49, OPTIC: 50, PAINT: 51, ELEC: 52, LOCKS: 53, POTTERY: 54, COPY: 55, // 3.5.1
};
export const TYPE_COUNT = 56;
const OF = {
  shibolet: T.GROCERY, corner: T.GROCERY, market: T.GROCERY, farmmarket: T.GROCERY, lakek: T.GROCERY, stationk: T.GROCERY, fuel: T.GROCERY,
  cafe: T.CAFE, lakec: T.CAFE, coastcafe: T.CAFE, driverscafe: T.CAFE, bistro: T.RESTAURANT, table: T.RESTAURANT, cellar: T.WINE,
  books: T.BOOKS, library: T.BOOKS, vine: T.PHARMACY, eyes: T.OPTIC, antenna: T.PHONES, tech: T.PHONES, flowers: T.FLOWERS,
  sole: T.SHOES, dept: T.CLOTHES, sportscenter: T.CLOTHES, mall: T.CLOTHES,
  tools: T.TOOLS, fishing: T.SEA, coastfishing: T.SEA, boatrental: T.SEA, marina: T.SEA, depot: T.TOOLS, distribution: T.TOOLS, metal: T.TOOLS,
  icecream: T.ICECREAM, bay: T.BANK, hq: T.GENERIC, squaretower: T.GENERIC, /* GENERIC — חלון נקי עם וילון: משרדים וכל מי שאין לו סוג */ customs: T.POST, post: T.POST, haircut: T.BARBER, fishmarket: T.FISH,
  hotel: T.HOTEL, hotel2: T.HOTEL, seahotel: T.HOTEL, hostel: T.HOTEL,
  hats: T.HATS, bags: T.BAGS, homeware: T.HOME, bakery: T.BAKERY, toys: T.TOYS, judaica: T.JUDAICA, garage: T.GARAGE, taxi: T.TAXI,
};
for (const b of Object.values(MORE)) OF[b.id] = T[b.win] ?? T.GENERIC;
export const typeOfBrand = (id) => (id != null && OF[id] != null ? OF[id] : T.GENERIC);
