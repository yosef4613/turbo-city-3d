/* ==== D‑570 · רישיון דיג עמוק ורישיון סירה — נפרדים, לכל אחד ניסיון ומבחן משלו (ענף lic, ‏8.11) ==============================================
   הבעלים 12:25: "רישיון דייג ורישיון סירה צריך להיות בנפרד עם ניסיון ומבחן משלו. לסירה — מבחן בים, ולדייג — לפחות 15 תפיסות באגם ו-10 בחוף כדי לקנות
   רישיון דיג עמוק".
   · רישיון דיג עמוק (LIC‑12, ‏FISH‑OFF): נפתח לקנייה רק אחרי 15 תפיסות באגם ו-10 בחוף. המונה נשמר בשמירה (PlayerProfile.fishing.counts), והטלפון,
     חלון הדיג באגם ובחוף, ומסך מועדון השייט מראים כמה כבר יש וכמה חסר. ההיתר היומי של הדיג העמוק בוטל: בסירה שכורה עם סקיפר צריך רק את LIC‑12.
   · רישיון סירה (LIC‑10, ‏BOAT‑B): מבחן שיט בים מהמרינה, בסירת המבחן של בית הספר לשייט (FISH3.examStart, ‏074a). אפשר לנסות שוב; התוצאה נשמרת. */
var LIC570=(function(){
 const NEED={lake:15,coastal:10},FEE=250;
 function counts(){const f=ensureFishingSchema();if(!f.counts){const c={lake:0,coastal:0,sea:0};for(const q of f.inventory||[]){if(q.habitat==='lake')c.lake++;else if(q.habitat==='coastal')c.coastal++;else if(q.habitat==='sea')c.sea++}f.counts=c}return f.counts}
 const ready=()=>{const c=counts();return c.lake>=NEED.lake&&c.coastal>=NEED.coastal};
 function missingText(){const c=counts(),a=Math.max(0,NEED.lake-c.lake),b=Math.max(0,NEED.coastal-c.coastal);return a||b?'חסרות עוד '+[a?a+' תפיסות באגם':'',b?b+' תפיסות בחוף':''].filter(Boolean).join(' ו-'):'אפשר לקנות את הרישיון'}
 function line(){const c=counts();return 'באגם '+Math.min(c.lake,NEED.lake)+' / '+NEED.lake+' · בחוף '+Math.min(c.coastal,NEED.coastal)+' / '+NEED.coastal}
 /* כל דג שנתפס באגם או בחוף נספר (הפונקציה של סיום התפיסה — אותה פונקציה, רק סופרים) */
 {const pF=finishLakeCatch;finishLakeCatch=function(session){const hab=session&&session.hooked&&session.hooked.habitat,r=pF.apply(this,arguments);if(r!==false&&hab){const c=counts();if(hab==='lake')c.lake++;else if(hab==='coastal')c.coastal++;
   if((hab==='lake'&&c.lake===NEED.lake)||(hab==='coastal'&&c.coastal===NEED.coastal)){try{toast(ready()?'השלמת 15 תפיסות באגם ו-10 בחוף — אפשר לקנות רישיון דיג עמוק (בטלפון או במועדון השייט)':line())}catch(e){}}}return r}}
 /* הסטטוס של הרישיונות בטלפון */
 try{const e12=LICS.find(l=>l[0]==='LIC-12');if(e12){e12[1]='דיג עמוק';e12[2]='15 תפיסות באגם ו-10 בחוף'}const e10=LICS.find(l=>l[0]==='LIC-10');if(e10){e10[1]='סירה — ים פתוח';e10[2]='מבחן שיט בים מהמרינה'}}catch(e){}
 {const pT=licenseTrialStatus;licenseTrialStatus=function(id){if(id==='LIC-12'){if(licenseOwned(id))return'owned';return ready()?'eligible':'locked'}if(id==='LIC-10'){if(licenseOwned(id))return'owned';try{if(FISH3.S.exam)return'exam'}catch(e){}return'eligible'}return pT.apply(this,arguments)}}
 function buy(){if(licenseOwned('LIC-12'))return toast('רישיון הדיג העמוק כבר בבעלותך');if(!ready())return toast('עוד לא — '+missingText());if(PlayerProfile.money<FEE)return toast('הרישיון עולה '+money(FEE));
  PlayerProfile.money-=FEE;const cur=PlayerProfile.licenses['LIC-12']||{};PlayerProfile.licenses['LIC-12']={...cur,state:'owned',acquiredAt:iso(),fee:FEE,counts:{...counts()}};try{recordTransaction('license-buy',-FEE,{id:'LIC-12'})}catch(e){}
  SaveManager.log('license','fishoff_bought',{counts:counts()});try{SaveManager.save('license-pass',{backup:true,silent:true})}catch(e){}toast('רישיון דיג עמוק — בבעלותך! עכשיו אפשר לשכור סירת דיג במועדון השייט');try{renderPhone()}catch(e){}return true}
 const bar=(v,n)=>`<div style="height:7px;border-radius:5px;background:#ffffff1c;overflow:hidden;margin:3px 0 6px"><i style="display:block;height:100%;width:${Math.min(100,v/n*100).toFixed(0)}%;background:${v>=n?'#3cb371':'#f2c230'}"></i></div>`;
 function cardFish(){const c=counts(),own=licenseOwned('LIC-12');return pcard('רישיון דיג עמוק (FISH‑OFF)',pkv([['באגם',Math.min(c.lake,NEED.lake)+' / '+NEED.lake+' תפיסות'],['בחוף',Math.min(c.coastal,NEED.coastal)+' / '+NEED.coastal+' תפיסות']])+bar(c.lake,NEED.lake)+bar(c.coastal,NEED.coastal)+
  (own?pnote('הרישיון בבעלותך — אפשר לשכור סירת דיג עם סקיפר במועדון השייט.'):`<div class="phoneActions"><button class="primary" data-lic570="buy" ${ready()?'':'disabled'}>לקנות רישיון דיג עמוק · ${money(FEE)}</button></div>`+pnote(ready()?'השלמת את הניסיון — אפשר לקנות.':missingText()+'. הדגים נספרים בכל עמדת דיג באגם ובחוף.')),'lic')}
 function cardBoat(){let R=null;try{R=FISH3.examRec()}catch(e){}const own=licenseOwned('LIC-10'),L=R&&R.last;let map='';try{map=FISH3.examMapSvg()}catch(e){}return pcard('רישיון סירה — ים פתוח (BOAT‑B)',map+pkv([['המבחן','שיט בים מהמרינה, בסירת המבחן של בית הספר לשייט'],['המסלול','יציאה ממעגן 4, ‏4 שערים בין המצופים — דרומה, וחזרה וקשירה'],
   ['תנאי המעבר','עד 4 דקות · בלי פגיעה · באגן עד 5 קשר · בנתיב המבחן בלבד'],['ניסיונות',R?R.tries+' · עברו '+R.passes+(R.best?' · הזמן הטוב '+Math.floor(R.best/60)+':'+String(R.best%60).padStart(2,'0'):''):'0'],['בפעם האחרונה',L?(L.ok?'עבר':'נכשל — '+L.why):'—']])+
  (own?pnote('הרישיון בבעלותך — מותר לשוט לבד (חנות הסירות, D‑569 — בהמשך).'):`<div class="phoneActions"><button class="primary" data-lic570="exam">להתחיל את המבחן · ${money(120)}</button><button data-lic570="nav">ניווט למועדון השייט</button></div>`),'lic')}
 function clubCards(){return cardFish()+cardBoat()}
 /* הטלפון: שני הכרטיסים בראש מסך הרישיונות */
 {const pL=phoneLicenses;phoneLicenses=function(){return cardFish()+cardBoat()+pL.apply(this,arguments)};try{PHONE_VIEWS.licenses=phoneLicenses}catch(e){}}   /* מפת המסכים של הטלפון שמרה את הפונקציה הישנה */
 /* חלון הדיג באגם ובחוף: שורה של ההתקדמות לרישיון הדיג העמוק */
 {const pH=fishingSetupHtml;fishingSetupHtml=function(){const h=pH.apply(this,arguments);if(!h||licenseOwned('LIC-12'))return h;const add=`<div class="fishQualityLine"><span>בדרך לרישיון דיג עמוק</span><b>${line()}</b></div>`;const i=h.lastIndexOf('</div>');return i>0?h.slice(0,i)+add+h.slice(i):h+add}}
 document.addEventListener('click',e=>{const t=e.target&&e.target.closest&&e.target.closest('[data-lic570]');if(!t)return;const a=t.dataset.lic570;e.preventDefault();e.stopPropagation();
  if(a==='buy')buy();else if(a==='exam'){try{FISH3.examStart()}catch(x){}}else if(a==='nav'){try{setNavigationTarget('F3-CLUB',{silent:true});toast('הניווט — אל מועדון השייט במרינה')}catch(x){}}try{renderPhone()}catch(x){}},true);
 function audit(){const c=counts();return{ok:!!LICS.find(l=>l[0]==='LIC-12'&&/15/.test(l[2])),counts:{...c},need:NEED,ready:ready(),own12:licenseOwned('LIC-12'),own10:licenseOwned('LIC-10'),st12:licenseTrialStatus('LIC-12'),st10:licenseTrialStatus('LIC-10')}}
 return{counts,ready,line,missingText,buy,clubCards,cardFish,cardBoat,audit,NEED,FEE}})();
