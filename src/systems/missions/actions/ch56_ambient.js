// התפאורה של פרקים 5–6 בעיר, בין השלבים: סערה (m21–m24) ופסטיבל (m26 ואילך). נבנית רק ליד השחקן, ונמחקת כשמתרחקים.
// info: { active: {id, index} | null, done(id), flag(name) }
import { addFx, removeFx } from '../jobs/fx.js';
import { festStep, festDrop } from './ch56_festival_set.js';

export function ambient(E, dt, info) { festivalAmbient(E, dt, info); }
export function ambientReset() { festivalReset(); }

// ---------- הפסטיבל: הכיכר והרחובות סביבה, מ-m26 ועד שעה אחרי הסיום. הקהל — בערב הפתיחה (m29) ועוד קצת אחריו ----------
const FS = { E: null, endAt: null, openAt: null };
function festivalAmbient(E, dt, info) {
  FS.E = E;
  const a = info.active, id = a ? a.id : '', t = E.clock();
  if (id === 'm30') FS.endAt = t + 3600;
  if (id === 'm29') FS.openAt = t + 240;
  const story = id.length === 3 && id >= 'm26' && id <= 'm30';
  const on = story || (!info.done('m30') ? info.done('m25') : FS.endAt != null && t < FS.endAt);
  const crowd = id === 'm29' || (!a && FS.openAt != null && t < FS.openAt);
  festStep(E, dt, on, crowd, addFx, removeFx, !!a && id !== 'm29');
}
function festivalReset() { if (FS.E) festDrop(FS.E, removeFx); FS.endAt = FS.openAt = null; }
