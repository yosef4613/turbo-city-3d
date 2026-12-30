#!/bin/bash
# כמה בדיקות דפדפן ברצף על בנייה מוכנה, עם סיכום קצר. "שם|ארגומנטים"
#   bash tools/run_tests.sh <בנייה> <תיקיית פלט> "smoke/smoke" "ui/shop|--part=1" …     הסיכום: <פלט>.txt (נגמר ב-DONE), היומנים: <פלט>/
# עד שתי שרשראות במקביל במכונה של 4 ליבות. מדידות מהירות — רק לבד.
D=$(readlink -f "$1"); O=$(readlink -m "$2"); shift 2; cd "$(dirname "$0")/.."; export TC3D_DIST=$D; [ -L dist ] || [ ! -e dist ] && ln -sfn "$D" dist
mkdir -p "$O"; : > "$O.txt"
for q in "$@"; do t=${q%%|*}; a=; [ "$t" != "$q" ] && a=${q#*|}; n=$(echo "$t $a" | tr '/ =,' '____' | cut -c1-60); s=$SECONDS
  node tests/$t.mjs --no-build $a > "$O/$n.txt" 2>&1; echo "$t $a exit $? ✓$(grep -cE '✓|✔' "$O/$n.txt") ✗$(grep -cE '✗|✘' "$O/$n.txt") $((SECONDS-s))s" >> "$O.txt"; done
echo DONE >> "$O.txt"
