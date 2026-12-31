// הפנים של החנויות החדשות (r9-shops) — קובץ בנייה משלו, נטען רק כשמתקרבים ברגל לדלת של אחת מהן (inside/index.js · loadMore).
import food from './food.js';
import wear from './wear.js';
import home from './home.js';
import city from './city.js';
import cafes from './cafes.js';
export const SHOPS = { ...food, ...wear, ...home, ...city, ...cafes };
