import {active,objectiveOutcome} from './objectives.mjs';
import {distance,footprint} from './engine.mjs';
import {width,height,landingLegal,flightEnabled} from './terrain.mjs';
// Shared player/enemy rules. Durations use round numbers; values provisional.
const make=(name,range,cooldown,description)=>({name,range,cooldown,description});
export const techniques=Object.freeze({
 grease:make('Grease',3,3,'Five tiles cost +1 movement for two rounds.'),
 web:make('Web',3,4,'Bind grounded units in five tiles; temporary control resistance follows.'),
 gust:make('Gust of Wind',2,3,'Push adjacent-to-target units one tile away from caster.'),
 firewall:make('Wall of Fire',3,4,'Three tiles deal 15% max HP at phase start for two rounds.'),
 dimension:make('Dimension Door',2,3,'Teleport one friendly small unit up to three tiles.'),
 dispel:make('Dispel Magic',3,2,'Remove magical temporary effects and magical terrain.'),
 shield:make('Shield Wall',0,3,'Adjacent allies gain 20% Defence for one round.'),
 rally:make('Rally',0,3,'Remove fear from nearby allies.'),
 caltrops:make('Caltrops',3,3,'Five tiles cost +1 movement for two rounds.'),
 suppress:make('Suppressing Shot',3,3,'Reduce hostile target movement by two for one round.'),
 smoke:make('Smoke Bomb',3,4,'Allies in five tiles gain 20 dodge for one round.'),
 hamstring:make('Hamstring',1,3,'Reduce hostile target movement by two for one round.'),
 bless:make('Bless',0,3,'Nearby allies gain 10 hit for one round.'),
 inspire:make('Inspiring Song',0,3,'Nearby allies gain 10% power for one round.')
});
export const classTechniques=Object.freeze({
 knight:['shield','rally'],barbarian:['rally'],defender:['shield'],dragoon:['rally'],champion:['shield','rally'],berserker:['rally'],sentinel:['shield','rally'],'dragon-knight':['rally'],
 archer:['suppress'],drifter:['caltrops'],strider:['caltrops'], 'witch-hunter':['suppress'],sniper:['suppress','caltrops'],outlaw:['caltrops','suppress'],'blade-dancer':['caltrops'],'green-knight':['suppress'],
 stalker:['smoke'],thief:['smoke','hamstring'],duelist:['hamstring'],raider:['hamstring'],assassin:['smoke','hamstring'],trickster:['smoke'],gladiator:['hamstring'],slayer:['hamstring','smoke'],
 arcanist:['grease'],battlemage:['gust'],conjurer:['grease'],magician:['web','dimension'],wizard:['dimension'],aegis:['dispel'],pyromancer:['firewall'],illusionist:['grease','web'],
 inquisitor:['bless'],guardian:['bless'],priest:['bless'],acolyte:['bless'],crusader:['bless'],paladin:['dispel','bless'],prophet:['dispel','bless'],phantom:['bless'],
 gale:['inspire'],blaze:['firewall'],surge:['gust'],reverie:['inspire'],windrunner:['inspire'],firelord:['firewall','inspire'],thunderlord:['gust','inspire'],'astral-seeker':['inspire']
});
export function capacity(u){return u.level>=30&&u.tier>=3?2:u.level>=10&&u.tier>=2?1:0;}
export function unlocked(u){return capacity(u)?[...new Set([...(u.history??[]),u.classId].flatMap(id=>classTechniques[id]??[]))]:[];}
export function equippedTechniques(u){const pool=unlocked(u);return (u.techniques??pool).filter((id,i,a)=>pool.includes(id)&&a.indexOf(id)===i).slice(0,capacity(u));}
export function toggleTechnique(p,u,id){if(p.started||!p.state.extensions?.tactics||!p.army.includes(u)||!unlocked(u).includes(id))return false;const list=equippedTechniques(u);if(list.includes(id))u.techniques=list.filter(x=>x!==id);else if(list.length<capacity(u))u.techniques=[...list,id];else return false;return true;}
export const status=(s,u,key)=>!!(s?.extensions?.tactics&&u.tacticalStatus?.[key]>=s.turn);
export const zones=(s,x,y)=>s?.extensions?.tactics?(s.tacticalZones??[]).filter(z=>z.expires>=s.turn&&z.tiles.some(t=>t.x===x&&t.y===y)):[];
const tag=(s,u,k)=>{(u.tacticalStatus??={})[k]=s.turn+(s.phase==='enemy'&&u.team==='ally'?1:0);};
const controlled=(s,u)=>u.size===2||flightEnabled(s,u)||u.controlResistant||u.controlUntil>=s.turn;
const bounds=(s,t)=>t&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&t.x>=0&&t.y>=0&&t.x<width(s)&&t.y<height(s);
const area=(s,t,r)=>Array.from({length:height(s)},(_,y)=>Array.from({length:width(s)},(_,x)=>({x,y}))).flat().filter(v=>distance(v,t)<=r);
const intersects=(u,tiles)=>footprint(u).some(t=>tiles.some(v=>v.x===t.x&&v.y===t.y));
export function ready(s,u,id){return !!(s?.extensions?.tactics&&active(u)&&!u.done&&u.team===(s.phase==='player'?'ally':'enemy')&&!objectiveOutcome(s)&&equippedTechniques(u).includes(id)&&(u.tacticalReady?.[id]??1)<=s.turn);}
export function previewTechnique(s,u,id,t,dest=null){
 const p=techniques[id];if(!p||!ready(s,u,id)||!bounds(s,t)||distance(u,t)>p.range)return null;
 const self=['shield','rally','bless','inspire'].includes(id);if(self&&distance(u,t)!==0)return null;
 let tiles=area(s,t,['grease','web','caltrops','smoke','gust'].includes(id)?1:0);
 if(id==='firewall')tiles=[-1,0,1].map(dx=>({x:t.x+dx,y:t.y})).filter(v=>bounds(s,v));
 if(self)tiles=area(s,t,id==='shield'?1:2);
 let targets=s.units.filter(v=>active(v)&&intersects(v,tiles));
 if(['shield','rally','bless','inspire','smoke'].includes(id))targets=targets.filter(v=>v.team===u.team);
 if(['suppress','hamstring'].includes(id))targets=targets.filter(v=>v.team!==u.team&&v.team!=='neutral'&&!controlled(s,v));
 if(id==='web')targets=targets.filter(v=>!controlled(s,v)&&v.team!=='neutral');
 if(id==='gust')targets=targets.filter(v=>v!==u&&!controlled(s,v));
 if(id==='dimension'){targets=targets.filter(v=>v.team===u.team&&v.size!==2);if(targets.length!==1)return null;if(dest&&(!bounds(s,dest)||distance(targets[0],dest)>3||distance(targets[0],dest)===0||!landingLegal(s,targets[0],dest.x,dest.y)))return null;}
 if(['web','gust','suppress','hamstring','shield','rally','bless','inspire','smoke'].includes(id)&&!targets.length)return null;
 return {...p,tiles,targets,dest};
}
export function useTechnique(s,u,id,t,dest=null){
 const p=previewTechnique(s,u,id,t,dest);if(!p||id==='dimension'&&!dest)return false;
 if(['grease','caltrops','firewall'].includes(id)){(s.tacticalZones??=[]).push({id,tiles:p.tiles,expires:s.turn+1,source:u.id});}
 else if(id==='dimension')Object.assign(p.targets[0],{x:dest.x,y:dest.y});
 else if(id==='dispel'){for(const v of p.targets){for(const k of ['web','bless','inspire'])delete v.tacticalStatus?.[k];v.fearUntil=0;v.haste=0;v.guideDef=1;v.guideFor=1;v.wardUntil=0;}s.tacticalZones=(s.tacticalZones??[]).map(z=>['grease','firewall'].includes(z.id)?{...z,tiles:z.tiles.filter(v=>!p.tiles.some(t=>t.x===v.x&&t.y===v.y))}:z).filter(z=>z.tiles.length);}
 else for(const v of p.targets){
  if(id==='web'){tag(s,v,'web');v.controlUntil=v.tacticalStatus.web+1;}
  else if(id==='suppress'||id==='hamstring'){tag(s,v,'slow');v.controlUntil=v.tacticalStatus.slow+1;}
  else if(id==='gust'){const dx=v.x-u.x,dy=v.y-u.y,step=Math.abs(dx)>=Math.abs(dy)?{x:Math.sign(dx),y:0}:{x:0,y:Math.sign(dy)};if(landingLegal(s,v,v.x+step.x,v.y+step.y)){v.x+=step.x;v.y+=step.y;v.controlUntil=s.turn+1;}}
  else if(id==='rally')v.fearUntil=0;
  else tag(s,v,id);
 }
 (u.tacticalReady??={})[id]=s.turn+p.cooldown;u.done=true;s.log.push(u.name+' uses '+p.name+'.');return true;
}
export function tickTactics(s,damage){if(!s.extensions?.tactics)return;const key=s.turn+':'+s.phase;if(s.tacticalTick===key)return;s.tacticalTick=key;const team=s.phase==='player'?'ally':'enemy';s.tacticalZones=(s.tacticalZones??[]).filter(z=>z.expires>=s.turn);for(const u of s.units.filter(v=>active(v)&&v.team===team)){if(footprint(u).some(t=>zones(s,t.x,t.y).some(z=>z.id==='firewall')))damage(u,Math.max(1,Math.round(u.maxHP*.15)),'fire',null);}}
export function chooseTechnique(s,u){
 let best=null;const opponents=s.units.filter(v=>active(v)&&v.team!==u.team&&v.team!=='neutral');
 const gap=v=>Math.min(Infinity,...opponents.map(e=>distance(v,e)));
 const consider=(id,t,score,dest=null)=>{if(score>=10&&(!best||score>best.score))best={id,t,score,dest};};
 for(const id of equippedTechniques(u)){if(!ready(s,u,id))continue;
 for(const t of area(s,u,techniques[id].range)){
 const p=previewTechnique(s,u,id,t);if(!p)continue;const foes=p.targets.filter(v=>v.team!==u.team&&v.team!=='neutral'),friends=p.targets.filter(v=>v.team===u.team);let score=0;
 if(id==='dimension'){const v=friends[0];if(!v||v===u||v.done||!opponents.length)continue;for(const dest of area(s,v,3)){if(!previewTechnique(s,u,id,t,dest))continue;const gain=gap(v)-gap({...v,...dest});if(v.hp/v.maxHP<.35)consider(id,t,-gain*8,dest);else if(gap(v)>v.mov)consider(id,t,gain*8,dest);}continue;}
 if(['web','gust','firewall','grease','caltrops'].includes(id))score=foes.length*12-friends.length*18;
 if(['suppress','hamstring'].includes(id))score=foes.filter(v=>!status(s,v,'slow')&&v.mov>0).length*12;
 if(['shield','smoke','bless','inspire'].includes(id))score=friends.filter(v=>!status(s,v,id)&&gap(v)<=v.mov+2).length*9;
 if(id==='rally')score=friends.filter(v=>v.fearUntil>=s.turn).length*15;
 if(id==='dispel')score=foes.filter(v=>status(s,v,'bless')||status(s,v,'inspire')).length*15+friends.filter(v=>status(s,v,'web')||v.fearUntil>=s.turn).length*15;
 consider(id,t,score);
 }}return best;
}
