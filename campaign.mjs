import {recruitEligible,strategicEnemyCount,eliteBudget,eliteWeaponStage,incomeMultiplier,coalitionDeployment,intelligenceAdvance,prologues,coalitionReinforcementCount,eliteRole} from './campaign-strategy.mjs';
import {applyClass,gainLevel,promote,promotionOptions,growthKeys,footprint} from './engine.mjs';
import {selectPersonal} from './personal.mjs';
import {enterNarrativeChapter} from './narrative-state.mjs';
import {refreshDragonAllies} from './campaign-allies.mjs';
import {campaignTerrain} from './campaign-maps.mjs';
import {relocateGates} from './gate-layout.mjs';
import {chapters} from './campaign-data.mjs';
import {selectEncounter} from './encounters.mjs';
import {selectMap,exitTiles} from './maps.mjs';
import {width,height,landingLegal,movementCost} from './terrain.mjs';
export const chapterDefinition=n=>chapters[n-1]??null;
const species={baaz:'Baaz',kapak:'Kapak',bozak:'Bozak',sivak:'Sivak',aurak:'Aurak'};
const recruits={'mountain-sentinel':['f','Mountain Sentinel'],'gnome-artificer':['w','Gnome Artificer'],'elven-scout':['r','Elven Scout'],'hill-dwarf-warden':['f','Hill Dwarf Warden'],'minotaur-captain':['f','Minotaur Captain'],'kender-guide':['q','Kender Guide'],'silvanesti-mage':['w','Silvanesti Mage'],'silver-envoy':['r','Silver Envoy'],'solamnic-veteran':['f','Solamnic Veteran'],'covenant-healer':['c','Covenant Healer'],'dragonarmy-defector':['b','Dragonarmy Defector']};
const recruitTraits={'mountain-sentinel':'helena','gnome-artificer':'liberty','elven-scout':'caius','hill-dwarf-warden':'vesta','minotaur-captain':'fenton','kender-guide':'ford','silvanesti-mage':'sloane','silver-envoy':'sara','solamnic-veteran':'corvan','covenant-healer':'maren','dragonarmy-defector':'bianca'};
const recruitPromotions={'mountain-sentinel':['defender','sentinel'],'gnome-artificer':['magician','illusionist'],'elven-scout':['archer','sniper'],'hill-dwarf-warden':['knight','champion'],'minotaur-captain':['barbarian','berserker'],'kender-guide':['thief','trickster'],'silvanesti-mage':['arcanist','wizard'],'silver-envoy':['witch-hunter','green-knight'],'solamnic-veteran':['dragoon','dragon-knight'],'covenant-healer':['priest','prophet'],'dragonarmy-defector':['gale','windrunner']};
export function developUnit(u,level,classes,paths=[],deferFinal=false){
 while(u.level<level){
  const options=promotionOptions(u,classes);
  if(options.length){const choice=options.find(v=>v.id===paths[u.tier-1])??options[0];Object.assign(u,promote(u,choice.id,classes));}
  Object.assign(u,gainLevel(u,()=>.5,true));
 }
 if(!deferFinal){const options=promotionOptions(u,classes);if(options.length)Object.assign(u,promote(u,(options.find(v=>v.id===paths[u.tier-1])??options[0]).id,classes));}
 u.hp=u.maxHP;return u;
}
export function campaignRecruits(p,c){
 for(const id of c.recruits){if(p.army.some(u=>u.id===id)||!recruitEligible(p.narrative,id))continue;const spec=recruits[id],base=p.campaignTemplates?.find(u=>u.id===(spec?.[0]??id));if(!base)continue;
 const u=structuredClone(base);u.id=id;u.name=spec?.[1]??u.name;if(spec){delete u.campaignProtagonist;delete u.conviction;delete u.affiliation;selectPersonal(u,recruitTraits[id]);developUnit(u,Math.max(1,c.level-1),p.campaignClasses,recruitPromotions[id]);}u.deployed=false;u.inventory=[null,'heal-20',null,null];p.army.push(u);p.state.units.push(u);}
}
export function configureChapter(p,n){
 const baseChapter=chapterDefinition(n);if(!baseChapter||p.started)return false;
 const s=p.state;enterNarrativeChapter(p,n);const c={...baseChapter,enemyCount:strategicEnemyCount(baseChapter,p.narrative),deployLimit:n===1?(prologues[p.narrative.facts.prologue]?.party.length??4):baseChapter.deployLimit};campaignRecruits(p,c);enterNarrativeChapter(p,n);s.strategicSnapshot=structuredClone(p.narrative.world);
 // Reuse tested scenario scripts; retain their special units and expand ordinary formations.
 if(!(c.encounter?selectEncounter(p,c.encounter):selectMap(p,c.map)))return false;
 s.chapter=n;s.campaignChapter=n;s.chapterTitle=c.title;
 if(!campaignTerrain(s,n))return false;
 if(n===12||n===19||n===27){
 const dragon=s.units.find(u=>u.id==='e1');s.extensions={...s.extensions,flight:true,dragonBreath:true,dragonFear:true};
 const probe={...dragon,size:2};const spots=Array.from({length:width(s)*height(s)},(_,i)=>({x:width(s)-1-i%width(s),y:Math.floor(i/width(s))})).filter(t=>t.x>=Math.floor(width(s)/2));
 const spot=spots.find(t=>landingLegal(s,probe,t.x,t.y));if(!spot)throw Error('No dragon landing site in chapter '+n);
 Object.assign(dragon,spot,{name:n===12?'Black Dragon':n===19?'Green Dragon':'Blue Dragon',dragon:n===12?'black':n===19?'green':'blue',size:2,flying:true,aiHome:{...spot},classProfile:undefined,weaponFamily:'axe'});
 }
 const initial=s.units.filter(u=>u.team==='enemy'),normal=initial.filter(u=>!u.structure&&!u.sharedHealth&&!u.supportHeal&&!u.crystalLink&&!u.dragon);
 if(n===28){
 const boss=initial.find(u=>u.id==='e1'),standards=initial.filter(u=>u.structure);
 const spots=Array.from({length:width(s)*height(s)},(_,i)=>({x:width(s)-1-i%width(s),y:Math.floor(i/width(s))})).filter(t=>t.x>=Math.floor(width(s)/2));
 while(standards.length<8){const u={...structuredClone(standards[0]),id:'standard-'+standards.length};const spot=spots.find(t=>landingLegal(s,u,t.x,t.y));if(!spot)throw Error('No standard position');Object.assign(u,spot);standards.push(u);s.units.push(u);initial.push(u);}
 standards.forEach((u,i)=>u.name='Dragonarmy Standard '+(i+1));boss.name='Highlord Kharadon';boss.crystalLink={ids:standards.map(u=>u.id),bonus:.075};
 const base={...p.campaignTemplates.find(u=>u.id==='f'),campaignProtagonist:false,conviction:undefined,affiliation:undefined}; 
 for(let i=initial.length;i<c.enemyCount;i++){const u={...structuredClone(base),id:'chapter-28-escort-'+i,team:'enemy',name:'Dragonarmy Guard',personalSkill:null,personalGrowth:null,level:1,aiMode:'advance'};const spot=spots.find(t=>landingLegal(s,u,t.x,t.y));if(!spot)throw Error('No escort position');Object.assign(u,spot,{aiHome:{...spot}});s.units.push(u);}
 }
 if(n===23){const spots=Array.from({length:width(s)*height(s)},(_,i)=>({x:width(s)-1-i%width(s),y:Math.floor(i/width(s))})).filter(t=>t.x>=Math.floor(width(s)/2));const base=p.campaignTemplates.find(u=>u.id==='f');for(let i=initial.length;i<c.enemyCount;i++){const u={...structuredClone(base),id:'chapter-23-escort-'+i,team:'enemy',name:'Temple Guard',personalSkill:null,personalGrowth:null,level:1,aiMode:'advance'};const spot=spots.find(t=>landingLegal(s,u,t.x,t.y));if(!spot)throw Error('No escort position');Object.assign(u,spot,{aiHome:{...spot}});s.units.push(u);}}

 if(c.enemyCount>initial.length&&normal.length){
 const spots=Array.from({length:width(s)*height(s)},(_,i)=>({x:width(s)-1-i%width(s),y:Math.floor(i/width(s))})).filter(t=>t.x>=Math.floor(width(s)/2));
 for(let i=initial.length;i<c.enemyCount;i++){const u=structuredClone(normal[(i-initial.length)%normal.length]);u.id='chapter-'+n+'-enemy-'+i;delete u.drop;delete u.structureBase;delete u.aspectBase;delete u.interceptRunner;delete u.escapeTiles;if(u.aiMode==='escape')u.aiMode='advance';const spot=spots.find(t=>landingLegal(s,u,t.x,t.y));if(!spot)break;Object.assign(u,spot,{aiHome:{...spot}});s.units.push(u);}
 }
 if(c.objective)s.objective={kind:c.objective,...(c.objective==='boss'?{ids:['e1']}:c.objective==='defend'?{turns:n===10?8:7}:c.objective==='timed-rout'?{turns:9}:c.objective==='quota'?{count:Math.min(10,c.enemyCount)}:c.objective.startsWith('escape')?{tiles:exitTiles(s)}:{})};
 if(n===5){s.waygates=[{id:'istar-north',ends:[{x:2,y:0},{x:8,y:1}]},{id:'istar-south',ends:[{x:2,y:7},{x:8,y:6}]}];for(const g of s.waygates)for(const t of g.ends)s.terrain[t.y][t.x]='road';}
 if(n===6||n===11)s.units.filter(u=>u.team==='enemy').forEach((u,i)=>{u.aiMode=i%3===0?'advance':'reactive';u.aiGroup='patrol-'+Math.floor(i/3);});
 if(n===25)s.units.find(u=>u.id==='e1').aiMode='stationary';
 if(n===7||n===12){const ids=s.units.filter(u=>u.team==='enemy').map(u=>u.id);s.objective.ids=ids;for(const asset of s.protectedAssets??[]){asset.attackerIds=ids;asset.maxHP=asset.hp=Math.max(60,ids.length*(n===12?12:8));}}
 if(n===20){const boss=s.units.find(u=>u.id==='e1');s.events=s.units.filter(u=>u.team==='enemy'&&u!==boss).map(u=>({id:'ritual-'+u.id,trigger:{kind:'defeated',id:u.id},actions:[{kind:'weaken-boss',id:boss.id,fraction:.6/(s.units.filter(v=>v.team==='enemy').length-1)}]}));}
 if(n===21)s.objective={kind:'boss',ids:['e1']};
 if(n===24&&s.objective?.kind==='activate-any')s.objective={...s.objective,kind:'activate-all'};
 // Trim only generated escorts, never original scripted units or their targets.
 const enemies=s.units.filter(u=>u.team==='enemy');
 const variable=['baaz','kapak','bozak','sivak','aurak','dragonarmy','dragon'].includes(c.enemy)&&n>2;
 const eliteCandidates=enemies.filter(u=>!u.structure&&!u.sharedHealth&&!u.supportHeal&&!u.crystalLink&&!u.dragon);
 const elites=new Set(variable?eliteCandidates.slice(-eliteBudget(eliteCandidates.length,p.narrative.world.dragonarmyCohesion)).map(u=>u.id):[]);
 if(variable&&eliteBudget(eliteCandidates.length,p.narrative.world.dragonarmyCohesion)===0)elites.clear();
 const classes=p.campaignClasses??[];
 const ordinary=[['fighter','knight','champion'],['ranger','archer','sniper'],['wizard','arcanist','wizard'],['rogue','raider','slayer']];
 function scaleUnit(u,i){
  const delta=c.level-1;
  if(u.structure||u.sharedHealth||u.dragon||u.supportHeal||u.crystalLink){
   u.maxHP+=Math.round(delta*(u.sharedHealth?2.2:1.5));u.hp=u.maxHP;u.level=c.level;
   if(!u.structure)for(const k of growthKeys.slice(1))u[k]=Math.round(u[k]+delta*.55);
   return;
  }
  const role=elites.has(u.id)?eliteRole(i,p.narrative.world.dragonarmyCohesion):ordinary[i%ordinary.length],base=classes.find(v=>v.tree===role[0]&&v.tier===1);
  if(!base){for(const k of growthKeys.slice(1))u[k]=Math.round(u[k]+delta*.55);u.maxHP+=Math.round(delta*1.5);u.hp=u.maxHP;u.level=c.level;return;}
  Object.assign(u,{tree:base.tree,tier:1,classId:base.id,className:base.name,classProfile:base.stats,skills:[],upgrades:[0,0,0,0]});
  Object.assign(u,applyClass(u));developUnit(u,c.level,classes,role.slice(1));
  const stage=eliteWeaponStage(Math.floor((n-1)/4),elites.has(u.id));u.upgrades=[stage,stage,stage,stage];if(elites.has(u.id)){u.campaignElite=true;u.name='Elite '+u.name;if(p.narrative.world.dragonarmyCohesion>=75&&u.aiMode==='reactive')u.aiGroup='elite-cohort';}
 }
 enemies.forEach(scaleUnit);
 for(const wave of s.waves??[])wave.units.forEach(scaleUnit);
 for(const arrival of s.reinforcements??[])if(arrival.unit.team==='enemy')scaleUnit(arrival.unit,0);
 if(species[c.enemy]){s.extensions={...s.extensions,draconians:true,...(c.enemy==='sivak'?{flight:true}:{})};for(const u of enemies.filter(u=>!u.structure&&!u.sharedHealth&&!u.supportHeal&&!u.dragon).slice(0,c.draconianBudget)){u.draconian=c.enemy;u.name=species[c.enemy];u.maxHP=Math.max(1,Math.round(u.maxHP*.9));u.hp=u.maxHP;if(c.enemy==='sivak')u.flying=true;}}
 if(c.tactics)s.extensions={...s.extensions,tactics:true};
 if(c.dragonlances.length)s.extensions={...s.extensions,dragonlance:true};
 s.extensions={...s.extensions,bonds:true};refreshDragonAllies(p);
 s.campaignFormation={baseline:baseChapter.enemyCount,target:c.enemyCount,actual:enemies.length,elites:elites.size};s.campaignLances=c.dragonlances;s.campaignReward={gold:Math.round(c.gold*incomeMultiplier(p.narrative)),tokens:c.tokens,loot:c.loot};
 const supportCount=coalitionReinforcementCount(c,p.narrative);
 const supportTiles=Array.from({length:height(s)},(_,y)=>[0,1,2].map(x=>({x,y}))).flat().filter(t=>Number.isFinite(movementCost(s,t.x,t.y)));
 for(let i=0;i<supportCount;i++){const base=p.campaignTemplates.find(u=>u.id===(i?'c':'f'));const u=structuredClone(base);Object.assign(u,{id:'coalition-'+n+'-'+i,name:i?'Coalition Healer':'Coalition Guard',campaignProtagonist:false,personalSkill:null,personalGrowth:null,affiliation:null,conviction:0,permanentArrival:false,inventory:[null,null,null,null],bonds:{},bondedIds:[]});developUnit(u,Math.max(1,c.level-2),classes,i?['guardian','paladin']:['defender','sentinel']);Object.assign(u,supportTiles[i]);s.reinforcements??=[];s.reinforcements.push({turn:3,unit:u,fallbackTiles:supportTiles});}
 const allies=s.units.filter(u=>u.team==='ally');const existing=s.deployment??{};
 s.deployment={...existing,max:coalitionDeployment(c,p.narrative,allies.length)};
 // Extend only ordinary, unrestricted deployment zones into a scouted fourth column.
 const advance=intelligenceAdvance(c,p.narrative);
 if(advance&&!existing.tiles&&!existing.zones&&!existing.fixed&&!existing.available){
  s.deployment.tiles=Array.from({length:height(s)},(_,y)=>Array.from({length:3+advance},(_,x)=>({x,y}))).flat().filter(t=>Number.isFinite(movementCost(s,t.x,t.y))&&!s.units.some(u=>u.team!=='ally'&&u.x===t.x&&u.y===t.y));
 }
 s.campaignSupport={incomeMultiplier:incomeMultiplier(p.narrative),deploymentLimit:s.deployment.max,reinforcements:supportCount,scouted:!!(advance&&s.deployment.tiles!==existing.tiles)};
 allies.forEach((u,i)=>u.deployed=i<s.deployment.max);
 for(const id of existing.required??[]){const u=allies.find(v=>v.id===id);if(u&&!u.deployed){const other=allies.findLast(v=>v.deployed&&!existing.required.includes(v.id));if(other)other.deployed=false;u.deployed=true;}}
 if(n===14)for(const e of s.events??[])for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind.startsWith('escape'))a.objective.tiles=exitTiles(s);
 // Validated objective positions: apply after formation and wave scaling, as in isolated trials.
 if(n===17){
  for(const u of s.units.filter(u=>u.team==='neutral'&&u.protectedNpc)){u.maxHP=Math.round(u.maxHP*1.5);u.hp=u.maxHP;u.def+=5;u.for+=5;}
  for(const e of s.events??[])if(e.trigger.kind==='all-opened')for(const a of e.actions??[]){
   if(a.kind==='objective'&&a.objective.kind==='escape-one'){delete a.objective.protect;a.objective.tiles=[{x:14,y:3},{x:14,y:6}];}
   if(a.kind==='message')a.text='Both prisoners freed. Reach an exit; liberated allies now follow normal casualty rules.';
  }
 }
 if(n===18){
  for(const e of s.events??[])for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind.startsWith('escape'))a.objective.tiles=exitTiles(s);
  const npc=s.units.find(u=>u.team==='neutral'&&u.protectedNpc);
  if(!npc)throw Error('Missing envoy');
  const x=Math.floor(width(s)*.44),h=height(s);
  const free=(x,y)=>Number.isFinite(movementCost(s,x,y))&&!s.units.some(u=>u!==npc&&u.hp>0&&footprint(u).some(t=>t.x===x&&t.y===y))&&!(s.objects??[]).some(o=>o.x===x&&o.y===y);
  const y=Array.from({length:h},(_,i)=>i).sort((a,b)=>Math.abs(a-Math.floor(h/2))-Math.abs(b-Math.floor(h/2))||a-b).find(y=>free(x,y)&&free(x-1,y));
  if(y===undefined)throw Error('No legal envoy position');Object.assign(npc,{x,y});
 }
 if(n===26){
  const boss=s.units.find(u=>u.id===s.objective.ids[0]);const x=width(s)-2;
  const y=Array.from({length:height(s)},(_,i)=>i).sort((a,b)=>Math.abs(a-6)-Math.abs(b-6)).find(y=>Number.isFinite(movementCost(s,x,y))&&!s.units.some(u=>u!==boss&&u.hp>0&&footprint(u).some(t=>t.x===x&&t.y===y)));
  if(y===undefined)throw Error('No rear boss tile');Object.assign(boss,{x,y,aiHome:{x,y}});
  for(const w of s.waves??[]){const source=w.units.slice();w.units=Array.from({length:6},(_,i)=>({...structuredClone(source[i%source.length]),x:width(s)-1,y:1+i*2}));w.fallbackTiles=Array.from({length:height(s)},(_,y)=>({x:width(s)-1,y}));}
 }
 if(n===24)relocateGates(s);
 return true;
}
