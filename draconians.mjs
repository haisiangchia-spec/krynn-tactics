import {active} from './objectives.mjs';
import {distance} from './engine.mjs';
// Optional unit traits. Baseline units have no draconian type.
export const draconianTypes=Object.freeze({
 baaz:{name:'Baaz',description:"Melee killer’s weapon stats are suppressed through its next initiated attack."},
 kapak:{name:'Kapak',description:'Death leaves acid on this tile for two rounds.'},
 bozak:{name:'Bozak',description:'Death deals 15% maximum HP damage to adjacent units.'},
 sivak:{name:'Sivak',description:'Shapechanging is reserved for scripted encounters.'},
 aurak:{name:'Aurak',description:'Death releases a delayed magical burst.'}
});
export function deathThroe(s,v,killer,damage,weapon){
 if(!s.extensions?.draconians||v.hp!==0||v.deathThroeTriggered||!draconianTypes[v.draconian])return;
 v.deathThroeTriggered=true;
 const log=message=>s.log.push(v.name+' — '+message);
 if(v.draconian==='baaz'&&killer&&active(killer)&&distance(v,killer)===1&&!weapon?.magical){
  killer.petrifiedWeapon=(killer.petrifiedWeapon??0)+1;log('weapon trapped in stone.');
 }else if(v.draconian==='kapak'){
  (s.hazards??=[]).push({kind:'acid',x:v.x,y:v.y,expires:s.turn+2,source:v.id});log('acid pool forms.');
 }else if(v.draconian==='bozak'){
  log('death burst!');for(const u of s.units.filter(u=>active(u)&&distance(u,v)===1))damage(u,Math.max(1,Math.round(u.maxHP*.15)),'force',v);
 }else if(v.draconian==='aurak'){
  (s.hazards??=[]).push({kind:'burst',x:v.x,y:v.y,due:s.turn+1,source:v.id});log('unstable magic gathers.');
 }
}
export function tickDraconianHazards(s,damage){
 if(!s.extensions?.draconians)return;
 const phaseKey=s.turn+':'+s.phase;
 if(s.hazardTick===phaseKey)return;s.hazardTick=phaseKey;
 const hazards=s.hazards??[];s.hazards=[];
 for(const h of hazards){
  const source=s.units.find(u=>u.id===h.source);
  if(h.kind==='acid'&&s.turn<h.expires){
   for(const u of s.units.filter(u=>active(u)&&u.team===s.phase.replace('player','ally')&&u.x===h.x&&u.y===h.y))damage(u,Math.max(1,Math.round(u.maxHP*.1)),'fire',source);
   s.hazards.push(h);
  }else if(h.kind==='burst'){
   if(s.turn>=h.due){for(const u of s.units.filter(u=>active(u)&&distance(u,h)<=1))damage(u,Math.max(1,Math.round(u.maxHP*.2)),'force',source);}
   else s.hazards.push(h);
  }
 }
}

export function hazardLabels(s,x,y){
 return (s.hazards??[]).filter(h=>h.kind==='acid'?h.x===x&&h.y===y:distance(h,{x,y})<=1).map(h=>h.kind==='acid'?{kind:'acid',label:'Acid pool · 10% max HP at phase start · expires turn '+h.expires}:{kind:'burst',label:'Magical burst · 20% max HP · detonates turn '+h.due});
}
