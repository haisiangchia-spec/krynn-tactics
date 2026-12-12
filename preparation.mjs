import {prologues} from './campaign-strategy.mjs';
import {createNarrativeState,narrativeDecisionError} from './narrative-state.mjs';
import {applyBaseTemplate} from './personal.mjs';
import {configureChapter,chapterDefinition} from './campaign.mjs';
import {dismount,legalDragonlance} from './dragons.mjs';
import {initSharedHealth} from './encounters.mjs';
import {applyRewards} from './rewards.mjs';
import {movementCost,landingLegal,width,height} from './terrain.mjs';
import {setDifficulty,scaleEnemies,settings} from './difficulty.mjs';
import {initInventory} from './inventory.mjs';
import {createBattle,W,H,terrain,outcome} from './battle.mjs';
import {gainLevel,promote,promotionOptions,applyClass,footprint} from './engine.mjs';
import {needsPromotion} from './progression.mjs';
import {upgradeWeapon} from './weapons.mjs';
export function createPreparation(classes){
 const state=createBattle();
 for(const u of state.units.filter(u=>u.team==='ally')){
 const c=classes.find(c=>c.tier===1&&c.name===u.name);
 if(!c)throw Error('Missing starting class '+u.name);
 Object.assign(u,{tree:c.tree,tier:1,classId:c.id,className:c.name,classProfile:c.stats,skills:[],upgrades:[0,0,0,0],deployed:true});
 Object.assign(u,applyClass(u));
 }
 state.progression=true;state.chapter=1;const p=initInventory({state,gold:5000,tokens:[12,8,6,4],started:false,army:state.units.filter(u=>u.team==='ally')});setDifficulty(p,'hero');return p;
}
export function createCampaign(classes,background='standard'){
 const origin=prologues[background];if(!origin)throw Error('Unknown campaign background');
 const p=createPreparation(classes);
 p.campaignClasses=classes;p.narrative=createNarrativeState();p.narrative.facts.prologue=background;Object.assign(p.narrative.trust,origin.trust);Object.assign(p.narrative.world,origin.world);p.campaignChoices={};p.dragonAllies=[];
 for(const u of p.army){applyBaseTemplate(u);u.campaignProtagonist=true;u.conviction=0;u.affiliation=({f:'Crown',w:'Red Robes',c:'Mishakal'})[u.id]??null;}
 p.campaignTemplates=structuredClone(p.army);
 const names={f:'Aldren',r:'Lethariel',w:'Cael',c:'Serena',b:'Borin',q:'Pip'};
 for(const u of [...p.army,...p.campaignTemplates])u.name=names[u.id]??u.name;
 p.army=p.army.filter(u=>origin.party.includes(u.id));
 p.state.units=p.state.units.filter(u=>u.team!=='ally'||p.army.includes(u));
 p.gold=origin.gold;p.tokens=[...origin.tokens];p.convoy=['heal-10','heal-20'];
 if(!configureChapter(p,1))throw Error('Unable to configure campaign chapter 1');
 return p;
}
export function setLinearLevels(p,value){if(p.started||typeof value!=='boolean')return false;p.state.linearLevels=value;return true;}
export const roster=p=>p.state.units.filter(u=>u.team==='ally');
export function train(p,u,classes,rng=Math.random){
 if(p.started||p.state.campaignChapter||!roster(p).includes(u)||u.level>=50||promotionOptions(u,classes).length)return false;
 Object.assign(u,gainLevel(u,rng,p.state.linearLevels===true));return true;
}
export function choosePromotion(p,u,id,classes){
 if(p.started||!roster(p).includes(u)||!promotionOptions(u,classes).some(c=>c.id===id))return false;
 Object.assign(u,promote(u,id,classes));return true;
}
export function buyUpgrade(p,u,path){
 return !p.started&&roster(p).includes(u)&&upgradeWeapon(u,path,p.tokens);
}
export function deploymentAllowed(p,u,x,y){
 const d=p.state.deployment,zone=d?.zones?.[u.id]??d?.tiles;
 const fixed=d?.fixed?.[u.id];
 return (!fixed||fixed.x===x&&fixed.y===y)&&footprint(u,x,y).every(t=>Number.isFinite(movementCost(p.state,t.x,t.y))&&(zone?zone.some(z=>z.x===t.x&&z.y===t.y):t.x<=2));
}
export function deploymentError(p){
 const d=p.state.deployment??{},units=roster(p),chosen=units.filter(u=>u.deployed);
 if(!chosen.length)return 'Deploy at least one unit.';
 if(chosen.length>(d.max??Infinity))return 'Deployment limit exceeded.';
 if((d.required??[]).some(id=>!chosen.some(u=>u.id===id)))return 'A mandatory unit is missing.';
 if(chosen.some(u=>d.available&&!d.available.includes(u.id)))return 'An unavailable unit is deployed.';
 if(chosen.some(u=>!deploymentAllowed(p,u,u.x,u.y)))return 'A unit is outside its deployment zone.';
 const board={...p.state,units:p.state.units.filter(u=>u.team!=='ally'||u.deployed)};
 if(board.units.some(u=>!landingLegal(board,u,u.x,u.y)))return 'Deployment positions overlap or are blocked.';
 return '';
}
export function setDeployed(p,u,value){
 if(p.started||!roster(p).includes(u))return false;
 const d=p.state.deployment??{};
 if(!value&&d.required?.includes(u.id))return false;
 if(value&&(d.available&&!d.available.includes(u.id)||!u.deployed&&roster(p).filter(v=>v.deployed).length>=(d.max??Infinity)))return false;
 u.deployed=value;return true;
}
export function deployAt(p,u,x,y){
 if(p.started||!roster(p).includes(u)||!Number.isInteger(x)||!Number.isInteger(y)||!deploymentAllowed(p,u,x,y))return false;
 if(u.size===2||roster(p).some(v=>v.size===2&&v!==u&&footprint(v).some(t=>t.x===x&&t.y===y))){if(!landingLegal(p.state,u,x,y))return false;u.x=x;u.y=y;return true;}
 const other=roster(p).find(v=>v!==u&&v.x===x&&v.y===y);
 if(other){if(!deploymentAllowed(p,other,u.x,u.y))return false;other.x=u.x;other.y=u.y;}
 u.x=x;u.y=y;return true;
}
export function buildMirrorArmy(s){
 const allies=s.units.filter(u=>u.team==='ally'&&u.deployed),board={...s,units:allies.slice()};
 for(const u of allies){
  const v=structuredClone(u);Object.assign(v,{id:'mirror-'+u.id,name:'Reflection of '+u.name,team:'enemy',mirrorOf:u.id,done:false,escaped:false,aiMode:'advance',alerted:true,hp:u.maxHP,difficultyScaled:true});
  for(const k of ['aspect','aspectId','aspects','bonds','bondedIds','drop','dropClaimed','scriptedArrival','permanentArrival'])delete v[k];
  v.inventory=[null,null,null,null];
  const spots=[{x:width(s)-u.x-(u.size===2?2:1),y:u.y},...Array.from({length:width(s)*height(s)},(_,i)=>({x:width(s)-1-i%width(s),y:Math.floor(i/width(s))})).filter(t=>t.x>=Math.floor(width(s)/2))];
  const spot=spots.find(t=>landingLegal(board,v,t.x,t.y));if(!spot)return null;
  Object.assign(v,spot,{aiHome:{...spot}});board.units.push(v);
 }
 return board.units;
}
export function launch(p){
 if(p.started||narrativeDecisionError(p)||deploymentError(p)||roster(p).some(needsPromotion))return null;
 if(p.state.mirrorArmy){const mirrored=buildMirrorArmy(p.state);if(!mirrored)return null;p.state.units=mirrored;}
 scaleEnemies(p.state);initSharedHealth(p.state);p.started=true;p.state.units=p.state.units.filter(u=>u.team!=='ally'||u.deployed);
 return p.state;
}

export function nextPreparation(p){
 if(!p.started||outcome(p.state)!=='Victory'||p.state.campaignChapter===28)return null;
 const arrived=p.state.units.filter(u=>!p.state.campaignChapter&&u.team==='ally'&&u.scriptedArrival&&u.permanentArrival!==false&&!p.army.some(v=>v.id===u.id));
 const fresh=createBattle();const allies=[...p.army,...arrived].map(u=>{const start=fresh.units.find(v=>v.id===u.id);const copy={...u,deployed:true,x:start?.x??2,y:start?.y??0,hp:u.maxHP,escaped:false,done:false,tilesMoved:0,kills:0,aspectMarkedUntil:0,turnKills:0,dodges:0,furor:0,divinePurpose:0,healingQueue:[],wardUntil:0,personalDodgeTurn:0,bound:false,disarmed:false,petrifiedWeapon:0,deathThroeTriggered:false,fearUntil:0,fearCheckedTurn:0,tacticalReady:{},tacticalStatus:{},controlUntil:0,haste:0,guideDef:1,guideFor:1,relish:false,superconductor:0,righteousCause:false};dismount(copy);delete copy.scriptedArrival;delete copy.permanentArrival;return copy;});
 const occupied=new Set();for(const u of allies){let key=u.x+','+u.y;if(occupied.has(key)){const slots=Array.from({length:24},(_,i)=>({x:i%3,y:Math.floor(i/3)}));const slot=slots.find(t=>!occupied.has(t.x+','+t.y)&&Number.isFinite(movementCost(fresh,t.x,t.y)));if(!slot)throw Error('No deployment slot');Object.assign(u,slot);key=u.x+','+u.y;}occupied.add(key);}fresh.units=[...allies,...fresh.units.filter(u=>u.team==='enemy')];fresh.progression=true;fresh.linearLevels=p.state.linearLevels===true;fresh.chapter=p.state.chapter+1;fresh.difficulty={...settings(p.state)};
 if(p.state.campaignChapter){const reward=p.state.campaignReward;const next=applyRewards(p,{state:fresh,army:allies,gold:p.gold+Math.round(reward.gold*settings(p.state).gold/100),convoy:[...p.convoy,...reward.loot],tokens:p.tokens.map((n,i)=>n+reward.tokens[i]),started:false,campaignTemplates:p.campaignTemplates,campaignClasses:p.campaignClasses,narrative:structuredClone(p.narrative??createNarrativeState()),campaignChoices:{...p.campaignChoices},dragonAllies:[...(p.dragonAllies??[])]});if(!configureChapter(next,p.state.campaignChapter+1))throw Error('Unable to configure next campaign chapter');for(const u of next.army)if(!legalDragonlance(next,u,u.dragonlance))delete u.dragonlance;return next;}
 // Repeated training map and token rewards are explicit sandbox placeholders.
 return applyRewards(p,{state:fresh,army:allies,gold:p.gold+Math.round(1000*settings(p.state).gold/100),convoy:[...p.convoy],tokens:p.tokens.map((n,i)=>n+[2,1,0,0][i]),started:false});
}
