// שמות התחנות על שלטי היעד של הרכבות (traffic/train.js), וגם לציור המוקדם של האטלס בטעינה (city/index.js)
export const shortStation = (n) => n.replace(/^תחנת /, '').replace(' — ', ' · ');
/** לפי הסדר שבו הרכבות מכירות את התחנות — לאורך המסילה (train.js · stations): מספר השלט הוא מספר התחנה */
export const signNames = (rail) => ((rail && rail.stations) || []).slice().sort((a, b) => a.s - b.s).map((st) => shortStation(st.name));
