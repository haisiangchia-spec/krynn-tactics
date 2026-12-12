import {active} from './objectives.mjs';
import {distance,footprint,classWeapon} from './engine.mjs';
import {width,height,landingLegal} from './terrain.mjs';
// Provisional extension values, not tabletop statistics.
export const breathProfiles=Object.freeze({red:{name:'Fire Breath',type:'fire',range:3,radius:1,fraction:.25,cooldown:3},blue:{name:'Lightning Breath',type:'lightning',range:3,radius:1,fraction:.25,cooldown:3},silver:{name:'Frost Breath',type:'force',range:3,radius:1,fraction:.25,cooldown:3},green:{name:'Poison Gas',type:'force',range:3,radius:2,fraction:.16,cooldown:3},black:{name:'Acid Breath',type:'force',range:4,radius:0,fraction:.35,cooldown:2},bronze:{name:'Lightning Breath',type:'lightning',range:4,radius:0,fraction:.35,cooldown:2},gold:{name:'Fire Breath',type:'fire',range:3,radius:2,fraction:.16,cooldown:3}});
export function breathPreview(s,u,target){
 const p=breathProfiles[u.dragon];
 if(!s.extensions?.dragonBreath||!p||!active(u)||u.done||u.pendingBreath||s.turn<(u.breathReady??1)||!target||!Number.isInteger(target.x)||!Number.isInteger(target.y)||target.x<0||target.y<0||target.x>=width(s)||target.y>=height(s)||distance(u,target)>p.range||distance(u,target)<1)return null;
 const tiles=[];for(let y=0;y<height(s);y++)for(let x=0;x<width(s);x++)if(distance({x,y},target)<=p.radius&&distance(u,{x,y})>0)tiles.push({x,y});
 return {...p,tiles};
}
export function breathTargets(s,u,tiles){return s.units.filter(v=>v!==u&&active(v)&&footprint(v).some(t=>tiles.some(p=>p.x===t.x&&p.y===t.y)));}
export function scheduleBreath(s,u,target){
 const p=breathPreview(s,u,target);if(!p||u.team!==(s.phase==='player'?'ally':'enemy'))return false;
 u.pendingBreath={tiles:p.tiles,due:s.turn+1,type:p.type,fraction:p.fraction,name:p.name};u.breathReady=s.turn+1+p.cooldown;u.done=true;s.log.push(u.name+' prepares '+p.name+' for next turn.');return true;
}
export function resolveBreath(s,u,damage){
 const p=u.pendingBreath;if(!p||p.due>s.turn)return false;delete u.pendingBreath;if(!active(u))return false;
 for(const v of breathTargets(s,u,p.tiles))damage(v,Math.max(1,Math.round(v.maxHP*p.fraction)),p.type,u);
 u.done=true;s.log.push(u.name+' releases '+p.name+'.');return true;
}
export function chooseBreath(s,u){
 let best=null;for(const v of s.units.filter(v=>active(v)&&v.team==='ally'))for(const tile of footprint(v)){
 const p=breathPreview(s,u,tile);if(!p)continue;const targets=breathTargets(s,u,p.tiles),score=targets.reduce((n,t)=>n+(t.team==='ally'?1:-2),0);
 if(score>=(breathProfiles[u.dragon]?.radius===0?1:2)&&(!best||score>best.score))best={...tile,score};
 }return best;
}
export function breathWarnings(s,x,y){return s.units.filter(u=>active(u)&&u.pendingBreath?.tiles.some(t=>t.x===x&&t.y===y)).map(u=>({kind:'breath',label:u.name+' '+u.pendingBreath.name+' · turn '+u.pendingBreath.due}));}

 // Fear checks once per dragon/target per turn, at the start of the target's phase.
 export const fearRules=Object.freeze({radius:3,power:.9,hit:15});
 export function frightened(s,u){return !!(s?.extensions?.dragonFear&&u.fearUntil>=s.turn&&!u.fearless);}
 export function fearResistance(u){return Math.min(.9,Math.max(.1,(u.for??0)*.025));}
 export function applyDragonFear(s,rng=Math.random){
 if(!s.extensions?.dragonFear)return;
 const team=s.phase==='player'?'ally':'enemy';
 for(const u of s.units.filter(v=>active(v)&&v.team===team&&!v.fearless)){
  if((u.fearCheckedTurn??0)===s.turn)continue;
  if(!s.units.some(d=>active(d)&&d.team!==team&&d.team!=='neutral'&&d.dragon&&distance(d,u)<=fearRules.radius))continue;
  u.fearCheckedTurn=s.turn;
  if(rng()<fearResistance(u)){s.log.push(u.name+' resists dragon fear.');continue;}
  u.fearUntil=s.turn;s.log.push(u.name+' is frightened.');
 }
 }

export function dismount(u){if(!u.mountedDragon)return false;for(const k of ['mountedDragon','dragon','size','flying','pendingBreath','breathReady'])delete u[k];return true;}
export const metallicMounts=['silver','bronze','gold'];
export function mountDragon(p,u,kind='silver'){
 const s=p.state;if(!metallicMounts.includes(kind)||s.campaignChapter&&!s.availableDragons?.includes(kind)||p.started||!s.extensions?.dragonMount||!p.army.includes(u)||u.mountedDragon||p.army.some(v=>v.mountedDragon))return false;
 const probe={...u,size:2},spots=Array.from({length:height(s)},(_,y)=>[0,1].map(x=>({x,y}))).flat().filter(t=>landingLegal(s,probe,t.x,t.y));
 const spot=spots.sort((a,b)=>distance(a,u)-distance(b,u))[0];if(!spot)return false;
 Object.assign(u,spot,{mountedDragon:kind,dragon:kind,size:2,flying:true});return true;
}

export const dragonlances=Object.freeze({lesserFoot:{name:"Lesser Footman's Dragonlance",mounted:false,bonus:.25},greaterFoot:{name:"Greater Footman's Dragonlance",mounted:false,bonus:.5},lesserMounted:{name:'Lesser Mounted Dragonlance',mounted:true,bonus:.35},greaterMounted:{name:'Greater Mounted Dragonlance',mounted:true,bonus:.75}});
export function lanceMultiplier(s,a,b,path=a.path){const lance=dragonlances[a.dragonlance];return s?.extensions?.dragonlance&&(!s.campaignChapter||s.campaignLances?.includes(a.dragonlance))&&b.dragon&&lance&&lance.mounted===!!a.mountedDragon&&classWeapon(a,path).family==='spear'?1+lance.bonus:1;}
export function legalDragonlance(p,u,id){return id===null||id===undefined||Object.hasOwn(dragonlances,id)&&(!p.state.campaignChapter||p.state.campaignLances?.includes(id))&&Array.from({length:4},(_,i)=>classWeapon(u,i)).some(w=>w.family==='spear');}
export function equipDragonlance(p,u,id){if(p.started||!p.army.includes(u)||id!==null&&(!p.state.extensions?.dragonlance||!legalDragonlance(p,u,id)))return false;u.dragonlance=id;return true;}
