#!/usr/bin/env python3
# הקלטת תוכניות הרדיו (data/voices/QUEUE_shows.json) דרך Batch של Gemini.
#   המודל יודע לכל היותר שני דוברים בבקשה אחת: קטע של שניים נשלח שלם (multiSpeakerVoiceConfig), וקטע של שלושה–ארבעה נשלח תור־תור ונתפר כאן, עם רווחים של שיחה.
#   python3 tools/voices_pods.py send --work W [--only <תחילית>]   ← שולח כל מה ש-todo
#   python3 tools/voices_pods.py get  --work W                      ← מוריד, בודק כל תור (כמו voices_batch) ותופר מה שמוכן; אפשר להריץ שוב ושוב
#   python3 tools/voices_pods.py pack --work W                      ← אורז קטעים שלמים: חבילות, index.json, ו-status=done
#   תור שכתוב בו רק "…" הוא שתיקה (בלי הקלטה). לא מריצים send ו-get יחד: שניהם כותבים את batches.json.
import sys, os, re, json, time, base64, argparse, subprocess, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemini_tts as g, voices_record as vr, voices_check as vc
QP = os.path.join(vr.VD, 'QUEUE_shows.json')
SILENT = lambda t: not re.search('[א-ת]', t['text'])
TALK = 'chatting live with friends in a radio studio, spontaneous and conversational, reacting to what was just said'

def jobs(q):
    """[(מפתח, בקשה, טקסט, דמות)] — קטע של שניים: עבודה אחת; יותר משניים: אחת לכל תור"""
    vo = dict(zip(q['chars'], q['voices'])); st = q.get('styles') or {}
    T = q.get('turns') or [{'char': q['chars'][0], 'text': q['text']}]
    gen = lambda sp: {'responseModalities': ['AUDIO'], 'speechConfig': sp}
    if len(vo) == 2:
        parts = [{'text': t['text'], 'speech_metadata': {'speaker': t['char'], 'style': st.get(t['char'], '') or q['style']}} for t in T if not SILENT(t)]
        sp = {'multiSpeakerVoiceConfig': {'speakerVoiceConfigs': [{'speaker': c, 'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': v}}} for c, v in vo.items()]}}
        return [(q['key'], {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': gen(sp)}, ' '.join(t['text'] for t in T if not SILENT(t)), T[0]['char'])]
    return [('%s.t%02d' % (q['key'], i), {'contents': [{'role': 'user', 'parts': [{'text': t['text'], 'speech_metadata': {'style': (st.get(t['char'], '') + '; ' + TALK).strip('; ')}}]}],
             'generationConfig': gen({'voiceConfig': {'voice': vo[t['char']]}})}, t['text'], t['char']) for i, t in enumerate(T) if not SILENT(t)]

def gap(a, b):
    """שקט בין תור a לתור b: שיחה חיה — קצר אחרי קריאה, ארוך יותר אחרי שלוש נקודות"""
    t, n = a['text'].rstrip(), b['text'].lstrip()
    s = .1 if t.endswith(('!', '?!')) else .2 if t.endswith('?') else .42 if t.endswith('…') else .22
    return s + (.35 if n.startswith('…') else 0)

def stitch(q, A):
    T = q['turns']; out = []; sr = vc.SR; prev = None
    for i, t in enumerate(T):
        if SILENT(t): out.append(np.zeros(int(1.1 * sr), np.float32)); prev = None; continue
        a = vc.load(os.path.join(A.work, 'wav', '%s.t%02d.wav' % (q['key'], i))); _, v = vc.levels(a); w = np.where(v)[0]
        a = a[max(0, w[0] * vc.FR - int(.03 * sr)):min(len(a), (w[-1] + 1) * vc.FR + int(.09 * sr))]; n = int(.006 * sr); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
        if prev is not None: out.append(np.zeros(int(gap(prev, t) * sr), np.float32))
        out.append(a); prev = t
    x = np.concatenate([np.zeros(int(.06 * sr), np.float32)] + out + [np.zeros(int(.25 * sr), np.float32)])
    p = os.path.join(A.work, 'wav', q['key'] + '.wav'); wavfile.write(p, sr, x.astype(np.float32)); return p, len(x) / sr

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('cmd', choices=['send', 'get', 'pack']); ap.add_argument('--work', required=True); ap.add_argument('--only', default=''); ap.add_argument('--chunk', type=int, default=60)
    ap.add_argument('--tries', type=int, default=4); ap.add_argument('--recheck', action='store_true'); ap.add_argument('--workers', type=int, default=6); A = ap.parse_args()
    for d in ('raw', 'wav', 'ogg'): os.makedirs(os.path.join(A.work, d), exist_ok=True)
    bp, sp = os.path.join(A.work, 'batches.json'), os.path.join(A.work, 'state.json')
    load = lambda p: json.loads(vr.rd(p)) if os.path.exists(p) else {}
    B, S = load(bp), load(sp); qs = vr.rd(QP); Q = [q for q in json.loads(qs)['queue'] if q['status'] == 'todo' and q['key'].startswith(A.only)]
    J = {k: (r, t, c, q) for q in Q for k, r, t, c in jobs(q)}
    good = lambda k: S.get(k, {}).get('ok') and S[k].get('text') == J[k][1]
    if A.cmd == 'send':
        out = {k for b in B.values() if not b['done'] for k in b['keys']}; sent = lambda k: sum(k in b['keys'] for b in B.values())
        todo = [k for k in J if not good(k) and k not in out and sent(k) < A.tries]
        for i in range(0, len(todo), A.chunk):
            C = todo[i:i + A.chunk]
            c, j = g.req('POST', '/models/%s:batchGenerateContent' % g.MODEL, {'batch': {'display_name': 'pods-%d' % (len(B) + 1), 'input_config': {'requests': {'requests': [{'request': J[k][0], 'metadata': {'key': k}} for k in C]}}}}, timeout=180)
            if c != 200: print('לא נשלח:', c, json.dumps(j, ensure_ascii=False)[:400]); sys.exit(1)
            B[j['name']] = {'keys': C, 'at': time.strftime('%H:%M:%S', time.gmtime()), 'done': False}; vr.wr(bp, json.dumps(B, ensure_ascii=False, indent=1)); print('נשלח', j['name'], len(C), flush=True)
        print('סך הכול', len(todo)); return
    if A.cmd == 'get':
        for name, b in B.items():
            if b['done']: continue
            c, j = g.req('GET', '/' + name, timeout=300); st = (j.get('metadata') or {}).get('state', c)
            if c != 200 or not j.get('done'): print(name[-8:], len(b['keys']), st); continue
            n = 0
            for r in ((j.get('response') or {}).get('inlinedResponses') or {}).get('inlinedResponses') or []:
                k = (r.get('metadata') or {}).get('key'); P = [p for x in (r.get('response') or {}).get('candidates', []) for p in (x.get('content') or {}).get('parts', []) if p.get('inlineData')]
                if k not in J or not P: print('בלי אודיו', k, json.dumps(r, ensure_ascii=False)[:200]); continue
                open(os.path.join(A.work, 'raw', k + '.wav'), 'wb').write(base64.b64decode(P[0]['inlineData']['data'])); S.setdefault(k, {'tries': []}).update(ok=False, new=True, text=J[k][1]); n += 1
            b.update(done=True, got=n); print(name[-8:], 'הגיעו', n, 'מתוך', len(b['keys']))
        vr.wr(bp, json.dumps(B, ensure_ascii=False, indent=1)); vr.wr(sp, json.dumps(S, ensure_ascii=False, indent=1))
        new = [k for k in J if S.get(k, {}).get('new') or (A.recheck and k in S and not good(k) and os.path.exists(os.path.join(A.work, 'raw', k + '.wav')))]
        if new:
            tg = vr.targets(json.loads(vr.rd(os.path.join(vr.VD, 'QUEUE.json')))['queue'], sorted({J[k][2] for k in new}), A.work)
            def one(k):
                raw, wav = (os.path.join(A.work, d, k + '.wav') for d in ('raw', 'wav'))
                try:
                    vr.process(raw, wav, tg[J[k][2]]); r = vc.check_file(wav, J[k][1], True, raw)
                    if len(J[k][3]['chars']) == 2 and not r['ok'] and all(re.match('שקט של .* באמצע', x) for x in r['reasons']):      # שיחה ארוכה: הפסקה באמצע מותרת, רק התמלול קובע
                        h = vc.transcribe(wav); e = vc.wer(J[k][1], h); r.update(ok=e <= .2, wer=round(e, 3), heard=h, reasons=[] if e <= .2 else ['פער %.0f%%' % (e * 100)])
                    return k, r
                except vc.Quota as e: print('מכסה', str(e)[:200]); return k, None
                except Exception as e: return k, {'ok': False, 'reasons': [str(e)[:300]]}
            with ThreadPoolExecutor(max_workers=A.workers) as ex:
                for k, r in ex.map(one, new):
                    if r is None: continue
                    e = vb_cer(J[k][1], r.get('heard') or '')
                    # שיחה חיה: "אה," או "אוקיי," שנוספו לפני המשפט, או "ת'דלת" במקום "את הדלת", אינם טעות
                    x, y = (re.sub('[^א-ת]', '', t) for t in (J[k][1], r.get('heard') or ''))
                    if not r['ok'] and y and all(z.startswith(('פער', 'המילה האחרונה')) for z in r['reasons']) and (e <= .16 or (len(x) >= 5 and x in y and len(y) - len(x) <= 7)): r.update(ok=True, cer=round(e, 3))
                    S[k]['tries'].append(r); S[k].update(ok=r['ok'], new=False, text=J[k][1]); vr.wr(sp, json.dumps(S, ensure_ascii=False, indent=1))
                    if not r['ok']: print('נפל', k, '|', J[k][1][:60], '|', '; '.join(r['reasons'])[:200], flush=True)
        print('תורות שעברו %d מתוך %d · בדרך %d' % (sum(bool(good(k)) for k in J), len(J), sum(len(b['keys']) for b in B.values() if not b['done'])))
    done = []
    for q in Q:
        if not all(good(k) for k, *_ in jobs(q)): continue
        if len(q['chars']) == 2: p = os.path.join(A.work, 'wav', q['key'] + '.wav'); d = len(vc.load(p)) / vc.SR
        else: p, d = stitch(q, A)
        vr.encode(p, os.path.join(A.work, 'ogg', q['key'] + '.ogg')); done.append(q); print('מוכן', q['key'], round(d, 1), 'שנ׳', flush=True)
    if A.cmd == 'pack' and done: pack(done, A, qs)

def vb_cer(a, b):
    import voices_batch as vb; return vb.cer(a, b)

def pack(done, A, qs):
    """כמו voices_record.pack, אבל הסטטוס נרשם ב-QUEUE_shows.json"""
    num = max(int(re.search(r'\d+', os.path.basename(p)).group()) for p in glob.glob(os.path.join(vr.VD, 'pack_*.js'))) + 1
    head = '// טורבו סיטי — הקלטות הקולות (Ogg Opus מונו), כל מחרוזת מקודדת NV64 (tools/nv_encode.py). פענוח: decode.js\nexport default {\n'
    G, size = [[]], len(head)
    for q in done:
        l = '"%s":"%s",\n' % (q['key'], vr.nv(open(os.path.join(A.work, 'ogg', q['key'] + '.ogg'), 'rb').read()))
        if G[-1] and size + len(l) > vr.PACK_MAX: G.append([]); size = len(head)
        G[-1].append((q['key'], l)); size += len(l)
    ip = os.path.join(vr.VD, 'index.json'); old = vr.rd(ip); I = json.loads(old)
    for i, x in enumerate(G):
        name = 'pack_%03d.js' % (num + i); p = os.path.join(vr.VD, name); vr.wr(p, head + ''.join(l for _, l in x).rstrip(',\n') + '\n};\n')
        sc = subprocess.run([sys.executable, os.path.join(vr.ROOT, 'tools/nf_score.py'), p, '--kb', '160'], capture_output=True, text=True, check=True).stdout
        print(name, len(x), os.path.getsize(p), sc.strip().splitlines()[-1][:120])
        if float(re.search(r'מקסימום ([\d.]+)', sc).group(1)) > 20: os.remove(p); sys.exit('ציון סינון גבוה ב-' + name)
        for k, _ in x:
            I[k] = name; a = qs.index('"key": %s,' % json.dumps(k)); b = qs.index('"status": "todo"', a); assert '"key"' not in qs[a + 6:b]; qs = qs[:b] + '"status": "done"' + qs[b + 16:]
    vr.wr(ip, json.dumps(I, ensure_ascii=False, indent=0) + ('\n' if old.endswith('\n') else '')); vr.wr(QP, qs)
if __name__ == '__main__': main()
