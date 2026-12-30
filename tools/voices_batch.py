#!/usr/bin/env python3
# הקלטה בכמות דרך Batch של Gemini — מכסה נפרדת מההקלטה הרגילה (שם 100 בקשות ליום ב-Tier 1), ובחצי מחיר. אותו מודל, אותם קולות וסגנונות.
#   python3 tools/voices_batch.py send --work W [--first m0,fsea] [--only <תחילית>] [--limit N] [--chunk 60]
#   python3 tools/voices_batch.py check --work W       ← בודק שוב את מה שכבר הגיע ונפל (אחרי שינוי בבדיקה), בלי להקליט מחדש
#   python3 tools/voices_batch.py get  --work W        ← בודק מה מוכן, חותך, מנרמל ובודק כל שורה כמו voices_record.py; אפשר להריץ שוב ושוב
# המצב: W/batches.json (מה נשלח) ו-W/state.json (מה עבר; משותף עם voices_record.py). אריזה: voices_record.py --work W --ready
import sys, os, re, json, time, base64, argparse
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemini_tts as g, voices_record as vr, voices_check as vc

def body(q):
    part = {'text': q['text']}
    if q.get('style'): part['speech_metadata'] = {'style': q['style']}
    return {'contents': [{'role': 'user', 'parts': [part]}],
            'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'voice': q['voice']}}}}
def cer(a, b):
    """מרחק באותיות (בלי רווחים וסימנים): 'העמוקה' מול 'עמוק הא' הוא אותו צליל, אף שבמילים זה פער"""
    a, b = (re.sub(r'[^א-ת0-9a-z]', '', re.sub('[\u0591-\u05c7]', '', x.lower())) for x in (a, b)); d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def load(p, d): return json.loads(vr.rd(p)) if os.path.exists(p) else d
def err(j): return json.dumps(j.get('error', j) if isinstance(j, dict) else j, ensure_ascii=False)[:400]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['send', 'get', 'check']); ap.add_argument('--work', required=True)
    ap.add_argument('--first', type=lambda t: [x for x in t.split(',') if x], default=[]); ap.add_argument('--only', default=''); ap.add_argument('--limit', type=int, default=0); ap.add_argument('--chunk', type=int, default=60); ap.add_argument('--tries', type=int, default=4); ap.add_argument('--workers', type=int, default=10)
    A = ap.parse_args()
    for d in ('raw', 'wav', 'ogg'): os.makedirs(os.path.join(A.work, d), exist_ok=True)
    bp, sp, rp = (os.path.join(A.work, f) for f in ('batches.json', 'state.json', 'recheck.json'))
    B, state = load(bp, {}), load(sp, {})
    Q = json.loads(vr.rd(os.path.join(vr.VD, 'QUEUE.json')))['queue']; by = {q['key']: q for q in Q}
    good = lambda q: state.get(q['key'], {}).get('ok') and state[q['key']].get('text') == q['text']
    if A.cmd == 'send':
        out = {k for b in B.values() if not b['done'] for k in b['keys']}                              # כבר בדרך
        sent = lambda k: sum(k in b['keys'] for b in B.values())
        todo = sorted([q for q in Q if q['status'] == 'todo' and q['key'].startswith(A.only) and not good(q) and q['key'] not in out and sent(q['key']) < A.tries],
                      key=lambda q: (vr.rank(q['key'], A.first), q.get('prio', 9)))
        if A.limit: todo = todo[:A.limit]
        for i in range(0, len(todo), A.chunk):
            C = todo[i:i + A.chunk]
            c, j = g.req('POST', '/models/%s:batchGenerateContent' % g.MODEL, {'batch': {'display_name': 'voices-%d' % (len(B) + 1), 'input_config': {'requests': {'requests': [
                {'request': body(q), 'metadata': {'key': q['key']}} for q in C]}}}}, timeout=180)
            if c != 200: print('לא נשלח:', c, err(j)); sys.exit(1)
            B[j['name']] = {'keys': [q['key'] for q in C], 'at': time.strftime('%H:%M:%S', time.gmtime()), 'done': False}; vr.wr(bp, json.dumps(B, ensure_ascii=False, indent=1))
            print('נשלח', j['name'], len(C), 'שורות', flush=True)
        return
    new = [k for k in load(rp, []) if k in by]; again = []
    if A.cmd == 'check': new = sorted({k for b in B.values() if b['done'] for k in b['keys'] if k in by and not good(by[k]) and os.path.exists(os.path.join(A.work, 'raw', k + '.wav'))})   # לבדוק שוב את מה שנפל, בלי להקליט                                                                       # recheck: הגיעו, והבדיקה נעצרה במכסה
    for name, b in B.items():
        if b['done'] or A.cmd == 'check': continue
        c, j = g.req('GET', '/' + name, timeout=300)
        if c != 200: print(name, c, err(j)); continue
        st = (j.get('metadata') or {}).get('state', '?')
        if not j.get('done'): print(name, len(b['keys']), st, json.dumps((j.get('metadata') or {}).get('batchStats', {}))); continue
        rs = ((j.get('response') or {}).get('inlinedResponses') or {}).get('inlinedResponses') or []; n = 0; bad = []
        for r in rs:
            k = (r.get('metadata') or {}).get('key'); P = [p for x in (r.get('response') or {}).get('candidates', []) for p in (x.get('content') or {}).get('parts', []) if p.get('inlineData')]
            if k not in by or not P: bad.append((k, err(r)[:160])); continue
            open(os.path.join(A.work, 'raw', k + '.wav'), 'wb').write(base64.b64decode(P[0]['inlineData']['data'])); new.append(k); n += 1
        b.update(done=True, got=n, state=st); print(name, st, 'הגיעו', n, 'מתוך', len(b['keys']), err(j) if j.get('error') else '', bad[:3])
    new = [k for k in dict.fromkeys(new) if not good(by[k])]                                             # מה שכבר עבר לא נבדק שוב
    vr.wr(bp, json.dumps(B, ensure_ascii=False, indent=1)); vr.wr(rp, json.dumps(new))                 # נעצר באמצע? get הבא ממשיך מכאן, בלי להוריד שוב
    if new:
        tg = vr.targets(Q, sorted({by[k]['char'] for k in new}), A.work)
        def one(k):
            q = by[k]; raw, wav, ogg = (os.path.join(A.work, d, k + e) for d, e in (('raw', '.wav'), ('wav', '.wav'), ('ogg', '.ogg')))
            try: vr.process(raw, wav, tg[q['char']]); vr.encode(wav, ogg); return k, vc.check_file(wav, q['text'], True, raw)
            except vc.Quota as e: print('מכסת הבדיקה:', str(e)[:200], flush=True); return k, None
            except Exception as e: return k, {'ok': False, 'reasons': ['שגיאה: %s' % str(e)[:300]]}
        with ThreadPoolExecutor(max_workers=A.workers) as ex:
            for k, r in ex.map(one, new):
                if r is None: again.append(k); continue
                if not r['ok'] and r.get('heard') and len(r['reasons']) == 1 and r['reasons'][0].startswith('פער') and cer(by[k]['text'], r['heard']) <= .09: r.update(ok=True, cer=round(cer(by[k]['text'], r['heard']), 3))
                S = state.setdefault(k, {'tries': [], 'ok': False, 'secs': 0}); S['tries'].append(r); S['ok'] = r['ok']; S['text'] = by[k]['text']; vr.wr(sp, json.dumps(state, ensure_ascii=False, indent=1))
                print(k, by[k]['char'], 'עבר (wer %s, %s שנ׳)' % (r.get('wer'), r.get('dur')) if r['ok'] else '; '.join(r['reasons']), flush=True)
    vr.wr(bp, json.dumps(B, ensure_ascii=False, indent=1)); vr.wr(rp, json.dumps(again))
    todo = [q for q in Q if q['status'] == 'todo']
    print('מוכנות %d מתוך %d · בדרך %d' % (sum(bool(good(q)) for q in todo), len(todo), sum(len(b['keys']) for b in B.values() if not b['done'])))
if __name__ == '__main__': main()
