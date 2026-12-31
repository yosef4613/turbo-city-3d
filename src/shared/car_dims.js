// גבהים ומקומות ידועים של תא המטען לפי הדגם (מטרים; z — מהמרכז אחורה): bed — ארגז פתוח, cargo — תא מטען / מושב אחורי שנראה
// מבעד לחלונות, floor — רכב גדול. משותף לחבילות של המשלוחים והמשימות (missions/jobs/delivery.js) ולתיק של יוסף (player/bag.js)
export const CAR_DIMS = {
  pickup: { bed: 1.2 }, pickup_old: { bed: 1.2 }, oldpickup: { bed: 0.8 },
  hatch: { cargo: 0.62, z: 1.45 }, sedan: { cargo: 0.6, z: 0.75 }, taxi: { cargo: 0.6, z: 0.75 }, police: { cargo: 0.6, z: 0.75 },
  jeep: { cargo: 0.85, z: 1.6 }, suv: { cargo: 0.8, z: 1.75 }, minivan: { cargo: 0.68, z: 1.65 }, luxury: { cargo: 0.62, z: 0.8 }, ev: { cargo: 0.6, z: 0.85 },
  truck: { floor: 1.1 }, tow: { floor: 1.1 }, ambulance: { floor: 0.95 }, bus: { floor: 0.6 }, firetruck: { floor: 1.2 },
};
