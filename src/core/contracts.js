// רשימת פונקציות ה-api של כל מערכת — הצורה המכונה של PLAN.md סעיף 12. בדיקת העלייה מוודאת שגם המימוש המלא
// וגם הגיבוי מספקים את כולן (__TC3D.contract()). מותר להוסיף פונקציות — רק דרך המתאם (ועדכון PLAN.md).
export const API_CONTRACT = {
  core: ['mode', 'setMode', 'pause', 'resume', 'togglePause', 'save', 'load', 'hasSave', 'newGame', 'time', 'setTime', 'setTimeScale'],
  render: ['scene', 'camera', 'renderer', 'canvas', 'sceneTarget', 'hasWebGL', 'add', 'remove', 'weather', 'setWeather', 'wetness', 'sunDirection', 'isNight', 'envMap', 'quality', 'stats', 'setCameraOverride', 'registerMaterial'],
  world: ['data', 'size', 'heightAt', 'normalAt', 'isWater', 'waterLevel', 'surfaceAt', 'district', 'pois', 'poi', 'spawn', 'parkedSpawns', 'raycastGround'],
  city: ['roadGraph', 'nearestRoad', 'onRoad', 'route', 'routeLength', 'collidersNear', 'raycast', 'heightOnRoad', 'signals', 'signalState', 'buildingCount', 'breakProp'],
  vehicles: ['types', 'spec', 'spawn', 'despawn', 'get', 'list', 'nearest', 'setControls', 'setDriver', 'teleport', 'repair', 'setUpgrades', 'attachTow', 'detachTow', 'object3d', 'telemetry', 'setSiren', 'setLights'],
  player: ['mode', 'position', 'vehicle', 'enter', 'exit', 'teleport', 'setControlEnabled', 'controlEnabled', 'nearPois', 'cameraCut', 'cameraMode'],
  traffic: ['count', 'density', 'setDensity', 'signal', 'clearArea', 'isAi', 'spawnAi', 'release', 'transit', 'boardBus'],
  missions: ['list', 'available', 'active', 'start', 'advance', 'complete', 'fail', 'abort', 'trigger', 'register', 'isDone', 'progress', 'flag', 'setFlag', 'jobs', 'startJob'],
  economy: ['money', 'can', 'add', 'spend', 'upgradeCatalog', 'upgrades', 'buyUpgrade', 'repairCost', 'repair', 'paint', 'businesses', 'buyBusiness', 'canBuyHere', 'buy', 'own', 'till', 'unlock', 'unlocked', 'career'],
  police: ['wanted', 'setWanted', 'addHeat', 'clear', 'units', 'setEnabled', 'searchArea'],
  audio: ['play', 'stop', 'engine', 'unlock', 'stations', 'station', 'setStation', 'nextStation', 'nowPlaying', 'ticker', 'say', 'speaking', 'stopVoice', 'ctxState', 'preload', 'lineReady', 'line', 'choir', 'choirSkip', 'choirDock'],
  npc: ['spawn', 'despawn', 'scene', 'talk', 'lookAt', 'walkTo', 'converse', 'conversing', 'list', 'get'],
  growth: ['stage', 'info', 'stages', 'invest', 'grant', 'pois', 'poi', 'index', 'lot', 'site', 'setStage', 'finishBuild', 'fleet', 'interior'],
  farm: ['info', 'plots', 'plot', 'markets', 'near', 'sow', 'work', 'buySeed', 'sell', 'price', 'setPref', 'tractor', 'openShop', 'grow', 'draw'],
  safari: ['info', 'animals', 'near', 'site', 'herds', 'gate', 'ready', 'status', 'list'],
  boats: ['models', 'model', 'berths', 'show', 'owned', 'boat', 'boatOf', 'vehicleOf', 'buy', 'sell', 'rename', 'refuel', 'fuel', 'order', 'job', 'tryBoat', 'endTry', 'trying', 'gear', 'spawn', 'guest', 'release', 'calm', 'dock', 'info', 'openShop', 'openBerth', 'pier', 'preview', 'takeView', 'atPier', 'catalog', 'can', 'canOrder', 'statsOf', 'upMax', 'upPrice'],
  moored: ['take', 'boat', 'list', 'taken'],
  home: ['poi', 'pois', 'info', 'inside', 'enter', 'exit', 'sleep', 'saveHere', 'nearDoor', 'stats', 'walkTo'],
  air: ['catalog', 'model', 'owned', 'buy', 'sell', 'look', 'bring', 'licenses', 'canFly', 'session', 'start', 'stop', 'openCatalog', 'info'],
  taxi: ['open', 'order', 'quote', 'reason', 'arrive', 'stopHere', 'abort', 'busy', 'keys', 'state', 'recent'],
  sky: ['busy', 'abort', 'tryJump', 'keys', 'state', 'info'],
  fishing: ['spots', 'nearest', 'addSpot', 'start', 'stop', 'state', 'creel', 'sell', 'log', 'licence', 'grantLicence', 'land', 'lost', 'engine', 'load', 'hold', 'keys'],
  goals: ['list', 'areas', 'nearest', 'count', 'xp', 'bump', 'mark', 'seen', 'stat', 'check', 'totals', 'percent', 'careers', 'arm', 'disarm', 'golds', 'photo', 'photoOpen', 'shelf', 'album', 'frames'],
  ui: ['toast', 'subtitle', 'showObjective', 'hideObjective', 'setMarker', 'removeMarker', 'markers', 'setGps', 'phoneMessage', 'openPhone', 'closePhone', 'openMap', 'closeMap', 'isOpen', 'choice', 'closeChoice', 'fade'],
};

// מחזיר { id: [חסרות] } — ריק כשהכול תקין
export function checkContracts(entries) {
  const missing = {};
  for (const [id, names] of Object.entries(API_CONTRACT)) {
    const e = entries.get(id);
    const api = e && e.impl && e.impl.api;
    const miss = names.filter((n) => !api || typeof api[n] !== 'function');
    if (miss.length) missing[id] = miss;
  }
  return missing;
}
