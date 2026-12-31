// שמות התחנות על שלטי היעד של הרכבות (traffic/train.js), גם ל-Worker שמצייר את האטלס שלהן (world/index.js שולח אותם)
export const shortStation = (n) => n.replace(/^תחנת /, '').replace(' — ', ' · ');
export const signNames = (rail) => ((rail && rail.stations) || []).map((st) => shortStation(st.name));
