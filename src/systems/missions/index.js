// משימות וסיפור — המערכת המלאה (PLAN.md, סעיף 12.8).
// קורא את data/story/*.json לפי data/story/SCHEMA.md ואת data/activities/*.json (מירוצים, קפיצות, דפי יומן, ההצמדה של
// הנקודות המשוערות). המנוע — engine.js; סוגי השלבים — steps.js; משימות הצד — side.js; הדיבור — comms.js; הסימונים — markers3d.js;
// "הצוות מדבר" (ריבי, שמואל, שוקי, חני, אסתי ומלכי בין המשימות) — crew_chatter.js עם data/story/crew_chatter.json.
// מקשים: G — התחלת משימה ליד נקודת ההתחלה / מענה לשיחה / "נסה שוב" / דילוג על המתנה · F — פעולה במשימה, דילוג על שורה (E — כניסה/יציאה מרכב, כמו במשחק הקודם).
// (G עוד לא במפת המקשים של הליבה — מאזינים לו כאן, וגם לפעולה הווירטואלית 'mission' של __TC3D.input.)
// תפאורה קבועה של פרק: קובץ actions/ch<N>*.js מייצא WORLD = { init(ctx), tick(dt), dispose() } (הכול רשות) — tick כל חצי שנייה, גם בלי משימה.
// הבנייה — עם createSpot של actions/world_spot.js: מתחת ל-400 מ', בחלקים בזמן פנוי, עם ההתנגשות; מעל 600 מ' הכול משתחרר.
import { loadStory } from './story.js';
import { createEngine } from './engine.js';
import { setTaxiInput } from './jobs/taxi.js';
import { createMarkers3d } from './markers3d.js';
import { frameJobs } from './jobs/fx.js'; // הציור של הגרר והאמבולנס (אחרי vehicles, לפני הציור)
import { createBuyHint } from './buy_hint.js';

// האירועים ש"הצוות מדבר" מגיב להם (engine.crewEvent)
const CREW_EVS = ['job:completed', 'mission:completed', 'mission:failed', 'activity:stunt', 'vehicle:landed', 'vehicle:collision', 'vehicle:destroyed',
  'garage:upgraded', 'garage:vehicle', 'money:changed', 'clock:phase', 'weather:changed', 'settings:changed', 'police:escaped'];

let CH = {};
try { CH = import.meta.glob('./actions/ch[0-9]*.js', { eager: true }); } catch { CH = {}; } // Node: אין glob

// קובץ שנכשל נכבה לבד (אזהרה אחת), והשאר ממשיכים
function createChapterWorld(ctx) {
  let list = Object.entries(CH).filter(([, m]) => m.WORLD).map(([file, m]) => ({ file, w: m.WORLD }));
  let acc = 0;
  const drop = (x) => { try { if (x.w.dispose) x.w.dispose(); } catch { /* כבר דווח */ } };
  const run = (fn, arg) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const x = list[i];
      if (!x.w[fn]) continue;
      try { x.w[fn](arg); } catch (err) { list.splice(i, 1); ctx.warn('תפאורת הפרק נכבתה: ' + x.file, err && err.message); drop(x); }
    }
  };
  run('init', ctx);
  return {
    update(dt) { if (!list.length || (acc += dt) < 0.5) return; const step = acc; acc = 0; run('tick', step); },
    dispose() { for (const x of list) drop(x); list = []; },
  };
}

export default function create() {
  let ctx = null;
  let chWorld = null; // WORLD של קובצי הפרקים
  let eng = null;
  let marks = null;
  let gKey = false;
  let keyTarget = null;
  let addedTo = null;
  let frameT = 0;
  let pendingLoad = null;
  let markMax = 0; // הפריים הכבד ביותר של הסימונים (מ"ש) — לבדיקות ביצועים
  let visRamps = 0; // כמה רמפות מסומנות בפריים האחרון (לבדיקות)
  let hint = null; // "רמזים בכל מקום" — רמז לקנייה אחרי איסוף/משימה (buy_hint.js)

  const onKey = (e) => {
    if (e.code !== 'KeyG' || e.repeat) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    gKey = true;
  };
  const addToScene = () => {
    const r = ctx.api('render');
    if (marks && r.add) { r.add(marks.root); addedTo = r; }
  };

  const sys = {
    id: 'missions',
    needs: ['player', 'economy'],
    async init(c) {
      ctx = c;
      const story = await loadStory(ctx.data);
      if (!story.defs.length) throw new Error('אין משימות ב-data/story');
      const acts = {
        races: await ctx.data.json('activities/races.json'),
        stunts: await ctx.data.json('activities/stunts.json'),
        journal: await ctx.data.json('activities/journal.json'),
        places: await ctx.data.json('activities/places.json'),
        delivery: await ctx.data.json('jobs/delivery.json').catch(() => null), // עבודת המשלוחים (jobs/delivery.js)
        gigs: await ctx.data.json('jobs/gigs.json').catch(() => null), // משימות צד על המשלוחים והמונית (jobs/gigs.js)
        npcLooks: await ctx.data.json('story/npc_looks.json').catch(() => null),
        // "הצוות מדבר" (crew_chatter.js) — השורות, ואיזו שורה הוקלטה (מפתח → חבילה)
        crew: await ctx.data.json('story/crew_chatter.json').catch(() => null),
        voiceIndex: await ctx.data.json('voices/index.json').catch(() => null),
      };
      eng = createEngine(ctx, story, acts);
      setTaxiInput(ctx.input); // הצופר — לנוסעים שמבקשים שקט (jobs/taxi.js)
      sys.api = eng.api;
      for (const k of Object.keys(api)) delete api[k];
      Object.assign(api, eng.api);
      const evs = ['audio:voice-start', 'audio:voice-end', 'vehicle:collision', 'vehicle:airborne', 'vehicle:landed', 'vehicle:despawned', 'vehicle:destroyed', 'police:wanted', 'police:escaped', 'police:busted', 'player:enter-vehicle', 'player:exit-vehicle'];
      for (const type of evs) ctx.on(type, (e) => eng.onEvent(type, e || {}));
      ctx.on('ui:choice', (e) => eng.choice(e));
      hint = createBuyHint(ctx, ctx.params.has('hintgap') ? { gap: Number(ctx.params.get('hintgap')) || 0, same: 0 } : {});
      for (const type of ['activity:collected', 'mission:completed', 'job:completed']) ctx.on(type, (e) => hint.on(type, e || {}));
      for (const type of CREW_EVS) ctx.on(type, (e) => eng.crewEvent(type, e || {}));
      ctx.on('core:system-fallback', (e) => { if (e.id === 'render') addToScene(); });
      if (!ctx.test || ctx.params.has('keys')) { keyTarget = window; window.addEventListener('keydown', onKey); }
      marks = createMarkers3d((x, z) => {
        const r = ctx.api('city').heightOnRoad(x, z);
        return r != null ? r : ctx.api('world').heightAt(x, z) || 0;
      });
      addToScene();
      // r3-perf3: בעלייה הרגילה — החימום של render (אחרי כל המערכות) מכסה גם את הסמנים המוסתרים, מול האורות, הערפל
      // ומאגר היעד האמיתיים. חימום משלנו — רק כשהמערכת עולה אחרי החימום של הליבה (החלפה/גיבוי), ומול הסצנה עצמה
      // (בלי היעד — עם 0 אורות ובלי ערפל: 6 תוכניות כפולות שאף פעם לא מצוירות)
      if (ctx.engine && ctx.engine.ready) { const r = ctx.api('render'); try { marks.prewarm(r.renderer && r.renderer(), r.camera && r.camera(), r.scene && r.scene()); } catch { /* בלי חימום */ } }
      if (pendingLoad) { eng.load(pendingLoad); pendingLoad = null; }
      chWorld = createChapterWorld(ctx);
    },
    update(dt) {
      if (!eng) return;
      const g = gKey || ctx.input.pressed('mission');
      gKey = false;
      eng.update(dt, g);
      if (hint) hint.update(dt);
      if (chWorld) chWorld.update(dt);
    },
    frame(alpha, real) {
      if (!eng || !marks) return;
      frameT += Math.min(real || 0.016, 0.1);
      const cam = ctx.api('render').camera();
      const cp = cam && cam.position ? cam.position : (ctx.api('player').position() || { x: 0, y: 0, z: 0 });
      const t0 = performance.now();
      { const vis = eng.visuals(); visRamps = vis.ramps.length; marks.update(vis, cp, frameT, !!ctx.api('render').isNight()); }
      const ms = performance.now() - t0;
      if (ms > markMax) markMax = ms;
      frameJobs(real);
    },
    save: () => (eng ? eng.save() : pendingLoad || {}),
    load(s) {
      if (!s) return;
      if (eng) eng.load(s);
      else pendingLoad = s;
    },
    snapshot: () => (eng ? { ...eng.snapshot(), hints: hint ? hint.snapshot() : null, sparks: marks ? marks.sparks() : 0, markers: marks ? marks.count() : 0, ramps: visRamps, markMaxMs: Math.round(markMax * 10) / 10 } : { ready: false }),
    dispose() {
      if (keyTarget) keyTarget.removeEventListener('keydown', onKey);
      if (chWorld) chWorld.dispose();
      if (marks) {
        if (addedTo) addedTo.remove(marks.root);
        marks.dispose();
      }
    },
    api: null,
  };
  // ה-api זמין מהרגע הראשון (בדיקת החוזה), והפונקציות האמיתיות נכנסות בסוף init
  const api = {};
  for (const n of ['list', 'available', 'active', 'start', 'advance', 'complete', 'fail', 'abort', 'trigger', 'register', 'isDone', 'progress', 'flag', 'setFlag', 'jobs', 'startJob', 'brief']) {
    api[n] = () => (n === 'list' || n === 'available' || n === 'jobs' ? [] : n === 'progress' ? { chapter: 0, done: [], flags: {} } : n === 'active' || n === 'brief' ? null : false);
  }
  sys.api = api;
  return sys;
}

// לבדיקות ב-Node: הקוד הטהור
export { loadStory };
