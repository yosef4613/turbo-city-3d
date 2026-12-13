// מצב הנמל המשותף בין התנועה (transit.js — אוניית המכולות) לעיר (landmarks.js — העגורנים).
// transit כותב בכל צעד; העגורנים קוראים בכל פריים: כשהאונייה עוגנת הם פורקים ממנה מכולות, וכשאין — הם עומדים.
// docked — האונייה ברציף; dockT — שניות מאז העגינה; lifts — כמה מכולות הורדו (לבדיקות).
// cranes — לכל עגורן (landmarks): נקודת ההנחה על הרציף {x, z, y}, pending (מכולה מחכה למשאית), u (שלב המחזור), ci (צבע);
// trucks — true כש-transit מפעיל משאיות שאוספות את המכולות מהרציף; picked — כמה מכולות נאספו.
export const PORT = { docked: false, dockT: 0, lifts: 0, craneMoves: 0, cranes: [], trucks: false, picked: 0 };
