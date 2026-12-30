#!/usr/bin/env python3
# כל השרשרת: שורות todo מ-data/voices/QUEUE.json ← Gemini TTS ← חיתוך ועוצמה ← בדיקה (voices_check) ← Opus ← NV64 ← חבילה חדשה.
#   python3 tools/voices_record.py [--work /tmp/w68/wav] [--jobs 3] [--only <תחילית מפתח>] [--limit N] [--no-pack] [--first fsea,ss_fish] [--ready]
# ריצה חוזרת ממשיכה מהמקום שנעצרה (--work/state.json). שורה שלא עברה נשארת todo. מכסה נגמרה — עוצר ואורז את מה שעבר.
import sys, os, re, json, time, base64, argparse, subprocess, threading, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import scipy.io.wavfile as wavfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemini_tts, voices_check as vc

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); VD = os.path.join(ROOT, 'data/voices')
NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+'       # כמו tools/nv_encode.py ו-decode.js
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
PACK_MAX, TRIES, PEAK = 1_250_000, 3, -1.5
STOP = threading.Event()
GAP = float(os.environ.get('TTS_GAP', '6.2')); _gl = threading.Lock(); _next = [0.0]    # המכסה: 10 בקשות בדקה (Tier 1) — מרווח קבוע בין בקשות, במקום לקבל 429
def turn():
    with _gl:
        t = max(time.time(), _next[0]); _next[0] = t + GAP
    time.sleep(max(0, t - time.time()))

def nv(b): return '^' + base64.b64encode(b).decode().rstrip('=').translate(str.maketrans(B64, NV64))
def un(s):
    t = s[1:].translate(str.maketrans(NV64, B64)); return base64.b64decode(t + '=' * (-len(t) % 4))
def rd(p): return open(p, encoding='utf-8', newline='').read()
def wr(p, s): open(p, 'w', encoding='utf-8', newline='').write(s)

def lufs(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    return float(json.loads(e[e.rindex('{'):e.rindex('}') + 1])['input_i'])

def targets(Q, chars, work):
    """עוצמת היעד לכל דמות: חציון ה-LUFS של עד 12 ההקלטות האחרונות שלה"""
    index = json.loads(rd(os.path.join(VD, 'index.json'))); packs = {}; out = {}
    tmp = os.path.join(work, 'ref.ogg')
    for c in chars:
        vals = []
        for q in [q for q in Q if q['char'] == c and q['status'] == 'done' and q['key'] in index][-12:]:
            p = index[q['key']]
            if p not in packs: packs[p] = dict(re.findall(r'"([^"]+)":\s*"(\^[^"]+)"', rd(os.path.join(VD, p))))
            open(tmp, 'wb').write(un(packs[p][q['key']])); v = lufs(tmp)
            if v > -60: vals.append(v)
        out[c] = round(float(np.median(vals)), 2) if vals else -18.0
    return out

def tts(q):
    ann = {'type': 'speech_metadata'}
    if q.get('style'): ann['style'] = q['style']
    body = {'model': gemini_tts.MODEL, 'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': q['text'], 'annotations': [ann]}]}],
            'response_format': {'type': 'audio', 'mime_type': 'audio/wav'}, 'generation_config': {'speech_config': [{'voice': q['voice']}]}}
    for k in range(4):
        turn(); c, j = gemini_tts.req('POST', '/interactions', body, timeout=180)
        j = j[0] if isinstance(j, list) and j else j
        if c == 200:
            aud = [x for s in j.get('steps', []) if s.get('type') == 'model_output' for x in s.get('content', []) if x.get('type') == 'audio']
            if not aud and j.get('output_audio'): aud = [j['output_audio']]
            if aud: return base64.b64decode(aud[-1]['data'])
            raise RuntimeError('אין אודיו בתשובה')
        msg = json.dumps(j.get('error', j), ensure_ascii=False)[:300]
        if c in (401, 402, 403) or (c == 429 and re.search('PerDay|per day|daily', msg, re.I)): raise vc.Quota('%d %s' % (c, msg))
        if c in (429, 500, 503) and k < 3: print('  המתנה', c, q['key'], flush=True); time.sleep(30 * (k + 1)); continue
        if c == 429: raise vc.Quota('429 %s' % msg)
        raise RuntimeError('%d %s' % (c, msg))

def process(raw, out, target):
    """חיתוך שקט בקצוות ונרמול לעוצמת הדמות בלי חיתוך שיאים"""
    a = vc.load(raw); _, voiced = vc.levels(a); v = np.where(voiced)[0]
    if len(v):
        a = a[max(0, v[0] * vc.FR - int(.08 * vc.SR)): min(len(a), (v[-1] + 1) * vc.FR + int(.2 * vc.SR))]
    n = int(.005 * vc.SR); a[:n] *= np.linspace(0, 1, n)
    if len(v) and vc.tight(a):                          # המודל לא השאיר שקט בסוף: דעיכה קצרה ו-120 מ"ש של שקט, שלא יהיה נקישה
        m = int(.03 * vc.SR); a[-m:] *= np.linspace(1, 0, m); a = np.concatenate([a, np.zeros(int(.12 * vc.SR), a.dtype)])
    else: a[-n:] *= np.linspace(1, 0, n)
    wavfile.write(out, vc.SR, a.astype(np.float32))
    gain = target - lufs(out)
    room = PEAK - 20 * np.log10(np.abs(a).max() + 1e-9)
    af = 'volume=%.2fdB' % gain
    if gain > room + 0.5: af += ',alimiter=limit=%.3f:level=disabled:attack=3:release=50' % (10 ** (PEAK / 20))   # מגביל רך, לא חיתוך
    else: af = 'volume=%.2fdB' % min(gain, room)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw if not len(v) else out, '-af', af, '-ar', str(vc.SR), '-ac', '1', '-c:a', 'pcm_s16le', out + '.tmp.wav'], check=True)
    os.replace(out + '.tmp.wav', out)

def encode(wav, ogg):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', ogg], check=True)

def record(q, A, target, state, lock):
    k = q['key']; raw = os.path.join(A.work, 'raw', k + '.wav'); wav = os.path.join(A.work, 'wav', k + '.wav'); ogg = os.path.join(A.work, 'ogg', k + '.ogg')
    S = state.setdefault(k, {'tries': [], 'ok': False, 'secs': 0})
    if S['ok'] and S.get('text') == q['text'] and os.path.exists(ogg): return
    S['ok'] = False
    for n in range(TRIES):
        if STOP.is_set(): return
        t = time.time()
        try:
            data = tts(q); open(raw, 'wb').write(data)
            process(raw, wav, target); encode(wav, ogg)
            r = vc.check_file(wav, q['text'], True, raw)
        except vc.Quota as e:
            STOP.set(); print('מכסה:', e, flush=True); return
        except Exception as e:
            r = {'ok': False, 'reasons': ['שגיאה: %s' % str(e)[:300]]}
        S['secs'] = round(S['secs'] + time.time() - t, 2); S['tries'].append(r); S['ok'] = r['ok']; S['text'] = q['text']
        with lock: wr(os.path.join(A.work, 'state.json'), json.dumps(state, ensure_ascii=False, indent=1))
        print('%s %s ניסיון %d: %s' % (k, q['char'], n + 1, 'עבר (wer %s, %s שנ׳)' % (r.get('wer'), r.get('dur')) if r['ok'] else '; '.join(r['reasons'])), flush=True)
        if r['ok']: return

def pack(done, A):
    """done: רשימת שורות שעברו. חבילות חדשות, index.json, status=done בתור, VOICES.md"""
    num = max(int(re.search(r'\d+', os.path.basename(p)).group()) for p in glob.glob(os.path.join(VD, 'pack_*.js'))) + 1
    head = '// טורבו סיטי — הקלטות הקולות (Ogg Opus מונו), כל מחרוזת מקודדת NV64 (tools/nv_encode.py). פענוח: decode.js\nexport default {\n'
    groups, size = [[]], len(head.encode())
    for q in done:
        line = '"%s":"%s",\n' % (q['key'], nv(open(os.path.join(A.work, 'ogg', q['key'] + '.ogg'), 'rb').read()))
        if groups[-1] and size + len(line) + 3 > PACK_MAX: groups.append([]); size = len(head.encode())
        groups[-1].append((q['key'], line)); size += len(line)
    ip = os.path.join(VD, 'index.json'); index = json.loads(rd(ip)); qp = os.path.join(VD, 'QUEUE.json'); qs = rd(qp); rows = []
    for i, g in enumerate(groups):
        name = 'pack_%03d.js' % (num + i); path = os.path.join(VD, name)
        wr(path, head + ''.join(l for _, l in g).rstrip(',\n') + '\n};\n')
        sc = subprocess.run([sys.executable, os.path.join(ROOT, 'tools/nf_score.py'), path, '--kb', '160'], capture_output=True, text=True, check=True).stdout
        score = float(re.search(r'מקסימום ([\d.]+)', sc).group(1))
        if score > 20: os.remove(path); sys.exit('ציון סינון %s ב-%s — לא נארז' % (score, name))
        rows.append('| %s | %d | %s | %s |' % (name, len(g), format(os.path.getsize(path), ','), score))
        for k, _ in g:
            index[k] = name
            qs, n = re.subn(r'(?m)^(\s*\{"key": %s,.*?)"status": "todo"' % re.escape(json.dumps(k)), r'\1"status": "done"', qs); assert n == 1, k
    old = rd(ip); new = json.dumps(index, ensure_ascii=False, indent=0)
    wr(ip, new + ('\n' if old.endswith('\n') else ''))
    wr(qp, qs)
    Q = json.loads(qs)['queue']; both = Q + json.loads(rd(os.path.join(VD, 'QUEUE_shows.json')))['queue']          # המספר ב-VOICES.md כולל את תוכניות הרדיו
    nd = sum(q['status'] == 'done' for q in both); nt = sum(q['status'] == 'todo' for q in both)
    mp = os.path.join(ROOT, 'VOICES.md'); md = rd(mp)
    md = re.sub(r'\*\*הוקלטו: [^\n]*', '**הוקלטו: %s מתוך %s** (עודכן %s — %d שורות ב-%s, דרך tools/voices_record.py; %s).' % (
        format(nd, ','), format(nd + nt, ','), time.strftime('%Y-%m-%d'), len(done), ', '.join('pack_%03d' % (num + i) for i in range(len(groups))),
        'אין שורות todo' if not nt else 'נותרו %d שורות todo' % nt), md, count=1)
    md = re.sub(r'- \*\*הבא בתור:\*\*[^\n]*', '- **הבא בתור:** ' + (next((q['key'] for q in Q if q['status'] == 'todo'), '— (אין)')), md, count=1)
    last = list(re.finditer(r'(?m)^\| pack_\d+\.js \|.*$', md))[-1].end()
    wr(mp, md[:last] + '\n' + '\n'.join(rows) + md[last:])
    print('\n'.join(rows))

def rank(k, first):
    """--first a,b,c: שורות שהמפתח שלהן מתחיל ב-a קודם, אחריהן b…; השאר בסוף"""
    return next((i for i, p in enumerate(first) if re.match(p, k)), len(first))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--first', type=lambda t: [x for x in t.split(',') if x], default=[]); ap.add_argument('--ready', action='store_true'); ap.add_argument('--work', default='/tmp/w68/wav'); ap.add_argument('--jobs', type=int, default=3); ap.add_argument('--only', default=''); ap.add_argument('--limit', type=int, default=0); ap.add_argument('--no-pack', action='store_true')
    A = ap.parse_args()
    for d in ('raw', 'wav', 'ogg'): os.makedirs(os.path.join(A.work, d), exist_ok=True)
    Q = json.loads(rd(os.path.join(VD, 'QUEUE.json')))['queue']
    todo = sorted([q for q in Q if q['status'] == 'todo' and q['key'].startswith(A.only)], key=lambda q: (rank(q['key'], A.first), q.get('prio', 9)))
    if A.ready:                                                                                      # רק לארוז את מה שכבר הוקלט ועבר (באמצע ריצה ארוכה)
        st = json.loads(rd(os.path.join(A.work, 'state.json'))); todo = [q for q in todo if st.get(q['key'], {}).get('ok') and st[q['key']].get('text') == q['text']]
    if A.limit: todo = todo[:A.limit]
    if not todo: print('אין שורות todo'); return
    tg = targets(Q, sorted({q['char'] for q in todo}), A.work); print('עוצמות יעד (LUFS):', tg, flush=True)
    sp = os.path.join(A.work, 'state.json'); state = json.loads(rd(sp)) if os.path.exists(sp) else {}
    lock = threading.Lock(); t0 = time.time()
    with ThreadPoolExecutor(max_workers=A.jobs) as ex:
        list(ex.map(lambda q: record(q, A, tg[q['char']], state, lock), todo))
    done = [q for q in todo if state.get(q['key'], {}).get('ok')]
    print('עברו %d מתוך %d · %.0f שנ׳ · ממוצע לשורה (עבודה) %.1f שנ׳%s' % (len(done), len(todo), time.time() - t0,
        sum(state.get(q['key'], {}).get('secs', 0) for q in todo) / len(todo), ' · נעצר בגלל מכסה' if STOP.is_set() else ''))
    for q in todo:
        if not state.get(q['key'], {}).get('ok'): print('  לא עבר:', q['key'])
    if done and not A.no_pack: pack(done, A)

if __name__ == '__main__':
    main()
