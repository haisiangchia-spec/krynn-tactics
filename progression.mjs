import {settings} from './difficulty.mjs';
import {gainLevel,growthKeys,clamp} from './engine.mjs';
// Sandbox XP approximation, not an authenticated original formula.
export const xpFor=(u,v,kind)=>Math.max(1,Math.round(({combat:15,kill:35,utility:10}[kind]??0)*Math.pow(1.35,clamp(v.level-u.level,-12,12))));
export function awardXP(s,u,v,kind,rng=Math.random){
 if(!s.progression||u.team!=='ally'||!u.hp||!u.growth||u.level>=50)return;
 const amount=Math.max(1,Math.round(xpFor(u,v,kind)*settings(s).xp/100));grantXP(s,u,amount,rng);
}
export function grantXP(s,u,amount,rng=Math.random){
 if(!s.progression||u.team!=='ally'||!u.hp||!u.growth||u.level>=50||!Number.isFinite(amount)||amount<=0)return;u.xp=(u.xp||0)+amount;s.log.push(u.name+' gained '+amount+' XP.');
 while(u.xp>=100&&u.level<50&&!needsPromotion(u)){const before={...u};Object.assign(u,gainLevel(u,rng));u.xp-=100;s.log.push(u.name+' reached level '+u.level+'.');s.levelUps??=[];s.levelUps.push({id:u.id,level:u.level,gains:Object.fromEntries(growthKeys.map(k=>[k,u[k]-before[k]]))});}
 if(u.level>=50)u.xp=0;
}
export const needsPromotion=u=>(u.tier===1&&u.level>=10)||(u.tier===2&&u.level>=30);
// Exact type-to-stat correspondence is unresolved; record injury without inventing a penalty.
export function recordWound(s,u,damageType){if(!s.progression||u.team!=='ally')return;u.wounds??=[];u.wounds.push({damageType,chapter:s.chapter??1,stat:null});s.log.push(u.name+' received a Grave Wound ('+damageType+').');}
