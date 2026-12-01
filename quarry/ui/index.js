/* ===== quarry/ui/index.js — הממשק: צבעים ו-CSS, הטלפון, מסך הטעינה והלוגו (טורבו סיטי 3D, סבב 1) ===== */
export { TC_COLORS, STATUS_COLORS, BASE, PHONE_COLORS, CSS, injectStyles } from './styles.js';
export { ICONS, PHONE_APPS, PHONE_APPS_OLD, drawIcon, drawAppTile, buildPhone } from './phone.js';
export { createLoading } from './loading.js';
export { tcNv64, TCNV64_A, makeLogo, mountLogo, drawLogo, logoReady, logoState, LOGO_W, LOGO_H } from './logo.js';
