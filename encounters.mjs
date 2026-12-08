import {setBond} from './bonds.mjs';
import {landingLegal,width,height} from './terrain.mjs';
import {selectMap,exitTiles} from './maps.mjs';
import {active} from './objectives.mjs';
export const encounters={fortress:{name:'Break the garrison',map:'fortress'},twins:{name:'Linked commanders',map:'pass'},gateworks:{name:'Open the gate (alternative objective test)',map:'forest'},crystals:{name:'Break the arcane foci (empowerment test)',map:'forest'},linkedhealers:{name:'Linked projections (healing test)',map:'forest'},pincer:{name:'Hold the crossing (interception test)',map:'river'},waves:{name:'Break the siege (wave test)',map:'forest'},ritual:{name:'Sever the ritual (linked boss test)',map:'forest'},liberation:{name:'Free the prisoners (rescue test)',map:'forest'},reach:{name:'Reach the envoy (rescue test)',map:'forest'},relic:{name:'Relic trap (hazard test)',map:'forest'},mirror:{name:'Trial of reflections (mirror test)',map:'forest'},aqueduct:{name:'Protect the aqueduct (pressure test)',map:'river'},ship:{name:'Protect the ship (pressure test)',map:'river'},arrivals:{name:'Allied arrivals (reinforcement test)',map:'forest'},deployment:{name:'Split deployment (restriction test)',map:'forest'},destroy:{name:'Destroy the ward stones (objective test)',map:'forest'},aspect:{name:'Aspect of Takhisis (segmented boss test)',map:'forest'},intercept:{name:'Intercept the courier',map:'river'},rescue:{name:'Rescue the recruit',map:'forest'},draconians:{name:'Draconian patrol (extension test)',map:'forest'},sivak:{name:'Sivak river patrol (flight test)',map:'river'},dragon:{name:'Dragon footprint (extension test)',map:'forest'},dragonrider:{name:'Dragonrider (extension test)',map:'river'},tactics:{name:'Veteran control patrol (extension test)',map:'forest'},bonds:{name:'Bonded patrol (extension test)',map:'forest'}};
export function selectEncounter(p,id){
 const e=encounters[id];if(!e||!selectMap(p,e.map))return false;
 const s=p.state,guard=s.units.find(u=>u.id==='e1'),mage=s.units.find(u=>u.id==='e3');
 s.encounterId=id;
 if(id==='gateworks'){
 const cranks=[{id:'crank-north',kind:'crank',x:6,y:0},{id:'crank-south',kind:'crank',x:6,y:8}];
 s.objects.push(...cranks);s.objective={kind:'activate-any',ids:cranks.map(o=>o.id)};
 }else if(id==='crystals'){
 const foci=s.units.filter(u=>u.team==='enemy'&&u!==guard);
 for(const [i,u] of foci.entries()){u.structureBase=structuredClone(u);Object.assign(u,{name:'Arcane Focus '+(i+1),structure:true,aiMode:'stationary',mov:0,drop:undefined});}
 guard.structureBase=structuredClone(guard);guard.name='Empowered Sorcerer';guard.crystalLink={ids:foci.map(u=>u.id),bonus:.15};
 s.objective={kind:'boss',ids:[guard.id]};
 }else if(id==='linkedhealers'){
 guard.sharedHealth='projections';mage.sharedHealth='projections';
 for(const u of s.units.filter(u=>u.team==='enemy'&&u!==guard&&u!==mage)){u.structureBase=structuredClone(u);u.supportHeal={group:'projections',amount:8,range:4};}
 s.objective={kind:'boss',ids:[guard.id,mage.id]};
 }else if(id==='pincer'||id==='waves'){
 const runner=id==='pincer',allies=s.units.filter(u=>u.team==='ally');
 const templates=[guard,mage].map((u,i)=>({...structuredClone(u),x:width(s)-1,y:i?6:3,aiMode:runner?'escape':'advance',alerted:true,interceptRunner:runner,escapeTiles:runner?[{x:0,y:3},{x:0,y:6}]:undefined,drop:undefined}));
 if(runner){guard.aiMode='escape';guard.escapeTiles=[{x:0,y:3},{x:0,y:6}];guard.interceptRunner=true;guard.alerted=true;
 s.objective={kind:'intercept-waves',turns:8};
 }else{s.objective={kind:'boss',ids:[guard.id]};guard.aiMode='stationary';}
 s.waves=[{id:runner?'Crossing raiders':'Siege patrol',startTurn:2,interval:3,maxWaves:runner?2:null,units:templates,fallbackTiles:[{x:width(s)-1,y:2},{x:width(s)-1,y:7}]}];
 }else if(id==='ritual'){
 const allies=s.units.filter(u=>u.team==='ally'),hero=allies[0],boss=guard;
 const supporters=s.units.filter(u=>u.team==='enemy'&&u!==boss);
 boss.structureBase=structuredClone(boss);
 Object.assign(boss,{name:'Ritual Sorcerer',structure:true,aiMode:'stationary',mov:0,x:8,y:0,maxHP:100,hp:100,drop:undefined});
 Object.assign(hero,{x:7,y:0,deployed:true});
 const zones=Array.from({length:height(s)},(_,y)=>[0,1,2].map(x=>({x,y}))).flat();
 s.deployment={required:[hero.id],fixed:{[hero.id]:{x:7,y:0}},tiles:zones,zones:{[hero.id]:[{x:7,y:0}]}};
 s.events=supporters.map(u=>({id:'ritual-'+u.id,trigger:{kind:'defeated',id:u.id},actions:[{kind:'weaken-boss',id:boss.id,fraction:.2}]}));
 s.objective={kind:'boss',ids:[boss.id]};
 }else if(id==='liberation'||id==='reach'){
 const base=s.units.find(u=>u.team==='ally'&&u.id==='w');
 const spots=id==='liberation'?[{x:4,y:1},{x:4,y:7}]:[{x:5,y:3}];
 const prisoners=spots.map((t,i)=>({...structuredClone(base),...t,id:'rescue-'+i,name:id==='reach'?'Protected Envoy':'Prisoner '+(i+1),team:'neutral',protectedNpc:true,done:true,deployed:false}));
 s.units.push(...prisoners);
 const protect=prisoners.map(u=>u.id);
 if(id==='liberation'){
 const cells=prisoners.map((u,i)=>({id:'cell-'+i,kind:'prison',x:u.x-1,y:u.y}));
 s.objects.push(...cells);const ids=cells.map(o=>o.id);
 s.objective={kind:'liberate',ids,protect};
 s.events=[{id:'Release prisoners',trigger:{kind:'all-opened',ids},actions:[{kind:'liberate',ids:protect},{kind:'objective',objective:{kind:'escape-one',tiles:exitTiles(s),protect}},{kind:'message',text:'Prisoners freed. Reach the exit.'}]}];
 }else{
 s.objective={kind:'reach-npc',id:protect[0],protect};
 s.events=[{id:'Envoy reached',trigger:{kind:'reach-npc',id:protect[0]},actions:[{kind:'liberate',ids:protect,permanent:false},{kind:'objective',objective:{kind:'escape-one',tiles:exitTiles(s),protect}},{kind:'message',text:'Envoy reached. Proceed to extraction.'}]}];
 }
 }else if(id==='mirror'){
 s.mirrorArmy=true;s.objective={kind:'rout'};
 }else if(id==='relic'){
 s.objects.push({id:'relic',kind:'relic',x:4,y:3});
 s.events=[{id:'Relic trap',trigger:{kind:'opened',id:'relic'},actions:[{kind:'hazard',hazard:{id:'poison',team:'ally',fraction:.1,nonlethal:true,label:'poison'}},{kind:'objective',objective:{kind:'escape-one',tiles:exitTiles(s)}},{kind:'message',text:'The ancient ward releases poisonous vapour. Reach the exit!'}]}];
 s.objective={kind:'rout'};
 }else if(id==='aqueduct'||id==='ship'){
 const ids=s.units.filter(u=>u.team==='enemy').map(u=>u.id);
 s.protectedAssets=[{id:id,name:id==='aqueduct'?'Aqueduct':'Ship',hp:60,maxHP:60,mode:id==='aqueduct'?'occupying':'surviving',damagePerEnemy:2,attackerIds:ids,tiles:[{x:6,y:3},{x:7,y:3},{x:6,y:6},{x:7,y:6}]}];
 s.objective={kind:'protect-assets',ids};
 }else if(id==='arrivals'){
 const base=s.units.find(u=>u.team==='ally'&&u.id==='w');
 const join={...structuredClone(base),id:'arrival-mage',name:'Traveling Wizard',x:0,y:0,permanentArrival:true};
 const aid={...structuredClone(base),id:'arrival-aid',name:'Allied Scout',x:1,y:8,permanentArrival:false};
 s.reinforcements=[{turn:2,unit:join,fallbackTiles:[{x:0,y:1},{x:1,y:0}]},{turn:3,unit:aid,fallbackTiles:[{x:0,y:8},{x:1,y:7}]}];
 s.objective={kind:'rout'};
 }else if(id==='deployment'){
 const allies=s.units.filter(u=>u.team==='ally'),required=allies[0],second=allies[1];
 const upper=[{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}],lower=[{x:0,y:6},{x:1,y:6},{x:0,y:7},{x:1,y:7}];
 s.deployment={max:Math.min(4,allies.length),required:[required.id],fixed:{[required.id]:upper[0]},tiles:[...upper,...lower],zones:{[second.id]:lower},available:allies.map(u=>u.id)};
 const slots=[upper[0],lower[0],upper[1],lower[1],upper[2],lower[2],upper[3],lower[3]];
 allies.forEach((u,i)=>{u.deployed=i<4;if(slots[i])Object.assign(u,slots[i]);});
 s.objective={kind:'rout'};
 }else if(id==='destroy'){
 const targets=[guard,mage];
 for(const [i,u] of targets.entries()){
  u.structureBase=structuredClone(u);
  Object.assign(u,{name:'Ward Stone '+(i+1),structure:true,aiMode:'stationary',mov:0,armor:'plate',classProfile:undefined,skills:[],drop:undefined});
 }
 s.objective={kind:'destroy',ids:targets.map(u=>u.id)};
 }else if(id==='aspect'){
 // Sandbox only: retain the existing total enemy HP budget, with five stationary targets.
 const enemies=s.units.filter(u=>u.team==='enemy'),budget=enemies.reduce((n,u)=>n+u.maxHP,0);
 const spots=[{x:7,y:1},{x:8,y:2},{x:7,y:3},{x:8,y:4},{x:7,y:5}];
 const heads=['Red','Blue','Green','Black','White'],types=['fire','lightning','force','force','force'];
 const fifth={...structuredClone(enemies[0]),id:'aspect-fifth',aspectExtra:true};
 s.units.push(fifth);enemies.push(fifth);
 enemies.forEach((u,i)=>{
  u.aspectBase=structuredClone(u);delete u.aspectBase.aspectExtra;
  const hp=Math.floor(budget/5)+(i<budget%5?1:0);
  Object.assign(u,spots[i],{name:heads[i]+' Head',aspectHead:heads[i].toLowerCase(),sharedHealth:'aspect',aiMode:'stationary',aiHome:spots[i],classProfile:undefined,type:types[i],magical:true,minRange:1,range:2,maxHP:hp,hp,mov:0});
  delete u.drop;
  u.passiveSegment=i!==0;
 });
 const head=enemies[0];
 head.bossActions=2;head.noCritical=true;head.range=width(s)+height(s);head.bossBreathFraction=.2;
 head.bossBreathPatterns=[3,5,7].map(y=>Array.from({length:width(s)},(_,x)=>({x,y})));
 head.pendingBreath={tiles:head.bossBreathPatterns[0],due:1,type:'fire',fraction:head.bossBreathFraction,name:'Manifestation Breath'};
 s.objective={kind:'boss',ids:enemies.map(u=>u.id)};
 }else if(id==='bonds'){
 s.extensions={bonds:true};s.objective={kind:'rout'};
 const enemies=s.units.filter(u=>u.team==='enemy');setBond(enemies[0],enemies[1],'A');setBond(enemies[2],enemies[3],'B');
 }else if(id==='tactics'){
 s.extensions={tactics:true};s.objective={kind:'rout'};
 const specs=['knight','archer','magician','raider'];
 s.units.filter(u=>u.team==='enemy').forEach((u,i)=>{u.tacticalBase={level:u.level,tier:u.tier,classId:u.classId,history:u.history};Object.assign(u,{level:10,tier:2,classId:specs[i],history:[]});});
 }else if(id==='draconians'){
 s.extensions={draconians:true};s.objective={kind:'rout'};
 const types=['baaz','kapak','bozak','aurak'];
 s.units.filter(u=>u.team==='enemy').forEach((u,i)=>{u.draconianBase={name:u.name,maxHP:u.maxHP,hp:u.hp};u.draconian=types[i];u.name=types[i][0].toUpperCase()+types[i].slice(1);u.maxHP=Math.max(1,Math.round(u.maxHP*.95));u.hp=u.maxHP;});
 }else if(id==='sivak'){
 s.extensions={draconians:true,flight:true};s.objective={kind:'rout'};
 guard.draconianBase={name:guard.name,maxHP:guard.maxHP,hp:guard.hp};guard.name='Sivak';guard.draconian='sivak';guard.flying=true;guard.hp=guard.maxHP;
 }else if(id==='dragonrider'){
 s.extensions={flight:true,dragonBreath:true,dragonFear:true,dragonMount:true,dragonlance:true};s.objective={kind:'rout'};
 }else if(id==='dragon'){
 s.extensions={flight:true,dragonBreath:true,dragonFear:true,dragonlance:true};s.objective={kind:'rout'};
 guard.draconianBase={name:guard.name,maxHP:guard.maxHP,hp:guard.hp};Object.assign(guard,{name:'Red Dragon',dragon:'red',size:2,flying:true});
 const slots=Array.from({length:height(s)},(_,y)=>Array.from({length:width(s)},(_,i)=>({x:width(s)-1-i,y}))).flat().filter(t=>t.x>=Math.floor(width(s)/2)&&landingLegal(s,guard,t.x,t.y));
 const spot=slots.sort((a,b)=>Math.abs(a.y-3)-Math.abs(b.y-3)||b.x-a.x)[0];if(!spot){delete guard.size;delete guard.flying;guard.name=guard.draconianBase.name;delete guard.draconianBase;return false;}Object.assign(guard,spot,{aiHome:{...spot}});guard.maxHP=Math.max(1,Math.round(guard.maxHP*.9));guard.hp=guard.maxHP;
 }else if(id==='fortress'){
 s.objective={kind:'boss',ids:[guard.id]};
 guard.aiMode='stationary';
 for(const u of s.units.filter(u=>u.team==='enemy'&&u!==guard)){u.aiMode='reactive';u.aiGroup='garrison';}
 s.events=[{id:'Gate alarm',trigger:{kind:'opened',id:'gate'},actions:[{kind:'alert',group:'garrison'},{kind:'message',text:'The garrison has been alerted.'}]},{id:'Commander defeated',trigger:{kind:'defeated',id:guard.id},actions:[{kind:'objective',objective:{kind:'escape-all',tiles:exitTiles(s)}},{kind:'message',text:'Commander defeated. Evacuate the army!'}]}];
 }else if(id==='twins'){
 guard.sharedHealth='commanders';mage.sharedHealth='commanders';s.objective={kind:'boss',ids:[guard.id,mage.id]};
 }else if(id==='rescue'){
 const base=s.units.find(u=>u.id==='w');const v=structuredClone(base);Object.assign(v,{id:'recruit-mage',name:'Traveling Mage',team:'neutral',recruitable:true,x:5,y:3,done:true,deployed:false,inventory:[null,null,null,null]});if(!p.army.some(u=>u.id===v.id))s.units.push(v);s.objective={kind:'rout'};s.speedBonus={max:600,decay:50};
 }else{
 guard.aiMode='escape';guard.escapeTiles=[{x:0,y:3},{x:0,y:6}];s.objective={kind:'intercept',ids:[guard.id]};
 }
 return true;
}
// A linked pool uses the same absolute HP and maximum HP for all linked enemies.
export function initSharedHealth(s){const groups=new Set(s.units.map(u=>u.sharedHealth).filter(Boolean));for(const id of groups){const members=s.units.filter(u=>u.sharedHealth===id);if(members.every(u=>u.sharedHealthInitialized))continue;const hp=members.reduce((n,u)=>n+u.maxHP,0);for(const u of members){u.maxHP=hp;u.hp=hp;u.sharedHealthInitialized=true;}}}
export function syncSharedHealth(s,u){if(!u.sharedHealth)return [];const defeated=[];for(const v of s.units.filter(v=>v!==u&&v.sharedHealth===u.sharedHealth)){if(active(v)&&u.hp===0)defeated.push(v);v.hp=u.hp;}return defeated;}
