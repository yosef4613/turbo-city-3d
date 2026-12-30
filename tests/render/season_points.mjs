// נקודות הצילום של העונות: from/to = POI + היסט, או מקום מוחלט; chase — רכב השחקן
export const POINTS = {
  hills: { from: { poi: 'hills_lookout', dx: -25, dy: 30, dz: 20 }, to: { poi: 'city_square', dy: 30 }, fov: 46 },
  hillroad: { from: { dx: 3150, dz: 640, dy: 14 }, to: { dx: 3452, dz: 480, dy: 6 }, fov: 58 },
  park: { from: { dx: 1700, dz: 560, dy: 9 }, to: { dx: 1950, dz: 620, dy: 3 }, fov: 58 },
  street: { chase: { poi: 'city_square', dx: 50, dz: 118, heading: 0, steps: 60 } },
  suburb: { from: { dx: 2650, dz: 760, dy: 26 }, to: { dx: 2900, dz: 600, dy: 4 }, fov: 55 },
  fields: { from: { dx: 3480, dz: 2660, dy: 12 }, to: { dx: 3300, dz: 2820, dy: 1 }, fov: 58 },
  river: { from: { poi: 'river_bridge_suspension', dx: -260, dy: 7, dz: 70 }, to: { poi: 'river_bridge_suspension', dy: 14 }, fov: 58 },
  skyline: { from: { poi: 'river_bridge_suspension', dx: -70, dy: 36, dz: 40 }, to: { poi: 'city_square', dy: 45 }, fov: 55 },
  promenade: { from: { poi: 'promenade', dx: -6, dy: 3, dz: 70 }, to: { poi: 'promenade', dx: -70, dy: 2, dz: -260 }, fov: 60 },
  seat: { chase: { poi: 'city_square', dx: 50, dz: 118, heading: 0, steps: 60, cam: 'hood' } },
};
