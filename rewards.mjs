import {itemLabel,itemNames} from './theme.mjs';
import {active,objectiveOutcome} from './objectives.mjs';
import {distance} from './engine.mjs';
import {itemById} from './inventory.mjs';
export function awardReward(s,reward,source){
 if(!reward||!['gold','token','item'].includes(reward.kind))return false;
 if(reward.kind==='item'&&!itemById(reward.id))return false;
 if(reward.kind==='token'&&(!Number.isInteger(reward.tier)||reward.tier<0||reward.tier>3))return false;
 if(reward.kind!=='item'&&(!Number.isSafeInteger(reward.amount)||reward.amount<=0))return false;
 s.rewards??=[];s.rewards.push({...reward,source});s.log.push(source+' yielded '+rewardLabel(reward)+'.');return true;
}
export const rewardLabel=r=>r.kind==='item'?itemLabel(itemById(r.id)):r.kind==='gold'?r.amount+' steel':r.amount+' × '+itemNames['token-'+r.tier];
export function collectDrop(s,killer,target){if(killer.team!=='ally'||target.team!=='enemy'||target.hp!==0||target.dropClaimed||!target.drop)return false;if(!awardReward(s,target.drop,target.name))return false;target.dropClaimed=true;return true;}
export function availableObjects(s,u){if(!u||!s.units.includes(u)||!active(u)||u.team!=='ally'||u.done||s.phase!=='player'||objectiveOutcome(s))return [];return (s.objects??[]).filter(o=>!o.opened&&!(['occupy-gates','hold-gates'].includes(s.objective?.kind)&&s.objective.ids.includes(o.id))&&distance(o,u)===1);}
export function interact(s,u,id){const o=availableObjects(s,u).find(o=>o.id===id);if(!o)return false;if(o.kind==='chest'){if(!awardReward(s,o.reward,'Treasure chest'))return false;}else if(!['door','relic','prison','crank'].includes(o.kind))return false;o.opened=true;u.done=true;s.log.push(u.name+' opened '+o.kind+'.');return true;}
export function applyRewards(p,next){next.gold+=speedReward(p.state);for(const r of p.state.rewards??[]){if(r.kind==='gold')next.gold+=r.amount;else if(r.kind==='token')next.tokens[r.tier]+=r.amount;else if(r.kind==='item')next.convoy.push(r.id);}return next;}

export function speedReward(s){const b=s.speedBonus;if(!b||objectiveOutcome(s)!=='Victory')return 0;return Math.max(0,b.max-b.decay*Math.max(0,s.turn-1));}
