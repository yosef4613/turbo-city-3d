#!/usr/bin/env python3
"""כמה נוסעים בכל שלב, וכמה מזה בשקט. קלט: jsonl של story_rec. שימוש: story_legs.py <rec.jsonl…> [--min 40]
שורה לכל שלב נסיעה: שניות נסיעה, שניות שקט, רצף השקט הארוך, השורות שנשמעו ובאיזו שנייה, ואירועי דרך (story:road / story:fork)."""
import json,sys
A=sys.argv[1:]; mn=float(A[A.index('--min')+1]) if '--min' in A else 40
bad=0
for f in [a for a in A if a.endswith('.jsonl')]:
    R=[];E=[]
    for l in open(f):
        o=json.loads(l);R+=o['rows'];E+=o['ev']
    busy=set()
    for e in E:
        d=int(e[4]*60) if e[1]=='say' else 300 if e[1]=='msg' else int(60*max(2,len(str(e[4]))*.075)) if e[1]=='sub' else 480 if e[1] in('story:road','story:fork') else 0
        busy.update(range(e[0]//12,(e[0]+d)//12+1)) if d else None
    seg=[]
    for r in R:
        k=(r[1],r[2])
        if not seg or seg[-1][0]!=k: seg.append((k,[]))
        seg[-1][1].append(r)
    for k,L in seg:
        if not k[0]: continue
        dr=[r for r in L if r[5] and r[6]>5]; T=len(dr)*.2
        if T<mn: continue
        q=best=cur=0
        for r in L:
            s=r[5] and r[6]>5 and r[0]//12 not in busy
            if s: q+=.2; cur+=.2; best=max(best,cur)
            elif r[0]//12 in busy: cur=0
        t0=L[0][0]; t1=L[-1][0]
        said=[f"{(e[0]-t0)/60:.0f}:{e[3] or (e[2]+'*')}" if e[1] in('say','msg','sub') else f"{(e[0]-t0)/60:.0f}:<{e[2][:60]}>" for e in E if t0<=e[0]<=t1 and e[1] in('say','msg','sub','story:road','story:fork')]
        bad+=best>40
        print(f"{'✗' if best>40 else ' '} {k[1]:9} נסיעה {T:4.0f} · שקט {q:4.0f} · רצף {best:3.0f} | {' '.join(said)}")
print('רצפים מעל 40 שנ׳:',bad)
