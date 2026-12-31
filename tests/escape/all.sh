#!/bin/sh
# חמשת הקרונות במקביל, כל אחד בדפדפן משלו: TC3D_DIST=<בנייה> sh tests/escape/all.sh [תיקיית פלט] [עוד ארגומנטים]
O=${1:-/tmp/escape}; shift; mkdir -p "$O"; for c in 1 2 3 4 5; do timeout 280 node tests/escape/play.mjs --car=$c --shots="$O/c$c" "$@" > "$O/c$c.log" 2>&1 & done; wait
grep -hE "✗|עברו" "$O"/c?.log; ! grep -q "✗" "$O"/c?.log
