import {distance} from './engine.mjs';
import {active} from './objectives.mjs';
import {awardReward} from './rewards.mjs';
// Declarative one-shot encounter events. Evaluate only at committed action boundaries.
export function matches(s,t){
 const u=s.units.find(v=>v.id===t.id);
 switch(t.kind){
 case 'turn':return s.turn>=t.turn;
 case 'destroyed':return !!u&&u.structure&&u.hp===0;
 case 'defeated':return !!u&&u.hp===0;
 case 'hp-below':return !!u&&u.hp/u.maxHP<=t.ratio;
 case 'all-opened':return t.ids.length>0&&t.ids.every(id=>s.objects?.some(o=>o.id===id&&o.opened));
 case 'reach-npc':return !!u&&active(u)&&s.units.some(v=>v.team==='ally'&&active(v)&&distance(v,u)===1);
 case 'opened':return !!s.objects?.some(o=>o.id===t.id&&o.opened);
 case 'arrive':return s.units.some(v=>active(v)&&v.team==='ally'&&(!t.id||v.id===t.id)&&v.x===t.x&&v.y===t.y);
 default:return false;
 }
}
export function runEvents(s){
 for(const e of s.events??[]){
 if(e.fired||!matches(s,e.trigger))continue;
 e.fired=true;
 for(const a of e.actions??[]){
 switch(a.kind){
 case 'objective':s.objective=structuredClone(a.objective);break;
 case 'weaken-boss':{
  const boss=s.units.find(v=>v.id===a.id&&v.team==='enemy');
  if(!boss||!active(boss))break;
  const amount=Math.max(0,Math.floor(a.damage??boss.maxHP*(a.fraction??0)));
  const before=boss.hp;
  boss.hp=Math.max(a.nonlethal?1:0,boss.hp-amount);
  if(boss.sharedHealth)for(const v of s.units.filter(v=>v.sharedHealth===boss.sharedHealth&&v!==boss))v.hp=boss.hp;
  if(before!==boss.hp)s.log.push(boss.name+' loses '+(before-boss.hp)+' HP as the ritual weakens.');
  break;
 }
 case 'liberate':for(const v of s.units.filter(v=>a.ids.includes(v.id)&&v.team==='neutral'&&active(v))){v.team='ally';v.done=true;v.deployed=true;v.scriptedArrival=true;v.permanentArrival=a.permanent!==false;v.inventory??=[null,null,null,null];delete v.protectedNpc;s.log.push(v.name+' was freed.');}break;
 case 'alert':for(const u of s.units)if(u.team==='enemy'&&active(u)&&(u.id===a.id||a.group&&u.aiGroup===a.group))u.alerted=true;break;
 case 'reinforce':s.reinforcements??=[];for(const unit of a.units??[])if(!s.units.some(u=>u.id===unit.id)&&!s.reinforcements.some(r=>r.unit.id===unit.id))s.reinforcements.push({turn:s.turn,unit:structuredClone(unit)});break;
 case 'reward':awardReward(s,a.reward,e.id);break;
 case 'hazard':s.environmentalHazards??=[];if(!s.environmentalHazards.some(h=>h.id===a.hazard.id))s.environmentalHazards.push(structuredClone(a.hazard));break;
 case 'message':s.log.push(a.text);break;
 }
 }
 }
}

export function tickEnvironmentalHazards(s){
 const round=s.completedTurns??0;if(round<=0||s.environmentalTick===round)return;
 s.environmentalTick=round;
 for(const h of s.environmentalHazards??[]){
  for(const u of s.units.filter(u=>active(u)&&(!h.team||u.team===h.team))){
   const amount=Math.min(Math.max(0,u.hp-(h.nonlethal?1:0)),Math.max(0,Math.floor(h.damage??u.maxHP*(h.fraction??0))));
   if(amount){u.hp-=amount;s.log.push(u.name+' suffers '+amount+' '+(h.label??'environmental')+' damage.');}
  }
 }
}
