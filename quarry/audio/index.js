/* ===== quarry/audio/index.js — כל השמע של טורבו סיטי 3D על AudioContext משותף אחד (סבב 1) =====
   createAudio(ctx) מחבר הכול: TCAUDIO (bus.js) → המערבל התלת־ממדי (mixer.js, בערוץ sfx), המלחין (composer.js, בערוץ music),
   ו"קול משחק" (voice.js, בערוץ voice). ההקשר נוצר במשחק בלחיצה הראשונה של השחקן — לא כאן. ===== */
import { createAudioBus } from './bus.js';
import { createSfx } from './mixer.js';
import { createComposer } from './composer.js';
import { gameVoice, VOICE_PRESETS } from './voice.js';
export { createAudioBus, CH, DEF } from './bus.js';
export { createSfx } from './mixer.js';
export { createComposer } from './composer.js';
export { gameVoice, VOICE_PRESETS, syllabify } from './voice.js';
export { SFXLIB, ONE, LOOP, engineParams, mtof } from './sfxlib.js';
export { makeSong, JINGLE, STATIONS } from './songs.js';

export function createAudio(ctx, opt) {
  opt = opt || {};
  const bus = createAudioBus(ctx, opt);
  const sfx = createSfx(ctx, { dest: bus.bus.sfx, hrtf: opt.hrtf });
  const music = createComposer(ctx, { dest: bus.bus.music });
  const say = (text, who, o) => gameVoice(ctx, text, Object.assign({}, typeof who === 'string' ? VOICE_PRESETS[who] : who || {}, { dest: bus.bus.voice }, o || {}));
  return { ctx, bus, sfx, music, say };
}
