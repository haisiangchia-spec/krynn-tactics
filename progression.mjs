import {settings} from './difficulty.mjs';
import {gainLevel,growthKeys,clamp,promote,promotionOptions} from './engine.mjs';
// Patch 1.5 notes document steep level-difference scaling, not exact coefficients.
// Retain equal-level awards; overleveled penalty is deliberately steeper (provisional).
export function xpFor(u,v,kind){const base={combat:15,kill:35,utility:10}[kind];if(!base)return 0;const delta=clamp(v.level-u.level,-12,12);return Math.max(1,Math.min(100,Math.round(base*Math.pow(delta<0?2:1.35,delta))));}
export function awardXP(s,u,v,kind,rng=Math.random){
 if(!s.progression||u.team!=='ally'||!u.hp||!u.growth||u.level>=50)return;
 const amount=Math.max(1,Math.round(xpFor(u,v,kind)*settings(s).xp/100));grantXP(s,u,amount,rng);
}
export function grantXP(s,u,amount,rng=Math.random){
 if(!s.progression||u.team!=='ally'||!u.hp||!u.growth||u.level>=50||!Number.isFinite(amount)||amount<=0)return;u.xp=(u.xp||0)+amount;s.log.push(u.name+' gained '+amount+' XP.');advanceLevels(s,u,rng);
}
export function advanceLevels(s,u,rng=Math.random){
 while(u.xp>=100&&u.level<50&&!needsPromotion(u)){const before={...u};Object.assign(u,gainLevel(u,rng,s.linearLevels===true));u.xp-=100;s.log.push(u.name+' reached level '+u.level+'.');s.levelUps??=[];s.levelUps.push({id:u.id,level:u.level,gains:Object.fromEntries(growthKeys.map(k=>[k,u[k]-before[k]]))});}
 if(u.level>=50)u.xp=0;

}
export const needsPromotion=u=>(u.tier===1&&u.level>=10)||(u.tier===2&&u.level>=30);
// Exact type-to-stat correspondence is unresolved; record injury without inventing a penalty.
export function recordWound(s,u,damageType){if(!s.progression||u.team!=='ally')return;u.wounds??=[];u.wounds.push({damageType,chapter:s.chapter??1,stat:null});s.log.push(u.name+' received a Grave Wound ('+damageType+').');}

export const pendingPromotions=s=>s.units.filter(u=>u.team==='ally'&&u.hp>0&&!u.escaped&&needsPromotion(u));
export function promoteInBattle(s,u,id,classes,rng=Math.random){if(!pendingPromotions(s).includes(u)||!promotionOptions(u,classes).some(c=>c.id===id))return false;Object.assign(u,promote(u,id,classes));s.log.push(u.name+' promoted to '+u.className+'.');advanceLevels(s,u,rng);return true;}
