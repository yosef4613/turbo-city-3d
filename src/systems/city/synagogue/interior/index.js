// בית הכנסת הגדול מבפנים. createInterior({ ctx, api, call, warn }) →
//   { state() 'out'|'entering'|'in'|'exiting', enter(), exit(), step(dt), frame(dt), pos(), walkTo(x,z,yaw,pitch), blocked(x,z), actions(), stats() }
export function createInterior() {
  return { state: () => 'out', enter: () => false, exit: () => false, step() {}, frame() {}, pos: () => null, walkTo: () => false, blocked: () => null, actions: () => [], stats: () => ({}) };
}
