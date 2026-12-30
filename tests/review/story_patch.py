#!/usr/bin/env python3
"""מוסיף לבוט של מכונת פרקים (נגזר מ-playthrough.mjs) את מד ציר הזמן ואת אורכי ההקלטות — בלי לגעת בקובץ שלה.
שימוש: story_patch.py <bot.mjs> <out.mjs>; מריצים עם TC3D_DURS=<durs.json> ו---out=<timeline.json>, על בנייה של story_build.sh"""
import sys,os,re
me=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'story_play.mjs')).read()
rec=me[me.index('// ---------- ציר הזמן ----------'):me.index('fs.mkdirSync(SHOTS, { recursive: true });')]
s=open(sys.argv[1]).read()
def rep(a,b,must=True):
    global s
    if a not in s:
        if must: sys.exit('לא נמצא העוגן: '+a[:80])
        return
    s=s.replace(a,b,1)
rep("const SHOTS_ON =","const OUT = (argv.find((a) => a.startsWith('--out=')) || '--out=/tmp/story_timeline.json').slice(6);\nconst DURS = process.env.TC3D_DURS ? JSON.parse(fs.readFileSync(process.env.TC3D_DURS, 'utf8')) : {};\nconst DUMP = { missions: {} };\nconst SHOTS_ON =")
rep("await page.goto(server.url + '?test&rstill'","await page.addInitScript((d) => { globalThis.__DUR = d; /* בלי הקשר שמע: אחרת הקולות רצים לפי שעון אמיתי, והמשחק לפי צעדים */ window.AudioContext = undefined; window.webkitAudioContext = undefined; }, DURS);\nawait page.goto(server.url + '?test&rstill&crew&crewvoice'")
rep("fs.mkdirSync(SHOTS, { recursive: true });",rec+"fs.mkdirSync(SHOTS, { recursive: true });")
# מעבר אוטומטי (bridge.chain/cut) מתחיל כמה צעדים אחרי G — מחכים עד 12 שנ'
rep("  await step(5);\n  s = await st();\n  if (!s.a || s.a.id !== id)","  await step(5);\n  s = await st();\n  for (let k = 0; k < 24 && (!s.a || s.a.id !== id); k++) { await step(30); s = await st(); }\n  if (!s.a || s.a.id !== id)")
m=re.search(r"    const r = await playMission\(id\);\n",s)
if not m: sys.exit('אין playMission')
s=s[:m.end()]+"    { const d = await ev(() => { const R = window.__REC; const o = { rows: R.rows, ev: R.ev }; R.rows = []; R.ev = []; return o; }); DUMP.missions[id] = { ...d, ok: r, fails: d.ev.filter((e) => e[1] === 'mission:failed').map((e) => e[2].slice(0, 60)), notes: [] }; fs.writeFileSync(OUT, JSON.stringify(DUMP)); }\n"+s[m.end():]
open(sys.argv[2],'w').write(s)
