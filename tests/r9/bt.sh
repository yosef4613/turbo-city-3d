#!/bin/bash
# בנייה ומשחק של משימה אחת: tests/r9/bt.sh <מזהה> [דגלים]. S — תיקיית פלט
S=${S:-/tmp/tc3d_r9}; mkdir -p $S; id=$1; shift
[ -n "$NB" ] || { npx vite build --outDir $S/dist --emptyOutDir > $S/b.log 2>&1; grep -iE "^error|failed" $S/b.log && exit 1; }
rm -rf $S/$id; TC3D_DIST=$S/dist timeout ${TO:-115} node tests/missions/ch9e_play.mjs --only=$id --out=$S/$id --max=${MAX:-80} "$@"
