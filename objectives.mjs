import {footprint} from './engine.mjs';
// Reusable objective primitives inspired by original Dark Deity chapters.
export const active=u=>u.hp>0&&!u.escaped;
export function objectiveOutcome(s){
 const o=s.objective??{kind:'rout'},allies=s.units.filter(u=>u.team==='ally'),enemies=s.units.filter(u=>u.team==='enemy');
 if(o.protect?.some(id=>!s.units.some(u=>u.id===id&&u.hp>0)))return 'Defeat';
 if(o.kind==='escape-all'&&allies.length&&allies.every(u=>u.escaped||!u.hp)&&allies.some(u=>u.escaped))return 'Victory';
 if(o.kind==='escape-one'&&allies.some(u=>u.escaped))return 'Victory';
 if(!allies.some(active))return 'Defeat';
 if(o.kind==='defend'||o.kind==='timed-rout')return (s.completedTurns??0)>=o.turns?'Victory':null;
 if(o.kind==='intercept'){if(enemies.some(u=>o.ids.includes(u.id)&&u.escaped))return 'Defeat';return o.ids.every(id=>enemies.some(u=>u.id===id&&!u.hp))?'Victory':null;}
 if(o.kind==='destroy')return o.ids.every(id=>enemies.some(u=>u.id===id&&u.structure&&!u.hp))?'Victory':null;
 if(o.kind==='boss')return o.ids.every(id=>enemies.some(u=>u.id===id&&!u.hp))?'Victory':null;
 if(o.kind==='quota')return enemies.filter(u=>!u.hp).length>=o.count?'Victory':null;
 if(o.kind==='escape-all'||o.kind==='escape-one')return null;
 return !enemies.some(active)&&!(s.reinforcements??[]).some(r=>!r.spawned&&r.unit.team==='enemy')?'Victory':null;
}
export function canEscape(s,u){const o=s.objective;return !!o&&['escape-one','escape-all'].includes(o.kind)&&s.phase==='player'&&s.units.includes(u)&&u.team==='ally'&&active(u)&&!u.done&&!objectiveOutcome(s)&&o.tiles.some(t=>t.x===u.x&&t.y===u.y);}
export function escapeUnit(s,u){if(!canEscape(s,u))return false;u.escaped=true;u.done=true;s.log.push(u.name+' escaped.');return true;}
export function objectiveText(s){const o=s.objective??{kind:'rout'};switch(o.kind){case 'defend':return 'Defend · '+(s.completedTurns??0)+' / '+o.turns+' turns';case 'timed-rout':return 'Timed rout · '+s.units.filter(u=>u.team==='enemy'&&!u.hp).length+' defeated · '+(s.completedTurns??0)+' / '+o.turns+' turns';case 'intercept':return 'Stop the courier before escape';case 'destroy':return 'Destroy '+o.ids.map(id=>{const u=s.units.find(v=>v.id===id);return u?u.name+' ('+u.hp+'/'+u.maxHP+' HP)':id;}).join(', ');case 'boss':return 'Defeat '+o.ids.map(id=>s.units.find(u=>u.id===id)?.name??id).join(', ');case 'quota':return 'Defeat enemies · '+s.units.filter(u=>u.team==='enemy'&&!u.hp).length+' / '+o.count;case 'escape-one':return 'Reach an exit with any unit';case 'escape-all':return 'Evacuate all surviving units · '+s.units.filter(u=>u.escaped).length+' escaped';default:return 'Rout the enemy';}}
export function spawnReinforcements(s,validTile,scale){
 for(const r of s.reinforcements??[]){if(r.spawned||r.turn>s.turn)continue;const u=r.unit;if(s.units.some(v=>v.id===u.id)){r.spawned=true;continue;}
 const spot=[{x:u.x,y:u.y},...(r.fallbackTiles??[])].find(t=>footprint(u,t.x,t.y).every(p=>validTile(p.x,p.y)&&!s.units.some(v=>active(v)&&footprint(v).some(q=>q.x===p.x&&q.y===p.y))));
 if(!spot)continue;
 const fresh=structuredClone(u);Object.assign(fresh,spot);if(fresh.team==='ally'){fresh.done=false;fresh.deployed=true;fresh.inventory??=[null,null,null,null];fresh.scriptedArrival=true;}scale?.(fresh);s.units.push(fresh);r.spawned=true;s.log.push(fresh.name+' arrived as reinforcement.');}
}
