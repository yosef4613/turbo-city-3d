// (r4-gfx-streets) מה כל חנות מוכרת → סוג חזית אחד (0–21). משותף לשיידר הוויטרינות (הסחורה בחלון), לריהוט שלפני החנות
// ולאור שיוצא מהחלון. סדר הסוגים = סדר השכבות בטקסטורת הסחורה (goods.js): שכבה 2·t — הקיר האחורי, 2·t+1 — חלון הראווה.
export const T = {
  GROCERY: 0, CAFE: 1, RESTAURANT: 2, BOOKS: 3, PHARMACY: 4, PHONES: 5, FLOWERS: 6, CLOTHES: 7,
  TOOLS: 8, ICECREAM: 9, BANK: 10, BARBER: 11, FISH: 12, HOTEL: 13, POST: 14, GENERIC: 15,
  HATS: 16, BAGS: 17, HOME: 18, BAKERY: 19, TOYS: 20, JUDAICA: 21, // סבב 5 (r5-shops)
};
export const TYPE_COUNT = 22;
const OF = {
  shibolet: T.GROCERY, corner: T.GROCERY, market: T.GROCERY, farmmarket: T.GROCERY, lakek: T.GROCERY, stationk: T.GROCERY, fuel: T.GROCERY,
  cafe: T.CAFE, lakec: T.CAFE, coastcafe: T.CAFE, driverscafe: T.CAFE, bistro: T.RESTAURANT, table: T.RESTAURANT, cellar: T.RESTAURANT,
  books: T.BOOKS, library: T.BOOKS, vine: T.PHARMACY, eyes: T.PHONES, antenna: T.PHONES, tech: T.PHONES, flowers: T.FLOWERS,
  sole: T.CLOTHES, dept: T.CLOTHES, sportscenter: T.CLOTHES, mall: T.CLOTHES,
  tools: T.TOOLS, fishing: T.TOOLS, coastfishing: T.TOOLS, boatrental: T.TOOLS, marina: T.TOOLS, depot: T.TOOLS, distribution: T.TOOLS, metal: T.TOOLS,
  icecream: T.ICECREAM, bay: T.BANK, hq: T.BANK, squaretower: T.BANK, customs: T.POST, post: T.POST, haircut: T.BARBER, fishmarket: T.FISH,
  hotel: T.HOTEL, hotel2: T.HOTEL, seahotel: T.HOTEL, hostel: T.HOTEL,
  hats: T.HATS, bags: T.BAGS, homeware: T.HOME, bakery: T.BAKERY, toys: T.TOYS, judaica: T.JUDAICA, garage: T.TOOLS, taxi: T.POST,
};
export const typeOfBrand = (id) => (id != null && OF[id] != null ? OF[id] : T.GENERIC);
