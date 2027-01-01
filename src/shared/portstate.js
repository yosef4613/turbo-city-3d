// מצב הנמל המשותף בין התנועה (transit.js — אוניית המכולות) לעיר (landmarks.js — העגורנים).
// transit כותב בכל צעד; העגורנים קוראים בכל פריים: כשהאונייה עוגנת הם פורקים ממנה מכולות, וכשאין — הם עומדים.
// docked — האונייה ברציף; dockT — שניות מאז העגינה; lifts — כמה מכולות הורדו (לבדיקות).
// cranes — לכל עגורן (landmarks): נקודת ההנחה על הרציף {x, z, y}, pending (מכולה מחכה למשאית), u (שלב המחזור), ci (צבע);
// trucks — true כש-transit מפעיל משאיות שאוספות את המכולות מהרציף; picked — כמה מכולות נאספו.
// ferry — הסיפון החי של המעבורת לאי (port/ferry.js, shared/ferry.js) או null; onFerry — השחקן על הסיפון.
// airport — { layout, planes() } של השדה (traffic/airport/index.js); airCargo — אזור התובלה (airport/cargo/sim.js, נוצר ב-port/index.js).
// ship — אוניית המכולות שברציף או null: { sh, kind, slots, docked, dockT, dwell } (port/fleet.js); fleet — כל האוניות (אובייקטי sh).
export const PORT = { docked: false, dockT: 0, lifts: 0, craneMoves: 0, cranes: [], trucks: false, picked: 0, ship: null, fleet: null, ferry: null, onFerry: false, airport: null, airCargo: null, watch: null };
// מגרש היבוא (r9-import): slots — כל המקומות (importlot.js SLOTS, ועוד on — עומד בו רכב, item — הפריט ברשת התפאורה, box — קיר זמני),
// movers — דגם ← הפריט שנוסע, set — רשת התפאורה (city/pull.js). city/importyard.js בונה, port/imports.js מפעיל.
export const YARD = { slots: [], movers: new Map(), set: null, live: null };
