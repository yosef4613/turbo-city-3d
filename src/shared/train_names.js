// שמות התחנות על שלטי היעד של הרכבות (traffic/train.js), וגם לציור המוקדם של האטלס בטעינה (city/index.js)
export const shortStation = (n) => n.replace(/^תחנת /, '').replace(' — ', ' · ');
export const signNames = (rail) => ((rail && rail.stations) || []).map((st) => shortStation(st.name));
