# מצב ההקלטות

**הוקלטו: 555 מתוך 798** (עודכן 2026-12-03 15:17 UTC).

- **הבא בתור:** `radio.flash.breakin.01` (mordechai, עדיפות 1)
- **הסדר:** לפי prio ואחר כך לפי הסדר ב-QUEUE.json; status ‏todo / done / skip. מוקלט בקבוצות של עד 6 שורות של אותה דמות בבקשה אחת, נחתך לפי ההפסקות.
- **הפורמט:** Gemini TTS ‏(tools/gemini_tts.py) ← Ogg Opus מונו 24kbps ← base64 בקידוד NV64 (tools/nv_encode.py).
- **הקבצים:** `data/voices/pack_NNN.js` (מודול ES, ‏`export default {key: "^…"}`, כל קובץ ≤ 1.25 מ"ב), `data/voices/index.json` (key ← שם החבילה), `data/voices/decode.js` (‏`decodeVoice(s)` ← ArrayBuffer ל-decodeAudioData).
- **הסינון:** כל חבילה עוברת `python3 tools/nf_score.py <pack> --kb 160` עם ציון ≤ 20.

| חבילה | שורות | גודל (ב׳) | ציון סינון (מקס׳) |
|---|---|---|---|
| pack_001.js | 45 | 1,150,725 | 4.9 |
| pack_002.js | 8 | 1,159,385 | 8.5 |
| pack_003.js | 6 | 1,239,965 | 7.1 |
| pack_004.js | 4 | 974,875 | 6.8 |
| pack_005.js | 3 | 1,054,818 | 6.6 |
| pack_006.js | 2 | 744,039 | 5.4 |
| pack_007.js | 3 | 1,199,530 | 4.1 |
| pack_008.js | 3 | 1,066,320 | 7.2 |
| pack_009.js | 27 | 1,245,238 | 2.6 |
| pack_010.js | 37 | 1,242,494 | 5.8 |
| pack_011.js | 39 | 1,237,569 | 5.2 |
| pack_012.js | 44 | 1,229,182 | 7.2 |
| pack_013.js | 45 | 1,243,126 | 3.9 |
| pack_014.js | 46 | 1,239,699 | 5.8 |
| pack_015.js | 42 | 1,248,923 | 3.8 |
| pack_016.js | 41 | 1,226,798 | 7.2 |
| pack_017.js | 52 | 1,249,902 | 7.7 |
| pack_018.js | 44 | 1,239,416 | 3.2 |
| pack_019.js | 48 | 1,245,908 | 5.1 |
| pack_020.js | 35 | 1,228,361 | 5.2 |
| pack_021.js | 9 | 533,972 | 4.5 |
