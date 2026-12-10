import {footprint} from './engine.mjs';
// Reusable objective primitives inspired by original Dark Deity chapters.
export const active=u=>u.hp>0&&!u.escaped;
export function pendingEnemyWaves(s){return (s.waves??[]).some(w=>w.units.some(u=>u.team==='enemy')&&(w.maxWaves==null||(w.emitted??0)<w.maxWaves));}
export const gateOccupied=(s,id)=>{const o=s.objects?.find(v=>v.id===id);return !!o&&s.units.some(u=>u.team==='ally'&&active(u)&&u.x===o.x&&u.y===o.y);};
export const gateHolders=s=>(s.objective?.ids??[]).map(id=>{const o=s.objects?.find(v=>v.id===id);return o?s.units.find(u=>u.team==='ally'&&active(u)&&u.x===o.x&&u.y===o.y)?.id??null:null;});
export function objectiveOutcome(s){
 const o=s.objective??{kind:'rout'},allies=s.units.filter(u=>u.team==='ally'),enemies=s.units.filter(u=>u.team==='enemy');
 if((s.protectedAssets??[]).some(a=>a.hp<=0))return 'Defeat';
 if(o.protect?.some(id=>!s.units.some(u=>u.id===id&&u.hp>0)))return 'Defeat';
 if(o.kind==='escape-all'&&allies.length&&allies.every(u=>u.escaped||!u.hp)&&allies.some(u=>u.escaped))return 'Victory';
 if(o.kind==='escape-one'&&allies.some(u=>u.escaped))return 'Victory';
 if(!allies.some(active))return 'Defeat';
 if(o.kind==='hold-gates'){const holders=gateHolders(s);return holders.length>0&&holders.every(Boolean)&&s.gatePhasePassed===true?'Victory':null;}
 if(o.kind==='occupy-gates')return o.ids.length>0&&o.ids.every(id=>gateOccupied(s,id))?'Victory':null;
 if(o.kind==='activate-all')return o.ids.length>0&&o.ids.every(id=>s.objects?.some(v=>v.id===id&&v.opened))?'Victory':null;
 if(o.kind==='activate-any')return o.ids.some(id=>s.objects?.some(v=>v.id===id&&v.opened))?'Victory':null;
 if(o.kind==='defend')return (s.completedTurns??0)>=o.turns?'Victory':null;
 if(o.kind==='timed-rout'){if(!enemies.some(active)&&!(s.reinforcements??[]).some(r=>!r.spawned&&r.unit.team==='enemy')&&!pendingEnemyWaves(s))return 'Victory';return (s.completedTurns??0)>=o.turns?'Defeat':null;}
 if(o.kind==='protect-assets')return o.ids.every(id=>enemies.some(u=>u.id===id&&!u.hp))?'Victory':null;
 if(o.kind==='intercept-waves'){const runners=enemies.filter(u=>u.interceptRunner);if(runners.some(u=>u.escaped))return 'Defeat';return (s.completedTurns??0)>=o.turns?'Victory':null;}
 if(o.kind==='intercept'){if(enemies.some(u=>o.ids.includes(u.id)&&u.escaped))return 'Defeat';return o.ids.every(id=>enemies.some(u=>u.id===id&&!u.hp))?'Victory':null;}
 if(o.kind==='destroy')return o.ids.every(id=>enemies.some(u=>u.id===id&&u.structure&&!u.hp))?'Victory':null;
 if(o.kind==='boss')return o.ids.every(id=>enemies.some(u=>u.id===id&&!u.hp))?'Victory':null;
 if(o.kind==='quota')return enemies.filter(u=>!u.hp).length>=o.count?'Victory':null;
 if(['escape-all','escape-one','liberate','reach-npc'].includes(o.kind))return null;
 return !enemies.some(active)&&!(s.reinforcements??[]).some(r=>!r.spawned&&r.unit.team==='enemy')&&!pendingEnemyWaves(s)?'Victory':null;
}
export function canEscape(s,u){const o=s.objective;return !!o&&['escape-one','escape-all'].includes(o.kind)&&s.phase==='player'&&s.units.includes(u)&&u.team==='ally'&&active(u)&&!u.done&&!objectiveOutcome(s)&&o.tiles.some(t=>t.x===u.x&&t.y===u.y);}
export function escapeUnit(s,u){if(!canEscape(s,u))return false;u.escaped=true;u.done=true;s.log.push(u.name+' escaped.');return true;}
export function objectiveText(s){const o=s.objective??{kind:'rout'};switch(o.kind){case 'activate-any':return 'Activate either gate mechanism';case 'hold-gates':return 'Hold both gate mechanisms through the enemy phase · '+o.ids.filter(id=>gateOccupied(s,id)).length+' / '+o.ids.length;case 'occupy-gates':return 'Occupy both gate mechanisms simultaneously · '+o.ids.filter(id=>gateOccupied(s,id)).length+' / '+o.ids.length;case 'activate-all':return 'Activate both gate mechanisms · '+o.ids.filter(id=>s.objects?.some(v=>v.id===id&&v.opened)).length+' / '+o.ids.length;case 'liberate':return 'Free prisoners · '+(o.ids??[]).filter(id=>s.objects?.some(v=>v.id===id&&v.opened)).length+' / '+o.ids.length;case 'reach-npc':return 'Reach '+(s.units.find(u=>u.id===o.id)?.name??o.id);case 'defend':return 'Defend · '+(s.completedTurns??0)+' / '+o.turns+' turns';case 'protect-assets':return 'Protect '+(s.protectedAssets??[]).map(a=>a.name+' '+a.hp+'/'+a.maxHP+' HP').join(' · ')+' · Defeat designated attackers';case 'timed-rout':return 'Timed rout · '+s.units.filter(u=>u.team==='enemy'&&!u.hp).length+' defeated · '+(s.completedTurns??0)+' / '+o.turns+' turns';case 'intercept-waves':return 'Prevent enemy passage · '+(s.completedTurns??0)+' / '+o.turns+' turns';case 'intercept':return 'Stop the courier before escape';case 'destroy':return 'Destroy '+o.ids.map(id=>{const u=s.units.find(v=>v.id===id);return u?u.name+' ('+u.hp+'/'+u.maxHP+' HP)':id;}).join(', ');case 'boss':return 'Defeat '+o.ids.map(id=>s.units.find(u=>u.id===id)?.name??id).join(', ');case 'quota':return 'Defeat enemies · '+s.units.filter(u=>u.team==='enemy'&&!u.hp).length+' / '+o.count;case 'escape-one':return 'Reach an exit with any unit';case 'escape-all':return 'Evacuate all surviving units · '+s.units.filter(u=>u.escaped).length+' escaped';default:return 'Rout the enemy';}}
export function queueWaves(s){
 for(const w of s.waves??[]){
  if(!Number.isInteger(w.interval)||w.interval<1)continue;
  w.emitted??=0;w.nextTurn??=w.startTurn;
  while(s.turn>=w.nextTurn&&(w.maxWaves==null||w.emitted<w.maxWaves)){
   const n=++w.emitted;w.nextTurn+=w.interval;s.reinforcements??=[];
   for(const [i,template] of w.units.entries()){
    const unit=structuredClone(template);unit.id=w.id+'-'+n+'-'+i;
    if(unit.team==='enemy')delete unit.difficultyScaled;
    s.reinforcements.push({turn:s.turn,unit,fallbackTiles:structuredClone(w.fallbackTiles??[])});
   }
   s.log.push(w.id+' wave '+n+' approaches.');
  }
 }
}
export function spawnReinforcements(s,validTile,scale){
 queueWaves(s);
 for(const r of s.reinforcements??[]){if(r.spawned||r.turn>s.turn)continue;const u=r.unit;if(s.units.some(v=>v.id===u.id)){r.spawned=true;continue;}
 const spot=[{x:u.x,y:u.y},...(r.fallbackTiles??[])].find(t=>footprint(u,t.x,t.y).every(p=>validTile(p.x,p.y)&&!s.units.some(v=>active(v)&&footprint(v).some(q=>q.x===p.x&&q.y===p.y))));
 if(!spot)continue;
 const fresh=structuredClone(u);Object.assign(fresh,spot);if(fresh.team==='enemy')fresh.aiHome={...spot};if(fresh.team==='ally'){fresh.done=false;fresh.deployed=true;fresh.inventory??=[null,null,null,null];fresh.scriptedArrival=true;}scale?.(fresh);s.units.push(fresh);r.spawned=true;s.log.push(fresh.name+' arrived as reinforcement.');}
}

 // End-of-round pressure from distinct living enemies, not individual occupied cells.
export function tickProtectedAssets(s){
 const round=s.completedTurns??0;if(round<=0||s.assetTick===round)return;
 s.assetTick=round;
 for(const a of s.protectedAssets??[]){
  if(a.hp<=0)continue;
  const attackers=s.units.filter(u=>u.team==='enemy'&&active(u)&&(!a.attackerIds||a.attackerIds.includes(u.id))&&(a.mode==='surviving'||(a.tiles??[]).some(t=>footprint(u).some(p=>p.x===t.x&&p.y===t.y))));
  const damage=Math.max(0,attackers.length*(a.damagePerEnemy??0));
  if(damage){a.hp=Math.max(0,a.hp-damage);s.log.push(a.name+' lost '+damage+' HP ('+a.hp+'/'+a.maxHP+').');}
 }
}
