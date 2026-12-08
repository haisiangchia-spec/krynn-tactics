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
 case 'alert':for(const u of s.units)if(u.team==='enemy'&&active(u)&&(u.id===a.id||a.group&&u.aiGroup===a.group))u.alerted=true;break;
 case 'reinforce':s.reinforcements??=[];for(const unit of a.units??[])if(!s.units.some(u=>u.id===unit.id)&&!s.reinforcements.some(r=>r.unit.id===unit.id))s.reinforcements.push({turn:s.turn,unit:structuredClone(unit)});break;
 case 'reward':awardReward(s,a.reward,e.id);break;
 case 'message':s.log.push(a.text);break;
 }
 }
 }
}
