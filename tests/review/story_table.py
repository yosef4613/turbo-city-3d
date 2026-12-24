#!/usr/bin/env python3
"""טבלת ציר הזמן לכל משימה, מתוך הפלט של story_play.mjs. שימוש: story_table.py a.json [b.json…] [--detail m05]
שניות משחק. דיבור = הקלטות אמיתיות; נסיעה = מעל 5 קמ"ש; פעולה = תנוחת עבודה/סחיבה; שקט = בלי דיבור ובלי פעולה (כולל נסיעה שקטה).
"הכי ארוך" = הרצף הארוך בלי דיבור ובלי פעולה, ובאיזה שלב. מירוץ/מרדף/מעקב/קפיצה נספרים בנפרד כ"אקשן"."""
import json,sys
args=[a for a in sys.argv[1:] if not a.startswith('--')]; det=sys.argv[sys.argv.index('--detail')+1] if '--detail' in sys.argv else None
if det in args: args.remove(det)
M={}
for f in args: M.update(json.load(open(f))['missions'])
import os
ROOT=os.environ.get('STORY_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../data/story'); T={}
for c in ['ch1','ch2','ch3','ch4','ch5','ch6','growth']:
    for m in json.load(open(f'{ROOT}/missions_{c}.json'))['missions']:
        for s in m['steps']: T[s['id']]=s['type']
ACT={'race','chase','follow','stunt','boat_to'}
def runs(rows,test):
    best=(0,'',0); cur=0; st=''; acc={}
    for r in rows:
        if test(r):
            if cur==0: st=r[3]; t0=r[0]
            cur+=r[1]
            if cur>best[0]: best=(cur,st,t0)
        else: cur=0
    return best
print('משימה | סה"כ | עד ההתחלה | דיבור | פעולה | אקשן | נסיעה שקטה | עמידה שקטה | הרצף השקט הארוך | כישלונות')
for k in sorted(M):
    m=M[k]; R=m['rows']
    if not R: continue
    st=next((e[0] for e in m['ev'] if e[1]=='mission:started' and f'"id":"{k}"' in e[2]),R[0][0]); pre=[r for r in R if r[0]<st]; I=[r for r in R if r[0]>=st]
    s=lambda f:round(sum(r[1] for r in I if f(r))/60)
    act=lambda r:T.get(r[3]) in ACT and '!' not in r[4] and r[5]
    q=lambda r:not r[7] and not r[8] and not act(r)
    b=runs(I,q)
    print(f"{k} | {s(lambda r:1)} | {round(sum(r[1] for r in pre)/60)} | {s(lambda r:r[7])} | {s(lambda r:r[8])} | {s(lambda r:act(r))} | {s(lambda r:q(r) and r[6]>5)} | {s(lambda r:q(r) and r[6]<=5)} | {round(b[0]/60)} ({b[1]}, משנייה {round((b[2]-st)/60)}) | {', '.join(m['fails']) or '—'}{'' if m['ok'] else ' · נכפתה'}")
    if det==k:
        for e in m['ev']:
            if e[1] in('mission:available','ui:toast'): continue
            print('  ',round((e[0]-st)/60,1),*[str(x)[:120] for x in e[1:]])
