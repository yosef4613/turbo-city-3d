import json,base64,subprocess,urllib.request,re,difflib,statistics as st
from concurrent.futures import ThreadPoolExecutor
D='/tmp/claude-0/s/641991879591/scratchpad/vo/';J=json.load(open(D+'s.json'))
import array
def pcm(f):
    return array.array('h',subprocess.run(['ffmpeg','-loglevel','error','-i',D+'s/'+f,'-ac','1','-ar','8000','-f','s16le','-'],capture_output=True).stdout)
def f0(f):
    import math
    try: import numpy as np
    except: return None
    x=np.array(pcm(f),float);v=[]
    for i in range(0,len(x)-400,200):
        w=x[i:i+400];
        if w.std()<500: continue
        w=w-w.mean();c=np.correlate(w,w,'full')[399:];s=c[20:115];k=s.argmax()+20
        if c[k]>.5*c[0]: v.append(8000/k)
    return round(float(np.median(v))) if v else None
def tr(r):
    a=base64.b64encode(subprocess.run(['ffmpeg','-loglevel','error','-i',D+'s/'+r['f'],'-ar','24000','-f','wav','-'],capture_output=True).stdout).decode()
    for m in('gemini-3.1-pro-preview','gemini-3.5-flash'):
        try:
            q=urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent',json.dumps({'contents':[{'parts':[{'text':'Transcribe this Hebrew audio verbatim, from the very first syllable. Output only the transcript.'},{'inlineData':{'mimeType':'audio/wav','data':a}}]}],'generationConfig':{'temperature':0}}).encode(),{'Content-Type':'application/json','x-goog-api-key':'dummy'})
            return json.load(urllib.request.urlopen(q,timeout=60))['candidates'][0]['content']['parts'][-1]['text'].strip()
        except Exception as e: err=str(e)
    return 'ERR '+err
n=lambda s:re.sub(r'[^א-ת0-9 ]','',re.sub(r'[\u0591-\u05C7]','',s)).split()
with ThreadPoolExecutor(8) as ex: T=list(ex.map(tr,J['n']))
bad=[]
for r,t in zip(J['n'],T):
    k=difflib.SequenceMatcher(None,''.join(n(r['text'])),''.join(n(t))).ratio()
    if k<.88: bad.append((round(k,2),r['char'],r['key'],r['text'],t))
print('נבדקו',len(T),'חשודים',len(bad));[print(*b,sep=' | ') for b in sorted(bad)]
F={}
for g in 'no':
    for r in J[g]: F.setdefault(r['char'],{}).setdefault(g,[]).append(f0(r['f']))
print({c:v for c,v in F.items()})
print({c:sorted({r['voice'] for r in J['n']+J['o'] if r['char']==c}) for c in F})
