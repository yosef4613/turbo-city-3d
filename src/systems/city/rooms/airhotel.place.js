// מלון שדה התעופה — לובי הקבלה וחדר (r8-lobbies). הדלת: באמצע הגגון (airport/landside/hotel.js). הפנים: airhotel.js.
export default ({ H }) => {
  const x = 1641, z = 3357;
  return {
    id: 'airhotel', name: 'מלון השדה', x, z, y: H(x, z - 2), row: ['קבלה', 'טרקלין', 'חדר 12'], icon: '🛎', hello: 'מלון השדה. הקבלה פתוחה 24 שעות, והמיטה רכה.',
    doors: [{ id: 'main', wx: x, wz: z, nx: 0, nz: -1, x, z: z - 2, heading: Math.PI, kind: 'glass', view: 'lobby', w: 5, depth: 1.2, color: '#2b2440', accent: '#e2c27a', to: { room: 'lobby', at: [0, -1.8], yaw: 0 } }],
  };
};
