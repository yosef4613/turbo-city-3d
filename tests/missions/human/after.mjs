// אחרי הסיום: דף חדש, נוסעים, עובדים, שוב דף חדש
export async function after(h, { reload, bad }) {
  const look = async (n) => { const s = await h.status(true); console.log(`   אחרי: ${n} · ${s.mode} ${s.v ? s.v.type : ''} (${Math.round(s.p.x)},${Math.round(s.p.z)}) · ₪${s.money} · "${s.objective || ''}" · הבא: ${s.next} · ${JSON.stringify(s.prompt || '')}`); await h.shot('after_' + n); await bad('אחרי ' + n); return s; };
  await look('0'); for (let k = 1; k <= 3; k++) { await h.step(60 * 12); await look('t' + k); }
  await reload('אחרי הסיום'); await look('reload');
  const av = (await h.status(true)).avail; console.log('   זמין:', av.map((a) => a.id).join(' '));
  await h.nearestCar(400); await look('car');
  const j = (await h.status(true)).avail.filter((a) => /^job:(taxi|delivery)/.test(a.id) && a.x != null).sort((a, b) => a.x - b.x)[0];
  if (j) { // נוסעים אל הסמן, מחכים שהטלפון של הסיפור יפסיק לצלצל, וקוראים מה G עושה
    await h.driveTo(j, { stopShort: 6 }); for (let k = 0; k < 40 && /על הקו/.test((await h.status(true)).next || ''); k++) await h.step(60);
    await look('at_job');
    await h.tap('mission'); await h.step(30); await look('G1'); await h.tap('mission'); await h.step(60); // G — הסיפור; G שוב — העבודה, כמו שכתוב
    const now = (await h.status()).a; console.log('   אחרי G שני: ' + (now && now.id));
    const r = await h.play(now ? now.id : j.id, { running: !!now, maxFails: 2, guard: 200 }); console.log('   עבודה', now && now.id, r.ok, r.why || '', r.secs); await look('job'); }
  await reload('אחרי עבודה'); await look('end');
}
