#!/bin/bash
# שלושת המספרים שהשחקן מרגיש: נסיעה של 3 דקות, טעינה עם שמירה (קו של 20 מגה-ביט), והעצירה בתחילת m01 ו-m17 (מעבד מואט פי 4). low.
#   bash tests/perf/felt.sh <תיקיית פלט> <בנייה> <בנייה> …     הבנייה הראשונה — הבסיס. 3 ריצות לכל אחת, לסירוגין. לבד במכונה, ~10 דק' לכל בנייה
#   SAVE=קובץ.json — ‏localStorage עם שמירה (tc3d.save.auto); בלעדיו נמדדת טעינה של משחק חדש
O=$(readlink -m "$1"); shift; mkdir -p "$O"; R=(); for d in "$@"; do R+=("$(readlink -f "$d")"); done; N=${#R[@]}; cd "$(dirname "$0")/../.."
order() { for r in 0 1 2; do for ((i=0;i<N;i++)); do echo "${R[$(((i+r)%N))]}|$((r+1))"; done; done; }
echo "== נסיעה"; for x in $(order); do d=${x%|*}; f="$O/drive_$(basename "$d")_${x#*|}.txt"; TC3D_DIST=$d node tests/perf/cpu_drive.mjs --q low --seg drive --sec 180 --nodraw --wall --th 50 > "$f" 2>&1; echo "$(basename "$d") $(grep -h 'סיכום\|זיכרון' "$f" | tr '\n' ' ')"; done
echo "== טעינה"; for x in $(order); do d=${x%|*}; echo -n "$(basename "$d") "; node tests/perf/net_load.mjs "$d" --mbps 20 ${SAVE:+--save "$SAVE"}; done
echo "== תחילת משימה"; for x in $(order); do d=${x%|*}; f="$O/mission_$(basename "$d")_${x#*|}.txt"; node tests/perf/doors.mjs --dist "$d" --cpu 4 --seg mission --missions m01,m17 > "$f" 2>&1; echo "$(basename "$d") $(grep '^משימה' "$f" | sed 's/קומפ.*//' | tr '\n' ' ')"; done
