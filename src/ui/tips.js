/* ===== src/ui/tips.js — כרטיסי הטיפים של מסך הטעינה =====
   מהמשחק הקודם: 009c_loading.js (דרך quarry/ui/loading.js) — האיורים בקוד (מחרוזות SVG, בלי קובצי תמונה), הכותרות
   והטקסטים, והחלפה כל 5 שנ'. הותאם ל-3D: המקשים של המשחק החדש (E — רכב, F — פעולה, P — טלפון; למבנים נכנסים בהליכה), הסיפור החדש,
   וארבעה כרטיסים חדשים באותו סגנון (ניטרו ובלם, G — משימה, F1 — עזרה, C — מצלמה).
   נטען בעצלתיים מ-src/ui/loading.js (import), כמו הלוגו. mountTips(box, {sec}) → { stop(), next(), state() } ===== */
const FONT = '"Segoe UI","Noto Sans Hebrew",Arial,sans-serif';
/* ---------- מהמחצבה, כמו שהוא: עזרי הציור (K מקש, B בניין, car, man, sv, ROAD, GROUND), כל הכרטיסים, וה-defs ---------- */
 
 /* ---------- the drawing helpers (SVG strings, the colours of the logo; 3/4: the roof, and the south face under it) ---------- */
 function K(x,y,ch,s){s=s||1;var w=34*s,f=(ch.length>1?15:20)*s;return'<g><rect x="'+x+'" y="'+(y+3*s)+'" width="'+w+'" height="'+w+'" rx="'+7*s+'" fill="#7a3d00" opacity=".55"/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+w+'" rx="'+7*s+'" fill="url(#ldKey)" stroke="#fff3c4" stroke-width="'+1.2*s+'"/><text x="'+(x+w/2)+'" y="'+(y+w/2+f*.36)+'" font-family="Arial" font-weight="900" font-size="'+f+'" text-anchor="middle" fill="#2a1500">'+ch+'</text></g>'}
 function B(x,y,w,d,hh,roof,face,win,o){o=o||{};var s='<rect x="'+x+'" y="'+(y+d)+'" width="'+w+'" height="'+hh+'" fill="'+face+'"/><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+d+'" fill="'+roof+'"/><rect x="'+x+'" y="'+(y+d)+'" width="'+w+'" height="3" fill="#000" opacity=".22"/>';
  if(win){var cols=Math.max(1,Math.floor((w-6)/(o.ww||11))),rows=Math.max(1,Math.floor((hh-8)/(o.wh||12)));for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){var lit=((c*7+r*3+x)%5)<2;s+='<rect x="'+(x+5+c*(o.ww||11))+'" y="'+(y+d+6+r*(o.wh||12))+'" width="'+((o.ww||11)-5)+'" height="'+((o.wh||12)-6)+'" rx="1" fill="'+(lit?win:'#16324e')+'"'+(lit&&o.tw?' class="tw" style="--tw:'+(2+((c+r)%4))+'s"':'')+'/>'}}
  return s}
 function car(x,y,col,o){o=o||{};var s=o.s||1,w=58*s,hh=26*s;return'<g transform="translate('+x+' '+y+')"><ellipse cx="'+w/2+'" cy="'+(hh+5*s)+'" rx="'+w*.55+'" ry="'+5*s+'" fill="#000" opacity=".3"/>'+
  '<rect x="0" y="'+8*s+'" width="'+w+'" height="'+(hh-6*s)+'" rx="'+7*s+'" fill="'+col+'"/><rect x="'+10*s+'" y="0" width="'+w*.58+'" height="'+15*s+'" rx="'+5*s+'" fill="'+col+'" stroke="#000" stroke-opacity=".18"/>'+
  '<rect x="'+13*s+'" y="'+2.5*s+'" width="'+w*.24+'" height="'+8*s+'" rx="2" fill="#bfe9ff" opacity=".9"/><rect x="'+(15*s+w*.25)+'" y="'+2.5*s+'" width="'+w*.24+'" height="'+8*s+'" rx="2" fill="#9fd6f5" opacity=".9"/>'+
  '<rect x="'+(w-5*s)+'" y="'+12*s+'" width="'+4*s+'" height="'+5*s+'" rx="1" fill="#fff6c8"/><rect x="'+1*s+'" y="'+12*s+'" width="'+3.5*s+'" height="'+5*s+'" rx="1" fill="#ff5a4a"/>'+
  '<circle cx="'+13*s+'" cy="'+(hh+1*s)+'" r="'+5.5*s+'" fill="#111a24"/><circle cx="'+(w-13*s)+'" cy="'+(hh+1*s)+'" r="'+5.5*s+'" fill="#111a24"/><circle cx="'+13*s+'" cy="'+(hh+1*s)+'" r="'+2.2*s+'" fill="#8a9bb0"/><circle cx="'+(w-13*s)+'" cy="'+(hh+1*s)+'" r="'+2.2*s+'" fill="#8a9bb0"/>'+
  (o.door?'<path d="M'+(w*.5)+' '+9*s+'l'+10*s+' '+(-6*s)+'v'+16*s+'l'+(-10*s)+' '+4*s+'z" fill="'+col+'" stroke="#fff" stroke-opacity=".5"/>':'')+'</g>'}
 function man(x,y,o){o=o||{};var s=o.s||1,sh=o.shirt||'#ff970c';return'<g transform="translate('+x+' '+y+')"><ellipse cx="0" cy="'+30*s+'" rx="'+8*s+'" ry="'+2.6*s+'" fill="#000" opacity=".3"/><rect x="'+(-4.5*s)+'" y="'+17*s+'" width="'+3.6*s+'" height="'+13*s+'" rx="1.5" fill="#26364a"/><rect x="'+0.9*s+'" y="'+17*s+'" width="'+3.6*s+'" height="'+13*s+'" rx="1.5" fill="#26364a"/>'+
  '<rect x="'+(-6*s)+'" y="'+5*s+'" width="'+12*s+'" height="'+14*s+'" rx="'+4*s+'" fill="'+sh+'"/><circle cx="0" cy="0" r="'+5.4*s+'" fill="#e8b48c"/><path d="M'+(-5.4*s)+' '+(-1*s)+'a'+5.4*s+' '+5.4*s+' 0 0 1 '+10.8*s+' 0z" fill="#3a2414"/></g>'}
 function grad(){return'<defs><linearGradient id="ldKey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#ffcf5a"/><stop offset="1" stop-color="#e08300"/></linearGradient>'+
  '<linearGradient id="ldSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173a5c"/><stop offset="1" stop-color="#0b1a2b"/></linearGradient><linearGradient id="ldGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6a43"/><stop offset="1" stop-color="#1e4a30"/></linearGradient>'+
  '<radialGradient id="ldGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>'}
 function sv(inner){return'<svg class="ldArt" viewBox="0 0 320 200" role="img" aria-hidden="true"><rect width="320" height="200" rx="14" fill="url(#ldSky)"/>'+inner+'</svg>'}
 var ROAD='<rect x="0" y="150" width="320" height="50" fill="#2b3644"/><rect x="0" y="148" width="320" height="3" fill="#8aa0b6" opacity=".5"/>'+[0,1,2,3,4,5].map(function(i){return'<rect x="'+(14+i*56)+'" y="174" width="30" height="3" rx="1" fill="#ffd27a" opacity=".75"/>'}).join('');
 var GROUND='<rect x="0" y="118" width="320" height="34" fill="url(#ldGr)"/>';
 var CARDS_ALL=[
  {k:'E',t:'לצאת מהרכב ולהיכנס — E',p:'עומדים ולוחצים <kbd>E</kbd>: יוצאים מהרכב, ונכנסים לרכב שלך או לרכב תנועה שעצר. <kbd>Shift</kbd> — ריצה ברגל.',
   a:sv(GROUND+ROAD+B(18,40,92,22,64,'#3c6f9c','#244a6e','#ffd27a',{tw:1})+B(214,58,88,18,48,'#7a5a3a','#5a3f28','#ffe6a8',{tw:1})+car(118,118,'#1f85cc',{door:1,s:1.25})+man(214,112,{s:1.2})+
    '<path d="M196 128q-12 -10 -24 -4" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#ldArr)"/>'+K(262,14,'E',1.3))},
  {k:'F',t:'ליד מקום — F',p:'ליד חנות, מוסך, בית, תחנה או שער לוחצים <kbd>F</kbd>, והמקום נפתח במסך גדול. <kbd>F</kbd> שוב — חזרה לעיר.',
   a:sv(GROUND+ROAD+B(30,46,130,22,58,'#c94f3d','#8f3427','#ffe6a8')+'<path d="M26 92h138l-8 14H34z" fill="#ffb020"/><path d="M34 106h122" stroke="#c76a00" stroke-width="2"/>'+[0,1,2,3,4,5].map(function(i){return'<path d="M'+(34+i*22)+' 92l-4 14h11z" fill="#fff3d0" opacity=".75"/>'}).join('')+
    man(100,118,{s:1.15,shirt:'#12dafa'})+'<g><rect x="176" y="26" width="128" height="96" rx="10" fill="#0e2238" stroke="#ffd27a" stroke-width="2"/><rect x="176" y="26" width="128" height="20" rx="10" fill="#1f4a72"/><rect x="186" y="56" width="62" height="7" rx="3" fill="#8cecff"/><rect x="186" y="70" width="96" height="6" rx="3" fill="#5d7c98"/><rect x="186" y="82" width="80" height="6" rx="3" fill="#5d7c98"/><rect x="186" y="98" width="46" height="16" rx="6" fill="#ffb020"/><rect x="238" y="98" width="46" height="16" rx="6" fill="#2a5a86"/></g>'+K(128,22,'F',1.3))},
  {k:'T',t:'הטלפון — T',p:'<kbd>T</kbd> פותח את הטלפון: משימות, ניווט, מונית, רישיונות, דיג, הישגים, שמירה והגדרות. <kbd>T</kbd> או <kbd>Esc</kbd> — סגירה.',
   a:sv('<circle cx="160" cy="100" r="92" fill="url(#ldGlow)"/><rect x="112" y="14" width="96" height="176" rx="16" fill="#0a1522" stroke="#8cecff" stroke-width="2.5"/><rect x="120" y="30" width="80" height="146" rx="6" fill="#123050"/>'+
    ['#ffb020','#12dafa','#4fd17a','#ff6b5a','#b48cff','#ffd27a','#1f85cc','#ff970c','#7ee0c0','#e86fb0','#8cecff','#ffcf5a'].map(function(c,i){return'<rect x="'+(127+(i%3)*24)+'" y="'+(42+Math.floor(i/3)*26)+'" width="18" height="18" rx="5" fill="'+c+'"/>'}).join('')+
    '<rect x="124" y="150" width="72" height="18" rx="8" fill="#ffd27a"/><rect x="132" y="156" width="40" height="5" rx="2.5" fill="#2a1500"/><circle cx="160" cy="22" r="2.4" fill="#3b5670"/>'+K(232,30,'T',1.4)+K(44,120,'Esc',1.25))},
  {k:'M',t:'המפה — M',p:'<kbd>M</kbd> פותח את כל העיר: האזורים, קווי האוטובוס והניווט; "אני" — איפה אתה עכשיו. המפה הקטנה תמיד בפינה.',
   a:sv('<path d="M30 34l84 -14 92 14 84 -14v146l-84 14 -92 -14 -84 14z" fill="#e9dfc4"/><path d="M114 20v146M206 34v146" stroke="#c8b98e" stroke-width="2"/>'+
    '<path d="M40 70h250M40 116h250M86 30v150M160 30v150M246 30v150" stroke="#9aa9b8" stroke-width="5" opacity=".75"/><path d="M40 70h250M40 116h250M86 30v150M160 30v150M246 30v150" stroke="#fff" stroke-width="1.2" stroke-dasharray="4 4" opacity=".8"/>'+
    '<rect x="96" y="80" width="54" height="28" fill="#7fb38a" opacity=".85"/><rect x="170" y="126" width="66" height="34" fill="#7fb4d8" opacity=".85"/><rect x="50" y="124" width="28" height="40" fill="#d9a46a" opacity=".85"/>'+
    '<path d="M64 150V116H160V70H232" fill="none" stroke="#ff970c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 7"/><path d="M232 46c-11 0 -18 8 -18 17 0 13 18 29 18 29s18 -16 18 -29c0 -9 -7 -17 -18 -17z" fill="#e8402e" stroke="#fff" stroke-width="2"/><circle cx="232" cy="63" r="6" fill="#fff"/><circle cx="64" cy="150" r="7" fill="#12dafa" stroke="#fff" stroke-width="2"/>'+K(268,148,'M',1.3))},
  {k:'fuel',t:'הדלק',p:'הדלק — בפס שלמעלה. כשהוא יורד נוסעים לתחנת דלק ועוצרים ליד משאבה. בלי מספיק כסף — תדלוק חירום קטן, כדי שלא תיתקע.',
   a:sv(GROUND+ROAD+'<rect x="40" y="60" width="8" height="64" fill="#8aa0b6"/><rect x="190" y="60" width="8" height="64" fill="#8aa0b6"/><rect x="28" y="40" width="182" height="24" rx="4" fill="#bfefff" opacity=".28" stroke="#e7f8ff" stroke-width="2"/><rect x="28" y="40" width="182" height="6" fill="#ff970c"/>'+
    '<rect x="100" y="80" width="26" height="44" rx="4" fill="#e8402e"/><rect x="104" y="86" width="18" height="12" rx="2" fill="#0b1a2b"/><rect x="106" y="89" width="14" height="5" fill="#4fd17a"/><path d="M126 96q12 2 10 20" fill="none" stroke="#111" stroke-width="3"/>'+car(132,110,'#ffb020',{s:1.1})+
    '<g transform="translate(262 62)"><circle r="40" fill="#0e2238" stroke="#ffd27a" stroke-width="3"/><path d="M-30 12a32 32 0 0 1 60 0" fill="none" stroke="#3b5670" stroke-width="7"/><path d="M-30 12a32 32 0 0 1 8 -26" fill="none" stroke="#e8402e" stroke-width="7"/><path d="M0 12L-20 -12" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cy="12" r="4.5" fill="#ffd27a"/><text y="32" font-family="Arial" font-weight="800" font-size="13" text-anchor="middle" fill="#ffd27a">דלק</text></g>')},
  {k:'lic',t:'הרישיונות',p:'רישיון פותח עבודות וכלים חדשים: נהג אוטובוס, מלגזה בנמל, דיג, ועוד. מבחן הרישיון ומה חסר — בטלפון, באפליקציה "רישיונות".',
   a:sv('<g transform="rotate(-8 90 110)"><rect x="34" y="52" width="120" height="78" rx="10" fill="#1f4a72" stroke="#8cecff" stroke-width="2"/><text x="94" y="104" font-family="Arial" font-weight="900" font-size="34" text-anchor="middle" fill="#8cecff">BUS</text></g>'+
    '<g transform="rotate(5 220 110)"><rect x="166" y="48" width="120" height="78" rx="10" fill="#5a3f28" stroke="#ffd27a" stroke-width="2"/><path d="M190 100h40v-24h16l14 24v10h-70z" fill="#ffb020"/><path d="M196 76v-18M196 58h-10" stroke="#ffd27a" stroke-width="4"/><circle cx="200" cy="112" r="6" fill="#111"/><circle cx="248" cy="112" r="6" fill="#111"/></g>'+
    '<rect x="98" y="96" width="132" height="86" rx="12" fill="#f3ead2" stroke="#ffb020" stroke-width="3"/><rect x="98" y="96" width="132" height="22" rx="12" fill="#ffb020"/><text x="164" y="112" font-family="Arial" font-weight="900" font-size="13" text-anchor="middle" fill="#2a1500">TURBO CITY</text>'+
    '<rect x="110" y="126" width="34" height="42" rx="4" fill="#c8d3de"/><circle cx="127" cy="140" r="7" fill="#e8b48c"/><rect x="117" y="150" width="20" height="14" rx="5" fill="#1f85cc"/><rect x="152" y="130" width="64" height="7" rx="3" fill="#5d7c98"/><rect x="152" y="144" width="48" height="7" rx="3" fill="#5d7c98"/>'+
    '<text x="214" y="170" font-family="Arial" font-weight="900" font-size="24" text-anchor="middle" fill="#1f85cc">B</text><circle cx="270" cy="160" r="20" fill="#4fd17a"/><path d="M260 160l7 7 13 -14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>')},
  {k:'story',t:'הסיפור',p:'הסיפור מתחיל בבית הסבא. משימה חדשה — הודעה בטלפון וסמן על המפה; כל פרק פותח עוד מקומות בעיר.',
   a:sv(GROUND+ROAD+'<circle cx="270" cy="40" r="18" fill="#ffd27a" opacity=".9"/>'+B(40,62,96,16,46,'#a8452f','#e3d3b0','#ffd27a')+'<path d="M32 78l56 -36 56 36z" fill="#b8503a"/><path d="M32 78l56 -36 56 36" fill="none" stroke="#6e2a1c" stroke-width="3"/><rect x="78" y="100" width="18" height="24" fill="#6e4a2a"/>'+
    '<circle cx="168" cy="88" r="22" fill="#2f7a46"/><rect x="164" y="104" width="8" height="20" fill="#5a3f28"/>'+car(196,110,'#4fd17a',{s:1.15})+'<rect x="200" y="112" width="26" height="12" fill="#2f8a55"/>'+
    '<g><path d="M222 26h68a10 10 0 0 1 10 10v26a10 10 0 0 1 -10 10h-40l-12 12v-12h-16a10 10 0 0 1 -10 -10v-26a10 10 0 0 1 10 -10z" fill="#fff" stroke="#ffb020" stroke-width="2.5"/><text x="256" y="58" font-family="Arial" font-weight="900" font-size="28" text-anchor="middle" fill="#e8402e">!</text></g>'+man(150,116,{s:1.1,shirt:'#1f85cc'}))},
  {k:'zones',t:'האזורים',p:'העיר מחולקת לאזורים — אותיות A–H ומספרים 0–9 (למשל D3, ‏G4). אזור נעול מוחשך ועליו "נעול · פרק N" — הסיפור פותח אותו. המשחק נשמר לבד כשעוברים אזור.',
   a:sv('<g font-family="Arial" font-weight="800" font-size="11" fill="#8cecff" text-anchor="middle">'+'ABCDEFG'.split('').map(function(c,i){return'<text x="'+(42+i*40)+'" y="20">'+c+'</text>'}).join('')+'0123'.split('').map(function(c,i){return'<text x="12" y="'+(52+i*42)+'">'+c+'</text>'}).join('')+'</g>'+
    (function(){var s='';for(var j=0;j<4;j++)for(var i=0;i<7;i++){var x=24+i*40,y=28+j*42,lock=(i>=5&&j>=2),k=(i*3+j*5)%4;s+='<rect x="'+x+'" y="'+y+'" width="38" height="40" fill="'+(lock?'#0b1726':['#284e3a','#2c4a66','#3a3550','#4a3d2c'][k])+'" stroke="#0b1a2b" stroke-width="1.5"/>';
     if(!lock)s+=B(x+6,y+6,12+(k*3),6,10+k*3,'#8cb4d8','#4f7aa0','#ffd27a',{ww:6,wh:6})+B(x+22,y+14,10,5,8+k*2,'#d9a46a','#9a6f42','#ffe6a8',{ww:6,wh:6})}
     return s})()+'<g transform="translate(244 124)"><rect x="-13" y="-2" width="26" height="22" rx="4" fill="#ffb020"/><path d="M-8 -2v-7a8 8 0 0 1 16 0v7" fill="none" stroke="#ffb020" stroke-width="4"/><circle cy="9" r="3" fill="#2a1500"/></g>'+
    '<rect x="144" y="112" width="38" height="40" fill="none" stroke="#ffd27a" stroke-width="3"/><text x="163" y="166" font-family="Arial" font-weight="900" font-size="12" text-anchor="middle" fill="#ffd27a">D3</text>')},
  {k:'save',t:'שמירה',p:'<kbd>F6</kbd> שומר מתי שרוצים. המשחק נשמר גם לבד — בכל מעבר אזור ובכל 15 דקות. "שמירות" במסך הפתיחה — לבחור, לייבא ולייצא.',
   a:sv('<circle cx="160" cy="100" r="86" fill="url(#ldGlow)"/><g transform="translate(104 44)"><path d="M0 0h88l24 24v88H0z" fill="#1f4a72" stroke="#8cecff" stroke-width="3" stroke-linejoin="round"/><path d="M18 0v36h62V0" fill="#0e2238" stroke="#8cecff" stroke-width="3"/><rect x="60" y="6" width="12" height="22" rx="2" fill="#8cecff"/><rect x="18" y="62" width="76" height="40" rx="5" fill="#f3ead2"/><path d="M28 76h56M28 88h40" stroke="#5d7c98" stroke-width="4" stroke-linecap="round"/></g>'+
    '<g transform="translate(262 62)"><circle r="30" fill="#0e2238" stroke="#ffd27a" stroke-width="3"/><path d="M0 -18v18l12 8" fill="none" stroke="#ffd27a" stroke-width="4" stroke-linecap="round"/><text y="50" font-family="Arial" font-weight="800" font-size="12" text-anchor="middle" fill="#ffd27a">15 דק׳</text></g>'+K(30,40,'F6',1.4)+K(30,120,'Esc',1.25))},
  {k:'cam',t:'הזום והמצלמה',p:'הגלגלת — זום פנימה והחוצה; בזום רחוק העיר נבנית מחדש לרגע. <kbd>F4</kbd> — קפיצה למקום (לבדיקה), ו-<kbd>Esc</kbd> — התפריט וההגדרות.',
   a:sv(GROUND+B(40,58,60,16,50,'#3c6f9c','#244a6e','#ffd27a')+B(108,40,54,14,68,'#8a6a9c','#5a466e','#ffe6a8')+B(170,66,70,18,40,'#3c8a6c','#245a46','#ffd27a')+
    '<g transform="translate(250 96)"><circle r="34" fill="#bfefff" opacity=".22" stroke="#e7f8ff" stroke-width="5"/><path d="M24 24l24 24" stroke="#e7f8ff" stroke-width="9" stroke-linecap="round"/><path d="M-12 0h24M0 -12v24" stroke="#ffd27a" stroke-width="5" stroke-linecap="round"/></g>'+
    '<g transform="translate(30 132)"><rect width="34" height="52" rx="17" fill="#e7f0f8" stroke="#8aa0b6" stroke-width="2"/><rect x="14" y="8" width="6" height="14" rx="3" fill="#1f85cc"/><path d="M17 -10v-8M11 -14l6 -6 6 6" fill="none" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/></g>'+K(84,146,'F4',1.25))}];
 var ARR='<svg width="0" height="0" style="position:absolute" aria-hidden="true">'+grad().replace('</defs>','')+'<marker id="ldArr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ffd27a"/></marker></defs></svg>';
/* ---------- 3D ---------- */
// המקשים מהקלט עצמו (src/core/input.js): כניסה/יציאה מרכב (use) ופעולה (action)
import { ACTIONS } from '../core/input.js';
const keyName = (code) => (!code ? '?' : code.startsWith('Key') ? code.slice(3) : code);
const VEH = keyName((ACTIONS.use || [])[0]);
const ACT = keyName((ACTIONS.action || [])[0]);
// מקש רחב (Shift / רווח / F1) — כמו K, ברוחב לפי הטקסט
function KW(x, y, ch, s, w0) {
  s = s || 1; const w = (w0 || 64) * s, hh = 34 * s, f = 15 * s;
  return '<g><rect x="' + x + '" y="' + (y + 3 * s) + '" width="' + w + '" height="' + hh + '" rx="' + 7 * s + '" fill="#7a3d00" opacity=".55"/><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="' + 7 * s + '" fill="url(#ldKey)" stroke="#fff3c4" stroke-width="' + 1.2 * s + '"/><text x="' + (x + w / 2) + '" y="' + (y + hh / 2 + f * 0.36) + '" font-family="Arial" font-weight="900" font-size="' + f + '" text-anchor="middle" fill="#2a1500">' + ch + '</text></g>';
}
// החלפת האות על מקש באיור (K מצייר את האות כ-<text>…</text>)
const swapKey = (a, from, to) => a.split('>' + from + '</text>').join('>' + to + '</text>');
const BY = Object.fromEntries(CARDS_ALL.map((c) => [c.k, c]));

const NEW_ART = {
  nitro: sv(GROUND + ROAD + B(20, 52, 80, 18, 52, '#3c6f9c', '#244a6e', '#ffd27a') + B(236, 60, 70, 16, 44, '#7a5a3a', '#5a3f28', '#ffe6a8') +
    [0, 1, 2, 3].map((i) => '<path d="M' + (40 - i * 6) + ' ' + (128 + i * 9) + 'h' + (70 - i * 10) + '" stroke="#bfefff" stroke-width="' + (3 - i * 0.5) + '" stroke-linecap="round" opacity="' + (0.85 - i * 0.15) + '"/>').join('') +
    '<path d="M126 140q-22 -6 -34 2q12 6 34 4z" fill="#12dafa" opacity=".85"/><path d="M126 141q-14 -3 -22 1q8 3 22 2z" fill="#fff"/>' +
    car(128, 118, '#ffb020', { s: 1.3 }) + KW(206, 14, 'Shift', 1.2) + KW(206, 66, 'רווח', 1.2)),
  mission: sv(GROUND + ROAD + B(30, 46, 110, 20, 60, '#2c4a66', '#1d3550', '#ffd27a') +
    '<g transform="translate(200 40)"><ellipse cx="0" cy="104" rx="34" ry="9" fill="#ffd27a" opacity=".35"/><rect x="-5" y="20" width="10" height="84" rx="3" fill="#ffd27a" opacity=".7"/>' +
    '<path d="M0 -6c-16 0 -26 11 -26 25 0 19 26 43 26 43s26 -24 26 -43c0 -14 -10 -25 -26 -25z" fill="#ffb020" stroke="#fff3c4" stroke-width="2.5"/><circle cy="19" r="9" fill="#2a1500"/></g>' +
    man(150, 116, { s: 1.15 }) + K(258, 120, 'G', 1.3)),
  help: sv('<circle cx="160" cy="100" r="88" fill="url(#ldGlow)"/><rect x="70" y="30" width="180" height="140" rx="14" fill="#0e2238" stroke="#8cecff" stroke-width="2.5"/>' +
    [0, 1, 2, 3, 4].map((i) => '<rect x="' + (172 - (i % 2) * 6) + '" y="' + (54 + i * 22) + '" width="' + (58 + (i % 3) * 6) + '" height="7" rx="3.5" fill="#5d7c98"/><rect x="' + (92 + (i % 2) * 4) + '" y="' + (48 + i * 22) + '" width="22" height="18" rx="5" fill="url(#ldKey)"/>').join('') +
    KW(18, 18, 'F1', 1.25, 40) + K(268, 140, 'J', 1.25)),
  cam: sv(GROUND + ROAD + B(40, 58, 60, 16, 50, '#3c6f9c', '#244a6e', '#ffd27a') + B(108, 40, 54, 14, 68, '#8a6a9c', '#5a466e', '#ffe6a8') + B(170, 66, 70, 18, 40, '#3c8a6c', '#245a46', '#ffd27a') +
    car(150, 122, '#e8402e', { s: 1.15 }) +
    '<path d="M80 150q-50 -60 20 -110" fill="none" stroke="#ffd27a" stroke-width="3" stroke-dasharray="6 5" marker-end="url(#ldArr)"/><g transform="translate(96 36)"><rect x="-14" y="-9" width="28" height="18" rx="4" fill="#e7f0f8"/><circle r="6" fill="#1f85cc"/><path d="M14 -4l9 -5v18l-9 -5z" fill="#e7f0f8"/></g>' +
    K(262, 14, 'C', 1.3) + K(262, 66, 'Q', 1.3)),
};

export const TIPS = [
  { k: 'car', t: 'לצאת מהרכב ולהיכנס — ' + VEH, p: 'עומדים ולוחצים <kbd>' + VEH + '</kbd>: יוצאים מהרכב, ונכנסים לרכב שלך או לרכב שעומד ליד. <kbd>Shift</kbd> — ריצה ברגל.', a: swapKey(BY.E.a, 'E', VEH) },
  { k: 'door', t: 'נכנסים למבנה — בהליכה', p: 'הבית, הטרמינל, הקניון: הולכים פנימה דרך הדלת, ויוצאים דרכה — בלי מקש. <kbd>' + ACT + '</kbd> — פעולה: לקנות, לדבר, לישון, מעלית.', a: swapKey(BY.F.a, 'F', ACT) },
  { k: 'phone', t: 'הטלפון — P', p: '<kbd>P</kbd> (או <kbd>Tab</kbd>) פותח את הטלפון: צוות טורבו, הודעות, מפה, מוסך, רדיו, נכסים ושמירה. <kbd>P</kbd> או <kbd>Esc</kbd> — סגירה. אפשר לנסוע גם כשהטלפון פתוח.', a: swapKey(BY.T.a, 'T', 'P') },
  { k: 'map', t: 'המפה — M', p: '<kbd>M</kbd> פותח את המפה של כל העיר: המפרץ, הנהר, הגבעות והאי; "אני" — איפה אתה עכשיו. המפה הקטנה תמיד בפינה, עם הקו הצהוב ליעד.', a: BY.M.a },
  { k: 'nitro', t: 'ניטרו ובלם', p: '<kbd>Shift</kbd> — ניטרו, דחיפה קצרה של מהירות. <kbd>רווח</kbd> — בלם. <kbd>S</kbd> — בלם יד: עם הגה מחליקים לסיבוב חד, ובעמידה נוסעים אחורה.', a: NEW_ART.nitro },
  { k: 'mission', t: 'משימה — G', p: 'סמן צהוב בעיר — יש שם משימה. נעמדים בתוכו ולוחצים <kbd>G</kbd>. משימה חדשה בסיפור — שיחה בטלפון וסמן על המפה.', a: NEW_ART.mission },
  { k: 'story', t: 'הסיפור — צוות טורבו', p: 'זאב מחכה לך בשדה התעופה עם הטנדר הישן. משימה חדשה — הודעה בטלפון וסמן על המפה; כל פרק מקרב את צוות טורבו לסוד המגדלור.', a: BY.story.a },
  { k: 'fuel', t: 'דלק — F ליד המשאבה', p: 'העמודה ליד מד המהירות היא הדלק. עוצרים ליד משאבה ולוחצים <kbd>' + ACT + '</kbd> — המתדלק עושה את השאר. נגמר בדרך? <kbd>P</kbd>, "הרכב שלי": מיכל נייד או גרר. במשימה הדלק לא נגמר.', a: BY.fuel.a },
  { k: 'jobs', t: 'עבודות ורישיונות', p: 'ב"צוות טורבו" (<kbd>P</kbd>) מחכות עבודות: אוטובוס, מלגזה, שליחויות, עירייה ועוד. לחלקן צריך רישיון — עושים מבחן במרכז הרישוי.', a: BY.lic.a },
  { k: 'cam', t: 'המצלמה — C', p: '<kbd>C</kbd> מחליף את מרחק המצלמה, <kbd>Q</kbd> — מבט לאחור. העכבר מסובב את המצלמה סביב הרכב.', a: NEW_ART.cam },
  { k: 'help', t: 'שכחת מקש? — F1', p: '<kbd>F1</kbd> מראה את כל המקשים וההוראות, בכל רגע במשחק. <kbd>J</kbd> — שוב הכרטיס של המשימה: מה עושים עכשיו.', a: NEW_ART.help },
  { k: 'save', t: 'שמירה', p: 'המשחק נשמר לבד כל שתי דקות, אחרי כל משימה בסיפור וכשסוגרים את הדף. אפשר גם לשמור מתי שרוצים — בטלפון (<kbd>P</kbd>), באפליקציה "שמירה", או בתפריט (<kbd>Esc</kbd>).', a: swapKey(swapKey(BY.save.a, 'F6', 'P'), 'Esc', 'Esc') },
];

const CSS = '.tc-tips{position:relative;width:min(720px,92vw);direction:rtl;color:#eef7ff;font:15px/1.5 ' + FONT + ';margin-top:14px;pointer-events:none;user-select:none}' +
  '.tc-tips .cds{position:relative;height:clamp(130px,24vh,200px)}' +
  '.tc-tips .crd{position:absolute;inset:0;display:flex;gap:18px;align-items:center;opacity:0;transform:translateY(10px) scale(.985);transition:opacity .7s ease,transform .7s ease}' +
  '.tc-tips .crd.on{opacity:1;transform:none}.tc-tips .crd.out{opacity:0;transform:translateY(-6px)}' +
  '.tc-tips .art{flex:0 0 auto;height:100%;aspect-ratio:320/200}.tc-tips .art svg{width:100%;height:100%;display:block;border-radius:14px;box-shadow:0 0 0 1px rgba(140,220,255,.25),0 10px 24px rgba(0,0,0,.45)}' +
  '.tc-tips .tx{flex:1 1 auto;min-width:0;text-align:right}.tc-tips .tag{display:inline-block;font:800 12px ' + FONT + ';color:#2a1500;background:#ffd27a;border-radius:10px;padding:1px 10px;margin-bottom:6px}' +
  '.tc-tips h3{margin:0 0 6px;font:800 clamp(17px,2.5vh,23px)/1.25 ' + FONT + ';color:#ffd27a}.tc-tips p{margin:0;font:600 clamp(13.5px,1.9vh,16.5px)/1.55 ' + FONT + ';color:#dcebf7}' +
  '.tc-tips kbd{display:inline-block;min-width:1.5em;text-align:center;font:800 .88em Arial,sans-serif;color:#2a1500;background:linear-gradient(180deg,#fff0b8,#ffb020);border-radius:6px;padding:0 .4em;margin:0 .1em;box-shadow:0 2px 0 #9a5200}' +
  '.tc-tips .dots{display:flex;gap:5px;justify-content:center;margin:10px 0 2px}.tc-tips .dots i{display:block;height:7px;width:7px;border-radius:4px;background:rgba(255,255,255,.28);transition:width .4s,background .4s}.tc-tips .dots i.on{width:18px;background:#ffd27a}' +
  '@media (max-width:640px){.tc-tips .crd{flex-direction:column;gap:8px;align-items:stretch}.tc-tips .art{height:55%;align-self:center}.tc-tips .cds{height:clamp(240px,44vh,330px)}.tc-tips h3{font-size:17px}.tc-tips p{font-size:13.5px}}' +
  '@media (prefers-reduced-motion:reduce){.tc-tips .crd{transition:none}}';

/** מרכיב את הכרטיסים בתוך box; מתחיל מכרטיס אקראי ומחליף כל sec שניות */
export function mountTips(box, opts = {}) {
  const sec = opts.sec || 5;
  const cards = opts.cards || TIPS;
  if (!document.getElementById('tcTipsCss')) {
    const st = document.createElement('style');
    st.id = 'tcTipsCss';
    st.textContent = CSS;
    document.head.append(st);
  }
  const root = document.createElement('div');
  root.className = 'tc-tips';
  root.setAttribute('aria-live', 'polite');
  root.innerHTML = ARR + '<div class="cds">' + cards.map((c) => '<div class="crd" data-k="' + c.k + '"><div class="art">' + c.a + '</div><div class="tx"><div class="tag">טיפ</div><h3>' + c.t + '</h3><p>' + c.p + '</p></div></div>').join('') +
    '</div><div class="dots">' + cards.map(() => '<i></i>').join('') + '</div>';
  box.append(root);
  const els = root.querySelectorAll('.crd'), dots = root.querySelectorAll('.dots i');
  let i = Number.isInteger(opts.first) ? opts.first % cards.length : Math.floor(Math.random() * cards.length);
  let shown = 0, timer = 0;
  const show = (n) => {
    els.forEach((e, k) => { e.classList.toggle('on', k === n); e.classList.toggle('out', k !== n && e.classList.contains('on')); });
    dots.forEach((d, k) => d.classList.toggle('on', k === n));
    shown++;
  };
  show(i);
  const next = () => { i = (i + 1) % cards.length; show(i); };
  timer = setInterval(next, sec * 1000);
  return {
    root,
    next,
    stop() { clearInterval(timer); timer = 0; },
    state: () => ({ card: cards[i].k, index: i, n: cards.length, shown }),
  };
}
