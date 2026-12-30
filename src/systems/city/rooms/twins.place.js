// מגדלי התאומים — הכניסה מבחוץ: בצד הצפוני של המגדל המערבי, מתחת לחופה (r4-inside-towers).
import { twinCenters, EXTRA } from '../skytower/layout.js';

export default ({ H }) => {
  const [c] = twinCenters(), R = EXTRA.twins.R;
  // קצה הכוכב הצפוני נמצא ב-R מהמרכז; הדלת ממש לפניו, ויוסף עומד מתחת לחופה
  const wz = c[1] - R - 0.15, door = { x: c[0], z: wz - 2.2, wx: c[0], wz, nx: 0, nz: -1, heading: Math.PI };
  return {
    id: 'twins', name: 'מגדלי התאומים', x: c[0], z: c[1], y: H(door.x, door.z), sub: 'נכנסים…', row: ['לובי', 'קומה 29', 'גשר השמיים', 'טרקלין'], icon: '▥',
    bg: 'radial-gradient(ellipse at 50% 40%,#3a5f86 0%,#172d45 55%,#081220 100%)',
    hello: 'מגדלי התאומים — כרטיס מבקר בדלפק האבטחה, ואז למעליות',
    anchors: {
      twins_security: { room: 'lobby', at: [5.9, -5], yaw: Math.PI / 2 }, twins_board: { room: 'lobby', at: [-8.4, -6], yaw: -Math.PI / 2 },
      twins_manager: { room: 'office', at: [-1.5, -7], yaw: 0 }, twins_meeting: { room: 'meeting', at: [7.2, -11.2], yaw: 0 },
      twins_model: { room: 'lounge', at: [-4, -4.2], yaw: 0 },
    },
    doors: [{ id: 'main', ...door, camWall: true, kind: 'glass', view: 'towers', w: 4, color: '#3d5a75', accent: '#dcebff', label: 'מגדלי התאומים · כניסה', to: { room: 'lobby', at: [0, -1.8], yaw: 0 } }],
  };
};
