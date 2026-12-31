// הקומות לפי מספר: 0 המערה · 1 האי · 2 מגורי השומר · 3 המפות והרדיו · 4 חדר השעון · 5 חדר הפנס
import island from './l1_island.js';
import quarters from './l2_quarters.js';
import clockwork from './l4_clockwork.js';
export const LEVELS = { 1: island, 2: quarters, 4: clockwork };
