// כל המודלים של המוצרים, לפי שם הסוג — אותם שמות כמו הציורים ב-art.js, כך ש-item.art הקיים נותן גם צילום.
import food from './food.js';
import home from './home.js';
import gear from './gear.js';
import fun from './fun.js';
import shops from './shops.js'; // r9-shops
import pieces from './pieces.js'; // הרהיטים לבית (r9-myhome)

export const MODELS = {
  ...food, ...home, ...gear, ...fun, ...shops, ...pieces,
  // לחימום: כל סוגי החומרים יחד (אטום, זכוכית, תווית)
  warm: (K) => { K.box(4, 4, 4, '#b98a52', 'bread'); K.at(6, 0, 0, 0, 0, 0, 1, () => K.cyl(2, 4, '#ffffff', 'gloss', { glass: 0.3 })); K.at(0, 5, 0, 0, 0, 0, 1, () => K.label(3, 3, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); })); },
};
