// ספארי טורבו — כל השורות: נחשון המדריך (ברדיו ברכב), וד"ר ברק הווטרינר עם שלוש המשימות שלו. ההקלטות: data/voices/QUEUE.json (safari.*).
const G = (n, text) => ({ id: 'safari.guide.' + n, char: 'safari_guide', text });
const V = (n, text, char = 'safari_vet') => ({ id: 'safari.vet.' + n, char, text });
// לפי הסדר על המסלול. kind — ליד איזו חיה; at — מקום קבוע (0–1)
export const GUIDE = [
  { id: 'start', at: 0.02, line: G('start', 'ברוכים הבאים לספארי טורבו! אני נחשון, ואני אתכם ברדיו כל הדרך. נוסעים לאט, נשארים על השביל, ונותנים לחיות את הכבוד שלהן.') },
  { id: 'giraffe', line: G('giraffe', 'משמאל, הג\'ירפות. בצוואר של ג\'ירפה יש שבע חוליות בלבד, בדיוק כמו אצלנו. רק שכל אחת ארוכה כמו זרוע.') },
  { id: 'gazelle', line: G('gazelle', 'מימין, הצבאים שלנו. צבי רץ מהר כמו רכב בעיר, ועוצר לשתות רק מעט. שימו לב לזנב, הוא אף פעם לא נח.') },
  { id: 'zebra', line: G('zebra', 'זברות! אין שתי זברות עם אותם פסים בדיוק. אנחנו מזהים כל אחת לפי הפסים שעל הכתף.') },
  { id: 'ostrich', line: G('ostrich', 'היען הוא העוף הכי גדול בעולם. לעוף הוא לא יודע, אבל בריצה הוא ישיג כל אופנוע בפקק. והוא לא טומן ראש בחול, זה סתם סיפור.') },
  { id: 'elephant', line: G('elephant', 'הנה הפילים. בחדק של פיל יש עשרות אלפי שרירים. הוא מרים בו גזע של עץ, וגם בוטן אחד קטן. אם הוא מרים אותו אליכם, הוא אומר שלום.') },
  { id: 'hippo', line: G('hippo', 'בבריכה משמאל, ההיפופוטמים. רוב היום הם במים, ורק העיניים והאוזניים בחוץ. כשהוא פותח פה כזה גדול, הוא לא עייף. הוא אומר: המים שלי.') },
  { id: 'rhino', line: G('rhino', 'הקרנפים. הקרן שלהם עשויה מאותו חומר כמו הציפורניים שלנו. הם רואים גרוע, אבל שומעים אתכם מצוין.') },
  { id: 'camel', line: G('camel', 'הגמלים. בדבשת אין מים, יש בה שומן, מחסן אוכל לדרך ארוכה. ואת המים? הוא שותה מאה ליטר בבת אחת.') },
  { id: 'gate', at: 0.5, line: G('gate', 'עכשיו מגיעים לאזור האריות. שער כפול: הראשון נסגר מאחוריכם, ורק אז השני נפתח. חלונות סגורים, ולא יוצאים מהרכב בשום אופן.') },
  { id: 'lion', line: G('lion', 'האריה, מלך החיות. עשרים שעות ביום הוא נח, ולכן נראה כל כך רגוע. את השאגה שלו שומעים עד מרכז העיר.') },
  { id: 'monkey', line: G('monkey', 'מימין, סלעי הקופים. אם אתם אוכלים משהו טעים, תחביאו. הם כבר ראו.') },
  { id: 'ibex', line: G('ibex', 'ועל הסלע, היעלים. הפרסות שלהם נצמדות לאבן, והם עומדים במקום שאני לא הייתי שם כף רגל.') },
  { id: 'end', at: 0.955, line: G('end', 'וזהו, השלמתם סיבוב. שביל התצפית והג\'ירפות מחכים לכם ברגל, בכפר. נתראה בפעם הבאה, כאן נחשון.') },
];
export const LINES = {
  hello: [V('hello', 'שלום! אני ברק, הווטרינר של הספארי. שתי ידיים יש לי, ומאות חיות. יש לך רגע לעזור?')],
  idle: [V('idle', 'היום כולם אוכלים וכולם בריאים. בשבילי זה יום מצוין. תודה על כל העזרה.')],
  zebra: [V('zebra.1', 'זברה אחת מצאה פרצה בגדר, והיא מטיילת עכשיו על דרך הכרמים! היא לא מסוכנת, היא פשוט סקרנית.'), V('zebra.2', 'סע אליה, תעמוד מאחוריה, ותתקדם לאט. היא תלך לפניך הביתה. בלי צופר ובלי מהירות.')],
  zebraFound: [V('zebra.3', 'הנה היא. עכשיו לאט, מאחוריה. אם אתה קרוב מדי היא נבהלת, ואם אתה רחוק היא עוצרת לאכול.')],
  zebraDone: [V('zebra.4', 'היא בפנים! כבר סגרתי את הפרצה. נסעת כמו רועה ותיק.')],
  elephant: [V('elephant.1', 'קוראים לו פיצי, והוא התגלגל בבוץ כל הבוקר. בחום הזה הוא צריך מקלחת טובה, והוא מחכה לך ליד הברז, בקצה הכפר.')],
  elephantDone: [V('elephant.2', 'נקי ומבריק! נראה לי שהוא רצה להחזיר לך טובה. סליחה על החולצה.')],
  cub: [V('cub.1', 'גור האריות שלנו יצא מהמרפאה כשהדלת הייתה פתוחה. הוא קטן, והוא מפחד. הוא איפשהו בכפר המבקרים או בחניון.'), V('cub.2', 'לך לאט ותקשיב. כשתתקרב, תשמע אותו.')],
  cubFound: [V('cub.3', 'איזה מזל! הוא יבוא אחריך לבד. תביא אותו אליי, אל המיטה עם הקש.')],
  cubDone: [V('cub.4', 'בפנים, חם ובטוח. עוד רגע הוא חוזר לאמא שלו. אתה מוזמן לכאן מתי שתרצה, בלי כרטיס.')],
};
const say = (k) => ({ kind: 'scene', lines: LINES[k] });
export const VET = {
  side_safari_zebra: { menu: 'הזברה שברחה לכביש', pay: 700, def: { id: 'side_safari_zebra', title: 'הזברה שברחה לכביש', giver: 'safari_vet', intro: say('zebra'), steps: [{ id: 'side_safari_zebra.s1', type: 'event', event: 'safari:zebra-found', say: say('zebraFound'), objective: 'סעו בדרך הכרמים ומצאו את הזברה' }, { id: 'side_safari_zebra.s2', type: 'event', event: 'safari:zebra-home', objective: 'נוסעים לאט מאחורי הזברה, עד השער' }], reward: { money: 700 }, done: [{ do: 'call', lines: LINES.zebraDone }] } },
  side_safari_elephant: { menu: 'מקלחת לפיל', pay: 500, def: { id: 'side_safari_elephant', title: 'מקלחת לפיל', giver: 'safari_vet', intro: say('elephant'), steps: [{ id: 'side_safari_elephant.s1', type: 'event', event: 'safari:hose', objective: 'קחו את הצינור, ליד הגדר בקצה הכפר' }, { id: 'side_safari_elephant.s2', type: 'event', event: 'safari:washed', objective: 'שוטפים את פיצי: להחזיק F' }], reward: { money: 500 }, done: [{ do: 'call', lines: LINES.elephantDone }] } },
  side_safari_cub: { menu: 'הגור שאיבד את דרכו', pay: 500, def: { id: 'side_safari_cub', title: 'הגור שאיבד את דרכו', giver: 'safari_vet', intro: say('cub'), steps: [{ id: 'side_safari_cub.s1', type: 'event', event: 'safari:cub-found', say: say('cubFound'), objective: 'מצאו את הגור: הולכים לאט ומקשיבים' }, { id: 'side_safari_cub.s2', type: 'event', event: 'safari:cub-home', objective: 'הביאו את הגור למרפאה. הוא הולך אחריכם' }], reward: { money: 500 }, done: [{ do: 'call', lines: LINES.cubDone }] } },
};
for (const q of Object.values(VET)) { q.def.kind = 'custom'; q.def.start = { after: ['safari:by-vet'], at: { x: 3953, z: 2630.5 } }; } // רק דרך הווטרינר — לא נדחפות לרשימת ההצעות של העיר
