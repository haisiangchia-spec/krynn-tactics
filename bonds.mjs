import {distance} from './engine.mjs';
import {active} from './objectives.mjs';
// C is the original bond threshold. Generic proximity bonuses are optional and independent.
export const bondRanks=Object.freeze(['none','C','B','A']);
export function bondRank(a,b){if(!a||!b||a.id===b.id||a.team!==b.team)return 0;const explicit=a.bonds?.[b.id];return explicit!==undefined?Math.max(0,bondRanks.indexOf(explicit)):a.bondedIds?.includes(b.id)?1:0;}
export const isBonded=(a,b)=>bondRank(a,b)>=1;
export function bondBonus(s,u){
 if(!s?.extensions?.bonds)return {hit:0,dodge:0,rank:0};
 const rank=Math.max(0,...s.units.filter(v=>active(v)&&v.id!==u.id&&v.team===u.team&&distance(u,v)<=2).map(v=>bondRank(u,v)));
 return {hit:rank>=2?5:0,dodge:rank>=3?5:0,rank};
}
export function setBond(a,b,rank){if(!a||!b||a===b||a.id===b.id||a.team!==b.team||!bondRanks.includes(rank))return false;for(const [u,v] of [[a,b],[b,a]]){u.bonds={...u.bonds,[v.id]:rank};u.bondedIds=[...new Set([...(u.bondedIds??[]).filter(id=>id!==v.id),...(rank==='none'?[]:[v.id])])];}return true;}
export function setPreparationBond(p,a,b,rank){return !p.started&&!p.state.campaignChapter&&p.army.includes(a)&&p.army.includes(b)&&setBond(a,b,rank);}
