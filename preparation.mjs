import {dismount} from './dragons.mjs';
import {initSharedHealth} from './encounters.mjs';
import {applyRewards} from './rewards.mjs';
import {movementCost,landingLegal} from './terrain.mjs';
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
export function setLinearLevels(p,value){if(p.started||typeof value!=='boolean')return false;p.state.linearLevels=value;return true;}
export const roster=p=>p.state.units.filter(u=>u.team==='ally');
export function train(p,u,classes,rng=Math.random){
 if(p.started||!roster(p).includes(u)||u.level>=50||promotionOptions(u,classes).length)return false;
 Object.assign(u,gainLevel(u,rng,p.state.linearLevels===true));return true;
}
export function choosePromotion(p,u,id,classes){
 if(p.started||!roster(p).includes(u)||!promotionOptions(u,classes).some(c=>c.id===id))return false;
 Object.assign(u,promote(u,id,classes));return true;
}
export function buyUpgrade(p,u,path){
 return !p.started&&roster(p).includes(u)&&upgradeWeapon(u,path,p.tokens);
}
export function deployAt(p,u,x,y){
 if(p.started||!roster(p).includes(u)||!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>2||!Number.isFinite(movementCost(p.state,x,y)))return false;
 if(u.size===2||roster(p).some(v=>v.size===2&&v!==u&&footprint(v).some(t=>t.x===x&&t.y===y))){if(x+(u.size===2?1:0)>2||!landingLegal(p.state,u,x,y))return false;u.x=x;u.y=y;return true;}
 const other=roster(p).find(v=>v!==u&&v.x===x&&v.y===y);
 if(other){other.x=u.x;other.y=u.y;}
 u.x=x;u.y=y;return true;
}
export function launch(p){
 if(p.started||!roster(p).some(u=>u.deployed)||roster(p).some(needsPromotion))return null;
 if(p.state.units.some(u=>!landingLegal(p.state,u,u.x,u.y)))return null;
 scaleEnemies(p.state);initSharedHealth(p.state);p.started=true;p.state.units=p.state.units.filter(u=>u.team!=='ally'||u.deployed);
 return p.state;
}

export function nextPreparation(p){
 if(!p.started||outcome(p.state)!=='Victory')return null;
 const fresh=createBattle();const allies=p.army.map(u=>{const start=fresh.units.find(v=>v.id===u.id);const copy={...u,x:start?.x??2,y:start?.y??0,hp:u.maxHP,escaped:false,done:false,tilesMoved:0,kills:0,aspectMarkedUntil:0,turnKills:0,dodges:0,furor:0,divinePurpose:0,healingQueue:[],wardUntil:0,personalDodgeTurn:0,bound:false,disarmed:false,petrifiedWeapon:0,deathThroeTriggered:false,fearUntil:0,fearCheckedTurn:0,tacticalReady:{},tacticalStatus:{},controlUntil:0,haste:0,guideDef:1,guideFor:1,relish:false,superconductor:0,righteousCause:false};dismount(copy);return copy;});
 const occupied=new Set();for(const u of allies){let key=u.x+','+u.y;if(occupied.has(key)){const slots=Array.from({length:24},(_,i)=>({x:i%3,y:Math.floor(i/3)}));const slot=slots.find(t=>!occupied.has(t.x+','+t.y)&&Number.isFinite(movementCost(fresh,t.x,t.y)));if(!slot)throw Error('No deployment slot');Object.assign(u,slot);key=u.x+','+u.y;}occupied.add(key);}fresh.units=[...allies,...fresh.units.filter(u=>u.team==='enemy')];fresh.progression=true;fresh.linearLevels=p.state.linearLevels===true;fresh.chapter=p.state.chapter+1;fresh.difficulty={...settings(p.state)};
 // Repeated training map and token rewards are explicit sandbox placeholders.
 return applyRewards(p,{state:fresh,army:allies,gold:p.gold+Math.round(1000*settings(p.state).gold/100),convoy:[...p.convoy],tokens:p.tokens.map((n,i)=>n+[2,1,0,0][i]),started:false});
}
