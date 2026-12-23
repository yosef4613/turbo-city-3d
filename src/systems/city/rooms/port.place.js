// הנמל — מחסן 228 ליד שער הנמל. הדלת בקיר הדרומי, זה שפונה לשער.
export default ({ world, H, edgeDoor }) => {
  const b = (world.buildings || []).find((q) => q.id === 228); if (!b) return null;
  const gate = (world.poi || []).find((p) => p.id === 'port_gate') || { x: 1400, z: 2802 };
  const d = edgeDoor(b.poly, { near: { x: gate.x + 4, z: gate.z }, out: 2.2 });
  return {
    id: 'port', name: 'מחסן הנמל', x: d.x, z: d.z, y: H(d.x, d.z), sub: 'נכנסים…', row: ['מחסן', 'משרד', 'בקרה'], icon: '⚓', bg: 'radial-gradient(ellipse at 50% 40%,#2f5d7a 0%,#15313f 55%,#08161e 100%)',
    hello: 'מחסן 228: המשרד של יעקב משמאל, ובקצה המבוא מדרגות לחדר הבקרה',
    doors: [{ id: 'main', ...d, kind: 'bay', view: 'depot', w: 6, color: '#2f4f66', label: 'נמל · מחסן 228', to: { room: 'warehouse', at: [4, -1.8], yaw: 0 } }],
  };
};
