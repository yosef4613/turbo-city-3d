// רשימת 12 המערכות. הסדר כאן קובע את סדר ה-update וה-frame (אחרי מיון לפי needs).
// primary = index.js (המערכת המלאה), fallback = fallback.js (גרסת הגיבוי שתמיד עובדת).
// מערכת חדשה / needs חדש — רק דרך המתאם (PLAN.md).
import corePrimary from '../systems/core/index.js';
import coreFallback from '../systems/core/fallback.js';
import renderPrimary from '../systems/render/index.js';
import renderFallback from '../systems/render/fallback.js';
import worldPrimary from '../systems/world/index.js';
import worldFallback from '../systems/world/fallback.js';
import cityPrimary from '../systems/city/index.js';
import cityFallback from '../systems/city/fallback.js';
import vehiclesPrimary from '../systems/vehicles/index.js';
import vehiclesFallback from '../systems/vehicles/fallback.js';
import playerPrimary from '../systems/player/index.js';
import playerFallback from '../systems/player/fallback.js';
import trafficPrimary from '../systems/traffic/index.js';
import trafficFallback from '../systems/traffic/fallback.js';
import missionsPrimary from '../systems/missions/index.js';
import missionsFallback from '../systems/missions/fallback.js';
import economyPrimary from '../systems/economy/index.js';
import economyFallback from '../systems/economy/fallback.js';
import policePrimary from '../systems/police/index.js';
import policeFallback from '../systems/police/fallback.js';
import audioPrimary from '../systems/audio/index.js';
import audioFallback from '../systems/audio/fallback.js';
import uiPrimary from '../systems/ui/index.js';
import uiFallback from '../systems/ui/fallback.js';
import homePrimary from '../systems/home/index.js';
import homeFallback from '../systems/home/fallback.js';
import npcPrimary from '../systems/player/npc/lazy.js';
import npcFallback from '../systems/player/npc/fallback.js';
import growthPrimary from '../systems/growth/lazy.js';
import growthFallback from '../systems/growth/fallback.js';
import farmPrimary from '../systems/farm/lazy.js';
import farmFallback from '../systems/farm/fallback.js';
import safariPrimary, { fallback as safariFallback } from '../systems/safari/lazy.js';
import pedsPrimary from '../systems/peds/index.js';
import pedsFallback from '../systems/peds/fallback.js';
import animalsPrimary, { fallback as animalsFallback } from '../systems/animals/index.js';
import airPrimary from '../systems/air/lazy.js';
import airFallback from '../systems/air/fallback.js';
import boatsPrimary from '../systems/boats/lazy.js';
import boatsFallback from '../systems/boats/fallback.js';
import lifePrimary, { fallback as lifeFallback } from '../systems/life/index.js';
import mooredPrimary, { fallback as mooredFallback } from '../systems/boats/moored.js';
import fishingPrimary from '../systems/fishing/index.js';
import fishingFallback from '../systems/fishing/fallback.js';
import skyPrimary, { fallback as skyFallback } from '../systems/sky/index.js';
import taxiPrimary, { fallback as taxiFallback } from '../systems/taxi/index.js';
import goalsPrimary from '../systems/goals/index.js';
import goalsFallback from '../systems/goals/fallback.js';
import depotsPrimary, { fallback as depotsFallback } from '../systems/depots/index.js';
import landlotsPrimary, { fallback as landlotsFallback } from '../systems/landlots/index.js';
import sealifePrimary, { fallback as sealifeFallback } from '../systems/sealife/index.js';

export const REGISTRY = [
  { id: 'core', name: 'ליבה', needs: [], primary: corePrimary, fallback: coreFallback },
  { id: 'render', name: 'ציור ואווירה', needs: ['core'], primary: renderPrimary, fallback: renderFallback },
  { id: 'world', name: 'עולם ושטח', needs: ['render'], primary: worldPrimary, fallback: worldFallback },
  { id: 'city', name: 'בניינים וכבישים', needs: ['world'], primary: cityPrimary, fallback: cityFallback },
  { id: 'vehicles', name: 'כלי רכב', needs: ['world', 'city'], primary: vehiclesPrimary, fallback: vehiclesFallback },
  { id: 'player', name: 'השחקן והמצלמה', needs: ['vehicles'], primary: playerPrimary, fallback: playerFallback },
  { id: 'traffic', name: 'תנועה', needs: ['city', 'vehicles'], primary: trafficPrimary, fallback: trafficFallback },
  { id: 'economy', name: 'כסף ומוסך', needs: ['core'], primary: economyPrimary, fallback: economyFallback },
  { id: 'farm', name: 'חוות טורבו', needs: ['world', 'economy'], primary: farmPrimary, fallback: farmFallback }, // r5-farm — לפני ui: ה-F ליד שדה שייך לחווה
  { id: 'safari', name: 'ספארי טורבו', needs: ['world', 'economy'], primary: safariPrimary, fallback: safariFallback }, // r8-safari — לפני ui, כמו החווה
  { id: 'missions', name: 'משימות וסיפור', needs: ['player', 'economy'], primary: missionsPrimary, fallback: missionsFallback },
  { id: 'police', name: 'משטרה', needs: ['player'], primary: policePrimary, fallback: policeFallback },
  { id: 'audio', name: 'קול ורדיו', needs: ['core'], primary: audioPrimary, fallback: audioFallback },
  { id: 'ui', name: 'ממשק וטלפון', needs: ['core'], primary: uiPrimary, fallback: uiFallback },
  { id: 'home', name: 'הבית של יוסף', needs: ['player'], primary: homePrimary, fallback: homeFallback },
  { id: 'growth', name: 'מוסך טורבו גדל', needs: ['world', 'economy'], primary: growthPrimary, fallback: growthFallback },
  { id: 'npc', name: 'דמויות הסיפור', needs: ['player', 'audio', 'ui'], primary: npcPrimary, fallback: npcFallback },
  { id: 'peds', name: 'הולכי רגל', needs: ['city', 'player'], primary: pedsPrimary, fallback: pedsFallback }, // r3-pedestrians
  { id: 'animals', name: 'בעלי חיים', needs: ['city', 'player', 'peds'], primary: animalsPrimary, fallback: animalsFallback }, // r7-animals
  { id: 'air', name: 'טורבו אוויר', needs: ['player', 'economy'], primary: airPrimary, fallback: airFallback }, // r5-air-shop
  { id: 'sky', name: 'השמיים', needs: ['vehicles', 'player', 'economy', 'ui', 'air'], primary: skyPrimary, fallback: skyFallback }, // r9-sky — מצנחים, כדורים פורחים וספינת אוויר
  { id: 'boats', name: 'חנות הסירות והמעגן', needs: ['vehicles', 'player', 'economy'], primary: boatsPrimary, fallback: boatsFallback }, // r5-boats
  { id: 'life', name: 'החיים ברחוב', needs: ['city', 'player', 'peds', 'ui'], primary: lifePrimary, fallback: lifeFallback }, // r8-life
  { id: 'fishing', name: 'הדיג', needs: ['world', 'player', 'economy', 'ui'], primary: fishingPrimary, fallback: fishingFallback }, // r5-fish-core
  { id: 'sealife', name: 'הים החי', needs: ['render', 'world', 'player', 'fishing'], primary: sealifePrimary, fallback: sealifeFallback }, // r8-reef
  { id: 'depots', name: 'החניונים והתחנה המרכזית', needs: ['city', 'vehicles', 'player'], primary: depotsPrimary, fallback: depotsFallback }, // r9-depots
  { id: 'landlots', name: 'חניוני שדה התעופה', needs: ['city', 'vehicles', 'player'], primary: landlotsPrimary, fallback: landlotsFallback }, // r10-landside
  { id: 'moored', name: 'הסירות החונות', needs: ['vehicles', 'player', 'traffic'], primary: mooredPrimary, fallback: mooredFallback }, // r6-moored
  { id: 'taxi', name: 'מוניות טורבו', needs: ['vehicles', 'player', 'traffic', 'economy', 'missions', 'ui'], primary: taxiPrimary, fallback: taxiFallback }, // r10-taxi — מונית לכל מקום, מהטלפון ומהמפה
  { id: 'goals', name: 'מטרות והישגים', needs: ['player', 'economy', 'missions', 'ui', 'home', 'fishing', 'animals'], primary: goalsPrimary, fallback: goalsFallback }, // r8-goals — אחרונה: קוראת מכולן
];
