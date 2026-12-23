// זאב נוסע עם יוסף במשימה 1. הוא מדבר כל הדרך למוסך ("בפנייה הבאה ימינה…"), אבל נשאר לעמוד ליד הטרמינל.
// כאן: יוסף נכנס לטנדר → זאב הולך לדלת הנוסע, נכנס ויושב לידו (הנוסעים של player/npc — npc.board); בסוף המשימה יוצא במוסך.
// משימה אחרת מתחילה בינתיים — מפנים את הדמות, כדי ש-missions תציב אותה במקום שלה.
const ID = 'zeev';
const EVERY_MS = 400;

export function createZeevRide(U) {
  const S = { timer: null, vid: null, walks: 0 };
  const npc = (fn, ...a) => { try { return U.api('npc', fn, ...a); } catch { return undefined; } };
  const stop = () => { clearInterval(S.timer); S.timer = null; };

  function tick() {
    const a = U.api('missions', 'active');
    if (!a || a.id !== 'm01') { stop(); return; }
    const vid = U.api('player', 'vehicle');
    const z = npc('get', ID);
    if (!vid || !z || z.talking || npc('conversing')) return;
    if (S.vid && vid !== S.vid) return;                       // רק בטנדר שנכנסו אליו
    if (npc('riding', ID)) { S.vid = vid; return; }
    const v = U.api('vehicles', 'get', vid);
    if (!v) return;
    const d = Math.hypot(v.x - z.x, v.z - z.z);
    const moving = Math.abs(v.speed || 0) > 0.8;
    // עומדים לידו — הולך ונכנס בדלת; כבר נוסעים (או שההליכה לא הצליחה) — יושב, כדי שלא יישאר מאחור
    const instant = moving || d > 25 || S.walks > 1;
    if (!instant) S.walks++;
    if (npc('board', ID, { vid, seat: 'front', priority: 2, speed: 1.8, instant })) S.vid = vid;
  }

  return {
    drive() { if (!S.timer) { S.vid = null; S.walks = 0; S.timer = setInterval(tick, EVERY_MS); } },
    done() { stop(); if (S.vid) { npc('alight', ID, { despawn: true }); S.left = true; } S.vid = null; },
    otherMission() { stop(); if (S.left || S.vid) npc('despawn', ID); S.left = false; S.vid = null; },
    dispose: stop,
  };
}
