#!/usr/bin/env python3
# מקצר הקלטות קיימות בלי להקליט מחדש: הפסקות ארוכות באמצע, או סוף מיותר. כותב חזרה לאותה חבילה ולאותו מפתח.
#   python3 tools/voices_trim.py m12.02 m09.17        — כל הפסקה מעל 0.55 שנ' מתקצרת ל-0.42
#   python3 tools/voices_trim.py m26.17@11.75         — חותך בשנייה 11.75, בדעיכה קצרה
#   --dry — רק מראה את האורך לפני ואחרי
import sys, os, json, base64, subprocess, tempfile
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); V = os.path.join(ROOT, 'data/voices')
NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+'
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
SR = 48000; MAX_GAP, KEEP, QUIET_DB = 0.55, 0.42, -42
nv = lambda b: '^' + base64.b64encode(b).decode().rstrip('=').translate(str.maketrans(B64, NV64))
def un(s): t = s[1:].translate(str.maketrans(NV64, B64)); return base64.b64decode(t + '=' * (-len(t) % 4))
def dec(b): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=b, capture_output=True, check=True).stdout, np.float32).copy()
def enc(a):
    # 32kbps: זה קידוד שני של אותו קול, ולכן מעט יותר מה-24kbps הרגיל
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', '-map_metadata', '-1', '-f', 'ogg', '-'], input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
def gaps(a):
    w = SR // 50; n = len(a) // w
    q = [20 * np.log10(np.sqrt((a[i * w:(i + 1) * w] ** 2).mean()) + 1e-7) < QUIET_DB for i in range(n)]
    out = []; i = 0
    while i < n:
        if q[i]:
            j = i
            while j < n and q[j]: j += 1
            if i > 0 and j < n and (j - i) * w / SR > MAX_GAP: out.append((i * w, j * w))
            i = j
        else: i += 1
    return out
def squeeze(a):
    f = int(0.008 * SR); up = np.linspace(0, 1, f); parts = []; p = 0; half = int(KEEP * SR / 2)
    for s, e in gaps(a):
        x = a[p:s + half].copy(); x[-f:] *= up[::-1]; parts.append(x)
        p = e - half; a[p:p + f] *= up
    parts.append(a[p:]); return np.concatenate(parts)
idx = json.load(open(V + '/index.json')); dry = '--dry' in sys.argv; ch = {}
for arg in [x for x in sys.argv[1:] if not x.startswith('--')]:
    k, _, cut = arg.partition('@'); name = idx[k]
    if name not in ch:
        s = open(f'{V}/{name}', encoding='utf-8', newline='').read(); ch[name] = s
    s = ch[name]; m = f'"{k}":"'; i = s.index(m) + len(m); j = s.index('"', i)
    a = dec(un(s[i:j])); d0 = len(a) / SR
    if cut:
        a = a[:int(float(cut) * SR)].copy(); f = int(0.09 * SR); a[-f:] *= np.linspace(1, 0, f); a = np.concatenate([a, np.zeros(int(0.12 * SR), np.float32)])
    a = squeeze(a); e = nv(enc(a)); ch[name] = s[:i] + e + s[j:]
    print(k, name, f'{d0:.2f} -> {len(a) / SR:.2f}', len(s[i:j]), '->', len(e))
if not dry:
    for n, s in ch.items():
        assert len(s.encode()) < 1300000, n; open(f'{V}/{n}', 'w', encoding='utf-8', newline='').write(s)
