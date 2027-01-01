// טורבו סיטי — מפענח ההקלטות: מחרוזת NV64 מ-pack_NNN.js (tools/nv_encode.py: '^' + base64 באלפבית בלי תנועות, בלי '=')
// בבנייה (vite.config.js) המחרוזות מקודדות מחדש בקידוד בלי אותיות סמוכות (src/shared/nowords.js: '~'…); המפענח קורא את שתי הצורות.
// ← ArrayBuffer של Ogg Opus, לנגינה ב-AudioContext.decodeAudioData. המפתח ← שם החבילה: index.json.
import { isNoWords, decodeNoWords } from '../../src/shared/nowords.js';

const NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+';
const LUT = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) LUT[NV64.charCodeAt(i)] = i;

export function decodeVoice(s) {
  if (isNoWords(s)) return decodeNoWords(s).buffer;
  const start = s.charCodeAt(0) === 94 ? 1 : 0; // '^'
  const out = new Uint8Array(((s.length - start) * 3) >> 2);
  let o = 0, acc = 0, bits = 0;
  for (let i = start; i < s.length; i++) {
    const c = s.charCodeAt(i), v = c < 128 ? LUT[c] : -1;
    if (v < 0) throw new Error('decodeVoice: bad char at ' + i);
    acc = ((acc << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 255; }
  }
  return out.buffer.slice(0, o);
}

// נוחות: מחרוזת ← AudioBuffer
export function decodeVoiceAudio(ctx, s) {
  return ctx.decodeAudioData(decodeVoice(s));
}
