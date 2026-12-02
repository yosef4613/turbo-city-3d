// מפת האטלס הראשי של המותגים בעיר (2048×2048, פיקסלים; [x, y, w, h], y — מלמעלה).
//   0..1024 × 0..1024      — 16 סמלי הקבוצות, 256×256 (על רקע צבע החולצה)
//   1024..2048 × 0..192    — שמות הקבוצות, 256×48 (16)
//   1024..2048 × 192..448  — לוח התוצאות (טקסט), 1024×256
//   1024..2048 × 448..576  — שלט האולם, 1024×128
//   1024..2048 × 576..884  — שלטי המעצב (apt-*, מקומיים), 512×102 (6)
//   1024..2048 × 900..1024 — צבעים אחידים 16×16 (עמודים, מסגרות, להבים ריקים)
//   0..2048 × 1024..2048   — מאגר שמות דינמי (רחובות, מקומות, רבעים), 288×48: ‏7 × 21 = 147 תאים
import { TEAMS } from '../../../../quarry/teams/meta.js';

export const SIZE = 2048;
export const TEAM_IDS = Object.keys(TEAMS);
export const FOOTBALL = TEAM_IDS.filter((id) => TEAMS[id].league === 'football');
export const BASKETBALL = TEAM_IDS.filter((id) => TEAMS[id].league === 'basketball');
export const crestCell = (i) => [(i % 4) * 256, Math.floor(i / 4) * 256, 256, 256];
export const teamNameCell = (i) => [1024 + (i % 4) * 256, Math.floor(i / 4) * 48, 256, 48];
export const SCORE = [1024, 192, 1024, 256];
export const ARENA = [1024, 448, 1024, 128];
export const LOCAL_IDS = ['apt-hotel', 'airport-taxi', 'island-marina', 'village-workshop', 'village-barn'];
export const localCell = (i) => [1024 + (i % 2) * 512, 576 + Math.floor(i / 2) * 102, 512, 102];
// צבעים אחידים
export const FLAT = { metal: '#8c949b', dark: '#1b1e21', blue: '#1d4f91', brown: '#6b4226', green: '#1e6b45', white: '#f2f2ee', pole: '#5d656c', yellow: '#f5b700' };
const FLAT_KEYS = Object.keys(FLAT);
export const flatCell = (k) => { const i = FLAT_KEYS.indexOf(k); return [1024 + i * 16, 904, 16, 16]; };
export const FLAT_ALL = FLAT_KEYS;
// מאגר השמות
export const POOL_W = 288, POOL_H = 48, POOL_COLS = 7, POOL_ROWS = 21;
export const poolCell = (i) => [(i % POOL_COLS) * POOL_W, 1024 + Math.floor(i / POOL_COLS) * POOL_H, POOL_W, POOL_H];
export const POOL_N = POOL_COLS * POOL_ROWS;
/** נקודת uv באמצע תא אחיד */
export function flatPt(atlas, k) { const [x, y, w, h] = flatCell(k); return [(x + w / 2) / atlas.size, (y + h / 2) / atlas.size]; }
