# קולות של Gemini TTS (D‑638) — דרך השרת המתווך של הסביבה, שמזריק את המפתח (x-goog-api-key). אין מפתח בקוד ואין מפתח בשום קובץ.
# נשלח לגוגל רק הטקסט של השורה וההנחיה לסגנון (speech_metadata) — שום דבר אחר.
#   python gemini_tts.py ping                         → קוד התשובה (403/401 = עוד אין מפתח)
#   python gemini_tts.py voices <out.json>            → הקולות הגבריים בספרייה (gender=male; עברית ובלי סינון שפה)
#   python gemini_tts.py synth <jobs.json> <wavdir> <meta.json>   jobs: [{key,text,voice,style}]
import sys, os, json, time, ssl, base64, urllib.request, urllib.error, urllib.parse
API = 'https://generativelanguage.googleapis.com/v1beta'; MODEL = os.environ.get('GEMINI_TTS_MODEL', 'gemini-3.8-flash-tts')
CTX = ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt') if os.path.exists('/root/.ccr/ca-bundle.crt') else ssl.create_default_context()
def req(method, path, body=None, q=None, timeout=120):
    url = API + path + ('?' + urllib.parse.urlencode(q, doseq=True) if q else '')
    data = json.dumps(body).encode('utf-8') if body is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers={'Content-Type': 'application/json', 'User-Agent': 'tts-client'})
    try:
        with urllib.request.urlopen(r, context=CTX, timeout=timeout) as f: return f.status, json.loads(f.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read().decode('utf-8'))
        except Exception: return e.code, {}
def ping():
    c, j = req('GET', '/models', q={'pageSize': 1}); print(c, (j.get('error') or {}).get('status', 'ok')); return c
def voices(out):
    allv = []
    for q in ({'language_code': ['he-IL'], 'gender': ['male'], 'page_size': 1000}, {'gender': ['male'], 'type': ['prebuilt'], 'page_size': 1000}):
        tok = None
        while True:
            qq = dict(q); 
            if tok: qq['page_token'] = tok
            c, j = req('GET', '/voices', q=qq)
            if c != 200: print('voices', c, json.dumps(j)[:300]); break
            allv += j.get('voices', []); tok = j.get('next_page_token') or j.get('nextPageToken')
            if not tok: break
    seen = {}; [seen.setdefault(v.get('id') or v.get('name'), v) for v in allv]
    json.dump(list(seen.values()), open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(len(seen), 'קולות')
def synth_one(text, voice, style):
    ann = {'type': 'speech_metadata'}
    if style: ann['style'] = style
    body = {'model': MODEL, 'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text, 'annotations': [ann]}]}],
            'response_format': {'type': 'audio', 'mime_type': 'audio/wav'}, 'generation_config': {'speech_config': [{'voice': voice}]}}
    for k in range(5):
        c, j = req('POST', '/interactions', body, timeout=180)
        if c == 200:
            j = j[0] if isinstance(j, list) and j else j
            aud = [x for s in j.get('steps', []) if s.get('type') == 'model_output' for x in s.get('content', []) if x.get('type') == 'audio']
            if not aud and j.get('output_audio'): aud = [j['output_audio']]
            if aud: return base64.b64decode(aud[-1]['data']), None
            return None, 'no-audio ' + json.dumps(j)[:200]
        if c in (429, 500, 503): print('המתנה', c, flush=True); time.sleep(30 * (k + 1)); continue
        jj = j[0] if isinstance(j, list) and j else j
        return None, '%d %s' % (c, json.dumps(jj.get('error', jj) if isinstance(jj, dict) else jj, ensure_ascii=False)[:200])
    return None, 'retries'
def synth(jobs_p, wavdir, meta_p):
    jobs = json.load(open(jobs_p, encoding='utf-8')); os.makedirs(wavdir, exist_ok=True)
    meta = json.load(open(meta_p, encoding='utf-8')) if os.path.exists(meta_p) else {}
    for J in jobs:
        k = J['key']
        if k in meta and os.path.exists(os.path.join(wavdir, k + '.wav')): continue
        t = time.time(); wav, err = synth_one(J['text'], J['voice'], J.get('style'))
        if err: print('שגיאה', k, J['voice'], err, flush=True); 
        if err and err.startswith(('401', '403')): break
        if err: continue
        open(os.path.join(wavdir, k + '.wav'), 'wb').write(wav)
        import scipy.io.wavfile as wf; sr, a = wf.read(os.path.join(wavdir, k + '.wav'))
        meta[k] = {'text': J['text'], 'voice': J['voice'], 'style': J.get('style'), 'dur': round(len(a) / sr, 3), 'gen_s': round(time.time() - t, 2), 'sr': sr}
        json.dump(meta, open(meta_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(k, J['voice'], meta[k]['dur'], 'שנ׳', meta[k]['gen_s'], flush=True)
        time.sleep(float(os.environ.get('GEMINI_GAP', '3')))
def probe(log):
    """בדיקה אחת: משפט עברי קצר, קול Charon, בלי כותרת מפתח (השרת המתווך מוסיף אותה). רושם ביומן: השעה, הקוד, ואם חזר אודיו"""
    t = time.strftime('%H:%M', time.localtime()); wav, err = synth_one('שלום, זו בדיקה.', 'Charon', None)
    line = '%s POST interactions · %s' % (t, 'עובד · אודיו %d בתים' % len(wav) if wav else err[:160])
    open(log, 'a', encoding='utf-8').write(line + '\n'); print(line); return bool(wav)
if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'probe': sys.exit(0 if probe(sys.argv[2]) else 1)
    if c == 'ping': sys.exit(0 if ping() == 200 else 1)
    if c == 'voices': voices(sys.argv[2])
    if c == 'synth': synth(sys.argv[2], sys.argv[3], sys.argv[4])
