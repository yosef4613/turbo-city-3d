// הגדרות השחקן (נשמרות בנפרד מהמשחק השמור). שינוי → 'settings:changed' {key, value}.
export const DEFAULT_SETTINGS = {
  quality: 'high', // high | medium | low — render קובע לפיה צללים, postfx, מרחק ציור
  volumeMaster: 0.8,
  volumeMusic: 0.6,
  volumeSfx: 0.8,
  volumeVoice: 0.9,
  radioStation: 'kol_turbo', // kol_turbo | classic | simcha | off
  mouseSensitivity: 1,
  invertY: false,
  showFps: false,
  speedUnit: 'kmh',
  minimapZoom: 1,
  timeScale: 1, // דקות משחק לשנייה אמיתית
};

export function createSettings(storage, bus) {
  const s = { ...DEFAULT_SETTINGS, ...(storage.get('settings') || {}) };
  return {
    get: (k) => s[k],
    all: () => ({ ...s }),
    set(k, v) {
      if (s[k] === v) return;
      s[k] = v;
      storage.set('settings', s);
      bus.emit('settings:changed', { key: k, value: v });
    },
    reset() {
      Object.assign(s, DEFAULT_SETTINGS);
      storage.set('settings', s);
      bus.emit('settings:changed', { key: '*', value: null });
    },
  };
}
