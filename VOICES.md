# מצב ההקלטות

**הוקלטו: 118 מתוך 756** (עודכן 2026-12-01 10:53 UTC).

**נעצר:** 2026-12-01 10:52 UTC, בשורה `radio.weather_storm.06` — 429 {"error": {"message": "Rate limit exceeded for model gemini-3.8-flash-tts (limit: 100 requests per day on Tier 1). Please retry in 21h7m3s or upgrade your tier at https://ai.dev/rate-limit.", "cod

- **הבא בתור:** `radio.weather_storm.06` (mordechai, עדיפות 2)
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
| pack_009.js | 27 | 1,245,238 | 2.6 |
| pack_010.js | 37 | 1,242,494 | 5.8 |
| pack_011.js | 8 | 242,808 | 3.3 |
