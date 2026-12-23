// גובה המשטח שרואים, מעל הגובה הפיזי: הכביש, המדרכה והרחבה מצוירים 10–25 ס"מ מעל הקרקע של הסימולציה (city.standLift) —
// בלי זה הנעליים של יוסף ושל דמויות הסיפור קבורות בריצוף. תיקון של הציור בלבד: הסימולציה, ההתנגשויות והמצלמה לא משתנות.
// lift(x, z, h) — כמה להרים דמות שהגובה הפיזי שלה h. מי שלא על הקרקע עצמה (קומה, גג, רציף, או כבר על המשטח המצויר) — 0.
export function createSurface(ctx) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  return {
    lift(x, z, h) {
      const C = api('city'), W = api('world');
      if (!C || !C.standLift || !W || !Number.isFinite(h)) return 0;
      let g = W.raycastGround(x, z);
      if (!Number.isFinite(g)) g = W.heightAt(x, z);
      return Math.abs(h - g) < 0.05 ? C.standLift(x, z) : 0;
    },
  };
}
