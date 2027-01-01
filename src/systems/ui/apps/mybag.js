// "המזוודה שלי" — לשונית באפליקציית הטיסות: איפה המזוודה עכשיו, לפי האירוע 'airport:bagtag' { tag, stage, he, flight?, city? }.
// בדרך למטוס השלבים באים מהסימולציה של השדה (traffic/airport/ground/bags.js), ובחזרה מהטיול (terminal/trip.js).
const STEPS = [
  ['נמסרה בדלפק', ['wall']], ['אולם המיון', ['in', 'xray', 'up', 'sort', 'chute', 'roll', 'lift']], ['בעגלה', ['cart']], ['ברכבת השירות', ['ride']],
  ['ליד המטוס', ['stand', 'ramp']], ['בבטן המטוס', ['hold', 'fly']], ['חזרה, בדרך לסרט', ['back']], ['על הסרט', ['belt']], ['אצלך', ['home']],
];
const at = (stage) => STEPS.findIndex((q) => q[1].includes(stage));
export function createMyBag(K) {
  const { h, sec, empty, tok } = K; let B = null;
  return {
    /** מחזיר true אם משהו השתנה */
    event(e) {
      if (!e || !e.tag) return false;
      if (!B || B.tag !== e.tag) B = { tag: e.tag, stage: '', he: '', flight: '', city: '' };
      if (e.flight) B.flight = e.flight; if (e.city) B.city = e.city;
      if (at(e.stage) < at(B.stage)) return false;   // לא חוזרים אחורה: הסימולציה ממשיכה גם אחרי שעלינו למטוס
      B.stage = e.stage; B.he = e.he; return true;
    },
    state: () => (B ? { ...B } : null),
    view() {
      if (!B) return [empty('briefcase', 'עוד לא מסרת מזוודה. בטרמינל קונים כרטיס בדלפק של חברת תעופה, מוסרים מזוודה, וכאן רואים איפה היא')];
      const now = at(B.stage), gold = tok['tc-gold'] || '#f5b700', good = tok['tc-ok'] || '#57d27a';
      return [
        sec('איפה המזוודה שלי'),
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '12px', background: 'rgba(255,255,255,0.07)', marginBottom: '10px' } },
          h('div', {}, h('div', { dir: 'ltr', style: { fontSize: '22px', fontWeight: '800', color: gold, textAlign: 'start' }, text: B.tag }), h('div', { style: { opacity: '0.75', fontSize: '14px' }, text: B.flight ? `טיסה ${B.flight} ל${B.city}` : '' })),
          h('b', { data: { id: 'bag_now' }, style: { fontSize: '16px', textAlign: 'end' }, text: B.he })),
        ...STEPS.map(([name], i) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', padding: '6px 6px', opacity: i > now ? '0.45' : '1' } },
          h('span', { style: { width: '14px', height: '14px', borderRadius: '50%', flex: 'none', background: i < now ? good : i === now ? gold : 'transparent', border: `2px solid ${i < now ? good : i === now ? gold : 'rgba(255,255,255,0.4)'}` } }),
          h('span', { style: { fontSize: '16px', fontWeight: i === now ? '800' : '500' }, text: name }))),
      ];
    },
  };
}
