// טבלת מיני הספארי: make — הדגם, len — אורך (מ'), step — אורך הצעד, looks — גוונים [ראשי, דגם העור (0/2/3/4), שני, כמה מהשני] (setLook ב-farm.js).
import { lion, elephant, giraffe, zebra, rhino, hippo } from './wild.js';
import { monkey, camel, gazelle, ibex, ostrich, peacock } from './wild2.js';
export const WILD = {
  lion: { name: 'אריה', make: lion, len: 2.2, step: 0.3, looks: [['#b98a52', 0, '#e6d3ae', 0.5], ['#c79a62', 0, '#efe0bf', 0.5]] },
  elephant: { name: 'פיל', make: elephant, len: 4, step: 0.5, looks: [['#7b746c', 4, '#a08a6c', 0.5], ['#6e6862', 4, '#947c60', 0.5]] },
  giraffe: { name: "ג'ירפה", make: giraffe, len: 3, step: 0.55, looks: [['#dcc394', 3, '#734a30', 0.5], ['#e3cda2', 3, '#8a5a38', 0.5]] },
  zebra: { name: 'זברה', make: zebra, len: 2.2, step: 0.3, looks: [['#ece6da', 2, '#1c1816', 0.5]] },
  rhino: { name: 'קרנף', make: rhino, len: 3.6, step: 0.35, looks: [['#847d74', 4, '#a39277', 0.5]] },
  hippo: { name: 'היפופוטם', make: hippo, len: 3.4, step: 0.3, looks: [['#6e5c58', 4, '#b98479', 0.5]] },
  monkey: { name: 'קוף', make: monkey, len: 0.8, step: 0.12, looks: [['#8a6f4e', 0, '#cbb796', 0.5], ['#7a6248', 0, '#bfa884', 0.5]] },
  camel: { name: 'גמל', make: camel, len: 3, step: 0.45, looks: [['#b78f5c', 0, '#d8bd90', 0.5], ['#a57a48', 0, '#cdae7e', 0.5]] },
  ostrich: { name: 'יען', make: ostrich, len: 1.7, step: 0.4, looks: [['#ffffff', 0, '#ffffff', 0]] },
  peacock: { name: 'טווס', make: peacock, len: 1.6, step: 0.09, looks: [['#ffffff', 0, '#ffffff', 0]] },
  gazelle: { name: 'צבי', make: gazelle, len: 1.1, step: 0.16, looks: [['#b98352', 0, '#f3ece0', 0.5], ['#c08e5e', 0, '#f3ece0', 0.5]] },
  ibex: { name: 'יעל', make: ibex, len: 1.1, step: 0.14, looks: [['#a48764', 0, '#e8dcc6', 0.5], ['#93764f', 0, '#e0d2b8', 0.5]] },
};
