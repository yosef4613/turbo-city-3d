// הדיג מהחוף — שלד (ההטלה והציור בדרך)
export function createShore() {
  let on = false, spot = null;
  const hud = { keys: () => null };
  return { hud, scene: null, active: () => on, start(s) { on = true; spot = s; }, stop() { on = false; spot = null; }, state: () => ({ phase: on ? 'aim' : 'idle', spot: spot && spot.id }), update() {}, frame() {}, snapshot: () => ({}), dispose() {} };
}
