# מצב ההקלטות

**הוקלטו: 67 מתוך 756** (עודכן 2026-12-01 10:41 UTC).

- **הבא בתור:** `m05.07` (rivi, עדיפות 1)
- **הסדר:** לפי prio ואחר כך לפי הסדר ב-QUEUE.json; status ‏todo / done / skip.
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
| pack_009.js | 21 | 1,090,662 | 2.6 |
