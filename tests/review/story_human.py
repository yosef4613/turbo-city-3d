# מחבר את הבוטים שב-worktree הזמני אל הנהיגה בקצב אדם (story_human_page.js). רק נהיגה רגילה: מירוץ, מרדף, מעקב וסירה נשארים כמו שהיו.
# שימוש: python3 story_human.py <worktree>
import re, sys, pathlib
W = pathlib.Path(sys.argv[1]) / 'tests/missions'
def sub(f, pairs):
    p = W / f; s = p.read_text()
    for a, b in pairs:
        n = s.count(a)
        if n != 1: sys.exit(f'{f}: "{a[:60]}" נמצא {n} פעמים')
        s = s.replace(a, b)
    p.write_text(s)
OK = "window.__hv && !o.race && !o.chase && (o.speed || 20) > 18 && (o.speed || 20) < 23"
def bot(f, aim, vm, s, extra=()):
    sub(f, [(aim[0], aim[1]), (vm, vm + f" if ({OK}) {{ const h = window.__hv.cap(vid, at, {s}, total, err); if (h != null) vmax = h; }} else if (window.__hv) window.__hv.wait = false;"),
            ('if (spd < 0.8 &&', 'if (!(window.__hv && window.__hv.wait) && spd < 0.8 &&'), *extra])
C = "(curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);"
A = lambda s: f"window.__hv ? window.__hv.aim(vid, at({s} + look), at, {s} + look) : at({s} + look)"
bot('ch12_play.mjs', ("const tp = at(s + look);", f"const tp = {A('s')};"), f"let vmax = (o.speed || 20) * {C}", 's')
bot('ch34_play.mjs', ("const tp = at(st.s + look);", f"const tp = {A('st.s')};"), f"let vmax = (o.speed || 19) * {C}", 'st.s')
bot('play_ch56.mjs', ("const tp = at(s + look), err", f"const tp = {A('s')}, err"), f"let vmax = (o.speed || 20) * {C}", 's')
# human/ כבר עוקף לבד: רק המהירות
sub('human/inpage.js', [("(curv > 1.2 ? 0.32 : curv > 0.7 ? 0.45 : curv > 0.35 ? 0.7 : 1);", "(curv > 1.2 ? 0.32 : curv > 0.7 ? 0.45 : curv > 0.35 ? 0.7 : 1); if (window.__hv && !boat && !o.race && !o.chase && (o.speed || 19) > 18 && (o.speed || 19) < 23) { const h = window.__hv.speed(vid, at, s, total, err); if (h != null) vmax = h; }")])
# "E — רד מהסירה" (need: ashore): קודם אל המזח, ואז יורדים
sub('human/human.mjs', [("    if (a.need === 'foot') { await h.exitCar(); return; }", "    if (a.need === 'ashore') { if (/^E/.test(a.objective || '') || !a.target) await h.exitCar(); else await h.driveTo(a.target, { stopShort: 4 }); return; }\n    if (a.need === 'foot') { await h.exitCar(); return; }")])
sub('ch34_play.mjs', [("if (/^E — /.test(obj) && !a.need)", "if (/^E — /.test(obj) && (!a.need || a.need === 'ashore'))")])
sub('play_ch56.mjs', [("    if (a.need === 'foot') { await tap('use'); await run(100); continue; }", "    if (a.need === 'foot' || (a.need === 'ashore' && /^E/.test(a.objective))) { await tap('use'); await run(100); continue; }"), ("(a.need && a.target))", "(a.need && a.need !== 'ashore' && a.target))")])
print('הבוטים נוהגים בקצב אדם')
