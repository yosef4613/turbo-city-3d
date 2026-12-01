// שמירת המשחק: אוסף save() מכל מערכת + השעון, ושומר ב-localStorage תחת 'save.<slot>'.
// מבנה: { v, at, clock, systems: { <id>: <slice> } }. גרסה ישנה/פגומה — מתעלמים ומתחילים מחדש.
// אירועים: 'core:saved' {slot} · 'core:loaded' {slot} · 'core:save-failed' {slot}
export const SAVE_VERSION = 1;

export function createSaveManager({ storage, systems, clock, bus }) {
  return {
    save(slot = 'auto') {
      const data = { v: SAVE_VERSION, at: Date.now(), clock: clock.save(), systems: systems.saveAll() };
      const ok = storage.set('save.' + slot, data);
      bus.emit(ok ? 'core:saved' : 'core:save-failed', { slot });
      return ok;
    },
    load(slot = 'auto') {
      const data = storage.get('save.' + slot);
      if (!data || data.v !== SAVE_VERSION) return false;
      clock.load(data.clock);
      systems.loadAll(data.systems || {});
      bus.emit('core:loaded', { slot });
      return true;
    },
    has(slot = 'auto') {
      const d = storage.get('save.' + slot);
      return !!(d && d.v === SAVE_VERSION);
    },
    info(slot = 'auto') {
      const d = storage.get('save.' + slot);
      return d && d.v === SAVE_VERSION ? { at: d.at, day: d.clock && d.clock.day } : null;
    },
    remove(slot = 'auto') { storage.remove('save.' + slot); },
  };
}
