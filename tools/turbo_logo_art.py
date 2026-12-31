#!/usr/bin/env python3
"""הציור המקורי של הלוגו של טורבו (שלוש גזירות שקופות) -> quarry/brands/data/turbo_art.js, שכבות של מסלולים בלי קובץ תמונה.
   python3 tools/turbo_logo_art.py <תיקייה עם turbo-cut-main.webp, turbo-cut-long.webp, turbo-cut-icon.webp> <תיקיית עבודה>
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, TMP = sys.argv[1], os.path.abspath(sys.argv[2])
W, H = 1536, 1024
os.makedirs(TMP + '/in', exist_ok=True)
box = {}
for n in ('main', 'long', 'icon'):
    im = Image.open(f'{SRC}/turbo-cut-{n}.webp').convert('RGBA')
    if n == 'main':  # הזנב של האות האחרונה יורד מתחת לשורה, והמילה נקראת "טורבן": חותכים אותו בקו התחתון של שאר האותיות
        a = np.array(im); ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]; line = 334 + (65 - xs) * 0.235
        a[(xs < 58) & (ys > line) & (ys < line + 48) & ~(ys > 395 - xs * 0.9)] = 0
        a[(xs < 58) & (ys > line - 4) & (ys <= line) & (a[..., 3] > 128)] = [74, 32, 6, 255]; im = Image.fromarray(a)
    s = min(W * .955 / im.width, H * .955 / im.height); w, h = round(im.width * s), round(im.height * s); x, y = (W - w) // 2, (H - h) // 2
    big = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA'); c = Image.new('RGB', (W, H), (255, 0, 255))
    c.paste(big.convert('RGB'), (x, y), big.getchannel('A').point(lambda v: 255 if v > 140 else 0)); c.save(f'{TMP}/in/turbo_{n}.png'); box[n] = [x, y, w, h]
subprocess.run(['node', ROOT + '/tools/logo_encode.mjs', TMP + '/in', '--out', TMP, '--scale', '2', '--key', '--k', '32', '--eps', '1.2', '--speck', '70'], check=True)
out = {}
for n in box:
    s = open(f'{TMP}/art_turbo_{n}.js', encoding='utf8').read(); v = next(iter(json.loads(s[s.index('export default ') + 15:].rstrip().rstrip(';')).values()))
    v['L'] = [q for q in v['L'] if q[1] and q[0] != '#ff00ff']; v['box'] = box[n]; out[n] = v
open(ROOT + '/quarry/brands/data/turbo_art.js', 'w', encoding='utf8').write('/* הלוגו המצויר של טורבו, מקודד לשכבות מסלולים (tools/turbo_logo_art.py) — לא לערוך ביד. box — מקום הציור בתוך w×h; מחוץ לו שקוף */\nexport default ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
