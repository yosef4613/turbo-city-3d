# גיליון צילומים: python3 sheet.py out.jpg cols width file...
import sys
from PIL import Image
out, cols, w, *fs = sys.argv[1:]; cols = int(cols); w = int(w)
im = [Image.open(f).convert('RGB') for f in fs]; h = int(w * im[0].height / im[0].width)
S = Image.new('RGB', (cols * w, -(-len(im) // cols) * h), 'white')
for i, m in enumerate(im): S.paste(m.resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
S.save(out, quality=86)
