# מצב ההקלטות

**הוקלטו: 6 מתוך 756** (עודכן 2026-12-01 08:18 UTC).

**נעצר:** 2026-12-01 08:18 UTC, בשורה `m01.07` — 429 {"error": {"message": "Rate limit exceeded for model gemini-3.8-flash-tts (limit: 3 requests per minute on Free Tier). Please retry later or upgrade your tier at https://ai.dev/rate-limit.", "code

- **הבא בתור:** `m01.07` (zeev, עדיפות 1)
- **הסדר:** לפי prio ואחר כך לפי הסדר ב-QUEUE.json; status ‏todo / done / skip.
- **הפורמט:** Gemini TTS ‏(tools/gemini_tts.py) ← Ogg Opus מונו 24kbps ← base64 בקידוד NV64 (tools/nv_encode.py).
- **הקבצים:** `data/voices/pack_NNN.js` (מודול ES, ‏`export default {key: "^…"}`, כל קובץ ≤ 1.25 מ"ב), `data/voices/index.json` (key ← שם החבילה), `data/voices/decode.js` (‏`decodeVoice(s)` ← ArrayBuffer ל-decodeAudioData).
- **הסינון:** כל חבילה עוברת `python3 tools/nf_score.py <pack> --kb 160` עם ציון ≤ 20.

| חבילה | שורות | גודל (ב׳) | ציון סינון (מקס׳) |
|---|---|---|---|
| pack_001.js | 6 | 147,734 | 4.7 |

**דולגו (לקוח בלשון נקבה — לניסוח מחדש, status=skip):** `side.delivery.06.done.1`

**הבדיקה (אחרי האצווה הראשונה):** כל 6 ההקלטות פוענחו חזרה מ-pack_001.js דרך decode.js (ב-node) — זהות בייט-בבייט לקובצי ה-Opus.

**להמשך:** המגבלה של Free Tier היא 3 בקשות לדקה — להמשיך מ-`m01.07` עם מרווח של 21 שנ׳ לפחות בין בקשות (`GEMINI_GAP=21`), כ-4.5 שעות ל-749 השורות שנותרו (או מכסה בתשלום).
