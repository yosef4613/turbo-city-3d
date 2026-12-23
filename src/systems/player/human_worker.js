// ההכנה החד־פעמית של הדמויות מחוץ לחוט הראשי: טקסטורת הבד, בסיס הפנים בכל רמות הפירוט, ומסכות הצבע.
import { clothPixels } from './cloth_data.js';
import { baseOf, masksOf, dump } from './head_base.js';

self.onmessage = (e) => {
  try {
    const { grids, masks } = e.data;
    // קודם הפנים (יוסף מחכה להם), ואז הבד
    for (const [na, ne, slit] of grids) baseOf(na, ne, slit);
    for (const s of masks) masksOf(s);
    self.postMessage({ head: dump() });
    const cloth = clothPixels();
    self.postMessage({ cloth }, [cloth.buffer]);
  } catch (err) { self.postMessage({ error: String((err && err.message) || err) }); }
};
