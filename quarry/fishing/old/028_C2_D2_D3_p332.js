function g77PvFind(id){if(!id)return null;const L=[typeof TRAFFIC_CARS==='undefined'?[]:TRAFFIC_CARS,typeof BUS_VEHICLES==='undefined'?[]:BUS_VEHICLES,typeof D4_YARD_SEMIS==='undefined'?[]:D4_YARD_SEMIS,typeof FL_ACTIVE==='undefined'?[]:FL_ACTIVE];
 for(const a of L)for(const v of a)if(v&&v.id===id&&Number.isFinite(v.x))return v;
 try{for(const k in A4_FLEET_STATE){const s=A4_FLEET_STATE[k];if(s&&s.active&&s.active.id===id)return s.active}}catch(e){}
 try{if(typeof __apcInfo!=='undefined'&&__apcInfo)for(const v of __apcInfo)if(v&&v.id===id)return v}catch(e){}return null}
function g77PvSep(v,x,y,h){const a=vehicleCollisionShape(PlayerCar.asset,PlayerCar.ref||'Sedan',x,y,h),b=trafficVehicleShape(v);return pgSegDist(a.ax,a.ay,a.bx,a.by,b.ax,b.ay,b.bx,b.by)-a.radius-b.radius}
function g77PvStN(x,y,h,id){const b=vehicleCollisionShape(PlayerCar.asset,PlayerCar.ref||'Sedan',x,y,h);let n=0;for(let i=0;i<=6;i++){const t=i/6,px=b.ax+(b.bx-b.ax)*t,py=b.ay+(b.by-b.ay)*t;if(blockedAt(px,py,b.radius*.75)===id)n++}return n}
function g77PvEscape(st,dy,nx,ny){const S=G77_PV;if(!S.on)return st||dy;const x=PlayerCar.x,y=PlayerCar.y,h=PlayerCar.heading,sg=Math.sign(PlayerCar.speed);let free=true;
 if(dy){const cur=dynamicVehicleBlockedAt(x,y,h),v=cur===dy?g77PvFind(dy):null;if(!v)free=false;else{try{free=g77PvSep(v,nx,ny,h)>=g77PvSep(v,x,y,h)-.01}catch(e){free=false}}}
 if(free&&st){const cur=playerStaticBodyBlockedAt(x,y,h)||pgCarWall(x,y,h);if(cur!==st)free=false;else{const a=g77PvStN(x,y,h,st),b=g77PvStN(nx,ny,h,st);free=b<a||(b===a&&a<7&&S.hitSg&&sg===-S.hitSg)}}
 if(free){if(dy)S.freedDyn++;else S.freedStatic++;return null}S.blocked++;S.hitSg=sg||S.hitSg;S.last=st||dy;return st||dy}
function updateCar(dt){PlayerCar.hitCooldown=Math.max(0,PlayerCar.hitCooldown-dt);const eco=activeVehicleEco(),hasFuel=(eco.fuel??100)>.01,fw=(Input.down('KeyW','ArrowUp')?1:0)&&hasFuel,bw=(Input.down('KeyS','ArrowDown')?1:0)&&hasFuel,hardBrake=Input.down('Space'),lr=(Input.down('KeyD','ArrowRight')?1:0)-(Input.down('KeyA','ArrowLeft')?1:0);const road=pointRoad(PlayerCar.x,PlayerCar.y),parking=parkingInfoAt(PlayerCar.x,PlayerCar.y),surface=road?'ROAD':parking?'PARKING':'GRASS';PlayerCar.surface=surface;PlayerCar.roadId=road?.globalRoadId||(parking?parking.id:null);const baseSpeedLimit=road?roadType(road).speed:parking?18:20,speedLimit=PlayerCar.asset==='LV-FK-01'?Math.min(14,baseSpeedLimit):baseSpeedLimit,damageSlow=1-Math.min(70,eco.damage??0)*.004,own=State.vehicleEcoOverride?null:activeOwnedVehicle(),up=own?.upgrades||{},engineMul=1+(up.engine||0)*.045,gripMul=1+(up.grip||0)*.055,brakeMul=1+(up.brakes||0)*.07,maxF=speedLimit/(WORLD_METERS_PER_PX*3.6)*damageSlow*engineMul,maxR=PlayerCar.asset==='LV-FK-01'?32:55;const acc=(surface==='ROAD'?150:surface==='PARKING'?105:100)*engineMul,brake=245*brakeMul,hardBrakeForce=650*brakeMul,revAcc=95,drag=surface==='ROAD'?55:surface==='PARKING'?78:82;
 if(!hasFuel&&Math.abs(PlayerCar.speed)<2&&(Input.down('KeyW','ArrowUp')||Input.down('KeyS','ArrowDown')))toast('אין דלק — השתמש במיכל דלק או סע לתחנה');
 if(hardBrake){const d=hardBrakeForce*dt;PlayerCar.speed=Math.abs(PlayerCar.speed)<=d?0:PlayerCar.speed-Math.sign(PlayerCar.speed)*d}else if(fw){if(PlayerCar.speed<0)PlayerCar.speed=Math.min(0,PlayerCar.speed+brake*dt);else PlayerCar.speed+=acc*dt}else if(bw){if(PlayerCar.speed>0)PlayerCar.speed=Math.max(0,PlayerCar.speed-brake*dt);else PlayerCar.speed-=revAcc*dt}else{const d=drag*dt;PlayerCar.speed=Math.abs(PlayerCar.speed)<=d?0:PlayerCar.speed-Math.sign(PlayerCar.speed)*d}
 PlayerCar.speed=clamp(PlayerCar.speed,-maxR,maxF);if(W3.on&&W3H.on&&PlayerCar.speed!==0){const dir=PlayerCar.speed>0?1:-1,gr=w3Grade(PlayerCar.x,PlayerCar.y,PlayerCar.heading+(dir<0?Math.PI:0));PlayerCar.grade=gr;   /* p332 · D‑188: the slope */
  if(gr>.005){const cap=(dir>0?maxF:maxR)*(1-Math.min(.65,gr*2.6));PlayerCar.speed-=dir*Math.min(120,9.81*gr/WORLD_METERS_PER_PX)*dt;if(Math.abs(PlayerCar.speed)>cap)PlayerCar.speed=dir*Math.max(cap,Math.abs(PlayerCar.speed)-140*dt)}
  else if(gr<-.005){PlayerCar.speed+=dir*Math.min(60,-9.81*gr/WORLD_METERS_PER_PX)*dt;PlayerCar.speed=clamp(PlayerCar.speed,-maxR,maxF)}}else PlayerCar.grade=0;const sf=clamp(Math.abs(PlayerCar.speed)/70,0,1),turn=1.55*gripMul*sf*(PlayerCar.speed>=0?1:-1);PlayerCar.heading+=lr*turn*dt;
 if(PlayerCar.speed!==0){const nx=PlayerCar.x+Math.cos(PlayerCar.heading)*PlayerCar.speed*dt,ny=PlayerCar.y+Math.sin(PlayerCar.heading)*PlayerCar.speed*dt,staticHit=playerStaticBodyBlockedAt(nx,ny,PlayerCar.heading)||pgCarWall(nx,ny,PlayerCar.heading),dynamicHit=dynamicVehicleBlockedAt(nx,ny,PlayerCar.heading);let hit=staticHit||dynamicHit;if(hit)hit=g77PvEscape(staticHit,dynamicHit,nx,ny);if(hit){if(PlayerCar.hitCooldown<=0&&Math.abs(PlayerCar.speed)>18){const impact=Math.abs(PlayerCar.speed);PlayerCar.collisions++;PlayerCar.hitCooldown=.38;eco.damage=Math.min(100,(eco.damage??0)+Math.min(18,4+impact*.16));SaveManager.log('economy','vehicle_damage',{impact:rd(impact),damage:rd(eco.damage),hit})}if(dynamicHit)PlayerCar.speed=0;else PlayerCar.speed*=-.12;}else{const moved=Math.hypot(nx-PlayerCar.x,ny-PlayerCar.y),meters=moved*WORLD_METERS_PER_PX;PlayerCar.x=nx;PlayerCar.y=ny;PlayerProfile.stats.distanceMeters+=meters;if(meters>.001&&Math.abs(PlayerCar.speed)>1)eco.fuel=Math.max(0,(eco.fuel??100)-meters*.0035)}}
 const ax=road?edgeAxis(road):null;TurboCityTrafficSignals.setDemand(ax==='horizontal'?3:0,ax==='vertical'?3:0);
}

function personBlockedAt(x,y,r=PLAYER_PERSON_RADIUS){if(a6OnPier(x,y,r))return null;{const pg=pgPersonWall(x,y,r);if(pg)return pg}if(!inActiveRegion(x,y))return 'WORLD';const farm=a6CollisionAt(x,y,r,true);if(farm)return farm;const industry=c5CollisionAt(x,y,r);if(industry)return industry;const sports=a4CollisionAt(x,y,r,true);if(sports)return sports;const civic=b5CollisionAt(x,y,r);if(civic)return civic;const beach=b6CollisionAt(x,y,r,true);if(beach)return beach;const rail=e3RailCollision(x,y,r)||e4RailCollision(x,y,r)||e5RailCollision(x,y,r);if(rail)return rail;if(x<ACTIVE_BOUNDS.x+8||x>ACTIVE_BOUNDS.x+ACTIVE_BOUNDS.w-8||y<ACTIVE_BOUNDS.y+8||y>ACTIVE_BOUNDS.y+ACTIVE_BOUNDS.h-8)return 'WORLD';{const _b2=b2CollisionAt(x,y,r,true);if(_b2)return _b2;const _c2=c2CollisionAt(x,y,r)||d2CollisionAt(x,y,r);if(_c2)return _c2;const _c4=c4CollisionAt(x,y,r);if(_c4)return _c4}return (typeof g77PlLaneBlock==='function'&&g77PlLaneBlock(x,y,r))||houseCollisionAt(x,y,r)||landscapeCollisionAt(x,y,r)||d3CollisionAt(x,y,r)||b3CollisionAt(x,y,r)||(typeof g78PoleBlock==='function'&&g78PoleBlock(x,y,r))||dynamicPersonBlockedAt(x,y,r)||null}   /* K-171 · p328 */   // GATE-77 S6d-a · p179 · QA-92
function exitVehicle(){if(PlayerProfile.mode!=='vehicle')return false;if(anyForkliftMission()){toast('בעבודת המלגזה מסיימים או מבטלים לפני שיוצאים מהמלגזה');return false}if(State.licenseExam){toast('במבחן נהיגה אי אפשר לצאת מרכב המבחן');return false}if(carKmh()>4){toast('צריך לעצור לפני שיוצאים מהרכב');return false}const offs=[Math.PI/2,-Math.PI/2,Math.PI];let pos=null;for(const a of offs){const x=PlayerCar.x+Math.cos(PlayerCar.heading+a)*30,y=PlayerCar.y+Math.sin(PlayerCar.heading+a)*30;if(!personBlockedAt(x,y)){pos={x,y};break}}if(!pos){toast('אין מקום בטוח לצאת כאן');return false}PlayerPed.x=pos.x;PlayerPed.y=pos.y;PlayerPed.heading=PlayerCar.heading;PlayerPed.dir=personDirection(Math.cos(PlayerCar.heading),Math.sin(PlayerCar.heading));PlayerPed.pose='idle';PlayerProfile.mode='walk';if(State.borrowedVehicleOrigin){State.borrowedReturnArmed=true;State.borrowedReturnFarSeconds=0}SaveManager.log('player_exit_vehicle',{x:rd(PlayerPed.x),y:rd(PlayerPed.y),vehicle:PlayerCar.asset,borrowed:!!State.borrowedVehicleOrigin});toast(State.borrowedVehicleOrigin?'יצאת מהרכב · יחזור למקומו אחרי 90 שנ׳ כשאתה רחוק יותר מאזור אחד':'יצאת מהרכב');return true}
function trafficVehicleKmh(v){return Math.abs(v?.speed||0)*WORLD_METERS_PER_PX*3.6}
function trafficEntryInfo(v){const h=stableHash(v.id),c=v.kind==='civilian'?CIVILIAN_COLOR_ORDER[h%CIVILIAN_COLOR_ORDER.length]:0,r=(h>>>5)%8;return{id:v.id,asset:v.asset,ref:v.ref||'Sedan',x:v.x,y:v.y,heading:v.heading||0,state:{c,r},eco:{fuel:55+((h>>>9)%40),damage:(h>>>18)%12,borrowed:true},traffic:true,trafficRef:v}}
function nearestDriveableVehicle(){const stoppedTraffic=TRAFFIC_CARS.filter(v=>!v.c5&&trafficVehicleKmh(v)<=4.5&&!v.taxiRoute).map(trafficEntryInfo),rows=[{id:'PLAYER-CAR',asset:PlayerCar.asset,ref:PlayerCar.ref||'Sedan',x:PlayerCar.x,y:PlayerCar.y,heading:PlayerCar.heading,state:cloneJson(PlayerCar.state||{})},...allParkedCars().map(parkedCarInfo),...stoppedTraffic];let best=null;for(const v of rows){const d=Math.hypot(PlayerPed.x-v.x,PlayerPed.y-v.y);if(d<=ENTER_VEHICLE_DIST&&(!best||d<best.d))best={...v,d}}return best}
function enterVehicle(){if(State.ferryRide)return false;if(PlayerProfile.mode!=='walk')return false;const target=nearestDriveableVehicle();if(!target){toast('התקרב לרכב חונה או לרכב תנועה שעצר כדי להיכנס');return false}if(target.id!=='PLAYER-CAR'){parkCurrentPlayerCar();let origin=null;if(target.traffic){origin=trafficReturnOrigin(target.trafficRef);const i=TRAFFIC_CARS.indexOf(target.trafficRef);if(i>=0)TRAFFIC_CARS.splice(i,1)}else if(target.loanOrigin){origin=cloneJson(target.loanOrigin);removeWorldParked(target.id)}else if(target.playerOwned){removeWorldParked(target.id)}else{origin=parkedReturnOrigin(target);removeWorldParked(target.id)}PlayerCar.asset=target.asset;PlayerCar.ref=fleetRefBase(target.ref)||'Sedan';PlayerCar.state=cloneJson(target.state||{});PlayerCar.x=target.x;PlayerCar.y=target.y;PlayerCar.heading=target.heading||0;State.borrowedVehicleOrigin=origin;State.borrowedReturnArmed=false;State.borrowedReturnFarSeconds=0;if(origin){State.vehicleEcoOverride=cloneJson(target.eco||{fuel:40,damage:0,borrowed:true});State.vehicleEcoOverride.borrowed=true}else State.vehicleEcoOverride=null}else{State.borrowedReturnArmed=false;State.borrowedReturnFarSeconds=0}PlayerProfile.mode='vehicle';PlayerCar.speed=0;PlayerCar.steer=0;SaveManager.log('player_enter_vehicle',{distance:rd(target.d),vehicle:PlayerCar.asset,source:target.id,traffic:!!target.traffic,borrowed:!!State.borrowedVehicleOrigin});toast(target.traffic?'נכנסת לרכב שעצר בתנועה · '+PlayerCar.asset:'נכנסת לרכב · '+PlayerCar.asset);return true}
function toggleVehicle(){if(actScanShift())return toast('במשמרת סריקה עובדים ברגל — סיים או בטל את המשמרת');if(State.taxiRide)return toast(State.taxiRide.phase==='riding'?'אתה נוסע כרגע במונית':'המונית שלך פעילה — השתמש ב-F או באפליקציית מונית');return PlayerProfile.mode==='vehicle'?exitVehicle():enterVehicle()}
function updatePed(dt){if(State.ferryRide){a6PlacePassenger();return}if(State.a6Harvest){PlayerPed.pose='idle';PlayerPed.moving=false;return}if(State.taxiRide?.phase==='riding'){PlayerPed.pose='idle';PlayerPed.moving=false;return}if(State.fishingSession?.busy||State.fishingSetup){PlayerPed.pose='idle';PlayerPed.moving=false;return}const dx=(Input.down('KeyD','ArrowRight')?1:0)-(Input.down('KeyA','ArrowLeft')?1:0),dy=(Input.down('KeyS','ArrowDown')?1:0)-(Input.down('KeyW','ArrowUp')?1:0),mag=Math.hypot(dx,dy),run=Input.down('ShiftLeft','ShiftRight'),speed=run?90:52;if(mag>.01){const ux=dx/mag,uy=dy/mag,nx=PlayerPed.x+ux*speed*dt,ny=PlayerPed.y+uy*speed*dt;PlayerPed.dir=personDirection(ux,uy);PlayerPed.heading=Math.atan2(uy,ux);PlayerPed.pose=run?'running':'walking';PlayerPed.moving=true;const hit=personBlockedAt(nx,ny);if(!hit){PlayerPed.x=nx;PlayerPed.y=ny;PlayerProfile.stats.distanceMeters+=speed*dt*WORLD_METERS_PER_PX}else{SaveManager.log('ped_collision',{hit})}}else{PlayerPed.pose='idle';PlayerPed.moving=false}}
function fishingWaterPoint(spotId,now=0){const spot=fishingSpotById(spotId)||nearbyB2FishingSpot(90);if(!spot)return{x:PlayerPed.x+40,y:PlayerPed.y};if(spot.water){let x=spot.water.x,y=spot.water.y;if(spot.habitat==='coastal'){const dx=x-spot.x,dy=y-spot.y,d=Math.hypot(dx,dy)||1,target=Math.max(92,d*1.28),phase=(stableHash(spot.id)%997)/997*Math.PI*2;x=spot.x+dx/d*target;y=spot.y+dy/d*target;if(now){x+=Math.sin(now/1150+phase)*3.2;y+=Math.sin(now/760+phase*.73)*1.8}}return{x,y}}if(spot.wdir)return{x:spot.x+spot.wdir[0]*60,y:spot.y+spot.wdir[1]*60};let dx=B2_LAKE.cx-spot.x,dy=B2_LAKE.cy-spot.y,d=Math.hypot(dx,dy)||1;return{x:spot.x+dx/d*72,y:spot.y+dy/d*72}}
function drawPlayerPed(now){
 if(PlayerProfile.mode!=='walk'||State.taxiRide?.phase==='riding')return;const session=State.fishingSession,fishing=!!session?.busy&&['B1','B2','B6','F3','F4','F5'].includes(currentActorChunk()),rodLevel=Math.max(1,Math.min(5,session?.rod||ensureFishingSchema().rodLevel||1)),rod=Math.max(0,Math.min(3,rodLevel-1)),fs={cast:1,waiting:2,bite:3,reel:4}[session?.phase]??2,opts={state:normalizeAppearance(PlayerProfile.appearance),scale:PERSON_SCALE,direction:PlayerPed.dir,pose:PlayerPed.pose,md:fishing?2:0,rd:rod,fs:fishing?fs:0},I=TurboCity.info(PlayerPed.asset,opts),feet=I.an.find(a=>a[0]==='Feet')||['Feet',I.w/2,I.h],px=PlayerPed.x-feet[1],py=PlayerPed.y-feet[2];
 if(typeof G77_PL!=='undefined'&&G77_PL.on&&g77PlInApt(PlayerPed.x,PlayerPed.y))g77PlRing(ctx,PlayerPed.x,PlayerPed.y,now);   // GATE-77 S6d-a · p179: the player's ring in the airfield
 const __fx7=p34Player(now,fishing);if(!__fx7){const on34=typeof P34G!=='undefined'&&P34G.on;TurboCity.draw(ctx,PlayerPed.asset,px,py,{mode:'runtime',...opts,...(on34?{md:0,rd:0,fs:0}:{}),time:now/1000})}   /* D‑591: כשמבט 3/4 פועל — אף פעם לא החכה הישנה */   /* p381 */
 // Explicit rod/line only while casting or waiting. Bite/reel uses the stable v1.28 catch visual below.
 if(!__fx7&&fishing&&(session.phase==='cast'||session.phase==='waiting')){const hand=I.an.find(q=>q[0]==='Right Hand')||I.an.find(q=>q[0]==='Hand')||['Hand',I.w/2,I.h/2],handWorld={x:px+hand[1],y:py+hand[2]},wp=fishingWaterPoint(session.spot,now),dx=wp.x-handWorld.x,dy=wp.y-handWorld.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d,rodLen=[34,42,50,58,66][rodLevel-1],tip={x:handWorld.x+ux*rodLen,y:handWorld.y+uy*rodLen},rodCols=['#b08a4a','#6a737c','#313841','#d9822b','#d9822b'];ctx.save();ctx.lineCap='round';ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=3.3;ctx.beginPath();ctx.moveTo(handWorld.x+1.5,handWorld.y+1.5);ctx.lineTo(tip.x+1.5,tip.y+1.5);ctx.stroke();ctx.strokeStyle=rodCols[rodLevel-1];ctx.lineWidth=2.2+(rodLevel-1)*.12;ctx.beginPath();ctx.moveTo(handWorld.x,handWorld.y);ctx.lineTo(tip.x,tip.y);ctx.stroke();ctx.strokeStyle='rgba(235,248,255,.82)';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.lineTo(wp.x,wp.y);ctx.stroke();const bobY=wp.y+Math.sin(now/180)*1.5;ctx.fillStyle='#f4f4ef';ctx.beginPath();ctx.arc(wp.x,bobY,2.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d23a3a';ctx.beginPath();ctx.arc(wp.x,bobY-1.4,2.1,Math.PI,0);ctx.fill();ctx.restore()}
 // Stable v1.28 hooked-fish animation: visible fish during bite, then it rises toward the hand while reeling.
 if(!__fx7&&fishing&&session?.hooked&&(session.phase==='bite'||session.phase==='reel')){const row=session.hooked,a=TurboCity.get(row.id);if(a){const sz=Number.isInteger(row.sizeIndex)?row.sizeIndex:Math.max(0,FISH_SIZE_NAMES.indexOf(row.size)),scale=(1/(a.res||1))*2.0,wp=fishingWaterPoint(session.spot,now),hand=I.an.find(q=>q[0]==='Right Hand')||I.an.find(q=>q[0]==='Hand')||['Hand',I.w/2,I.h/2],handWorld={x:px+hand[1],y:py+hand[2]},fightBase=clamp((session.pullCount||0)/Math.max(1,session.pullsNeeded||1)*.72,0,.72),landingP=session.landing?clamp((performance.now()-(session.reelStartedAt||performance.now()))/(session.reelDuration||1200),0,1):0,p=session.phase==='reel'?(session.landing?fightBase+(1-fightBase)*landingP:fightBase):0,fx=wp.x+(handWorld.x-wp.x)*p,fy=wp.y+(handWorld.y-wp.y)*p-Math.sin(Math.PI*p)*18,FI=TurboCity.info(row.id,{scale}),mouth=FI.an.find(q=>q[0]==='Mouth / Hook')||['Mouth',FI.w/2,FI.h/2];ctx.save();ctx.strokeStyle='rgba(235,248,255,.82)';ctx.lineWidth=1.15;ctx.beginPath();ctx.moveTo(handWorld.x,handWorld.y);ctx.lineTo(fx,fy);ctx.stroke();ctx.globalAlpha=.98;if(session.phase==='reel'){const fishAngle=Math.atan2(handWorld.y-fy,handWorld.x-fx);ctx.save();ctx.translate(fx,fy);ctx.rotate(fishAngle);TurboCity.draw(ctx,row.id,-mouth[1],-mouth[2],{mode:'runtime',scale,v:3,sz,time:now/1000});ctx.restore()}else TurboCity.draw(ctx,row.id,fx-mouth[1],fy-mouth[2],{mode:'runtime',scale,v:2,sz,time:now/1000});if(session.phase==='bite'){ctx.strokeStyle='rgba(225,245,255,.62)';ctx.lineWidth=1.2;const rr=7+Math.sin(now/90)*2;ctx.beginPath();ctx.ellipse(fx,fy+5,rr*1.7,rr*.65,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}}
 Targets.add({id:'PLAYER-PED',label:'שחקן · '+PlayerPed.asset+(fishing?' · דיג':''),category:'player',x:PlayerPed.x,y:PlayerPed.y,shape:'circle',r:12/Camera.zoom})
}
window.TurboCityOnFoot={state:()=>({mode:PlayerProfile.mode,ped:{x:PlayerPed.x,y:PlayerPed.y,dir:PlayerPed.dir,pose:PlayerPed.pose},car:{x:PlayerCar.x,y:PlayerCar.y,kmh:carKmh()}}),exitVehicle,enterVehicle,toggleVehicle};

function drawPlayerCar(now){const sc=currentPlayerVehicleScale(),i=TurboCity.info(PlayerCar.asset,{scale:sc}),ps=PlayerCar.state||{},drawState={...ps,L:{...(ps.L||{}),lights:PlayerProfile.mode==='vehicle'}};const c34p=c34Player(i,sc,drawState,now);ctx.save();ctx.translate(PlayerCar.x,PlayerCar.y);ctx.rotate(PlayerCar.heading);if(!c34p){TurboCity.draw(ctx,PlayerCar.asset,-i.w/2,-i.h/2,{mode:'runtime',scale:sc,state:drawState,time:now/1000});try{if(PlayerProfile.mode==='vehicle'&&C34G.env.head>.02)wldVehHead(PlayerCar.x,PlayerCar.y,PlayerCar.heading,Math.max(i.w,i.h)*.42,null,1,[i.w,i.h])}catch(e){}}   /* lamps 24.11: the beams in the top view */if(!c34p&&Camera.zoom>=G77_VP.zoom&&G77_VP.on&&PlayerProfile.mode==='vehicle'){   /* p378 */g77VehPeople(PlayerCar.asset,i,1,-1);if(G77_VB.on){const r=g77VbPlayer(now);if(r)g77VehBrake(PlayerCar.asset,i,r&1,r&2)}}   /* p305: the player drives · p309: the brake and the reverse lamps */const fm=d5ForkliftMission();if(!c34p&&PlayerCar.asset==='LV-FK-01'&&fm?.payload){const p=TurboCity.info('PR-09',{targetWidth:20});TurboCity.draw(ctx,'PR-09',i.w/2-2,-p.h/2,{mode:'runtime',targetWidth:20,time:now/1000})}ctx.restore();Targets.add({id:'PLAYER-CAR',label:'רכב השחקן · '+PlayerCar.asset,category:'vehicle',x:PlayerCar.x,y:PlayerCar.y,shape:'circle',r:20/Camera.zoom})}
function carKmh(){return Math.abs(PlayerCar.speed)*WORLD_METERS_PER_PX*3.6}

const miniCv=$('miniMap'),miniCtx=miniCv.getContext('2d'),fullCv=$('fullMap'),fullCtx=fullCv.getContext('2d'),vehicleQaCv=$('vehicleQaCanvas'),vehicleQaCtx=vehicleQaCv.getContext('2d');
function fitMapCanvas(canvas,ctx){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),w=Math.max(2,Math.round(r.width*d)),h=Math.max(2,Math.round(r.height*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}ctx.setTransform(d,0,0,d,0,0);return{w:r.width,h:r.height,d}}
function mapTf(w,h,b,m=8){const s=Math.min((w-m*2)/b.w,(h-m*2)/b.h),ox=(w-b.w*s)/2-b.x*s,oy=(h-b.h*s)/2-b.y*s;return{x:v=>ox+v*s,y:v=>oy+v*s,s}}
function drawExactC3Map(c,T,detail=false){c.save();for(const e of EDGES){const a=byNode[e.a],b=byNode[e.b],t=roadType(e);c.strokeStyle='#6fd2f7';c.globalAlpha=.95;c.lineCap='round';c.lineWidth=Math.max(detail?2.2:1.4,t.width*T.s*(detail?.36:.18));c.beginPath();c.moveTo(T.x(a.x),T.y(a.y));c.lineTo(T.x(b.x),T.y(b.y));c.stroke()}if(detail){c.globalAlpha=.42;c.fillStyle='#b4d8be';for(const l of [...LOTS,...C3_LOTS])c.fillRect(T.x(l.x),T.y(l.y),l.w*T.s,l.h*T.s);c.globalAlpha=.55;c.fillStyle='#c9d3d6';for(const o of C2_BUILDINGS){const q=resolvedC2Building(o);c.fillRect(T.x(q.x),T.y(q.y),q.w*T.s,q.h*T.s)}c.fillStyle='#6f767a';for(const p of [...C2_LOTS,...C2_ACCESS])c.fillRect(T.x(p.x),T.y(p.y),p.w*T.s,p.h*T.s);c.fillStyle='#8b8275';for(const o of C4_BUILDINGS)c.fillRect(T.x(o.x),T.y(o.y),o.w*T.s,o.h*T.s);c.globalAlpha=.78;c.fillStyle='#2f8794';c.beginPath();B2_LAKE.pts.forEach((p,i)=>i?c.lineTo(T.x(p[0]),T.y(p[1])):c.moveTo(T.x(p[0]),T.y(p[1])));c.closePath();c.fill()}c.restore()}
function drawE3Map(c,T){c.save();c.strokeStyle='#d7d6c4';c.lineWidth=1.5;for(const t of E3_TRACKS){c.beginPath();c.moveTo(T.x(t.x),T.y(1342));c.lineTo(T.x(t.x),T.y(2540));c.stroke()}for(const t of E4_TRACKS){c.beginPath();c.moveTo(T.x(t.x),T.y(2550));c.lineTo(T.x(t.x),T.y(3400));c.stroke()}for(const t of E5_TRACKS){c.beginPath();c.moveTo(T.x(t.x),T.y(3400));c.lineTo(T.x(t.x),T.y(4250));c.stroke()}for(const g of RAIL_SEGS)if(g.yard){c.beginPath();g.pts.forEach((p,i)=>i?c.lineTo(T.x(p[0]),T.y(p[1])):c.moveTo(T.x(p[0]),T.y(p[1])));c.stroke()}c.restore()}
// ===== City maps — v1.66 =====
// Before: the minimap, the full map and the phone map drew a vector sketch that only knew a few chunks. E4, E5 and D5 were bare roads on black.
// Now: the real static layers of the world (ground, buildings, lots, roads, rails, parked cars, trees) are rendered once into an offscreen picture,
// one tile per frame, with a mip chain (0.5 / 0.25 / 0.125 / 0.0625 px per world unit). All three maps draw that picture and add a vector overlay
// (zones, bus lines with stops, navigation route, landmark pins, player). Chunks that are not built yet are tinted by their planned purpose instead of black.
const MAP_ACTIVE_IDS=new Set(['F7','F8','G8','F9','G9','H9','A0','B0','C0','D0','A1','C1','D1','B1','A2','A5','A6','C5','A4','A3','B5','B6','B2','C2','D2','B3','C3','D3','E3','B4','C4','D4','E4','D5','E5','F3','F4','F5','F6','C6','D6','E6','E0','F0','G0','E1','F1','G1','E2','F2','G2']);   /* int290: S12 ו-S13 (s16c) יחד */
const MAP_SHOWN_IDS=new Set(['A0','B0','C0','D0','E0','F0','G0','H0','A1','B1','C1','D1','E1','F1','G1','H1','A2','B2','C2','D2','E2','F2','G2','H2','A3','B3','C3','D3','E3','F3','G3','H3','A4','B4','C4','D4','E4','F4','G4','H4','A5','B5','C5','D5','E5','F5','G5','H5','A6','B6','C6','D6','E6','F6','G6','H6','A7','B7','C7','D7','E7','F7','G7','H7','A8','B8','C8','D8','E8','F8','G8','H8','A9','B9','C9','D9','E9','F9','G9','H9']);   /* 12.11 (הבעלים): במפות (המיני־מפה, M, הטלפון) כל 80 האזורים מוצגים כמו שהם מצוירים בעולם — בלי קווקוו 'עתידי'; MAP_ACTIVE_IDS נשאר לספירה ולבדיקות */
const MAPBASE={scale:.5,x:ACTIVE_BOUNDS.x,y:ACTIVE_BOUNDS.y,w:ACTIVE_BOUNDS.w,h:ACTIVE_BOUNDS.h,levels:null,cw:0,ch:0,tw:0,th:0,cols:0,rows:0,next:0,total:0,done:false,key:'',tileMs:[],errors:0,lastError:'',builds:0};
const mapBaseKey=()=>String(PlayerProfile.home?.homeLevel||1);
function mapBaseReset(){
 const B=MAPBASE;B.cw=cv.width;B.ch=cv.height;B.tw=B.cw/B.scale;B.th=B.ch/B.scale;B.cols=Math.ceil(B.w/B.tw);B.rows=Math.ceil(B.h/B.th);B.total=B.cols*B.rows;B.next=0;B.done=false;B.key=mapBaseKey();B.builds++;
 if(!B.levels){B.levels=[];let s=B.scale;for(let i=0;i<4;i++){const c=window.document.createElement('canvas');c.width=Math.max(2,Math.round(B.w*s));c.height=Math.max(2,Math.round(B.h*s));B.levels.push({cv:c,s:c.width/B.w,ctx:c.getContext('2d')});s/=2}}}
// the static part of render(): everything that never moves (no signals, traffic, buses, pedestrians, player, labels)
// minimap 11.11: the same static painters as the world (062:wtcPaintL0 / L1). A new zone enters the map through the painter it wraps (S15/S16 → drawAptGround,
// S10 → drawPortGround, the rails → drawLineRail, the ferry → drawA6Ground); what the world adds outside this list is added here: the static fixtures of the airfield
// (aptFixturesStatic, L1) and the shading of the hills (w3HShade, L1 — the north S12).
function mapBaseLayers(now){
 if(W3.on)w3Land(now);ctx.fillStyle=P.grass;for(const r of ACTIVE_REGIONS)ctx.fillRect(r.x,r.y,r.w,r.h);
 a6DrawSea(now);drawB2Assets(now);drawC2Assets(now);drawHouseFit(now);drawLandscape(now);drawB3Parking(now);drawB3Assets(now);drawD3Ground(now);drawD3Parking(now);drawD3Assets(now);drawE3Ground(now);drawE4Ground(now);drawE5Ground(now);drawPortGround(now);drawLineSea(now);drawB6Ground(now);w3Live(now);drawA6Ground(now);drawB5Ground(now);drawC5Ground(now);drawA4Ground(now);drawA5Ground(now);drawA2Ground(now);drawA5bGround(now);drawB5NGround(now);drawAptGround(now);try{aptFixturesStatic(now)}catch(e){}drawC4Assets(now);
 drawRoadBase();drawB2Access();drawB6Access();drawA6Access();drawB5Access();drawC5Access();drawA4Access();drawC4Access();try{drawA2Access()}catch(e){}try{p605Access()}catch(e){P605.err=String(e&&e.message||e)}try{d2Access()}catch(e){D2X.err=String(e&&e.message||e)}try{drawA5Access()}catch(e){}try{drawB12Access()}catch(e){}f2DrawAccess(now);g2DrawAccess(now);ew2DrawAccess(now);raDrawAccess(now);drawE3Access();drawB3CurbCuts(now);drawD3CurbCuts(now);rbDraw2(0);drawMarkings();rbDraw2(1);drawCrosswalks();
 drawE3Rail(now);drawE4Rail(now);drawE5Rail(now);drawPortRail(now);drawLineRail(now);try{w3HShade()}catch(e){}drawFreightTrains(now);drawParkedCars(now);drawA4Fleet(now);drawE3Props(now);drawE4Props(now);drawD3Props(now);drawE5Props(now);drawPortProps(now);drawB6Props(now);drawA6Props(now);drawB5Props(now);drawC5Props(now);drawA4Props(now);drawAptProps(now);drawE3Canopy(now);drawA5HotelCanopy(now);drawE4Overhead(now);if(WTC_LP!==1){try{p683DrawUx(now)}catch(e){}try{p684DrawLx(now)}catch(e){}try{p684DrawF2Gate(now)}catch(e){}};drawE5Overhead(now);drawPortOverhead(now);drawAptOverhead(now);drawChunkTrees(now);drawB6Trees(now);drawA6Trees(now);drawB5Trees(now);drawC5Trees(now);drawA4Trees(now);try{mapfixBakeExtra(now)}catch(e){}}   /* mapfix 17.11: עצי הצפון והצמחייה (074zp) */
function mapBaseFinish(){
 const B=MAPBASE;
 for(let i=1;i<B.levels.length;i++){const a=B.levels[i-1],b=B.levels[i];b.ctx.imageSmoothingEnabled=true;b.ctx.imageSmoothingQuality='high';b.ctx.clearRect(0,0,b.cv.width,b.cv.height);b.ctx.drawImage(a.cv,0,0,a.cv.width,a.cv.height,0,0,b.cv.width,b.cv.height)}
 B.done=true}
// called from frame() right before render(now): the tile is drawn on the main canvas and copied away; render() then repaints the whole canvas in the same frame
function mapBaseStep(now){
 const B=MAPBASE;if(now<1500)return;
 if(!B.total){mapBaseReset();return}
 if(B.done){if(B.key!==mapBaseKey())mapBaseReset();return}
 if(cv.width!==B.cw||cv.height!==B.ch){mapBaseReset();return}
 const t0=performance.now(),k=B.next,col=k%B.cols,row=(k/B.cols)|0,tx=B.x+col*B.tw,ty=B.y+row*B.th,s=B.scale,sv={x:Camera.x,y:Camera.y,zoom:Camera.zoom};
 Camera.x=tx+B.tw/2;Camera.y=ty+B.th/2;Camera.zoom=s/dpr;
 ctx.save();ctx.setTransform(s,0,0,s,0,0);ctx.translate(-tx,-ty);ctx.fillStyle='#0a1218';ctx.fillRect(tx,ty,B.tw,B.th);
 B.pass=true;try{mapBaseLayers(now)}catch(e){B.errors++;B.lastError=String(e&&e.message||e)}finally{B.pass=false}
 ctx.restore();
 for(const r of mapBakeRegions()){const x0=Math.max(r.x,tx),x1=Math.min(r.x+r.w,tx+B.tw),y0=Math.max(r.y,ty),y1=Math.min(r.y+r.h,ty+B.th);if(x1<=x0||y1<=y0)continue;B.levels[0].ctx.drawImage(cv,(x0-tx)*s,(y0-ty)*s,(x1-x0)*s,(y1-y0)*s,Math.round((x0-B.x)*s),Math.round((y0-B.y)*s),Math.round((x1-x0)*s),Math.round((y1-y0)*s))}
 Camera.x=sv.x;Camera.y=sv.y;Camera.zoom=sv.zoom;Targets.begin();
 B.next++;if(B.next>=B.total)mapBaseFinish();
 B.tileMs.push(Math.round(performance.now()-t0))}
function mapLevelFor(sc){let pick=MAPBASE.levels[0];for(const l of MAPBASE.levels)if(l.s>=sc*.98)pick=l;return pick}

// ---- background: sea/space, planned-purpose tint for unbuilt chunks, the baked city ----
function drawMapBase(c,T){
 const B=MAPBASE;c.save();
 const m3=W3.on?w3MapCv():null;   /* p333: the ground of the 80 zones — the world itself */
 if(m3&&!m3.failed){c.imageSmoothingEnabled=true;c.drawImage(m3,T.x(W3.x0),T.y(W3.y0),(W3.x1-W3.x0)*T.s,(W3.y1-W3.y0)*T.s)}
 else{c.fillStyle='#0a1218';c.fillRect(T.x(0),T.y(0),WORLD.w*T.s,WORLD.maxY*T.s);for(const q of g72NorthRow())c.fillRect(T.x(q.x),T.y(q.y),q.w*T.s,q.h*T.s);
 for(const q of MAP_CHUNKS){if(MAP_ACTIVE_IDS.has(q.id))continue;c.globalAlpha=.5;c.fillStyle=MAP_COLORS[q.cat]||'#2a3640';c.fillRect(T.x(q.x),T.y(q.y),q.w*T.s,q.h*T.s)}}
 c.globalAlpha=.34;c.strokeStyle='#b9cbd6';c.lineWidth=Math.max(1,12*T.s);c.setLineDash([8,6]);
 for(const r of MAP_PLANNED_ROADS){c.beginPath();if(r.axis==='h'){c.moveTo(T.x(r.a),T.y(r.p));c.lineTo(T.x(r.b),T.y(r.p))}else{c.moveTo(T.x(r.p),T.y(r.a));c.lineTo(T.x(r.p),T.y(r.b))}c.stroke()}
 c.setLineDash([]);c.globalAlpha=1;
 if(!B.done&&!B.rebake){c.fillStyle='#31583b';for(const r of ACTIVE_REGIONS)c.fillRect(T.x(r.x),T.y(r.y),r.w*T.s,r.h*T.s);drawExactC3Map(c,T,true);drawE3Map(c,T)}   // fallback sketch while the picture is still being built
 if(B.levels&&(B.done||B.next>0||B.rebake)){const L=B.done?mapLevelFor(T.s):B.levels[0];   /* mapfix: B.rebake — אפייה שנייה מעל הראשונה */c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(L.cv,0,0,L.cv.width,L.cv.height,T.x(B.x),T.y(B.y),B.w*T.s,B.h*T.s)}
 c.restore()}
function mapHaloText(c,t,x,y,fill,halo,lw){c.lineWidth=lw||3;c.strokeStyle=halo||'rgba(6,12,18,.88)';c.lineJoin='round';c.strokeText(t,x,y);c.fillStyle=fill;c.fillText(t,x,y)}
// ---- zones: chunk borders and the chunk the player is in (pass 'base'); names are a separate pass drawn on top of everything (pass 'labels', dry = only measure) ----
function drawMapZones(c,T,o){
 c.save();const here=currentChunkId(),W=o.w||1e5,H=o.h||1e5,labels=o.pass==='labels',put=(t,x,y,f,h,lw)=>{if(!o.dry)mapHaloText(c,t,x,y,f,h,lw)};
 for(const q of MAP_CHUNKS){
  const act=MAP_SHOWN_IDS.has(q.id),x=T.x(q.x),y=T.y(q.y),w=q.w*T.s,h=q.h*T.s;if(x+w<0||y+h<0||x>W||y>H)continue;
  if(!labels){
   if(!act&&w>46){c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;for(let k=-h;k<w;k+=14){c.beginPath();c.moveTo(x+k,y+h);c.lineTo(x+k+h,y);c.stroke()}c.restore()}
   if(q.id===here){c.fillStyle='rgba(255,255,255,.07)';c.fillRect(x,y,w,h)}
   c.strokeStyle=q.id===here?'rgba(255,255,255,.92)':act?'rgba(255,224,138,.85)':'rgba(190,210,222,.30)';c.lineWidth=q.id===here?(o.lw||1.4)+.8:act?(o.lw||1.4):1;if(!act)c.setLineDash([5,5]);c.strokeRect(x+.5,y+.5,w-1,h-1);c.setLineDash([])}
  else if(w>38){
   const fs=clamp(w/10,9,16);c.font='700 '+fs+'px Segoe UI,Arial';c.textBaseline='alphabetic';
   if(act){c.textAlign='left';put(q.id,x+6,y+fs+3,'#ffe08a');let lw=fs*2.1;if(w>118){c.font='600 '+Math.max(9,fs-3)+'px Segoe UI,Arial';put(q.name,x+6+fs*1.9,y+fs+3,'rgba(255,244,214,.92)',null,2.6);lw+=c.measureText(q.name).width+4}if(o.rects)o.rects.push({x:x+3,y:y+2,w:lw+4,h:fs+8})}
   else if(!o.dry){c.textAlign='center';c.textBaseline='middle';c.globalAlpha=.8;mapHaloText(c,q.id,x+w/2,y+h/2-(w>110?fs*.5:0),'rgba(215,228,236,.8)','rgba(6,12,18,.7)',2.6);if(w>110){c.font='600 '+Math.max(9,fs-3)+'px Segoe UI,Arial';mapHaloText(c,q.name,x+w/2,y+h/2+fs*.7,'rgba(190,208,220,.75)','rgba(6,12,18,.7)',2.4)}c.globalAlpha=1}}}
 c.restore()}

// ---- landmark pins: one icon per place, drawn in code (no fonts needed) ----
const MAP_PIN_COLORS={transport:'#3a8fe0',service:'#3aa86a',commerce:'#b562c9',industry:'#d0643b',energy:'#d6b12f',port:'#6c5ce7',home:'#e0a43a',nature:'#1fa3a8'};
const MAP_KIND_CAT={train:'transport',bus:'transport',car:'service',fuel:'service',gear:'service',cross:'service',school:'service',bag:'commerce',hotel:'commerce',office:'commerce',box:'industry',factory:'industry',bolt:'energy',anchor:'port',home:'home',wave:'nature',dot:'service'};
const MAP_MAJOR_PINS=[['E3-STATION','train','תחנת רכבת'],['E3-TERMINAL','bus','מסוף אוטובוסים'],['PLAYER-HOME','home','בית השחקן'],['C2-MALL','bag','קניון'],['D2-HOTEL-1','hotel','המלון הגדול'],['D2-OFFICE-1','office','מגדל המטה'],['B2-LAKE','wave','אגם הפארק'],['D3-DEALER','car','סוכנות רכבים'],['D3-FUEL','fuel','תחנת דלק'],['D3-GARAGE','gear','מוסך'],['D4-DC','box','מרכז הפצה'],['E4-POWER','bolt','תחנת כוח'],['E5-DEPOT','train','חצר רכבות'],['E6-STATION','train','תחנת הנמל'],['E6-BERTH','anchor','רציף עמוק'],['C6-BERTH','anchor','רציף מכולות'],['D6-SERVICE','anchor','מעבורת לאי'],['D5-GATE','anchor','שער הנמל'],['B4-S1','bag','שכונת B4'],['B4-S2','cross','מרפאה'],['B4-S3','school','בית ספר'],['C4-FAB','factory','מפעל C4'],['APT-TERM','plane','שדה תעופה'],['APT-CARGO','box','מטען אווירי'],['APT-HANGARS','gear','האנגרים']];
function mapPinKind(id){
 if(/^APT-/.test(id)){if(/TERM|TOWER|HELI/.test(id))return'plane';if(/CARGO/.test(id))return'box';if(/RENT|PAX|SHORT/.test(id))return'car';if(/FUEL/.test(id))return'fuel';return'gear'}
 if(/^(E6|D6|C6)-/.test(id)){if(/STATION/.test(id))return'train';if(/BERTH|FERRY/.test(id))return'anchor';if(/WORKSHOP|DEPOT/.test(id))return'gear';if(/OFFICE|OPS|CUSTOMS/.test(id))return'office';return'box'}
 if(/HOTEL/.test(id))return'hotel';if(/OFFICE|BANK|POST|CONTROL/.test(id))return'office';if(/PHARMACY|CLINIC|S2$/.test(id))return'cross';
 if(/MALL|SUPER|MINI|MARKET|FISH|CAFE|RESTAURANT|HARDWARE|S1$|KIOSK/.test(id))return'bag';if(/S3$/.test(id))return'school';
 if(/POWER|GRID|SUB$|SOLAR|UTIL|WATER/.test(id))return'bolt';if(/^D5-/.test(id))return'anchor';if(/FUEL/.test(id))return'fuel';if(/GARAGE/.test(id))return'gear';
 if(/TAXI|PARKING|DEALER|IMPORT/.test(id))return'car';if(/STATION|RAIL|SIGNAL|DEPOT$|FREIGHT|STAFF|TERMINAL/.test(id))return'train';if(/HOME/.test(id))return'home';if(/LAKE/.test(id))return'wave';
 if(/WH|DC|DISPATCH|PARCELS|DOCKS|GATE/.test(id))return'box';if(/FAB|WS$/.test(id))return'factory';return'dot'}
let MAP_PINS=null;
function mapPins(){
 if(MAP_PINS)return MAP_PINS;const reg=navPoiRegistry(),out=[],seen=new Set();
 for(const [id,kind,short] of MAP_MAJOR_PINS){const p=reg[id];if(!p)continue;out.push({id,kind,label:short,full:p.label,chunk:p.chunk,x:p.x,y:p.y,major:true});seen.add(id)}
 for(const [id,p] of Object.entries(reg)){if(seen.has(id)||/^(BUS\d|ACT-)/.test(id))continue;out.push({id,kind:mapPinKind(id),label:p.label,full:p.label,chunk:p.chunk,x:p.x,y:p.y,major:false})}
 return MAP_PINS=out}
function mapIcon(c,kind,x,y,r,fill){
 c.save();c.translate(x,y);c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.lineWidth=Math.max(1,r*.2);c.strokeStyle='#0b1218';c.stroke();
 if(kind==='dot'||r<4.5){c.restore();return}
 const u=r*.5;c.strokeStyle='#fff';c.fillStyle='#fff';c.lineWidth=Math.max(1,r*.15);c.lineCap='round';c.lineJoin='round';
 const dots=(y0,dx)=>{for(const d of[-dx,dx]){c.beginPath();c.arc(d,y0,u*.17,0,Math.PI*2);c.fill()}};
 switch(kind){
  case'train':c.strokeRect(-.8*u,-u,1.6*u,1.65*u);c.beginPath();c.moveTo(-.8*u,-.25*u);c.lineTo(.8*u,-.25*u);c.stroke();dots(.28*u,.4*u);c.beginPath();c.moveTo(-.55*u,1.05*u);c.lineTo(-.9*u,1.4*u);c.moveTo(.55*u,1.05*u);c.lineTo(.9*u,1.4*u);c.stroke();break;
  case'bus':c.strokeRect(-u,-.8*u,2*u,1.55*u);c.beginPath();c.moveTo(-u,-.1*u);c.lineTo(u,-.1*u);c.stroke();dots(.95*u,.55*u);break;
  case'home':c.beginPath();c.moveTo(-u,0);c.lineTo(0,-.95*u);c.lineTo(u,0);c.stroke();c.strokeRect(-.65*u,0,1.3*u,.95*u);break;
  case'bag':c.strokeRect(-.8*u,-.3*u,1.6*u,1.25*u);c.beginPath();c.arc(0,-.3*u,.48*u,Math.PI,0);c.stroke();break;
  case'hotel':c.font='800 '+(r*1.25)+'px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('H',0,r*.07);break;
  case'office':c.strokeRect(-.55*u,-u,1.1*u,2*u);for(const yy of[-.5,0,.5]){c.beginPath();c.moveTo(-.2*u,yy*u);c.lineTo(.2*u,yy*u);c.stroke()}break;
  case'wave':for(const yy of[-.45,.2]){c.beginPath();c.moveTo(-u,yy*u);c.quadraticCurveTo(-.5*u,(yy-.45)*u,0,yy*u);c.quadraticCurveTo(.5*u,(yy+.45)*u,u,yy*u);c.stroke()}break;
  case'car':c.strokeRect(-u,-.15*u,2*u,.8*u);c.beginPath();c.moveTo(-.6*u,-.15*u);c.lineTo(-.3*u,-.75*u);c.lineTo(.3*u,-.75*u);c.lineTo(.6*u,-.15*u);c.stroke();dots(.75*u,.55*u);break;
  case'fuel':c.strokeRect(-.65*u,-.95*u,1.15*u,1.9*u);c.beginPath();c.moveTo(-.4*u,-.5*u);c.lineTo(.25*u,-.5*u);c.moveTo(.5*u,-.2*u);c.lineTo(.9*u,-.2*u);c.lineTo(.9*u,.6*u);c.stroke();break;
  case'gear':c.beginPath();c.arc(0,0,.5*u,0,Math.PI*2);c.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.moveTo(Math.cos(a)*.7*u,Math.sin(a)*.7*u);c.lineTo(Math.cos(a)*1.05*u,Math.sin(a)*1.05*u);c.stroke()}break;
  case'box':c.strokeRect(-.8*u,-.8*u,1.6*u,1.6*u);c.beginPath();c.moveTo(-.8*u,0);c.lineTo(.8*u,0);c.moveTo(0,-.8*u);c.lineTo(0,.8*u);c.stroke();break;
  case'factory':c.beginPath();c.moveTo(-u,.85*u);c.lineTo(-u,-.1*u);c.lineTo(-.35*u,-.6*u);c.lineTo(-.35*u,-.1*u);c.lineTo(.3*u,-.6*u);c.lineTo(.3*u,-.1*u);c.lineTo(u,-.1*u);c.lineTo(u,.85*u);c.closePath();c.stroke();c.beginPath();c.moveTo(.62*u,-.1*u);c.lineTo(.62*u,-.9*u);c.stroke();break;
  case'bolt':c.beginPath();c.moveTo(.25*u,-u);c.lineTo(-.6*u,.15*u);c.lineTo(-.02*u,.15*u);c.lineTo(-.25*u,u);c.lineTo(.6*u,-.2*u);c.lineTo(.02*u,-.2*u);c.closePath();c.fill();break;
  case'anchor':c.beginPath();c.arc(0,-.7*u,.25*u,0,Math.PI*2);c.moveTo(0,-.45*u);c.lineTo(0,.85*u);c.moveTo(-.55*u,-.1*u);c.lineTo(.55*u,-.1*u);c.moveTo(-.85*u,.25*u);c.arc(0,.1*u,.85*u,Math.PI,0,true);c.stroke();break;
  case'cross':c.lineWidth=Math.max(1.4,r*.27);c.beginPath();c.moveTo(0,-.8*u);c.lineTo(0,.8*u);c.moveTo(-.8*u,0);c.lineTo(.8*u,0);c.stroke();break;
  case'plane':c.beginPath();c.moveTo(0,-1.05*u);c.lineTo(.17*u,-.3*u);c.lineTo(u,.25*u);c.lineTo(.17*u,.15*u);c.lineTo(.12*u,.8*u);c.lineTo(.5*u,1.0*u);c.lineTo(0,.9*u);c.lineTo(-.5*u,1.0*u);c.lineTo(-.12*u,.8*u);c.lineTo(-.17*u,.15*u);c.lineTo(-u,.25*u);c.lineTo(-.17*u,-.3*u);c.closePath();c.fill();break;
  case'school':c.strokeRect(-.9*u,-.65*u,1.8*u,1.4*u);c.beginPath();c.moveTo(0,-.65*u);c.lineTo(0,.75*u);c.stroke();break}
 c.restore()}
// pins with greedy label placement. o: {w,h,labels,minor,mini,sel,hits,rects}
function drawMapPins(c,T,o){
 c.save();const W=o.w,H=o.h,icons=[],labels=(o.rects||[]).slice(),rMaj=o.mini?2.3:o.rMaj||9,rMin=o.rMin||6.2,sel=o.sel,vis=[];
 const hit=(list,x,y,w,h)=>{for(const q of list)if(x<q.x+q.w&&x+w>q.x&&y<q.y+q.h&&y+h>q.y)return true;return false};
 for(const p of mapPins()){
  if(!p.major&&!o.minor&&p.id!==sel)continue;
  const x=T.x(p.x),y=T.y(p.y),r=p.major?rMaj:rMin;if(x<-r||y<-r||x>W+r||y>H+r)continue;
  if(!p.major&&p.id!==sel&&(hit(icons,x-r*.8,y-r*.8,r*1.6,r*1.6)||hit(o.rects||[],x-r,y-r,r*2,r*2)))continue;
  icons.push({x:x-r,y:y-r,w:r*2,h:r*2});vis.push({p,x,y,r})}
 for(const {p,x,y,r} of vis){
  const col=MAP_PIN_COLORS[MAP_KIND_CAT[p.kind]||'service'];
  if(p.id===sel){c.beginPath();c.arc(x,y,r+4.5,0,Math.PI*2);c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.beginPath();c.arc(x,y,r+7.5,0,Math.PI*2);c.strokeStyle='rgba(255,224,138,.65)';c.lineWidth=2;c.stroke()}
  if(r>=4.5&&G7_SHOP_BRAND[p.id])g7LogoPin(c,G7_SHOP_BRAND[p.id].b,x,y,r*2.05);else mapIcon(c,p.kind,x,y,r,col);   /* p353 · p357: one picture */
  if(o.hits)o.hits.push({id:p.id,label:p.full,x,y,r:Math.max(r+5,13)})}
 if(o.labels){const fs=o.fs||11;c.font='600 '+fs+'px Segoe UI,Arial';c.textAlign='center';c.textBaseline='top';
  for(const {p,x,y,r} of vis){if(!p.major&&p.id!==sel)continue;const t=p.label,tw=c.measureText(t).width+4,lx=x-tw/2,ly=y+r+2;
   if(p.id===sel||(!hit(labels,lx,ly,tw,fs+3)&&!hit(icons.filter(q=>Math.abs(q.x+q.w/2-x)>.5||Math.abs(q.y+q.h/2-y)>.5),lx,ly,tw,fs+3))){labels.push({x:lx,y:ly,w:tw,h:fs+3});mapHaloText(c,t,x,ly,'#f4fbff')}}}
 c.restore()}

// ---- bus lines: dark halo under the colour, so they read on top of the real picture; stops are white-ringed ----
function drawBusLineMap(c,T,o={}){
 const lw=o.lw||2.3,off=o.off||2.6,sr=o.stop||3.4;c.save();c.lineCap='round';c.lineJoin='round';
 const paths=BUS_LINES.map(line=>{const route=busRouteForLine(line),k=(line-2)*off,p=new Path2D();for(const seg of route){const e=byEdge[seg.edgeId],A=seg.dirSign>0?byNode[e.a]:byNode[e.b],B=seg.dirSign>0?byNode[e.b]:byNode[e.a],dx=B.x-A.x,dy=B.y-A.y,l=Math.hypot(dx,dy)||1,ox=-dy/l*k,oy=dx/l*k;p.moveTo(T.x(A.x)+ox,T.y(A.y)+oy);p.lineTo(T.x(B.x)+ox,T.y(B.y)+oy)}return[line,p]});
 c.strokeStyle='rgba(6,12,18,.8)';c.lineWidth=lw+2.6;for(const [,p] of paths)c.stroke(p);
 for(const [line,p] of paths){c.strokeStyle=BUS_LINE_MAP_COLORS[line];c.lineWidth=lw;c.stroke(p)}
 for(const line of BUS_LINES)for(const st of busStopsForLine(line)){const x=T.x(st.busX),y=T.y(st.busY);c.fillStyle=busLineColor(line);c.beginPath();c.arc(x,y,sr,0,Math.PI*2);c.fill();c.lineWidth=Math.max(1,sr*.35);c.strokeStyle='#fff';c.stroke();if(o.hits)o.hits.push({id:st.id,label:st.label,x,y,r:Math.max(sr+5,12)})}
 const tx=T.x(5250),ty=T.y(2130),q=Math.max(4.5,sr+1.4);c.fillStyle='#fff';c.strokeStyle='#17324a';c.lineWidth=1.6;c.beginPath();c.rect(tx-q,ty-q,2*q,2*q);c.fill();c.stroke();
 if(o.hits)o.hits.push({id:'BUS1-E3',label:'מסוף האוטובוסים E3',x:tx,y:ty,r:Math.max(q+5,13)});
 for(const b of BUS_VEHICLES){c.fillStyle=busLineColor(b.line);c.beginPath();c.arc(T.x(b.x),T.y(b.y),sr+.8,0,Math.PI*2);c.fill();c.lineWidth=1.2;c.strokeStyle='#fff';c.stroke()}
 c.restore()}
function drawPlayerMap(c,T,size=5){
 const A=playerActor(),x=T.x(A.x),y=T.y(A.y),a=PlayerProfile.mode==='walk'?PlayerPed.heading:PlayerCar.heading,ph=(performance.now()%1700)/1700;
 c.save();c.translate(x,y);c.strokeStyle='rgba(255,224,138,'+(.6*(1-ph)).toFixed(3)+')';c.lineWidth=2;c.beginPath();c.arc(0,0,size*(1.6+ph*2.8),0,Math.PI*2);c.stroke();
 c.rotate(a);c.fillStyle='#ffe08a';c.strokeStyle='#071018';c.lineWidth=Math.max(1.5,size*.3);c.lineJoin='round';c.beginPath();c.moveTo(size*1.5,0);c.lineTo(-size,-size*.85);c.lineTo(-size*.45,0);c.lineTo(-size,size*.85);c.closePath();c.stroke();c.fill();c.restore()}

// ---- minimap ----
function drawMiniMap(){
 const {w,h}=fitMapCanvas(miniCv,miniCtx),c=miniCtx;c.clearRect(0,0,w,h);const T=mapTf(w,h,W80(),5);   /* p333 */
 drawMapBase(c,T);drawMapZones(c,T,{w,h,lw:1,pass:'base'});drawBusLineMap(c,T,{lw:1.5,off:1.8,stop:1.5});drawNavigationMap(c,T);drawMapPins(c,T,{w,h,mini:true});drawPlayerMap(c,T,3.8);
 const vw=innerWidth/Camera.zoom,vh=innerHeight/Camera.zoom;c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1;c.strokeRect(T.x(Camera.x-vw/2),T.y(Camera.y-vh/2),vw*T.s,vh*T.s)}
// ---- full map ----
function drawFullMap(){
 if(!State.mapOpen)return;const {w,h}=fitMapCanvas(fullCv,fullCtx),c=fullCtx;c.clearRect(0,0,w,h);const T=g77FzT(w,h);   /* GATE-77P · p249 · D-169 */
 const rects=[];drawMapBase(c,T);drawMapZones(c,T,{w,h,lw:1.8,pass:'base'});drawMapZones(c,T,{w,h,pass:'labels',dry:true,rects});drawBusLineMap(c,T,{lw:2.8,off:3.3,stop:3.7});drawNavigationMap(c,T);drawMapPins(c,T,{w,h,labels:true,minor:T.s>=.1,rMaj:clamp(T.s*70,6,9.5),rMin:clamp(T.s*46,4.6,6.4),fs:clamp(T.s*85,9,11),rects});drawMapZones(c,T,{w,h,pass:'labels'});drawPlayerMap(c,T,6.5)}

// ---- phone map: pan, zoom, layers, tappable pins with navigation ----
const PHONEMAP={cx:ACTIVE_BOUNDS.x+ACTIVE_BOUNDS.w/2,cy:ACTIVE_BOUNDS.y+ACTIVE_BOUNDS.h/2,s:0,sel:null,layers:{bus:true,poi:true,zones:true},ptrs:new Map(),pinch:0,moved:0,hits:[],w:340,h:310,raf:0};
function pmLimits(){const P=PHONEMAP;return{fit:Math.min((P.w-12)/ACTIVE_BOUNDS.w,(P.h-12)/ACTIVE_BOUNDS.h),min:Math.min((P.w-8)/W80().w,(P.h-8)/W80().h),max:.5}}
function pmClamp(){const P=PHONEMAP,L=pmLimits();if(!P.s)P.s=L.fit;P.s=clamp(P.s,L.min,L.max);const W=W80();P.cx=clamp(P.cx,W.x,W.x+W.w);P.cy=clamp(P.cy,W.y,W.y+W.h)}   /* p333 */
function pmSoon(){const P=PHONEMAP;if(P.raf)return;P.raf=requestAnimationFrame(()=>{P.raf=0;drawPhoneMap()})}
function pmZoomAt(f,px,py){const P=PHONEMAP;pmClamp();const wx=P.cx+(px-P.w/2)/P.s,wy=P.cy+(py-P.h/2)/P.s;P.s*=f;pmClamp();P.cx=wx-(px-P.w/2)/P.s;P.cy=wy-(py-P.h/2)/P.s;pmClamp();pmSoon()}
function pmInfoHtml(){
 const id=PHONEMAP.sel,p=id&&navPoiRegistry()[id];
 if(!p)return`<div class="pnote" style="margin:0">גע בסימון במפה לפרטים ולניווט · גרור להזזה · צביטה או גלגלת לזום</div>`;
 const ch=MAP_CHUNKS.find(q=>q.id===p.chunk),on=State.navigation?.targetId===id;
 return`<div class="pmInfoRow"><div><b>${p.label}</b><small>אזור ${p.chunk||'—'}${ch?' · '+ch.name:''}</small></div><button data-nav-target="${id}">${on?'הניווט פעיל':'נווט לכאן'}</button></div>`}
function phoneMap(){
 const P=PlayerProfile.progression.discoveredChunks,Ly=PHONEMAP.layers,lgd=Object.entries({transport:'תחבורה',service:'שירותים',commerce:'מסחר ועסקים',industry:'תעשייה ולוגיסטיקה',energy:'אנרגיה',port:'נמל',home:'מגורים',nature:'טבע'}).map(([k,t])=>`<span><i style="background:${MAP_PIN_COLORS[k]}"></i>${t}</span>`).join('');
 return pcard('מפת העיר',`<div class="phoneMapBox"><canvas id="phoneMapCanvas"></canvas><div class="pmCtl"><button data-pm="in" aria-label="הגדל">+</button><button data-pm="out" aria-label="הקטן">−</button><button data-pm="me" aria-label="המיקום שלי">${ic('nav',16)}</button><button data-pm="fit" aria-label="כל העיר">⤢</button></div></div>`
  +`<div class="pmLayers">${[['bus','קווי אוטובוס'],['poi','מקומות'],['zones','אזורים']].map(([k,t])=>`<button data-pm-layer="${k}" class="${Ly[k]?'on':''}">${t}</button>`).join('')}</div>`
  +`<div class="pmInfo" id="pmInfo">${pmInfoHtml()}</div>`
  +`<div class="pmLegend">${(typeof lcMapLines==='function'?lcMapLines():BUS_LINES).map(l=>`<span><i class="ln" style="background:${BUS_LINE_MAP_COLORS[l]}"></i>קו ${l}</span>`).join('')}${lgd}</div>`
  +`<div style="margin-top:9px">${P.map(c=>pchip(c,'ok')).join('')}${pchip('אזורים שגילית: '+P.length+'/'+MAP_SHOWN_IDS.size,'off')}</div><div class="phoneActions"><button class="primary" data-phone-action="fullmap">פתח מפה מלאה</button></div>`,'map')}
function drawPhoneMap(){
 const cvp=$('phoneMapCanvas');if(!cvp)return;const P=PHONEMAP,r=cvp.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),W=Math.max(2,Math.round(r.width*d)),H=Math.max(2,Math.round(r.height*d));
 if(cvp.width!==W||cvp.height!==H){cvp.width=W;cvp.height=H}
 P.w=r.width;P.h=r.height;pmClamp();const c=cvp.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,P.w,P.h);
 const T={x:v=>P.w/2+(v-P.cx)*P.s,y:v=>P.h/2+(v-P.cy)*P.s,s:P.s},hits=[],Ly=P.layers;
 drawMapBase(c,T);
 const rects=[];if(Ly.zones){drawMapZones(c,T,{w:P.w,h:P.h,lw:1.4,pass:'base'});drawMapZones(c,T,{w:P.w,h:P.h,pass:'labels',dry:true,rects})}
 if(Ly.bus)drawBusLineMap(c,T,{lw:clamp(1.6+P.s*9,1.8,3.6),off:clamp(2+P.s*10,2.2,4),stop:clamp(2.6+P.s*12,3,5.4),hits});
 drawNavigationMap(c,T);
 if(Ly.poi)drawMapPins(c,T,{w:P.w,h:P.h,labels:true,minor:P.s>=.1,sel:P.sel,hits,rMaj:clamp(7.5+P.s*10,8,11),rMin:clamp(5+P.s*8,5.4,8),fs:10.5,rects});
 if(Ly.zones)drawMapZones(c,T,{w:P.w,h:P.h,pass:'labels'});
 if(State.phoneApp==='taxi')g77TaxiMapDraw(c,T);drawPlayerMap(c,T,clamp(3.4+P.s*8,3.6,6));
 P.hits=hits;
 // scale bar: 500 world units
 const bar=500*P.s;if(bar>26&&bar<200){c.fillStyle='rgba(6,12,18,.7)';c.fillRect(8,P.h-22,bar+12,16);c.strokeStyle='#e8f2f6';c.lineWidth=1.6;c.beginPath();c.moveTo(14,P.h-12);c.lineTo(14+bar,P.h-12);c.moveTo(14,P.h-16);c.lineTo(14,P.h-9);c.moveTo(14+bar,P.h-16);c.lineTo(14+bar,P.h-9);c.stroke()}}
// the card html only changes on selection / layer toggles; patch the pieces in place so the canvas (and a drag in progress) is not rebuilt
function phoneMapSync(){
 const body=$('phoneBody');if(!body||State.phoneApp!=='map')return;
 const info=$('pmInfo');if(info)info.innerHTML=pmInfoHtml();
 body.querySelectorAll('[data-pm-layer]').forEach(b=>b.classList.toggle('on',!!PHONEMAP.layers[b.dataset.pmLayer]));
 body.__tcHtml=phoneMap();drawPhoneMap()}
{const body=$('phoneBody'),pos=(e,t)=>{const r=t.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 body.addEventListener('pointerdown',e=>{const t=e.target;if(!t||t.id!=='phoneMapCanvas')return;const P=PHONEMAP,q=pos(e,t);P.ptrs.set(e.pointerId,{x:q.x,y:q.y});P.moved=0;try{t.setPointerCapture(e.pointerId)}catch{}if(P.ptrs.size===2){const [a,b]=[...P.ptrs.values()];P.pinch=Math.hypot(a.x-b.x,a.y-b.y);P.moved=99}e.preventDefault()});
 body.addEventListener('pointermove',e=>{const t=e.target,P=PHONEMAP;if(!P.ptrs.has(e.pointerId)||!t||t.id!=='phoneMapCanvas')return;const q=pos(e,t),o=P.ptrs.get(e.pointerId);
  if(P.ptrs.size===1){const dx=q.x-o.x,dy=q.y-o.y;P.moved+=Math.abs(dx)+Math.abs(dy);if(P.moved>6){pmClamp();P.cx-=dx/P.s;P.cy-=dy/P.s;pmClamp();pmSoon()}o.x=q.x;o.y=q.y}
  else{o.x=q.x;o.y=q.y;const [a,b]=[...P.ptrs.values()],dist=Math.hypot(a.x-b.x,a.y-b.y);if(P.pinch>0&&dist>0)pmZoomAt(dist/P.pinch,(a.x+b.x)/2,(a.y+b.y)/2);P.pinch=dist}});
 const up=e=>{const t=e.target,P=PHONEMAP;if(!P.ptrs.has(e.pointerId))return;const o=P.ptrs.get(e.pointerId),wasTap=P.ptrs.size===1&&P.moved<=6&&e.type==='pointerup';P.ptrs.delete(e.pointerId);if(P.ptrs.size<2)P.pinch=0;
  if(wasTap){let best=null,bd=1e9;for(const h of P.hits){const dd=Math.hypot(h.x-o.x,h.y-o.y);if(dd<=h.r&&dd<bd){best=h;bd=dd}}P.sel=best?best.id:null;if(State.phoneApp==='taxi'&&State.taxiRide&&State.taxiRide.phase==='waiting'){g77TaxiTap(o);return}phoneMapSync()}};
 body.addEventListener('pointerup',up);body.addEventListener('pointercancel',up);
 body.addEventListener('wheel',e=>{const t=e.target;if(!t||t.id!=='phoneMapCanvas')return;e.preventDefault();const q=pos(e,t);pmZoomAt(e.deltaY<0?1.22:1/1.22,q.x,q.y)},{passive:false});
 body.addEventListener('click',e=>{const t=e.target&&e.target.closest?e.target.closest('[data-pm],[data-pm-layer]'):null;if(!t)return;const P=PHONEMAP;
  if(t.dataset.pmLayer){P.layers[t.dataset.pmLayer]=!P.layers[t.dataset.pmLayer];phoneMapSync();return}
  const k=t.dataset.pm;pmClamp();
  if(k==='in')pmZoomAt(1.5,P.w/2,P.h/2);else if(k==='out')pmZoomAt(1/1.5,P.w/2,P.h/2);
  else if(k==='me'){const a=playerActor();P.cx=a.x;P.cy=a.y;P.s=.2;pmClamp();pmSoon()}
  else if(k==='fit'){P.s=0;P.cx=ACTIVE_BOUNDS.x+ACTIVE_BOUNDS.w/2;P.cy=ACTIVE_BOUNDS.y+ACTIVE_BOUNDS.h/2;pmClamp();pmSoon()}})}

function setMapOpen(on){State.mapOpen=!!on;if(State.mapOpen){State.vehicleQaOpen=false;State.phoneOpen=false;$('phoneOverlay').classList.remove('show')}$('mapOverlay').classList.toggle('show',State.mapOpen);$('vehicleQaOverlay').classList.remove('show');if(State.mapOpen){Input.held.clear();if(typeof g77FzInit==='function')g77FzInit();requestAnimationFrame(drawFullMap)}else focusGame()}   /* p249 */
const VEHICLE_QA=[
 {id:'VS-FR-01',name:'כבאית',ref:'FireTruck'},
 {id:'VS-TW-02',name:'גרר כבד',ref:'Truck'},
 {id:'VH-TR-01',name:'משאית קלה',ref:'Truck'},
 {id:'VS-AM-02',name:'משאית אמבולנס',ref:'Ambulance'},
 {id:'VH-VN-02',name:'ואן ארוך',ref:'Van'}
];
function vehicleQaInfo(row){const a=TurboCity.get(row.id),R=TurboCity.ref[row.ref],target=vehicleReferenceTarget(row.ref);if(!a||!R||!target)return null;const sc=roadVehicleScaleFor(row.id,row.ref),I=TurboCity.info(row.id,{scale:sc});return{...row,scale:sc,info:I,refSize:target,baseRef:R,effectivePct:Math.round(ROAD_VEHICLE_SCALE_FACTOR*vehicleClassScale(row.ref)*100),widthCapped:Math.abs(I.fp[3]-VEHICLE_WIDTH_MAX)<.05}}
function drawVehicleQa(){if(!State.vehicleQaOpen)return;const {w,h}=fitMapCanvas(vehicleQaCv,vehicleQaCtx),c=vehicleQaCtx;c.clearRect(0,0,w,h);c.fillStyle='#06090c';c.fillRect(0,0,w,h);const rows=VEHICLE_QA.map(vehicleQaInfo).filter(Boolean),top=36,rowH=(h-72)/rows.length,worldToPx=Math.min(3.0,Math.max(2.0,(rowH-20)/SCALE.lane));c.textBaseline='middle';for(let i=0;i<rows.length;i++){const r=rows[i],cy=top+rowH*(i+.5),laneH=SCALE.lane*worldToPx,x0=210,x1=w-32;c.fillStyle='#343b40';c.fillRect(x0,cy-laneH/2,x1-x0,laneH);c.strokeStyle='#f3f1dc';c.lineWidth=1.4;c.setLineDash([12,10]);c.beginPath();c.moveTo(x0,cy-laneH/2);c.lineTo(x1,cy-laneH/2);c.moveTo(x0,cy+laneH/2);c.lineTo(x1,cy+laneH/2);c.stroke();c.setLineDash([]);c.textAlign='left';c.fillStyle='#dceaf1';c.font='600 13px Segoe UI,Arial';c.fillText(r.name,16,cy-10);c.fillStyle='#8fb0bf';c.font='500 11px Consolas,monospace';c.fillText(r.id+' · '+r.effectivePct+'% target '+r.ref+' '+r.refSize[0].toFixed(1)+'×'+r.refSize[1].toFixed(1)+(r.widthCapped?' · width-capped':''),16,cy+10);c.save();c.translate(x0+105,cy);c.scale(worldToPx,worldToPx);const I=r.info;TurboCity.draw(c,r.id,-I.w/2,-I.h/2,{mode:'runtime',scale:r.scale,time:performance.now()/1000});c.restore();const fpw=r.info.fp[2],fph=r.info.fp[3],clear=(SCALE.lane-fph)/2;c.fillStyle=clear>=2?'#63d99a':'#ff6d6d';c.textAlign='right';c.font='600 12px Segoe UI,Arial';c.fillText('footprint '+fpw.toFixed(1)+'×'+fph.toFixed(1)+' · clearance '+clear.toFixed(1)+'px/side',w-16,cy)}c.fillStyle='#ffe08a';c.textAlign='left';c.font='700 12px Segoe UI,Arial';c.fillText('Lane 44px · cars 80% · heavy vehicles 72% (10% smaller) · exact lane center · cap 38px',16,16)}
function setVehicleQaOpen(on){State.vehicleQaOpen=!!on;if(State.vehicleQaOpen){State.mapOpen=false;State.phoneOpen=false;$('phoneOverlay').classList.remove('show')}$('vehicleQaOverlay').classList.toggle('show',State.vehicleQaOpen);$('mapOverlay').classList.remove('show');if(State.vehicleQaOpen){Input.held.clear();requestAnimationFrame(drawVehicleQa)}else focusGame()}
const PI={missions:'<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 13l2 2 4-4"/>',map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',nav:'<path d="M12 3l7 17-7-4-7 4z"/>',garage:'<path d="M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5v5h-3v-2H6v2H3zM3 13h18"/><circle cx="7.5" cy="14.5" r="1"/><circle cx="16.5" cy="14.5" r="1"/>',upgrades:'<path d="M12 20V6M6 12l6-6 6 6M5 20h14"/>',shop:'<path d="M5 8h14l-1 12H6zM9 8a3 3 0 016 0"/>',fish:'<path d="M3 12c3-5 9-6 14-2l4-3v10l-4-3c-5 4-11 3-14-2z"/><path d="M8 11h.01"/>',lic:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-2 5.5-2 6 0M14 10h4M14 14h4"/>',trophy:'<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 1 4 4 5M16 6h4c0 3-1 4-4 5M12 13v4M8 20h8M10 17h4"/>',stats:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',save:'<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'};
function ic(n,s=24){return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[n]||''}</svg>`}
const PHONE_APPS=[
 {id:'missions',name:'עבודות',icon:'missions',c:'#e0a43a',live:1},{id:'map',name:'מפה',icon:'map',c:'#32a56b',live:1},{id:'nav',name:'ניווט',icon:'nav',c:'#2f8fd6',live:1},
 {id:'taxi',name:'מונית',icon:'garage',c:'#e0bd32',live:1},{id:'garage',name:'מוסך',icon:'garage',c:'#7a62d6',live:1},{id:'upgrades',name:'שדרוגים',icon:'upgrades',c:'#d0643b',live:1},{id:'shop',name:'חנות',icon:'shop',c:'#c24f86',live:1},
 {id:'fishing',name:'דיג',icon:'fish',c:'#1fa3a8',live:1},{id:'licenses',name:'רישיונות',icon:'lic',c:'#4f7be0',live:1},{id:'achievements',name:'הישגים',icon:'trophy',c:'#d6b12f',live:1},
 {id:'stats',name:'מצב',icon:'stats',c:'#3aa0b8',live:1},{id:'save',name:'שמירה',icon:'save',c:'#4aa86a',live:1},{id:'settings',name:'הגדרות',icon:'gear',c:'#7d8c99',live:1}
];
const money=n=>'<span class="tcM"><i class="tcC" role="img" aria-label="מטבעות"></i>'+Number(n||0).toLocaleString('he-IL')+'</span>';   /* D-225 (א) · p304: the coin of the game instead of ₪ */
const pcard=(t,b,i)=>`<section class="pc"><h3>${i?ic(i,16):''}<span>${t}</span></h3>${b}</section>`;
const pkv=r=>`<div class="pkv">${r.map(([a,b])=>`<span>${a}</span><b>${b}</b>`).join('')}</div>`;
const pchip=(t,k='')=>`<span class="pchip ${k}">${t}</span>`;
const pbar=(p,k='')=>`<div class="pbar ${k}"><i style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`;
const pnote=t=>`<div class="pnote">${t}</div>`;
const plock=t=>`<div class="plock">${ic('lock',16)}<span>${t}</span></div>`;
const pdots=(n,m)=>`<span class="pdots">${Array.from({length:m},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
const MISSION_GROUPS=[['נהיגה והובלה',['מונית','משלוח חבילות','שליח מסחרי','משאית כבדה','אוטובוס']],['שירות וחירום',['גרר','סיוע דרך','אמבולנס','כבאות','משטרה — סיור','משטרה — מרדף']],['עיר וחקלאות',['ניקוי רחובות','תחזוקת עיר','איסוף אשפה','חקלאות']],['נמל ושדה',['פריקה/העמסה','יבוא רכבים','מזוודות ומטען','תדלוק ושירות']],['ים ודיג',['שליחות מים','דיג','מרינה/סירה']],['מתקדם',['רכבת/משא','טיסה','משימות התקדמות']]];
const POI_NAMES={'PLAYER-HOME':['בית השחקן','C3'],'C2-MALL':['Grand Mall','C2'],'C2-SUPER':['סופרמרקט','C2'],'C2-FISH':['חנות דיג','C2'],'B2-LAKE':['אגם הפארק · מזח דיג','B2'],'D3-GARAGE':['מוסך','D3'],'D3-FUEL':['תחנת דלק','D3'],'D3-DEALER':['סוכנות רכבים','D3']};
const HOME_LV=["בית קטן — חניה אחת ונקודת שמירה, המלתחה","בית עם חזית — 2 חניות","בית גדול יותר וציוד — 4 חניות","בית וגינה — 5 חניות","בית מלא עם בריכה — 7 חניות","וילה עם סטודיו העיצוב — 8 חניות","אחוזה עם מנחת בחצר — 10 חניות","ארמון עם מנחת ומבנה למסוק — 12 חניות"];   /* p471: 8 levels (D‑338, the owner 14:04) */
const FISH=[['קרפיון','אגם','קל–בינוני'],['אמנון','אגם','קל'],['שפמנון','אגם','בינוני'],['פורל','אגם','בינוני'],['פייק','אגם','קשה'],['צלופח','אגם','בינוני'],['בינית','אגם','קל–בינוני'],['קרפיון עשב','אגם','בינוני'],['חדקן','אגם','נדיר'],['סרדין','חוף/מרינה','קל'],['מקרל','חוף/ים','קל–בינוני'],['דניס','חוף/מרינה','בינוני'],['לברק','חוף/ים','בינוני'],['לוקוס','ים/סלעים','קשה'],['טונה','ים פתוח','קשה'],['ברקודה','ים פתוח','קשה'],['דג חרב','ים פתוח','נדיר']];
/* p640: the one rod table — level 1…5 */
const RODS=[{ lv: 1, id: 'rod-l1', name: 'חכה טלסקופית', sub: 'בלי סליל', kind: 'pole', len: 4.0, cast: 5, lakeM: 4, power: 2, sens: 5, dia: [16, 1.6], handle: [.34, '#2e2e2c', 'קצף'],
      reel: 'none', reelHe: 'בלי סליל — החוט קשור לקצה', guides: 0, secs: 5, blank: '#3e5a37', tip: '#e9e3cf', price: 0,
      rig: 'מצוף קטן 1 ג׳ · משקולות זעירות · קרס 14', fish: ['FS-LK-02', 'FS-LK-01', 'FS-LK-07'], baits: ['bait-bread', 'bait-worm', 'bait-corn', 'bait-insect'],
      grip: 'שתי ידיים על הידית; מרים את החכה ומניף את הדג אליו', motion: 'הטלה בתנופה קדימה מלמטה; בלי גלגול — מרים ומניף' },
    { lv: 2, id: 'rod-l2', name: 'חכת מצוף', sub: 'סליל פתוח קטן', kind: 'float', len: 3.6, cast: 20, lakeM: 6, power: 3, sens: 4, dia: [13, 1.5], handle: [.42, '#c9a06a', 'שעם'],
      reel: 'open', reelHe: 'סליל פתוח קטן', guides: 10, secs: 3, blank: '#8b97a2', tip: '#d23a3a', price: 450,
      rig: 'מצוף ארוך 3 ג׳ · משקולות על החוט · קרס 12', fish: ['FS-LK-01', 'FS-LK-02', 'FS-LK-07', 'FS-LK-04'], baits: ['bait-bread', 'bait-corn', 'bait-worm', 'bait-insect', 'bait-minnow'],
      grip: 'יד ימין על הסליל, יד שמאל על קצה הידית', motion: 'הטלה רכה מעל הראש; מגלגל את הסליל ביד שמאל' },
    { lv: 3, id: 'rod-l3', name: 'חכת זריקה מקרבון', sub: 'ספינינג', kind: 'spin', len: 2.4, cast: 40, lakeM: 8, power: 6, sens: 5, dia: [11, 1.4], handle: [.40, '#c9a06a', 'שעם מפוצל'],
      reel: 'spin', reelHe: 'סליל פתוח בינוני, בלם קדמי', guides: 7, secs: 2, blank: '#22272e', tip: '#2f6fd0', price: 900,
      rig: 'פיתיון מלאכותי עם קרס משולש · חוט קלוע', fish: ['FS-LK-05', 'FS-LK-04', 'FS-LK-07'], baits: ['lure-spinner', 'lure-spoon', 'bait-minnow'],
      grip: 'יד אחת; האצבע על החוט בהטלה', motion: 'הטלה מהירה ביד אחת, ומיד גלגול רצוף — הפיתיון חוזר אליו במים' },
    { lv: 4, id: 'rod-l4', name: 'חכת תחתית עם פעמון', sub: 'על משענת', kind: 'bottom', len: 3.3, cast: 50, lakeM: 9.5, power: 8, sens: 4, dia: [15, 1.8], handle: [.55, '#262626', 'קצף מלא'],
      reel: 'free', reelHe: 'סליל עם בלם חופשי', guides: 9, secs: 3, blank: '#4d4030', tip: '#f2efe6', price: 1800,
      rig: 'משקולת 40 ג׳ על התחתית · קרס 6 · פעמון על הקצה', fish: ['FS-LK-03', 'FS-LK-06', 'FS-LK-08', 'FS-LK-01', 'FS-LK-09'], baits: ['bait-worm', 'bait-corn', 'bait-bread', 'bait-minnow'],
      grip: 'החכה על המשענת; כשהפעמון מצלצל — תופס בשתי ידיים', motion: 'הטלה מעל הראש, מניח על המשענת ומחכה; משיכה ארוכה' },
    { lv: 5, id: 'rod-l5', name: 'חכת חוף ארוכה', sub: 'כבדה, על מעמד', kind: 'surf', len: 4.2, cast: 100, lakeM: 11, power: 12, sens: 3, dia: [20, 2.4], handle: [.75, '#1e1e1e', 'קצף ארוך'],
      reel: 'surf', reelHe: 'סליל גדול, סליל הטלה ארוך', guides: 6, secs: 3, blank: '#d9822b', tip: '#f4ef4a', price: 3500,
      rig: 'משקולת פירמידה 120 ג׳ · חוט מוביל עבה · קרס 2/0', fish: ['FS-LK-09', 'FS-LK-03', 'FS-LK-05'], baits: ['bait-minnow', 'bait-worm'],
      grip: 'שתי ידיים רחוקות על הידית הארוכה', motion: 'הטלה חזקה בשתי ידיים מעל הראש; החכה עומדת במעמד גבוה; משיכה בשאיבה' }],BAITS=['לחם/בצק','תולעת','תירס','חרק/חגב','דגיג קטן'];
/* FISHX (p640, builder 7, 4.11): the fishing gear. The one rod table is the game's RODS (extended to objects, level 1…5, just above), the drawing of a rod
   (catalog side view and in the 3/4 world at the people's scale: 10 px = 1 m × P34.SCALE), the terminal tackle, the bucket, the fish,
   the fishing poses of P34 (kinds f1…f5 × 8 frames) and the catch story of the lake anglers (seeded, its own random — not Math.random). */
var FISHX = (function () {
  'use strict';
  let S = 1.125; const sync = () => { if (typeof P34 !== 'undefined' && P34.SCALE) S = P34.SCALE };   // the people's scale (P34.SCALE), read when drawing
  const K = .6, PXM = 10, TAU = Math.PI * 2, D2R = Math.PI / 180;
  // ---- the rods: level 1…5 (the game's rodLevel, rod-l2…rod-l5 unchanged) ----
  // len m · cast m · power kg (line) · sens 1…5 · dia butt/tip mm · handle [length m, colour, kind] · reel · guides · blank colour · tip colour
  // ---- the baits: the game's LAKE_BAITS (5) + two lures (new rows of the same table); size in cm, drawn real ----
  // ---- the lake species (the game's LAKE_FISH + FSP: length cm, body width, peak, colours, tail) ----
  // ---- small helpers ----
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')' };
  const P = (x, y, p) => [x + p[0] * S * PXM, y + (p[1] - K * p[2]) * S * PXM];   // world metres (around the ground point x, y) → world px
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

  // ================= the catalog view (side, butt on the right): x0,y0 = the butt end; ppm = px per metre =================
  function reelSide(c, kind, x, y, k) {   // x, y: the reel foot on the rod's underside; k: px per cm
    if (kind === 'none') return;
    const big = { open: 1, spin: 1.25, free: 1.45, surf: 1.9 }[kind] || 1, r = 2.4 * k * big, stem = 2.4 * k * big;
    c.save(); c.translate(x, y);
    c.fillStyle = '#9aa3ab'; c.fillRect(-1.6 * k, 0, 3.2 * k, .5 * k);                      // the foot
    c.fillStyle = '#5b6168'; c.fillRect(-.5 * k, 0, 1 * k, stem);                            // the stem
    c.fillStyle = kind === 'surf' ? '#2a2f35' : kind === 'free' ? '#3a3d33' : '#30353b';
    c.beginPath(); c.ellipse(0, stem + r, r * 1.05, r, 0, 0, TAU); c.fill();                 // the body
    const sl = (kind === 'surf' ? 3.4 : 2) * k * big * .55;                                   // the spool, toward the tip (left)
    c.fillStyle = kind === 'surf' ? '#c7cdd2' : '#b9c0c6'; c.fillRect(-r - sl - .6 * k, stem + r * .35, sl, r * 1.3);
    c.fillStyle = '#e7ebee'; c.fillRect(-r - sl - .6 * k, stem + r * .35, sl, r * .35);         // the line on the spool
    c.strokeStyle = '#d6dbe0'; c.lineWidth = Math.max(1, .35 * k); c.beginPath(); c.arc(-r - sl * .5, stem + r, r * .95, Math.PI * .95, Math.PI * 2.05); c.stroke();   // the bail
    c.strokeStyle = '#2b2f33'; c.lineWidth = Math.max(1.2, .5 * k); c.beginPath(); c.moveTo(0, stem + r); c.lineTo(r * 1.5, stem + r * 1.8); c.stroke();   // the handle
    c.fillStyle = '#1b1d20'; c.beginPath(); c.ellipse(r * 1.6, stem + r * 1.9, .9 * k, .6 * k, 0, 0, TAU); c.fill();
    if (kind === 'free') { c.fillStyle = '#c0392b'; c.fillRect(r * .4, stem + r * .1, 1.6 * k, .7 * k) }       // the free-spool lever
    if (kind === 'spin' || kind === 'surf') { c.fillStyle = '#c9a43a'; c.fillRect(-r - sl - 1.3 * k, stem + r * .6, .8 * k, r * .8) }   // the front drag
    c.restore();
  }
  function rodSide(c, rod, x0, y0, ppm, o) {
    o = o || {}; const mn = o.min || 1.2, lw1 = o.min ? o.min * .5 : 1, L = rod.len * ppm, k = ppm / 100, w0 = Math.max(mn, rod.dia[0] / 1000 * ppm * 1.6), w1 = Math.max(mn * .66, rod.dia[1] / 1000 * ppm * 1.6);   // o.min: the thinnest width (catalog px 1.2; in the world, e.g. the C2 shop, smaller)
    const sag = o.bend ? o.bend * L * .18 : 0, Y = u => y0 + sag * u * u, W = u => w0 + (w1 - w0) * Math.pow(u, .8), X = u => x0 - u * L;
    // the blank, tapered (a slight sag at the tip when loaded)
    c.save(); c.fillStyle = rod.blank; c.beginPath(); const N = 40;
    for (let i = 0; i <= N; i++) { const u = i / N; c.lineTo(X(u), Y(u) - W(u) / 2) } for (let i = N; i >= 0; i--) { const u = i / N; c.lineTo(X(u), Y(u) + W(u) / 2) } c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; c.lineTo(X(u), Y(u) - W(u) / 2) } for (let i = N; i >= 0; i--) { const u = i / N; c.lineTo(X(u), Y(u) - W(u) / 6) } c.closePath(); c.fill();
    // the tip section, painted
    const tu = rod.kind === 'pole' ? .96 : .9; c.strokeStyle = rod.tip; c.lineWidth = w1 * 1.1; c.beginPath(); c.moveTo(X(tu), Y(tu)); for (let i = 1; i <= 8; i++) { const u = tu + (1 - tu) * i / 8; c.lineTo(X(u), Y(u)) } c.stroke();
    // the joints (telescopic: a ring at each section) / the ferrules
    for (let s = 1; s < rod.secs; s++) { const u = s / rod.secs; c.fillStyle = rod.kind === 'pole' ? '#c9b26a' : shade(rod.blank, .7); c.fillRect(X(u) - mn, Y(u) - W(u) * .75, mn * 2, W(u) * 1.5) }
    // the handle
    const hl = rod.handle[0] * ppm, hw = w0 * 1.75; c.fillStyle = rod.handle[1];
    if (rod.kind === 'spin') { c.fillRect(x0 - hl * .38, y0 - hw / 2, hl * .38, hw); c.fillRect(x0 - hl, y0 - hw / 2, hl * .32, hw) }   // the split grip
    else c.fillRect(x0 - hl, y0 - hw / 2, hl, hw);
    if (rod.handle[2].indexOf('שעם') === 0) { c.fillStyle = 'rgba(90,60,30,.35)'; for (let i = 0; i < hl / 3; i++) { const xx = x0 - (i * 2.7) % hl, yy = y0 - hw / 2 + ((i * 7) % 10) / 10 * hw; c.fillRect(xx, yy, mn * .8, mn * .8) } }
    c.fillStyle = '#15171a'; c.fillRect(x0 - mn * 1.6, y0 - hw * .55, mn * 2.4, hw * 1.1);   // the butt cap
    // the reel seat and the reel
    const rs = rod.kind === 'spin' ? hl * .5 : rod.kind === 'surf' ? hl * .62 : hl * .78;
    if (rod.reel !== 'none') { c.fillStyle = '#7d858d'; c.fillRect(x0 - rs - 6 * k, y0 - w0 * .7, 12 * k, w0 * 1.4); reelSide(c, rod.reel, x0 - rs, y0 + w0 * .6, k * 1.0) }
    // the guides: from the reel to the tip, smaller and closer toward the tip
    for (let i = 0; i < rod.guides; i++) { const u = .2 + .78 * Math.pow((i + 1) / rod.guides, .78), gx = X(u), gy = Y(u), r = Math.max(mn * 1.1, (rod.kind === 'surf' ? 2.8 : 1.6) * k * (1.35 - u));
      c.strokeStyle = '#1d2024'; c.lineWidth = lw1; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + r * 1.6); c.stroke(); c.strokeStyle = '#c3cad1'; c.lineWidth = Math.max(lw1, r * .35); c.beginPath(); c.arc(gx, gy + r * 1.6 + r, r, 0, TAU); c.stroke() }
    // the line: from the reel through the guides to the tip (and on the pole, tied to the tip)
    c.strokeStyle = 'rgba(80,90,100,.55)'; c.lineWidth = lw1;
    if (rod.reel !== 'none') { c.beginPath(); c.moveTo(x0 - rs - 4 * k, y0 + w0 + 4 * k); c.lineTo(X(1), Y(1)); c.stroke() }
    c.fillStyle = '#c9b26a'; c.beginPath(); c.arc(X(1), Y(1), Math.max(mn * 1.1, w1), 0, TAU); c.fill();   // the tip ring / the connector
    if (rod.kind === 'bottom') { const bx = X(.93), by = Y(.93); c.fillStyle = '#d4a62a'; for (const d of [-4, 4]) { c.beginPath(); c.arc(bx + d * k, by - 4 * k, 2.6 * k, 0, TAU); c.fill() } c.fillStyle = '#7a5a12'; c.fillRect(bx - mn * .8, by - 4 * k, mn * 1.6, 4 * k) }
    c.restore();
    return { tipX: X(1), tipY: Y(1), reelX: x0 - rs };
  }

  // ================= the 3/4 world (people's scale) =================
  // the arms of the fishing poses (P34 kinds f1…f5, 8 frames): [right d1, right d2, left d1, left d2] in the upper-body frame (forward, outward, up)
  const A = {
    hold: [[.30, .12, -.94], [.90, -.20, .38], [.25, .10, -.96], [.80, -.55, .20]], back: [[.05, .25, .96], [-.35, -.05, .94], [.45, .15, 0], [.85, -.45, .25]],
    fwd: [[.75, .15, .62], [.97, -.05, .2], [.45, .12, -.4], [.9, -.35, .2]], strike: [[.3, .15, .45], [.35, -.1, .93], [.35, .12, -.8], [.8, -.45, .4]],
    reelA: [[.35, .12, -.85], [.9, -.2, .4], [.3, .15, -.9], [.75, -.5, .45]], reelB: [[.35, .12, -.85], [.9, -.2, .4], [.3, .15, -.9], [.75, -.55, -.05]],
    lift: [[.35, .18, .55], [.25, -.1, .97], [.3, .12, -.6], [.7, -.6, .4]], fish: [[.03, .1, -1], [.25, .05, -.97], [.5, .15, -.8], [.95, -.15, .25]],
    down: [[.03, .07, -1], [.1, .03, -1], [.03, .07, -1], [.1, .03, -1]], pole: [[.35, .12, -.9], [.85, -.25, .45], [.1, .12, -.99], [.55, -.3, -.4]],
    poleUp: [[.35, .15, .2], [.4, -.15, .9], [.3, .12, -.85], [.75, -.3, .55]], two: [[.3, .15, .5], [.3, -.15, .9], [.35, .1, -.2], [.85, -.45, .1]] };
  // per kind, per frame (0 wait · 1 cast back · 2 cast forward · 3 bite · 4 reel a · 5 reel b · 6 lift · 7 fish in hand): [arms, rod elevation°, bend, on the rest?]
  const F = {
    pole:   [['pole', 22, .04], ['poleUp', 60, .05], ['fwd', 14, .03], ['pole', 30, .38], ['pole', 40, .45], ['poleUp', 52, .5], ['poleUp', 74, .55], ['fish', 8, 0]],
    float:  [['hold', 18, .03], ['back', 62, .06, 0, 1], ['fwd', 28, .04], ['strike', 50, .32], ['reelA', 34, .42], ['reelB', 36, .44], ['lift', 68, .5], ['fish', 6, 0]],
    spin:   [['reelA', 10, .07], ['back', 55, .08, 0, 1], ['fwd', 24, .05], ['strike', 46, .36], ['reelA', 30, .46], ['reelB', 32, .48], ['lift', 64, .52], ['fish', 6, 0]],
    bottom: [['down', 26, .04, 1], ['back', 58, .07, 0, 1], ['fwd', 30, .05], ['down', 26, .3, 1], ['reelA', 40, .46], ['reelB', 42, .48], ['lift', 70, .55], ['fish', 6, 0]],
    surf:   [['down', 58, .06, 1], ['two', 40, .1, 0, 1], ['fwd', 34, .06], ['down', 58, .3, 1], ['two', 52, .55], ['reelB', 40, .5], ['lift', 66, .6], ['fish', 8, 0]] };
  const KINDS = ['pole', 'float', 'spin', 'bottom', 'surf'], kindOf = rod => 'f' + (KINDS.indexOf(rod.kind) + 1);
  // the P34 patch: the fishing kinds join the activities (8 frames), their arms come from FX.A / FX.F
  function armsFor(k, fr, right) { const kind = KINDS[+k.slice(1) - 1], f = F[kind] && F[kind][fr | 0]; const a = A[(f && f[0]) || 'hold']; return right ? [a[0], a[1]] : [a[2], a[3]] }
  const dirOf = h => ((Math.round(h / (Math.PI / 4)) % 8) + 8) % 8;
  // the rod in the world: x, y = the angler's ground point (world px), h = heading; look for the hand (P34.pose); line → [wx, wy] the water point or null
  function rodWorld(g, rod, x, y, h, fr, look, o) { sync();
    o = o || {}; const f = F[rod.kind][fr | 0], bend = (o.bend != null ? o.bend : f[2]), onRest = !!f[3], back = !!f[4], res = o.res || 1, hl = rod.handle[0];
    let el = f[1] * D2R, az = h + (back ? Math.PI * .92 : .12), u, root, butt, Lr;
    if (onRest) { const R = restGeo(rod, h);   // on the rest: the rod lies on the two V's (bottom) / leans on the tripod from its cup (surf)
      if (rod.kind === 'surf') { u = unit(R.top, R.cup); butt = R.cup; root = along(R.cup, u, .55); Lr = rod.len - .55 }
      else { u = unit(R.front, R.back); root = along(R.back, u, .12); butt = along(R.back, u, -hl * .5); Lr = rod.len - hl * .5 - .12 }
      el = Math.asin(u[2]); az = Math.atan2(u[1], u[0]) }
    else { u = [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
      let hand = [Math.cos(h) * .35, Math.sin(h) * .35, 1.0]; try { const Sx = P34.pose(look, { k: kindOf(rod) }, dirOf(h), fr | 0); const r = Sx.arms.find(a => a.side < 0); if (r) hand = r.hand } catch (e) { }
      root = hand; const k_ = rod.kind === 'spin' ? .55 : .75; Lr = rod.len - hl * k_;
      butt = [root[0] - u[0] * hl * k_, root[1] - u[1] * hl * k_, Math.max(.03, root[2] - u[2] * hl * .75)] }
    const dx = Math.cos(az), dy = Math.sin(az);
    const tip0 = [root[0] + u[0] * Lr, root[1] + u[1] * Lr, root[2] + u[2] * Lr], drop = bend * Lr * .42;
    const tip = [tip0[0] + dx * drop * Math.sin(el) * .35, tip0[1] + dy * drop * Math.sin(el) * .35, tip0[2] - drop * Math.cos(el * .6)];
    const mid = [(root[0] + tip0[0]) / 2, (root[1] + tip0[1]) / 2, (root[2] + tip0[2]) / 2 - drop * .18];
    // the curve (screen), drawn in short pieces, the width from the real diameter × the people's scale with a floor of ~0.8 device px
    const Pb = P(x, y, butt), Pr = P(x, y, root), Pm = P(x, y, mid), Pt = P(x, y, tip), q = (a, b, c2, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * c2[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * c2[1]];
    const minW = .8 / res, wB = Math.max(minW * 1.5, rod.dia[0] / 1000 * S * PXM * 2.6), wT = Math.max(minW, rod.dia[1] / 1000 * S * PXM * 2);   // ×2.6 the real diameter: thin, still read at the game zoom
    g.save(); g.lineCap = 'round';
    g.strokeStyle = rod.handle[1]; g.lineWidth = Math.max(minW * 2, wB * 1.7); g.beginPath(); g.moveTo(Pb[0], Pb[1]); g.lineTo(Pr[0], Pr[1]); g.stroke();
    const n = 10; for (let i = 0; i < n; i++) { const a = q(Pr, Pm, Pt, i / n), b = q(Pr, Pm, Pt, (i + 1) / n), t = (i + .5) / n;
      g.strokeStyle = t > .88 ? rod.tip : rod.blank; g.lineWidth = wB + (wT - wB) * t; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke() }
    if (rod.reel !== 'none') { const rr = { open: .045, spin: .055, free: .065, surf: .085 }[rod.reel] * S * PXM, rp = P(x, y, [root[0], root[1], root[2] - .07]), mr = { open: 1.1, spin: 1.3, free: 1.5, surf: 1.9 }[rod.reel] / res;   // the reel: real × 1.45, never under ~1–2 screen px
      g.fillStyle = '#2f343a'; g.beginPath(); g.ellipse(rp[0], rp[1], Math.max(rr, mr), Math.max(rr * .8, mr * .8), 0, 0, TAU); g.fill(); g.fillStyle = '#c3cad1'; g.beginPath(); g.arc(rp[0] - Math.max(rr, mr) * .3, rp[1] - Math.max(rr, mr) * .2, Math.max(rr, mr) * .38, 0, TAU); g.fill() }
    if (res >= 4 && rod.guides) for (let i = 1; i <= rod.guides; i++) { const p = q(Pr, Pm, Pt, Math.pow(i / (rod.guides + 1), .8)); g.fillStyle = '#c3cad1'; g.beginPath(); g.arc(p[0], p[1] + wB * .6, .5 / res * 1.4, 0, TAU); g.fill() }
    if (rod.kind === 'bottom') { const b = q(Pr, Pm, Pt, .94), ring = o.bell ? Math.sin(o.t * 40) * .25 : 0; g.fillStyle = '#e8b52a'; g.beginPath(); g.arc(b[0] + ring, b[1] - .25, Math.max(.4, 1.5 / res), 0, TAU); g.fill(); g.strokeStyle = '#7a5a12'; g.lineWidth = .4 / res; g.stroke() }
    // the line to the water
    if (o.line) { const [wx, wy] = o.line, sl = o.slack != null ? o.slack : (bend > .2 ? 0 : .5); g.strokeStyle = o.night ? 'rgba(220,235,255,.5)' : 'rgba(240,248,255,.78)'; g.lineWidth = Math.max(.5 / res, .12);
      g.beginPath(); g.moveTo(Pt[0], Pt[1]); g.quadraticCurveTo((Pt[0] + wx) / 2, (Pt[1] + wy) / 2 + sl * Math.min(6, Math.hypot(wx - Pt[0], wy - Pt[1]) * .06), wx, wy); g.stroke() }
    g.restore();
    return { tip: Pt, root: Pr, butt: Pb };
  }
  // the rest of the bottom rod (two V's) and the tripod of the surf rod: set on the pier at the start, standing there to the end
  const unit = (a, b) => { const v = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n] }, along = (p, u, d) => [p[0] + u[0] * d, p[1] + u[1] * d, p[2] + u[2] * d];
  function restGeo(rod, h) { const fx = Math.cos(h), fy = Math.sin(h), lx = -Math.sin(h), ly = Math.cos(h), s = -.3, at = (f, z) => [fx * f + lx * s, fy * f + ly * s, z];
    return rod.kind === 'surf' ? { top: at(.55, 1.25), cup: at(-.05, .1), feet: [at(.9, 0), [fx * .35 + lx * (s - .3), fy * .35 + ly * (s - .3), 0], [fx * .35 + lx * (s + .3), fy * .35 + ly * (s + .3), 0]] } : { front: at(.8, .5), back: at(-.1, .3) } }
  function rest(g, rod, x, y, h, res) { sync(); if (rod.kind !== 'bottom' && rod.kind !== 'surf') return; const R = restGeo(rod, h), minW = .8 / res, lw = Math.max(minW * 1.4, .28); g.save(); g.lineCap = 'round';
    if (rod.kind === 'surf') { const top = P(x, y, R.top); g.strokeStyle = '#a7b0b8'; g.lineWidth = lw; for (const f of R.feet) { const p = P(x, y, f); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(top[0], top[1]); g.stroke() }
      g.strokeStyle = '#5b6168'; g.beginPath(); g.moveTo(top[0] - 1, top[1] - .7); g.lineTo(top[0], top[1] + .2); g.lineTo(top[0] + 1, top[1] - .7); g.stroke();
      const c0 = P(x, y, R.cup), c1 = P(x, y, [R.cup[0], R.cup[1], 0]); g.strokeStyle = '#a7b0b8'; g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(top[0], top[1]); g.stroke(); g.fillStyle = '#4a5056'; g.beginPath(); g.ellipse(c0[0], c0[1], Math.max(.5, 1.1 / res), Math.max(.3, .7 / res), 0, 0, TAU); g.fill() }
    else for (const at of [R.front, R.back]) { const s0 = P(x, y, [at[0], at[1], 0]), s1 = P(x, y, at); g.strokeStyle = '#5a4630'; g.lineWidth = lw; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1] + .3); g.stroke(); g.beginPath(); g.moveTo(s1[0] - .8, s1[1] - .5); g.lineTo(s1[0], s1[1] + .3); g.lineTo(s1[0] + .8, s1[1] - .5); g.stroke();
      g.fillStyle = 'rgba(10,14,20,.25)'; g.beginPath(); g.ellipse(s0[0] + .4, s0[1] + .2, .7, .3, 0, 0, TAU); g.fill() }
    g.restore() }
  // the float on the water (state: 0 calm, 1 bite — dips), the lit tip at night
  function float(g, x, y, t, bite, night, res) { sync(); const r = Math.max(.55, 1.1 / res), dip = bite ? (Math.sin(t * 9) > 0 ? .9 : 0) : Math.sin(t * 2.2) * .45;   // the float bobs on the small waves
    g.save(); g.strokeStyle = 'rgba(255,255,255,' + (bite ? .55 : .3) + ')'; g.lineWidth = Math.max(.12, .5 / res); const rr = (bite ? 2.2 : 1.4) + Math.sin(t * 3) * .7;
    g.beginPath(); g.ellipse(x, y + .3, rr * 1.6, rr * .6, 0, 0, TAU); g.stroke();
    if (dip < .8) { g.fillStyle = '#f2f0ea'; g.beginPath(); g.ellipse(x, y + dip, r * .55, r * .4, 0, 0, TAU); g.fill(); g.fillStyle = night ? '#ffe34d' : '#e2372b'; g.beginPath(); g.ellipse(x, y - r * .5 + dip, r * .3, r * .55, 0, 0, TAU); g.fill();
      if (night) { const q = g.createRadialGradient(x, y - r * .5, 0, x, y - r * .5, r * 3.5); q.addColorStop(0, 'rgba(255,240,120,.55)'); q.addColorStop(1, 'rgba(255,240,120,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y - r * .5, r * 3.5, 0, TAU); g.fill() } }
    g.restore() }
  // ---- the fish (from the game's FSP numbers): side (in the hand) or top (in the bucket); ppc = px per cm ----
  // the fish = the asset library's own fish (TurboCity: one id per species, the size variant sz), stretched to the catch's real length (cm); the mouth at mx, my, the head along ang
  const FZ = [.6, .85, 1, 1.35];   // the asset library's size variants (its own FZ)
  function fishAt(g, id, cm, mx, my, ang, ppc, si, v, t) { sync(); if (typeof TurboCity === 'undefined' || !TurboCity.get(id)) return; const sp = LAKE_FISH.concat(COAST_FISH).find(q => q.id === id); if (!sp) return;
    const sz = si == null ? 2 : si, scale = ppc * cm / (sp.base * FZ[sz]), I = TurboCity.info(id, { scale }), c = I.an.find(a => a[0] === 'Center') || ['C', I.w / 2, I.h / 2];
    g.save(); g.translate(mx, my); g.rotate(ang); TurboCity.draw(g, id, -cm * ppc / 2 - c[1], -c[2], { mode: 'runtime', scale, v: v == null ? 3 : v, sz, time: t || 0 }); g.restore() }
  function fish(g, id, cm, x, y, ang, ppc, top, si, v) { const Ld = cm * ppc; return fishAt(g, id, cm, x + Math.cos(ang) * Ld / 2, y + Math.sin(ang) * Ld / 2, ang, ppc, si, v == null ? (top ? 0 : 3) : v, 0) }
  // which bait fits which rod: the lures — the casting rods only; the natural baits — the rod's list (lake), any rod but the casting rod (sea)
  function fitsLv(lv, id) { const rod = RODS[(lv | 0) - 1]; if (!rod) return true; const b = (typeof LAKE_BAITS !== 'undefined' && LAKE_BAITS[id]) || (typeof COAST_BAITS !== 'undefined' && COAST_BAITS[id]) || {};
    if (b.lure || b.reusable || /^lure-/.test(id)) return rod.kind === 'spin' || rod.kind === 'surf'; if (typeof LAKE_BAITS !== 'undefined' && LAKE_BAITS[id]) return rod.baits.includes(id); return rod.kind !== 'spin' }
  // ---- the bucket (20 l: 0.32 m across, 0.34 m high, × the people's scale) with its fish seen from above; at x, y (the ground point) ----
  function bucket(g, x, y, rows, res, night, col) { sync(); const R = .16 * S * PXM, H = .34 * S * PXM * K, c = col || '#2f73b8';
    g.save(); g.fillStyle = 'rgba(10,14,20,.25)'; g.beginPath(); g.ellipse(x + 1, y + .6, R * 1.1, R * .55, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(x - R, 0, x + R, 0); gr.addColorStop(0, shade(c, 1.15)); gr.addColorStop(1, shade(c, .7)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(x - R, y - H); g.lineTo(x - R * .86, y); g.ellipse(x, y, R * .86, R * .43, 0, Math.PI, 0, true); g.lineTo(x + R, y - H); g.closePath(); g.fill();
    g.fillStyle = shade(c, .55); g.beginPath(); g.ellipse(x, y - H, R, R * .5, 0, 0, TAU); g.fill();
    g.fillStyle = night ? '#24445c' : '#7fb3c9'; g.beginPath(); g.ellipse(x, y - H + .25, R * .88, R * .42, 0, 0, TAU); g.fill();   // the water inside
    g.save(); g.beginPath(); g.ellipse(x, y - H + .25, R * .88, R * .42, 0, 0, TAU); g.clip();
    (rows || []).forEach((q, i) => { const a = (i * 2.3) + .6, rr = R * (.12 + .08 * (i % 3)), ppc = S * PXM / 100; fish(g, q.id, q.cm, x + Math.cos(a) * rr, y - H + .25 + Math.sin(a) * rr * .5, a + Math.PI / 2, ppc, true, q.si, 1) });   // the game's fish, its real length, bent (the game's turning pose)
    g.restore();
    g.strokeStyle = '#c9d1d8'; g.lineWidth = Math.max(.15, .6 / res); g.beginPath(); g.ellipse(x, y - H, R, R * .5, 0, Math.PI * 1.05, Math.PI * 1.95, true); g.stroke();   // the handle
    g.restore() }
  function tackleBox(g, x, y, res) { sync(); const w = .42 * S * PXM, d = .24 * S * PXM, h = .2 * S * PXM * K; g.save();
    g.fillStyle = 'rgba(10,14,20,.25)'; g.fillRect(x - w / 2 + .6, y - d / 2 + .8, w, d);
    g.fillStyle = '#3c6b46'; g.fillRect(x - w / 2, y - d / 2 - h, w, h + d * .1); g.fillStyle = '#4f8a5c'; g.fillRect(x - w / 2, y - d / 2 - h - d * .5, w, d * .5);
    g.fillStyle = '#d8b13a'; g.fillRect(x - .5, y - d / 2 - h * .6, 1, h * .35); g.fillStyle = '#2a2d31'; g.fillRect(x - w * .2, y - d / 2 - h - d * .5 - .5, w * .4, .5); g.restore() }
  // ---- the catch story of one lake angler: seeded; st: wait → bite → fight → lift → (keep | release) → wait ----
  const ST = { wait: 0, bite: 1, fight: 2, lift: 3, keep: 4, release: 5, lost: 6 };
  function anglerNew(seed, rodLv, bait, hasBucket) { return { r: rng(seed), rodLv, bait, hasBucket, st: 'wait', t: 0, next: 0, fish: null, bucket: [], log: [] } }
  function anglerStep(A_, dt, pick, now) {   // pick(rodLv, bait, rnd) → {id, name, cm, si}
    const R = A_.r; A_.t += dt; if (!A_.next) A_.next = 20 + R() * 60;
    if (A_.st === 'wait' && A_.t >= A_.next) { A_.st = 'bite'; A_.t = 0; A_.dur = .7 + R() * .9; A_.fish = pick(A_.rodLv, A_.bait, R) }
    else if (A_.st === 'bite' && A_.t >= A_.dur) { A_.st = 'fight'; A_.t = 0; A_.dur = 1.6 + (A_.fish.si + 1) * 1.1 + R() * 1.5; A_.escapes = R() < .18 }
    else if (A_.st === 'fight' && A_.t >= A_.dur) { A_.t = 0; if (A_.escapes) { A_.st = 'lost'; A_.dur = 2; A_.log.push([now, 'lost', A_.fish]) } else { A_.st = 'lift'; A_.dur = 1.3 } }
    else if (A_.st === 'lift' && A_.t >= A_.dur) { A_.t = 0; A_.dur = 1.6; const small = A_.fish.si === 0 && R() < .5, full = A_.bucket.length >= 6;
      if (A_.hasBucket && !small && !full) { A_.st = 'keep'; A_.bucket.push(A_.fish); A_.log.push([now, 'keep', A_.fish]) } else { A_.st = 'release'; A_.log.push([now, 'release', A_.fish]) } }
    else if ((A_.st === 'keep' || A_.st === 'release' || A_.st === 'lost') && A_.t >= A_.dur) { A_.st = 'wait'; A_.t = 0; A_.fish = null; A_.next = 30 + R() * 150 }
    return A_ }
  // the frame of the pose for a state (and the bend, the float)
  function anglerFrame(A_, rod, t) { const s = A_.st;
    if (s === 'wait') return { fr: rod.kind === 'spin' ? (Math.floor(t * 2) % 2 ? 5 : 4) : 0, bend: null, bite: false };
    if (s === 'bite') return { fr: 3, bend: .25 + Math.abs(Math.sin(t * 9)) * .25, bite: true, bell: true };
    if (s === 'fight') return { fr: Math.floor(t * 2.4) % 2 ? 5 : 4, bend: .4 + Math.sin(t * 5) * .1, bite: true };
    if (s === 'lift') return { fr: 6, bend: .5, fishUp: true };
    return { fr: 7, bend: 0, inHand: s !== 'lost' } }
  return { KINDS, A, F, fitsLv, rng, shade, P, rodSide, reelSide, rodWorld, float, fish, bucket, tackleBox, armsFor, kindOf, dirOf, anglerNew, anglerStep, anglerFrame, fishAt, rest, restGeo, S, K, PXM };
})();

window.FISHX=FISHX;

const LICS=[['LIC-01','רכב פרטי','—'],['LIC-02','מונית','LIC-01'],['LIC-03','משאית קלה','LIC-01'],['LIC-04','משאית כבדה','LIC-03'],['LIC-05','אוטובוס','LIC-01'],['LIC-06','גרר וחילוץ','LIC-03'],['LIC-07','חירום','LIC-01'],['LIC-08','חקלאות','—'],['LIC-09','סירה קטנה','—'],['LIC-10','ים פתוח','LIC-09'],['LIC-11','דיג בסיסי','—'],['LIC-12','דיג בים פתוח','LIC-11 + LIC-10'],['LIC-13','מפעיל רכבת','התקדמות תחבורה'],['LIC-14','טייס קל','הדרכת טיסה'],['LIC-15','טייס מסחרי','LIC-14'],['LIC-16','מסוק','LIC-14'],['LIC-17','שירות קרקע','LIC-01'],['LIC-18','ציוד נמל','LIC-03']];   /* p351: Hebrew only */
// ===== GATE-09 Core Gameplay slice 1: real shop purchases + first licenses =====
const SHOP_CATALOG={
 'c5-driver-coffee':{name:'תרמוס קפה לנהג',price:22,store:'c5-cafe'},
 'c5-driver-lunch':{name:'ארוחת נהג ארוזה',price:35,store:'c5-cafe'},
 'c5-driver-water':{name:'מארז מים לנסיעה',price:18,store:'c5-cafe'},
 'c5-driver-bar':{name:'חטיף אנרגיה לנהג',price:12,store:'c5-cafe'},

 'repair-kit':{name:'ערכת תיקון',price:180,store:'general'},
 'fuel-can':{name:'מיכל דלק 10L',price:120,store:'general'},
 'bait-bread':{name:'פיתיון לחם/בצק',price:5,store:'fishing'},
 'bait-worm':{name:'פיתיון תולעת',price:13,store:'fishing'},
 'bait-corn':{name:'פיתיון תירס',price:9,store:'fishing'},
 'bait-insect':{name:'פיתיון חרק/חגב',price:17,store:'fishing'},
 'bait-minnow':{name:'פיתיון דגיג קטן',price:22,store:'fishing'},
 'rod-l2':{name:RODS[1].name+' — רמה 2',price:450,store:'fishing',once:true},
 'rod-l3':{name:RODS[2].name+' — רמה 3',price:900,store:'fishing',once:true},
 'rod-l4':{name:RODS[3].name+' — רמה 4',price:1800,store:'fishing',once:true},
 'rod-l5':{name:RODS[4].name+' — רמה 5',price:3500,store:'fishing',once:true},
 'fish-license':{name:'רישיון FISH-A — דיג בסיסי',price:120,store:'fishing',once:true}
};

// ===== v1.86 · shop identity: every real shop has at least 4 products sold only there =====
const UNIQUE_SHOP_NAMES={
 'C2-MALL':'Grand Mall','C2-SUPER':'שיבולת','C2-MINI':'כלבו השדרה','C2-FISH':'חנות הדיג C2','C2-WINE':'מרתף הכרם','C2-BANK':'בנק C2','C2-CAFE':'בית הקפה C2','C2-RESTAURANT':'המסעדה C2','B4-S1':'הסופר השכונתי B4','C4-HARDWARE':'כלי עבודה C4',
 'B2-KIOSK':'קיוסק האגם','B2-CAFE':'בית קפה האגם','D2-PHARMACY':'בית מרקחת הגפן','D2-POST':'דואר טורבו','D2-OPTICS':'משקפי המגדלים','D2-BARBER':'מספרת השדרה','D2-PHONES':'אנטנה','D2-BOOKS':'דף ועט','D2-CINEMA':'קולנוע השדרה','E3-KIOSK':'קיוסק התחנה E3',
 'C2-SOLE':'סוליה','C2-FLOWERS':'פרחי השדה','C2-ICECREAM':'גלידת הכפר'   /* p651 */
};
const UNIQUE_SHOP_STOCK={
 'C2-MALL':[
  ['mall-city-backpack','תרמיל עירוני',220,'תיק יום גדול לקניות וטיולים בעיר'],['mall-gps-unit','מכשיר ניווט נייד',380,'יחידת ניווט אישית לרכב']   /* p651: בלי אנגלית בשם */,['mall-dashcam','מצלמת דרך',420,'מצלמת רכב קומפקטית'],['mall-headphones','אוזניות נסיעה',260,'אוזניות מתקפלות לנסיעות']
 ],
 'C2-SUPER':[
  ['super-water-pack','מארז מים',35,'שישיית בקבוקים'],['super-snack-box','קופסת חטיפים',42,'מארז לדרך'],['super-picnic-basket','סל פיקניק',95,'מארז לפארק ולאגם'],['super-cooler','צידנית משפחתית',160,'צידנית גדולה לנסיעות']
 ],
 'C2-MINI':[
  ['mini-flashlight','פנס יד',70,'פנס קומפקטי'],['mini-powerbank','סוללת גיבוי',110,'מטען נייד'],['mini-rope','חבל רב־שימושי',55,'חבל קצר לציוד'],['mini-umbrella','מטרייה מתקפלת',65,'מטרייה קטנה לתיק']
 ],
 'C2-FISH':[
  ['fish-landing-net','רשת הרמה',190,'רשת לדג גדול'],['fish-tackle-box','קופסת ציוד דיג',240,'ארגונית לפיתיונות וציוד'],['fish-premium-line','חוט דיג מחוזק',160,'גליל חוט איכותי'],['fish-scale-tool','משקל דגים דיגיטלי',130,'לשקילת תפיסות']
 ],
 'C2-WINE':[
  ['wine-red','יין אדום מהגליל',85,'בקבוק יין אדום יבש'],['wine-white','יין לבן קריר',75,'בקבוק יין לבן'],['wine-gift','סל מתנה של הכרם',240,'שני בקבוקים, גבינה ופירות יבשים'],['wine-opener','פותחן מקצועי',60,'פותחן עם להב'],['wine-glasses','זוג כוסות יין',90,'כוסות זכוכית דקה']
 ],
 'C2-BANK':[
  ['bank-doc-wallet','נרתיק מסמכים',90,'נרתיק קשיח למסמכים'],['bank-deposit-book','פנקס הפקדות',35,'פנקס עסקי ממוספר'],['bank-business-folder','תיק מסמכים עסקי',120,'תיקייה קשיחה'],['bank-mini-safe','כספת מסמכים קטנה',400,'קופסת נעילה אישית']
 ],
 'C2-CAFE':[
  ['cafe-espresso','אספרסו לדרך',22,'כוס קפה קטנה'],['cafe-iced','קפה קר',28,'משקה קר לדרך'],['cafe-pastry','קופסת מאפים',32,'מארז מאפים קטן'],['cafe-travel-mug','כוס תרמית',75,'כוס רב־פעמית']
 ],
 'C2-RESTAURANT':[
  ['rest-mealbox','ארוחת טייק־אוויי',68,'מנה ארוזה'],['rest-soup','מרק היום',42,'מנה חמה'],['rest-familytray','מגש משפחתי',110,'מגש גדול'],['rest-dessert','קופסת קינוחים',48,'מבחר קינוחים']
 ],
 'B4-S1':[
  ['b4-bread','לחם שכונתי',18,'לחם טרי'],['b4-vegcrate','ארגז ירקות',50,'ארגז תוצרת'],['b4-cleanpack','ערכת ניקיון ביתית',60,'מארז לבית'],['b4-school-snack','מארז לבית הספר',36,'חטיפים ושתייה']
 ],
 'C4-HARDWARE':[
  ['hard-socketset','סט בוקסות',180,'סט כלי עבודה'],['hard-gloves','כפפות עבודה',55,'כפפות מחוזקות'],['hard-drillbits','סט מקדחים',95,'סט למתכת ועץ'],['hard-ratchet','רצועות ראצ׳ט',120,'רצועות קשירה למטען']
 ],
 'B2-KIOSK':[
  ['kiosk-cold-drink','שתייה קרה',12,'פחית או בקבוק מהמקרר'],['kiosk-coffee','קפה',14,'כוס קפה חם לדרך'],['kiosk-icecream','גלידה',16,'גביע גלידה'],['kiosk-sandwich','כריך',26,'כריך טרי ארוז'],['kiosk-pastry','מאפה',12,'מאפה טרי מהבוקר'],['lake-water','בקבוק מים קר',15,'שתייה לדרך'],['lake-sunhat','כובע שמש',55,'כובע לפארק'],['lake-mat','מחצלת פיקניק',80,'מחצלת מתקפלת'],['lake-headlamp','פנס ראש',95,'פנס קטן לדייג']
 ],
 'B2-CAFE':[
  ['lake-coffee','קפה האגם',26,'קפה חם'],['lake-lemonade','לימונדה',24,'משקה קר'],['lake-sandwich','כריך פיקניק',38,'כריך ארוז'],['lake-thermos','תרמוס קטן',85,'בקבוק תרמי']
 ],
 'D2-PHARMACY':[
  ['d2-pharm-travel','ערכת נסיעות',150,'ערכת ציוד קומפקטית'],['d2-pharm-clean','ערכת חיטוי',85,'ציוד ניקוי וחיטוי'],['d2-pharm-tape','סרט חבישה',70,'גליל תמיכה'],['d2-pharm-hydration','מלחי שתייה',55,'מארז לדרך']
 ],
 'D2-POST':[
  ['post-box','קופסת משלוח',25,'קרטון בינוני'],['post-tape','סרט אריזה',18,'גליל דבק'],['post-envelope','מעטפה מרופדת',12,'מעטפת חבילה קטנה'],['post-labels','מדבקות כתובת',15,'חבילת תוויות']
 ],
 'D2-OPTICS':[   /* p661 */
  ['opt-sun','משקפי שמש',180,'עדשות כהות עם הגנה מלאה'],['opt-read','משקפי קריאה',90,'מסגרת קלה לקריאה ולטלפון'],['opt-case','נרתיק קשיח',35,'שומר על המשקפיים בתיק'],['opt-cloth','ערכת ניקוי עדשות',25,'מטלית ותרסיס קטן']
 ],
 'D2-BARBER':[
  ['cut-short','תספורת קצרה',60,'קלאסית, מסודרת בצדדים'],['cut-crop','תספורת קצוצה',70,'קצר מאוד, מכונה ומספריים'],['cut-bald','גילוח ראש',55,'חלק לגמרי, בתער'],['cut-shave','גילוח זקן',40,'גילוח חם עם מגבת']
 ],
 'D2-PHONES':[
  ['ph-phone','טלפון חכם',1200,'מסך גדול ומצלמה כפולה'],['ph-case','כיסוי לטלפון',45,'סיליקון עם מגן למצלמה'],['ph-charger','מטען מהיר',70,'מטען קיר עם כבל'],['ph-buds','אוזניות אלחוטיות',220,'קופסת טעינה קטנה']
 ],
 'D2-BOOKS':[
  ['bk-novel','רומן מתח',55,'ספר הקיץ של העיר'],['bk-map','מפת העיר המקופלת',30,'כל הרחובות והתחנות'],['bk-comic','חוברת קומיקס',25,'גיליון חדש כל שבוע'],['bk-note','מחברת עור',40,'דפים מנוקדים, סימנייה']
 ],
 'D2-CINEMA':[
  ['cine-ticket','כרטיס לסרט',45,'אולם לבחירה, הערב'],['cine-pair','כרטיס זוגי',80,'שני מקומות צמודים'],['cine-popcorn','פופקורן גדול',25,'חם וטרי מהמכונה'],['cine-drink','שתייה קרה',12,'כוס גדולה עם קרח']
 ],
 'C2-SOLE':[   /* p651 */
  ['sole-runner','נעלי ריצה',320,'קלות ונושמות, לריצה בפארק'],['sole-boot','מגפי עבודה',380,'עור עבה וסוליה מחוזקת'],['sole-sandal','סנדלי קיץ',160,'לחוף ולאגם'],['sole-kids','נעלי נוער',210,'נוחות ליום הלימודים']
 ],
 'C2-FLOWERS':[
  ['flow-bouquet','זר פרחי שדה',85,'כלניות, חרציות ודגניות'],['flow-roses','זר ורדים',140,'תריסר ורדים אדומים'],['flow-pot','עציץ תבלינים',60,'בזיליקום, נענע ורוזמרין'],['flow-sunflower','חמניות',70,'חמש חמניות גבוהות']
 ],
 'C2-ICECREAM':[
  ['ice-cone','גביע גלידה',22,'שני כדורים, טעם לבחירה'],['ice-cup','גלידה בכוס',26,'שלושה כדורים עם רוטב'],['ice-sorbet','סורבה פירות',20,'לימון ותות, בלי חלב'],['ice-family','קופסה משפחתית',75,'ליטר וחצי לבית']
 ],
 'E3-KIOSK':[
  ['e3-card-sleeve','נרתיק כרטיס נסיעה',35,'נרתיק קשיח'],['e3-newspaper','עיתון התחנה',12,'מהדורת היום'],['e3-coffee','קפה תחנה',24,'כוס לדרך'],['e3-cable','כבל טעינה',75,'כבל לטלפון']
 ]
};
for(const [shopId,rows] of Object.entries(UNIQUE_SHOP_STOCK))for(const [id,name,price,desc] of rows)SHOP_CATALOG[id]={name,price,store:'exclusive',shops:[shopId],exclusive:true,desc};
