#!/bin/bash
# השוואת מהירות אמינה: זוגות לסירוגין (A B B A …), לבד על המכונה. בסוף טבלה, וגם כל הריצות.
#   bash tests/perf/pairs.sh <בנייה לפני> <בנייה אחרי> <פלט.jsonl> [זוגות=6] [נקודות=square,farm,promenade,funpark]
A=$(readlink -f "$1"); B=$(readlink -f "$2"); F=$(readlink -m "$3"); N=${4:-6}; P=${5:-square,farm,promenade,funpark}; cd "$(dirname "$0")/../.."; rm -f "$F"
for ((i = 0; i < N; i++)); do [ $((i % 2)) = 0 ] && O="A B" || O="B A"; for o in $O; do node tests/perf/spots.mjs run ${!o} $o low "$F" --only $P > /dev/null 2>&1 || echo "ריצה נכשלה: $o"; done; done
node tests/perf/spots.mjs cmp "$F" A B
