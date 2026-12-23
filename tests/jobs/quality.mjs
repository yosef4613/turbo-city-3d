// האיכות בבדיקה נקבעת בהגדרה (T.settings), לא בכתובת: הפרמטר ‎?quality=‎ לא קיים בקוד. נכשל אם render לא באמת עבר לרמה הזאת.
export async function setQuality(page, q) {
  const got = await page.evaluate(async (v) => {
    const T = window.__TC3D; T.settings.set('quality', v); T.step(5);
    for (let i = 0; i < 6; i++) { T.render(); await new Promise((r) => setTimeout(r, 100)); }
    return T.api('render').quality();
  }, q);
  if (got !== q) throw new Error(`האיכות היא ${got} ולא ${q}`);
  return got;
}
