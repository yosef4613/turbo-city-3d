// "שומר האור" — הסיום: האור נדלק בחדר הפנס, ומהמרפסת האמיתית רואים את הספינה פונה מהסלעים. הסערה נרגעת, זלמן חוזר, והמגדלור דולק כמו תמיד.
import { PEOPLE } from './people.js';
import { ESC } from '../../../shared/escape_state.js';
import { SHELL } from './engine.js';
import { esc } from './ui.js';

const X = 196, Z = 2050, ZAL = 'keeper_zalman', PRIZE = 2500, AGAIN = 400;
export async function finale({ self, G, ctx, call, env, lm, mem, R, dropRoom }) {
  const S = G.S, fast = self.quick, wait = (ms) => self.wait(ms), ui = G.ui, gold = S.gold.length >= 5 || !!mem.gold, y0 = env.H(X, Z), Y = y0 - 0.5 + 28.35, sea = self.sea(), cam = (o) => call('render', 'setCameraOverride', o), alive = () => !G.dead;
  const line = async (who, text, ms, vid) => { if (!alive()) return; G.say(text, { who }); self.voice(vid, who, text); await self.skip(ms); }; let live = null; self.setLive((dt) => { if (live) live(dt); });
  // 1. בחדר: הלהבה, ואז חושך קצר ויוצאים למרפסת
  ui.closeAll(); ui.hush(); G.shown = false; ui.hud(''); ctx.emit('scene:cine', { on: true });
  // האלומה עוברת בדיוק דרך המצלמה שעל המרפסת: שם מראים רק את הפנס
  const beam = (on) => { const sc = call('render', 'scene'); if (sc) sc.traverse((o) => { if (o.name === 'lighthouse_beam' && o.children[0]) o.children[0].visible = on; }); }; call('ui', 'showObjective', ''); G.snd.sfx('ignite'); if (R && R.mech) { R.lh.busy = true; R.mech.lamp(true); R.lh.w = 0.5; R.shot({ x: 3.0, y: R.plan.storeys[4].y + 2.2, z: -1.6, fov: 62 }, { x: 0, y: R.plan.storeys[4].y + 1.8, z: -4.5 }, 1e9); } await wait(2600); if (!alive()) return;
  ui.shade(true); await wait(520); if (R) { dropRoom(); lm.rooms.exit(); } await wait(420); if (!alive()) return; const out = self.out(); if (out) out.show(true);
  // 2. מהים אל המגדלור: האור יוצא
  let t = 0; const from = { x: 118, y: 13, z: 1998 }; live = (dt) => { t += dt; cam({ x: from.x + t * 1.2, y: from.y + t * 0.5, z: from.z, lx: X, ly: Y - 4, lz: Z, fov: 42 }); }; live(0); ESC.gold = gold; ui.shade(false); await wait(1300); ESC.dark = false; G.snd.sfx('gold'); await wait(4200); if (!alive()) return;
  // 3. מהמרפסת: יוסף מסתכל על הספינה, והיא פונה
  ui.shade(true); await wait(420); if (!alive()) return; lm.decks.open('lighthouse_deck', { at: { x: X - 3.75, z: Z + 2.0, heading: -1.15 } }); beam(false); call('player', 'setControlEnabled', false); t = 0; let turn = 0;
  live = (dt) => { t += dt; turn = Math.min(1, Math.max(0, (t - 2.2) / 9)); sea.turn(turn); const p = sea.pos(); const dx = p.x - (X - 1.1), dz = p.z - (Z + 4.75), l = Math.hypot(dx, dz) || 1; cam({ x: X - 1.1, y: Y + 1.95, z: Z + 4.75, lx: X - 1.1 + (dx / l) * 30, ly: Y - 2.6, lz: Z + 4.75 + (dz / l) * 30, fov: 50 - turn * 6 }); call('ui', 'prompt', null); }; live(0); ui.shade(false);
  await line('יוסף', 'הם רואים את האור. הנה, הם פונים!', 3400, 'keeper.end.y1'); await wait(2600); if (!alive()) return; call('audio', 'play', 'shipHorn', { volume: 0.7 }); await line('ספינת הדואר', 'מגדלור, כאן ספינת הדואר. אנחנו רואים אתכם. תודה!', 4600, 'keeper.end.s1'); call('render', 'setWeather', 'clear', fast ? 0 : 9); await wait(1800); if (!alive()) return;
  // 4. לפנות בוקר ליד הדלת: זלמן ונתי
  ui.shade(true, 'לפנות בוקר'); await wait(1100); if (!alive()) return; beam(true); lm.decks.close(); self.setTod(5.15); call('player', 'teleport', 208.4, 2050.6, -1.35); const N = ctx.api('npc'), at = (x, z) => ({ x, z }), za = at(206.2, 2048.9), na = at(205.9, 2051.7);
  N.spawn(ZAL, { ...za, heading: 1.75, look: PEOPLE.keeper }); N.spawn('keeper_nati', { ...na, heading: 1.45, look: PEOPLE.boy }); t = 0; live = (dt) => { t += dt; sea.turn(1); cam({ x: 210.6 - t * 0.06, y: y0 + 2.0, z: 2053.7, lx: 206.4, ly: y0 + 1.45, lz: 2050, fov: 46 }); }; live(0); await wait(300); ui.shade(false);
  const talk = async (id, who, text, ms, vid) => { if (!alive()) return; try { N.talk(id, true, text, ms / 1000); } catch { /* */ } await line(who, text, ms, vid); try { N.talk(id, false); } catch { /* */ } };
  await talk(ZAL, 'זלמן', 'כל הסירות חזרו. ראינו את האור מהים, ואמרתי לדייגים: זה נתי.', 5200, 'keeper.end.z1'); await talk('keeper_nati', 'נתי', 'זה יוסף! אני שמרתי על הדלת.', 3200); await talk(ZAL, 'זלמן', 'שמרת יפה. ויוסף, הקומקום עוד חם? בוא, יש סיפור לספר.', 4600, 'keeper.end.z2'); if (!alive()) return;
  // 5. הסיכום והפרסים
  ctx.emit('scene:cine', { on: false });
  const sec = Math.round(S.t + S.pen), first = !mem.wins, st = G.stars(), best = mem.best, pay = first ? PRIZE : AGAIN; S.done = true; S.ready = false; mem.wins = (mem.wins || 0) + 1; mem.stars = Math.max(mem.stars || 0, st); if (!best || st > best.stars || (st === best.stars && sec < best.t)) mem.best = { t: sec, stars: st, mode: S.mode };
  call('economy', 'add', pay, 'escape:keeper'); call('goals', 'bump', 'keeper', 1); if (S.gold.length >= 10) mem.allShells = 1; if (S.gold.length >= 10 && !mem.shellCup) { mem.shellCup = 1; call('goals', 'bump', 'keeperShells', 1); }
  const star = (on) => `<svg viewBox="0 0 20 20" width="64"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill="${on ? '#ffcf4a' : 'none'}" stroke="#ffcf4a" stroke-width="1.2"/></svg>`;
  await G.dialog(`<div style="text-align:center">${[1, 2, 3].map((k) => star(st >= k)).join('')}<p style="font-size:22px">ספינת הדואר עקפה את הסלעים, וכל הסירות בבית.</p><div class="row" style="justify-content:center;gap:34px"><span>זמן <b>${esc(G.fmt(sec))}</b></span><span>${SHELL('#ffcf4a', '#8f6721', 24)} <b>${S.gold.length}/10</b></span><span>רמזים <b>${S.hints}</b></span><span>פרס <b>₪${pay.toLocaleString('he-IL')}</b></span></div>${first ? '<p>גביע "שומר האור" מחכה על המדף בבית.</p>' : ''}${S.gold.length >= 10 ? '<p>וגם צדף זהב. במגדלור, בחדר הפנס, יש עכשיו מתג לאור זהוב.</p>' : `<p class="muted">נשארו ${10 - S.gold.length} צדפי זהב למצוא. אפשר לשחק שוב.</p>`}</div><div class="row" style="justify-content:center"><button type="button" class="gold" data-v="ok">לחזור אל העיר</button></div>`, { title: 'האור חזר!', id: 'end' });
}
export const cleanup = (ctx) => { try { ctx.api('render').scene().traverse((o) => { if (o.name === 'lighthouse_beam' && o.children[0]) o.children[0].visible = true; }); } catch { /* */ } try { ctx.api('npc').despawn(ZAL); } catch { /* */ } };
