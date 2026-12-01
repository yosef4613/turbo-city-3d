# מצב ההקלטות

**הוקלטו: 22 מתוך 756** (עודכן 2026-12-01 08:32 UTC).

**נעצר:** 2026-12-01 08:32 UTC, בשורה `m02.07` — 429 {"error": {"message": "Rate limit exceeded for model gemini-3.8-flash-tts (limit: 3 requests per minute on Free Tier). Please retry in 36s or upgrade your tier at https://ai.dev/rate-limit.", "cod

- **הבא בתור:** `m02.07` (yoni, עדיפות 1)
- **הסדר:** לפי prio ואחר כך לפי הסדר ב-QUEUE.json; status ‏todo / done / skip.
- **הפורמט:** Gemini TTS ‏(tools/gemini_tts.py) ← Ogg Opus מונו 24kbps ← base64 בקידוד NV64 (tools/nv_encode.py).
- **הקבצים:** `data/voices/pack_NNN.js` (מודול ES, ‏`export default {key: "^…"}`, כל קובץ ≤ 1.25 מ"ב), `data/voices/index.json` (key ← שם החבילה), `data/voices/decode.js` (‏`decodeVoice(s)` ← ArrayBuffer ל-decodeAudioData).
- **הסינון:** כל חבילה עוברת `python3 tools/nf_score.py <pack> --kb 160` עם ציון ≤ 20.

| חבילה | שורות | גודל (ב׳) | ציון סינון (מקס׳) |
|---|---|---|---|
| pack_001.js | 22 | 627,612 | 5.1 |
