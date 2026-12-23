#!/bin/bash
# side_shots.sh <dist> <שם> <דרך1> [<דרך2>…] — כל דרך במקביל, ואז גיליון תמונות
D=$1; N=$2; shift 2; S=${SHOTDIR:-/tmp/side-shots}; mkdir -p $S; rm -f $S/${N}_*.jpg
cd $(git rev-parse --show-toplevel)
for p in "$@"; do TC3D_SHOTS=$S timeout 280 node tests/missions/side_play.mjs --dist=$D --shots --only=$N --path=$p > $S/$N-$p.log 2>&1 & done; wait
for p in "$@"; do grep -h "✗\|עברו" $S/$N-$p.log | cut -c1-700; done
python3 - $S $N <<'P'
import glob,sys,os
from PIL import Image
S,N=sys.argv[1:]
tags=sorted({os.path.basename(f).split('_')[1] for f in glob.glob(f'{S}/{N}_*.jpg') if 'sheet' not in f})
for t in tags:
    fs=[f for f in sorted(glob.glob(f'{S}/{N}_{t}_*.jpg'),key=os.path.getmtime)]
    ims=[]
    for f in fs:
        im=Image.open(f).resize((520,292))
        if im.convert('L').getextrema()[1]>90: ims.append(im)
    if not ims: continue
    H=(len(ims)+2)//3; o=Image.new('RGB',(1560,292*H))
    for i,m in enumerate(ims): o.paste(m,((i%3)*520,(i//3)*292))
    o.save(f'{S}/sheet_{N}_{t}.jpg',quality=72); print(f'{S}/sheet_{N}_{t}.jpg',len(ims))
P
