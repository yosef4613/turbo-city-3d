#!/usr/bin/env python3
# בדיקת הקלטות דיבור: אורך, שקטים, קטיעה בסוף, ותמלול חוזר ב-Gemini מול הטקסט.
#   python3 tools/voices_check.py <תיקיית wav> <lines.json> [--no-asr] [--raw <תיקיית wav גולמיים>]
#   lines.json: [{"key":..,"text":..}, ...] או הקובץ QUEUE.json (אז נבדקות רק השורות שיש להן wav). פלט: JSON {key: {ok, reasons, ...}}
import sys, os, re, json, time, base64, argparse, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemini_tts

SR = 24000; FR = 480                                  # מסגרת של 20 מ"ש
ASR_MODEL = os.environ.get('GEMINI_ASR_MODEL', 'gemini-3.8-flash')
CPS_MIN, CPS_MAX = 5.0, 20.0                          # תווים בשנייה; דמויות איטיות (מנשה, נחום) מוקלטות ב-6–8
MAX_GAP, MAX_EDGE, MAX_WER = 1.2, 1.0, 0.12

class Quota(Exception):
    pass

def load(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).copy()

def frames_db(a):
    f = a[:len(a) // FR * FR].reshape(-1, FR)
    return 10 * np.log10((f.astype(np.float64) ** 2).mean(1) + 1e-12)

def levels(a):
    """(עוצמת הדיבור הפעיל ב-dBFS, מסכת המסגרות שיש בהן קול)"""
    db = frames_db(a)
    act = db[db > db.max() - 30]
    speech = 10 * np.log10(np.mean(10 ** (act / 10)))
    return speech, db > max(speech - 40, -55)

def cut_tail(a):
    """הקול נקטע ממש: ב-20 מ"ש האחרונים הוא עדיין בעוצמה של דיבור, או שלא ירד לעומת 60 המ"ש שלפניהם.
    המודל החדש לא מוסיף שקט אחרי המילה האחרונה, אבל הקול כן דועך עד הסוף, וזו לא קטיעה."""
    speech, _ = levels(a); db = lambda x: 10 * np.log10((x.astype(np.float64) ** 2).mean() + 1e-12)
    t20, before = db(a[-FR:]), db(a[-4 * FR:-FR])
    return t20 > max(speech - 16, -50) or (t20 > max(speech - 28, -50) and t20 > before - 4)

def tight(a):
    """פחות מ-80 מ"ש של שקט אחרי הקול: אז בודקים גם שהמילה האחרונה נשמעה שלמה"""
    speech, _ = levels(a)
    return 10 * np.log10((a[-int(.08 * SR):].astype(np.float64) ** 2).mean() + 1e-12) > speech - 25

def check_signal(a, text):
    reasons = []
    if len(a) < SR * (.5 if len(words(text)) > 1 else .3): return ['הקלטה קצרה מדי'], {}
    speech, voiced = levels(a)
    v = np.where(voiced)[0]
    if speech < -45 or not len(v): return ['אין דיבור'], {}
    first, last = v[0], v[-1]
    dur = (last - first + 1) * FR / SR
    # הקצב נמדד על הדיבור עצמו: הפסקה טבעית בין משפטים לא נספרת, וספרה נשמעת כמילה שלמה. במילה בודדת ("לא.") הטווח רחב יותר
    said = len(re.sub(r'\d', 'ארבע', text)); brk = len(re.findall(r'[.!?…,:—]+(?=\s)', text))
    cps = said / max(.2, dur - .4 * brk); lo, hi = (2.2, 24) if said <= 16 else (CPS_MIN - 1, CPS_MAX)
    gap = max([0] + [int(d) - 1 for d in np.diff(v)]) * FR / SR
    lead, trail = first * FR / SR, max(0.0, (len(a) - (last + 1) * FR) / SR)
    if not lo <= cps <= hi: reasons.append('קצב %.1f תווים בשנייה (מותר %g–%g)' % (cps, lo, hi))
    if gap > MAX_GAP: reasons.append('שקט של %.2f שנ׳ באמצע' % gap)
    if lead > MAX_EDGE: reasons.append('שקט של %.2f שנ׳ בהתחלה' % lead)
    if trail > MAX_EDGE: reasons.append('שקט של %.2f שנ׳ בסוף' % trail)
    tail = a[-int(.08 * SR):].astype(np.float64)
    t80 = 10 * np.log10((tail ** 2).mean() + 1e-12)
    t20 = 10 * np.log10((tail[-FR:] ** 2).mean() + 1e-12)
    if not (t80 < speech - 15 and t20 < max(speech - 28, -45)): reasons.append('קטיעה בסוף (80 מ"ש אחרונים %.0f dB, דיבור %.0f dB)' % (t80, speech))
    return reasons, {'dur': round(len(a) / SR, 2), 'cps': round(cps, 1), 'gap': round(gap, 2), 'lead': round(lead, 2), 'trail': round(trail, 2), 'tail_db': round(float(t80 - speech), 1)}

# ---------- תמלול והשוואה ----------
def transcribe(path, mime='audio/wav', think=None, digits=False):
    body = {'contents': [{'parts': [
        {'text': 'תמלל מילה במילה את ההקלטה בעברית, בדיוק כפי שנשמעת, בלי לתקן ובלי להשלים. מספרים כתוב %s. החזר רק את התמלול.' % ('בספרות' if digits else 'במילים')},
        {'inline_data': {'mime_type': mime, 'data': base64.b64encode(open(path, 'rb').read()).decode()}}]}],
        'generationConfig': {'temperature': 0, **({'thinkingConfig': {'thinkingLevel': think}} if think else {})}}
    for k in range(4):
        c, j = gemini_tts.req('POST', '/models/%s:generateContent' % ASR_MODEL, body)
        if c == 200:
            parts = ((j.get('candidates') or [{}])[0].get('content') or {}).get('parts') or []
            return ' '.join(p.get('text', '') for p in parts if not p.get('thought')).strip()
        if c == 402: raise Quota('402: נגמר הקרדיט בחשבון Gemini')
        if c == 429 and 'PerDay' in json.dumps(j): raise Quota('מכסת התמלול היומית נגמרה')
        if c in (429, 500, 503) and k < 3: time.sleep(20 * (k + 1)); continue
        if c == 429: raise Quota('429 בתמלול')
        raise RuntimeError('תמלול נכשל: %d %s' % (c, json.dumps(j, ensure_ascii=False)[:200]))

def words(s):
    s = re.sub(r'[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]', '', s)
    s = re.sub(r"[\"'׳״`]", '', s)
    return re.findall(r'[א-ת0-9a-zA-Z]+', s)

def fold(w):
    """צליל ולא כתיב: אותיות שנשמעות אותו דבר, כתיב מלא/חסר, אותיות סופיות"""
    w = w.translate(str.maketrans('ךםןףץטקחעסו', 'כמנפצתככאשו'))
    w = re.sub(r'ה$', 'א', w)
    return w[:1] + re.sub(r'[וי]', '', w[1:])

def wer(ref, hyp):
    r = [fold(w) for w in words(ref)]; h = [fold(w) for w in words(hyp)]
    # מרחק עריכה במילים; חיבור/פיצול מילים (אותן אותיות) אינו טעות
    d = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1): d[i][0] = i
    for j in range(len(h) + 1): d[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            best = min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (r[i-1] != h[j-1]))
            if i > 1 and r[i-2] + r[i-1] == h[j-1]: best = min(best, d[i-2][j-1])
            if j > 1 and r[i-1] == h[j-2] + h[j-1]: best = min(best, d[i-1][j-2])
            d[i][j] = best
    return d[-1][-1] / max(1, len(r))

def check_file(path, text, asr=True, raw=None):
    """raw — ה-wav כמו שחזר מה-TTS (לפני חיתוך), כדי שקטיעה לא תוסתר"""
    reasons, info = check_signal(load(path), text); near = False
    if raw:
        ra = load(raw); near = tight(ra)
        if cut_tail(ra): reasons.append('קטיעה בסוף [בגולמי]')
    if asr and not reasons:                            # לא מתמללים מה שכבר נפסל
        mime = 'audio/ogg' if path.endswith('.ogg') else 'audio/wav'
        for think in ('low', None):                    # קודם תמלול זול; רק מה שנפל נבדק שוב בתמלול המלא
            hyp = transcribe(path, mime, think, bool(re.search(r'\d', text))); bad = []
            e = wer(text, hyp); info.update(heard=hyp, wer=round(e, 3))
            if e > MAX_WER: bad.append('פער %.0f%% במילים, נשמע: %s' % (e * 100, hyp))
            r, h = words(text), words(hyp)
            if near and r and h and fold(r[-1]) != fold(h[-1]) and not fold(''.join(h)).endswith(fold(r[-1])[1:]): bad.append('המילה האחרונה לא נשמעה שלמה: "%s" ולא "%s"' % (h[-1], r[-1]))
            if not bad: break
        reasons += bad
    return dict(ok=not reasons, reasons=reasons, **info)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('wavdir'); ap.add_argument('lines'); ap.add_argument('--no-asr', action='store_true'); ap.add_argument('--raw')
    A = ap.parse_args()
    L = json.load(open(A.lines, encoding='utf-8')); L = L.get('queue', L) if isinstance(L, dict) else L
    out = {}
    for q in L:
        p = os.path.join(A.wavdir, q['key'] + '.wav')
        if not os.path.exists(p): continue
        raw = os.path.join(A.raw, q['key'] + '.wav') if A.raw else None
        out[q['key']] = check_file(p, q['text'], not A.no_asr, raw)
    print(json.dumps(out, ensure_ascii=False, indent=1))
