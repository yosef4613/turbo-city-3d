#!/usr/bin/env python3
"""טבלת ציר הזמן מתוך story_rec (jsonl). שימוש: story_table3.py <rec.jsonl…> [--detail m05] [--skip m01,m02]
שניות משחק. דיבור = אורך ההקלטות; הודעה = 5 שנ' קריאה; פעולה = תנוחת עבודה או שלב מיוחד (חיפוש, מנוף…) כשלא נוסעים. שקט = בלי דיבור, הודעה, פעולה ושיחה פנים אל פנים. נס' שקטה = שקט ומעל 5 קמ"ש.
משימה שהתחילה ונגמרה תוך פחות מ-10 שנ' (דילוג של בוט) לא נספרת. ניסיונות = כמה פעמים התחילה."""
import json,sys
A=sys.argv[1:]; det=A[A.index('--detail')+1] if '--detail' in A else None
files=[a for a in A if a.endswith('.jsonl')]; PLAIN={'drive_to','deliver','talk','wait_time','','install','inspect','collect'}; ACT={'race','chase','follow','stunt','boat_to','g_chase','g_convoy','g_parade'}
def load(f):
    R=[];E=[]
    for l in open(f):
        o=json.loads(l); R+=o['rows']; E+=o['ev']
    return R,E
print('משימה | סה"כ | דיבור | הודעות | פעולה | אקשן | נס\' שקטה | עמידה שקטה | שקט ארוך (שלב, משנייה) | שורות | כשלים | שעה')
for f in files:
    R,E=load(f); ids=[]
    for r in R:
        if r[1] and r[1] not in ids: ids.append(r[1])
    last={}
    for e in E:
        if e[1]=='mission:completed': last[json.loads(e[2]+('' if e[2].endswith('}') else '"}'))['id'] if e[2].endswith('}') else e[2].split('"id":"')[1].split('"')[0]]=e[0]
    busy=[]
    for e in E:
        if e[1]=='say': busy.append((e[0],e[0]+int(e[4]*60),'s'))
        elif e[1]=='msg': busy.append((e[0],e[0]+300,'m'))
        elif e[1]=='sub': busy.append((e[0],e[0]+int(60*max(2,len(str(e[4]))*.075)),'s'))
    for i in ids:
        I=[r for r in R if r[1]==i]
        T=sum(12 for r in I)/60
        if T<10: continue
        t0,t1=I[0][0],I[-1][0]; S=set(); Mm=set()
        for a,b,k in busy:
            if b<t0 or a>t1: continue
            (S if k=='s' else Mm).update(range(a//12,b//12+1))
        acc=dict(s=0,m=0,a=0,x=0,qd=0,qs=0); best=(0,'',0); cur=0
        for r in I:
            k=r[0]//12
            if k in S: c='s'
            elif k in Mm: c='m'
            elif r[7] or (r[3] not in PLAIN and r[3] not in ACT and not (r[5] and r[6]>5)): c='a'
            elif r[3] in ACT and '!' not in r[4]: c='x'
            elif r[6]>5: c='qd'
            else: c='qs'
            acc[c]+=.2
            if c in('qd','qs'):
                if cur==0: st=(r[2],r[0])
                cur+=.2
                if cur>best[0]: best=(cur,st[0],(st[1]-t0)/60)
            else: cur=0
        fails=[e[2].split('"reason":"')[1].split('"')[0] for e in E if e[1]=='mission:failed' and f'"id":"{i}"' in e[2] and '"reason":"' in e[2]]
        n=sum(1 for e in E if e[1]=='say' and t0<=e[0]<=t1)
        print(f"{i} | {T:.0f} | {acc['s']:.0f} | {acc['m']:.0f} | {acc['a']:.0f} | {acc['x']:.0f} | {acc['qd']:.0f} | {acc['qs']:.0f} | {best[0]:.0f} ({best[1]}, {best[2]:.0f}) | {n} | {', '.join(fails) or '—'} | {I[0][10]:.1f}→{I[-1][10]:.1f}")
        if det==i:
            last=''
            for e in E:
                if t0-60<=e[0]<=t1+60 and e[1] not in('ui:toast',): print('   ',round((e[0]-t0)/60,1),*[str(x)[:130] for x in e[1:]])
            seg=[]
            for r in I:
                if (r[2],r[4])!=last: last=(r[2],r[4]); seg.append((round((r[0]-t0)/60),r[2],r[3],r[4]))
            print('   שלבים:',seg)
