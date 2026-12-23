// עיצוב הרכב במוסך (r5-careers): 8 סוגי חישוקים וגג בצבע אחר. מהמשחק הקודם: 027_D3 GARAGE_STYLE_FEES (חישוקים 120, גג 100)
// ו-VEHICLE_RIMS; 056 setOwnedVehicleRoof. הציור — vehicles.setStyle (גאומטריית הגלגל, ו-uRoof בצבע הרכב).
// הרכב שבבעלותך זוכר את העיצוב (נשמר לפי הדגם); רכב אחר שאתה נוהג בו — דרך saveState של הרכב.
export const RIM_FEE = 120, ROOF_FEE = 100;

export function createStyle(ctx, H) {
  const { call, fn, change, money, myCars, playerVid, chased, unlocked } = H;
  let kept = {}; // דגם → {rim, roof}
  const st = (vid) => (vid ? call('vehicles', 'style', vid) : null);
  const roofs = () => [{ id: 'none', name: 'כמו הרכב', hex: null, price: 0 }, ...H.palette().map((c) => ({ id: c.id, name: c.name, hex: c.hex, price: ROOF_FEE }))];
  function why(vid, price, same) {
    if (!unlocked()) return 'המוסך עוד סגור';
    const s = st(vid);
    if (!s) return 'כדי לעצב — שב ברכב';
    if (!s.ok) return 'הרכב הזה מגיע רק כמו שהוא';
    if (same) return 'זה כבר מותקן';
    if (chased()) return 'בזמן מרדף אי אפשר';
    return price > money() ? 'אין מספיק כסף' : null;
  }
  function keep(vid) { const m = myCars.get(vid), s = st(vid); if (m && s) kept[m] = { rim: s.rim, roof: s.roof }; }
  const rimOf = (id) => (call('vehicles', 'rims') || []).find((r) => r.id === id) || null;
  const roofOf = (id) => roofs().find((r) => r.id === id) || null;
  const curRim = (s) => s && (s.rim || s.own);
  const api = {
    styleCatalog() {
      const vid = playerVid(), s = st(vid);
      return {
        vid, ok: !!(s && s.ok), rim: curRim(s), roof: (s && s.roof) || null,
        rims: (call('vehicles', 'rims') || []).map((r) => ({ ...r, price: RIM_FEE, on: !!s && curRim(s) === r.id })),
        roofs: roofs().map((r) => ({ ...r, on: !!s && (s.roof || null) === r.hex })),
      };
    },
    // תצוגה לפני קנייה: אותו דגם על הבמה, עם החישוק / הגג החדש
    previewStyle(kind, id) {
      const vid = playerVid(), v = vid ? call('vehicles', 'get', vid) : null, s = st(vid);
      const c = kind === 'rim' ? rimOf(id) : roofOf(id);
      if (!v || !c) return null;
      const price = kind === 'rim' ? RIM_FEE : c.price;
      const next = { rim: s && s.rim, roof: s && s.roof };
      if (kind === 'rim') next.rim = id; else next.roof = c.hex;
      if (s && s.ok) {
        const r = H.preview(kind, { id, price, vid, type: v.type, color: H.colorOf(vid), far: kind === 'rim' ? 5 : 7.4 });
        if (r && r.vid) call('vehicles', 'setStyle', r.vid, next);
      }
      return { kind, id, name: c.name, color: c.hex || null, price, reason: why(vid, price, kind === 'rim' ? curRim(s) === id : s && (s.roof || null) === c.hex) };
    },
    buyStyle(kind, id) {
      const vid = playerVid(), s = st(vid), c = kind === 'rim' ? rimOf(id) : roofOf(id);
      if (!c) return false;
      const price = kind === 'rim' ? RIM_FEE : c.price;
      if (why(vid, price, kind === 'rim' ? curRim(s) === id : s && (s.roof || null) === c.hex)) return false;
      if (!call('vehicles', 'setStyle', vid, kind === 'rim' ? { rim: id } : { roof: c.hex })) return false;
      if (price) change(-price, 'garage:' + kind, 'paint');
      keep(vid);
      ctx.emit('garage:styled', { vid, kind, id });
      return true;
    },
  };
  return {
    api,
    applyTo(vid, model) { const k = kept[model]; if (k && fn('vehicles', 'setStyle')) call('vehicles', 'setStyle', vid, k); },
    save: () => ({ ...kept }),
    load(s) { kept = s && typeof s === 'object' ? { ...s } : {}; },
  };
}
