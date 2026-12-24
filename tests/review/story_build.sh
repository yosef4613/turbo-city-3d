#!/bin/bash
# בנייה לביקורת הסיפור: עותק של הקוד ב-worktree זמני, עם שני שינויי מדידה בלבד: אורך ההקלטות (globalThis.__DUR) ו-stepQuiet.
# שימוש: tests/review/story_build.sh <commit/branch> <worktree-dir> <outDir>
set -e
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
rm -rf "$2"; git -C "$ROOT" worktree prune; git -C "$ROOT" worktree add -f --detach "$2" "$1" >/dev/null
cd "$2"; ln -s "$ROOT/node_modules" node_modules
sed -i 's/v\.dur = v\.opts\.duration || readTime(v\.text); v\.left/v.dur = v.opts.duration || (globalThis.__DUR \&\& globalThis.__DUR[v.lineId]) || readTime(v.text); v.left/' src/systems/audio/voices.js
sed -i 's/^    stepOnly(n = 1) { loop\.step(n); },/    stepOnly(n = 1) { loop.step(n); },\n    stepQuiet(n = 1) { loop.step(n, false); },/' src/core/testapi.js
grep -c __DUR src/systems/audio/voices.js; grep -c stepQuiet src/core/testapi.js
node "$ROOT/tests/review/story_durs.mjs" src/core/dur69.json "$2" | tail -1
cp "$ROOT/tests/review/story_rec.js" src/core/rec69.js
sed -i "1i import { installRec } from './rec69.js';" src/core/testapi.js; sed -i "1i import * as T3_69 from 'three';" src/core/rec69.js; sed -i 's/window\.__T3\b/T3_69/' src/core/rec69.js
sed -i 's/^  window\.__TC3D = api;/  window.__TC3D = api; installRec(api, loop);/' src/core/testapi.js
[ -f src/systems/missions/actions/ch1_road.js ] && sed -i 's/^  R\.live = { S, b, t: 0, saw: false };/  R.live = { S, b, t: 0, saw: false }; globalThis.__SHOW69 = { S, id: M.step.id, show: b.show, t0: (window.__TC3D \&\& window.__TC3D.state().tick) || 0 };/' src/systems/missions/actions/ch1_road.js; sed -i 's/window\.__T3\b/T3_69/g' src/core/rec69.js
cp "$ROOT/tests/review/story_human_page.js" src/core/human69.js; sed -i "1i import { installHuman } from './human69.js';" src/core/testapi.js; sed -i 's/installRec(api, loop);/installRec(api, loop); installHuman(api);/' src/core/testapi.js
[ -n "$SLOWBOT" ] || python3 "$ROOT/tests/review/story_human.py" "$2" # SLOWBOT=1 — הנהיגה הישנה
grep -c installRec src/core/testapi.js
npx vite build --logLevel error --outDir "$3" --emptyOutDir
