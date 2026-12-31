#!/usr/bin/env python3
"""שמיעה שנייה לשורות שנפלו רק בגלל התמלול: משמיעים את ההקלטה ושואלים מה נאמר בה, מתוך שתי אפשרויות (הכתוב, ומה שהתמלול שמע).
שלוש פעמים, בסדר מתחלף, בלי לומר מה הנכון; עוברת רק שורה שכל השלוש בחרו בכתוב.
python3 tools/voices_choice.py --work <תיקייה> [--dry]"""
import sys, os, re, json, base64, argparse
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gemini_tts as g, voices_check as vc
ap = argparse.ArgumentParser(); ap.add_argument('--work', required=True); ap.add_argument('--dry', action='store_true'); A = ap.parse_args()
sp = os.path.join(A.work, 'state.json'); S = json.load(open(sp, encoding='utf-8'))
SOFT = ('פער', 'המילה האחרונה')
def ask(p, a, b):
    t = 'מה נאמר בהקלטה? הקשב היטב לכל הברה, גם בהתחלה ובסוף.\nא: %s\nב: %s\nג: משהו אחר, או שחסרה מילה או חצי מילה\nענה באות אחת בלבד.' % (a, b)
    c, j = g.req('POST', '/models/%s:generateContent' % vc.ASR_MODEL, {'contents': [{'parts': [{'inline_data': {'mime_type': 'audio/wav', 'data': base64.b64encode(open(p, 'rb').read()).decode()}}, {'text': t}]}], 'generationConfig': {'temperature': 0}}, timeout=120)
    if c != 200: return '?%s' % c
    P = ((j.get('candidates') or [{}])[0].get('content') or {}).get('parts') or []
    m = re.search('[אבג]', ' '.join(x.get('text', '') for x in P if not x.get('thought'))); return m.group(0) if m else '?'
def one(k):
    v = S[k]; h = v['tries'][-1]['heard']; p = os.path.join(A.work, 'wav', k + '.wav'); t = v['text']
    return k, [ask(p, t, h) == 'א', ask(p, h, t) == 'ב', ask(p, t, h) == 'א'], h
K = [k for k, v in S.items() if not v.get('ok') and v.get('tries') and v['tries'][-1].get('heard') and v['tries'][-1]['reasons'] and all(r.startswith(SOFT) for r in v['tries'][-1]['reasons'])]
n = 0
with ThreadPoolExecutor(8) as ex:
    for k, r, h in ex.map(one, K):
        ok = all(r); n += ok; print('עבר' if ok else 'לא ', k, '|', S[k]['text'][:50], '|', h[:50], '|', ''.join('וx'[not x] for x in r), flush=True)
        if ok: S[k]['ok'] = True; S[k]['tries'][-1].update(ok=True, choice=True)
if not A.dry: open(sp, 'w', encoding='utf-8').write(json.dumps(S, ensure_ascii=False, indent=1))
print('עברו %d מתוך %d' % (n, len(K)))
