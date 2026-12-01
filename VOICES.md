# מצב ההקלטות

**הוקלטו: 45 מתוך 756** (עודכן 2026-12-01 09:15 UTC).

**נעצר:** 2026-12-01 09:15 UTC, בשורה `m04.01` — 429 {"error": {"message": "Rate limit exceeded for model gemini-3.8-flash-tts (limit: 10 requests per day on Free Tier). Please retry in 22h44m14s or upgrade your tier at https://ai.dev/rate-limit.", 

- **הבא בתור:** `m04.01` (mordechai, עדיפות 1)
- **הסדר:** לפי prio ואחר כך לפי הסדר ב-QUEUE.json; status ‏todo / done / skip.
- **הפורמט:** Gemini TTS ‏(tools/gemini_tts.py) ← Ogg Opus מונו 24kbps ← base64 בקידוד NV64 (tools/nv_encode.py).
- **הקבצים:** `data/voices/pack_NNN.js` (מודול ES, ‏`export default {key: "^…"}`, כל קובץ ≤ 1.25 מ"ב), `data/voices/index.json` (key ← שם החבילה), `data/voices/decode.js` (‏`decodeVoice(s)` ← ArrayBuffer ל-decodeAudioData).
- **הסינון:** כל חבילה עוברת `python3 tools/nf_score.py <pack> --kb 160` עם ציון ≤ 20.

| חבילה | שורות | גודל (ב׳) | ציון סינון (מקס׳) |
|---|---|---|---|
| pack_001.js | 45 | 1,150,725 | 4.9 |
| pack_002.js | 1 | 212,188 | 3.3 |
