import { open } from './lib.mjs';
const g = await open('?nosave');
const { page, sleep, shot, hud, key } = g;
await key('Enter'); // משחק חדש
await sleep(1500); console.log('אחרי Enter:', await hud());
await shot('s1_02_after_newgame');
await sleep(6000); await shot('s1_03_film6s'); console.log('סרט 6 שנ׳:', await hud());
await sleep(10000); await shot('s1_04_film16s');
await key('Enter'); // דילוג
await sleep(1500); await shot('s1_05_after_skip1'); console.log('אחרי דילוג:', await hud());
await sleep(5000); await shot('s1_06_after_skip6'); console.log('אחרי דילוג 6:', await hud());
await sleep(8000); await shot('s1_07_after_skip14'); console.log('אחרי דילוג 14:', await hud());
console.log('לוג:', g.log.slice(0, 10).join('\n'));
await g.close();
