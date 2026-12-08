import {createBattle,W,H,terrain} from './battle.mjs';
import {gainLevel,promote,promotionOptions,applyClass} from './engine.mjs';
import {upgradeWeapon} from './weapons.mjs';
export function createPreparation(classes){
 const state=createBattle();
 for(const u of state.units.filter(u=>u.team==='ally')){
 const c=classes.find(c=>c.tier===1&&c.name===u.name);
 if(!c)throw Error('Missing starting class '+u.name);
 Object.assign(u,{tree:c.tree,tier:1,classId:c.id,className:c.name,classProfile:c.stats,skills:[],upgrades:[0,0,0,0],deployed:true});
 Object.assign(u,applyClass(u));
 }
 return {state,tokens:[12,8,6,4],started:false};
}
export const roster=p=>p.state.units.filter(u=>u.team==='ally');
export function train(p,u,classes,rng=Math.random){
 if(p.started||!roster(p).includes(u)||u.level>=40||promotionOptions(u,classes).length)return false;
 Object.assign(u,gainLevel(u,rng));return true;
}
export function choosePromotion(p,u,id,classes){
 if(p.started||!roster(p).includes(u)||!promotionOptions(u,classes).some(c=>c.id===id))return false;
 Object.assign(u,promote(u,id,classes));return true;
}
export function buyUpgrade(p,u,path){
 return !p.started&&roster(p).includes(u)&&upgradeWeapon(u,path,p.tokens);
}
export function deployAt(p,u,x,y){
 if(p.started||!roster(p).includes(u)||!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>2||y<0||y>=H||terrain(x,y)==='water')return false;
 const other=roster(p).find(v=>v!==u&&v.x===x&&v.y===y);
 if(other){other.x=u.x;other.y=u.y;}
 u.x=x;u.y=y;return true;
}
export function launch(p){
 if(p.started||!roster(p).some(u=>u.deployed))return null;
 p.started=true;p.state.units=p.state.units.filter(u=>u.team!=='ally'||u.deployed);
 return p.state;
}
