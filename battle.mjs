import {isBonded,bondBonus} from './bonds.mjs';
import {status as tacticalStatus,chooseTechnique,useTechnique,tickTactics,equippedTechniques} from './tactics.mjs';
import {chooseBreath,scheduleBreath,resolveBreath,applyDragonFear,frightened,fearRules,lanceMultiplier} from './dragons.mjs';
import {deathThroe,tickDraconianHazards} from './draconians.mjs';
import {syncSharedHealth} from './encounters.mjs';
import {runEvents,tickEnvironmentalHazards} from './events.mjs';
import {collectDrop,awardReward} from './rewards.mjs';
import {defaultTerrain,terrainAt,movementCost,width,height,flightEnabled,traversalCost,landingLegal} from './terrain.mjs';
import {active,objectiveOutcome,spawnReinforcements,tickProtectedAssets,gateHolders} from './objectives.mjs';
import {settings} from './difficulty.mjs';
import {personal,personalStats,personalCap} from './personal.mjs';
import {equipped,aspectStats,resistance,aspectDamage} from './aspects.mjs';
import {awardXP,recordWound,grantXP} from './progression.mjs';
import {referenceWeapon} from './weapons.mjs';
import {profiles} from './class-profiles.mjs';
import {accuracy,dodge,doubles,criticalDamage,distance,clamp,attackStats,masteryDamage,armorAdvantage,classWeapon,applyClass,footprint,anchorDistance,footprintSize} from './engine.mjs';
// Sandbox numbers are provisional; replace with audited tables without changing UI.
export const W=10,H=8;
export const terrain=defaultTerrain;
export const paths=['Power','Finesse','Focus','Balance'];
export const weapons=[{power:9,hit:0,crit:0,weight:5},{power:5,hit:0,crit:18,weight:3},{power:5,hit:8,crit:0,weight:3},{power:6,hit:3,crit:4,weight:1}];
export function createBattle(){
 const unit=(id,name,team,x,y,type,armor,magical,range,stats)=>({id,name,team,x,y,type,armor,magical,range,level:1,hp:stats[0],maxHP:stats[0],str:stats[1],mag:stats[1],dex:stats[2],spd:stats[3],def:stats[4],for:stats[5],mov:4,minRange:range,lck:10,mas:10,path:3,done:false});
 const state={turn:1,phase:'player',mapRate:0,units:[unit('f','Fighter','ally',1,3,'slashing','plate',false,1,[32,12,9,10,9,3]),unit('r','Ranger','ally',1,4,'projectile','leather',false,2,[25,10,13,12,4,5]),unit('w','Wizard','ally',0,3,'fire','robes',true,2,[23,13,10,10,3,8]),unit('c','Cleric','ally',0,5,'radiant','mail',true,1,[27,9,9,9,6,9]),unit('b','Bard','ally',2,5,'piercing','mail',false,1,[28,10,11,13,6,6]),unit('q','Rogue','ally',1,6,'piercing','leather',false,1,[24,10,13,15,4,4]),unit('e1','Guard','enemy',7,3,'cleaving','plate',false,1,[30,11,9,9,8,3]),unit('e2','Archer','enemy',8,2,'projectile','leather',false,2,[23,9,11,11,4,4]),unit('e3','Mage','enemy',8,6,'force','robes',true,2,[22,11,10,9,3,7]),unit('e4','Raider','enemy',7,6,'slashing','mail',false,1,[28,10,10,10,6,4])],log:['Training encounter started.']};
 for(const u of state.units){if(u.team==='enemy'){u.aiMode='advance';u.aiHome={x:u.x,y:u.y};}const key=u.team==='ally'?u.name.toLowerCase():({e2:'ranger',e3:'wizard'}[u.id]);if(profiles[key])Object.assign(u,profiles[key]);}return state;
}
export const at=(s,x,y)=>s.units.find(u=>active(u)&&footprint(u).some(t=>t.x===x&&t.y===y));
export const movement=(u,s)=>u.bound||tacticalStatus(s,u,'web')?0:Math.max(0,u.mov-(tacticalStatus(s,u,'slow')?2:0))+Number(personal(u,'samara'))+(u.haste||0)+(has(u,'zealous-rush')&&(s?.units??[]).some(v=>v.team===u.team&&active(v)&&v.hp/v.maxHP<.2&&isBonded(u,v))?3:0);
export const weaponFor=(u,path=u.path)=>(u.disarmed||u.petrifiedWeapon)?{power:0,hit:0,crit:0,weight:0}:referenceWeapon(u,path)||weapons[path];
// Waygates are paired endpoints. Movement ends at the partner, without chaining.
export function waygateAt(s,x,y){return (s.waygates??[]).find(g=>g.ends?.length===2&&g.ends.some(t=>t.x===x&&t.y===y));}
export function movementDestination(s,u,x,y){
 if(x===u.x&&y===u.y)return {x,y,moved:0};
 if(!landingLegal(s,u,x,y))return null;
 const g=waygateAt(s,x,y);
 if(!g)return {x,y,moved:anchorDistance(u,{x,y})};
 const t=g.ends.find(t=>t.x!==x||t.y!==y);
 if(!t||!landingLegal(s,u,t.x,t.y))return null;
 return {...t,moved:anchorDistance(u,{x,y}),gate:g.id};
}
export function reachable(s,u){
 const costs=new Map([[u.x+','+u.y,0]]),q=[[u.x,u.y,0]];
 while(q.length){const [x,y,c]=q.shift();if(c!==costs.get(x+','+y))continue;
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const a=x+dx,b=y+dy,k=a+','+b,cells=footprint(u,a,b),cost=Math.max(...cells.map(t=>traversalCost(s,u,t.x,t.y))),n=c+cost;
 if(!Number.isFinite(cost)||n>movement(u,s)||n>=(costs.get(k)??Infinity))continue;
 if(!flightEnabled(s,u)&&cells.some(t=>{const o=at(s,t.x,t.y);return o&&o.id!==u.id&&o.team!==u.team&&!has(u,'ethereal');}))continue;
 costs.set(k,n);q.push([a,b,n]);
 }}
 return new Set([...costs.keys()].filter(k=>{const [x,y]=k.split(',').map(Number);return movementDestination(s,u,x,y)!==null;}));
}
export const canAttack=(a,b,path=a.path)=>{const w=classWeapon(a,path);return !a.structure&&!a.passiveSegment&&active(a)&&active(b)&&((a.team==='ally'&&b.team==='enemy')||(a.team==='enemy'&&(b.team==='ally'||b.protectedNpc)))&&distance(a,b)>=w.minRange&&distance(a,b)<=w.range;};
export const has=(u,id)=>u.skills?.includes(id)??false;
const neighbors=(s,u)=>(s?.units??[]).filter(v=>v.id!==u.id&&v.team===u.team&&active(v)&&distance(v,u)===1);
export function effectiveDefense(s,u){const n=neighbors(s,u);return (u.def+(has(u,'dexterous-style')?.2*u.dex:0)+.1*u.mag*(Number(has(u,'strength-of-storms'))+Number(has(u,'shroud-of-the-eye'))))*(has(u,'last-to-fall')?2-u.hp/u.maxHP:1)*(u.guideDef??1)*(1+.2*n.filter(v=>has(v,'bastion')).length)+n.filter(v=>has(v,'bulwark')).reduce((sum,v)=>sum+.2*v.def,0);}
// Compute power consistently for both sides before advanced-stat conversions.
function combatPower(a,b,w,s,speed,luckA){
 const n=neighbors(s,a),ad=has(a,'hulking')?.15*effectiveDefense(s,a):0;
 const isolated=has(a,'the-thrill')&&n.length===0,mage=b.magical||Array.isArray(b.classProfile?.type);
 let offense=a.magical?a.mag:a.str;
 if(a.magical&&has(a,'fireheart'))offense=a.str+5;
 if(a.magical&&has(a,'unwavering-heat'))offense+=.25*a.str;
 let power=offense+w.power+ad+(has(a,'inquisition')?.4*b.mag:0)+(has(a,'arcane-overload')?.2*a.mag:0);if(has(a,'focused')&&!a.tilesMoved)power*=1.25;power*=1+(a.superconductor||0);
 if(has(a,'might'))power+=2.5*speed;
 power*=1+(has(a,'chivalry')?.09*n.length:0)+(has(a,'bloodlust')?.75*(1-a.hp/a.maxHP):0)+.1*n.filter(v=>has(v,'towering')).length;
 if(has(a,'silencing-shot')&&mage)power*=1.5;
 power*=1+(isolated?.15:0)+(b.hp===b.maxHP?.35*(Number(has(a,'ambush'))+Number(has(a,'annihilation'))):0)+(.04*(a.kills||0)*(Number(has(a,'rampage'))+Number(has(a,'bonfire'))))+(has(a,'thumbs-down')?.3*(a.turnKills||0):0);
 if(equipped(a,'varden'))power+=.15*(w.power+w.hit+w.crit);if(equipped(a,'ylandra'))power*=1.2;if(equipped(a,'manos'))power*=1.5;if(equipped(a,'vigmar'))power*=1+.02*(a.kills||0);if(equipped(a,'faine'))power*=1+.05*(s?.units??[]).filter(u=>u.id!==a.id&&active(u)&&u.team===a.team&&isBonded(a,u)&&distance(a,u)<=2).length;if(equipped(a,'vosh'))power+=Math.min(8,.1*a.maxHP);if(equipped(a,'kyne'))power*=1+.01*Math.max(0,(s?.turn??1)-1);
 if(has(a,'reaper'))power*=1+.4*(1-b.hp/b.maxHP);power+=luckA;power*=1+.08*(s?.units??[]).filter(u=>u.id!==a.id&&active(u)&&u.team===a.team&&personal(u,'bianca')&&distance(u,a)<=2).length;
 if(has(a,'dancers-grace'))power*=1+Math.min(.30,.02*(a.dodges||0));
 return power*(frightened(s,a)?fearRules.power:1)*(tacticalStatus(s,a,'inspire')?1.1:1);
}
function accuracyStat(u,w,s,ad){let acc=(accuracy(u.dex*(has(u,'deadeye')?1.25:1),w.hit,u.level)+ad)*(u.righteousCause&&s?.phase==='enemy'?2:1);if(equipped(u,'vosh'))acc+=Math.min(8,.1*u.maxHP);if(equipped(u,'kyne'))acc*=1+.01*Math.max(0,(s?.turn??1)-1);if(equipped(u,'ziegrich'))acc+=.5*u.mas;if(has(u,'sharpened-will'))acc+=.5*u.mas;return acc;}
function dodgeStat(u,w,s,speed,ad,luck){const isolated=has(u,'the-thrill')&&!neighbors(s,u).length;const aura=(s?.units??[]).filter(v=>v.id!==u.id&&v.team===u.team&&active(v)&&distance(v,u)<=2&&has(v,'mirror-images')).length;let avoid=(dodge(equipped(u,'ayn')&&u.hp/u.maxHP<.3?speed/2:speed,u.dex,u.level)+ad+.15*(Number(has(u,'lights-river'))+Number(has(u,'hand-of-god')))*((u.magical?u.mag:u.str)+w.power))*(isolated?1.15:1)*(1+.1*aura);avoid+=luck+(u.personalDodgeTurn===(s?.turn??1)?30:0);if(equipped(u,'jahno'))avoid*=.4;if(equipped(u,'altum'))avoid+=.3*u.str;if(equipped(u,'vosh'))avoid+=Math.min(8,.1*u.maxHP);if(equipped(u,'kyne'))avoid*=1+.01*Math.max(0,(s?.turn??1)-1);return avoid+(tacticalStatus(s,u,'smoke')?20:0)+bondBonus(s,u).dodge;}
export function crystalPower(s,u){
 const link=u.crystalLink;if(!link)return 1;
 return 1+(link.bonus??0)*(s?.units??[]).filter(v=>link.ids.includes(v.id)&&active(v)).length;
}
export function healLinked(s,u,amount){if(!active(u))return 0;const healed=Math.min(u.maxHP-u.hp,Math.max(0,Math.round(amount)));u.hp+=healed;syncSharedHealth(s,u);return healed;}
export function forecast(a,b,path=a.path,s=null,cosmic=false){a=aspectStats(personalStats(applyClass(a,path)));b=aspectStats(personalStats(applyClass(b,b.path)));
 const w=weaponFor(a,path),v=weaponFor(b);let speed=(a.spd-w.weight*(has(a,'weightless')?.5:1))*(equipped(a,'ayn')&&a.hp/a.maxHP<.3?2:1);let other=(b.spd-v.weight*(has(b,'weightless')?.5:1))*(equipped(b,'ayn')&&b.hp/b.maxHP<.3?2:1);
 const luckA=equipped(a,'ancara')?a.lck/3:0,luckB=equipped(b,'ancara')?b.lck/3:0;if(equipped(a,'ancara'))a.lck=0;if(equipped(b,'ancara'))b.lck=0;speed+=luckA;other+=luckB;
 const n=neighbors(s,a),ad=has(a,'hulking')?.15*effectiveDefense(s,a):0,bd=has(b,'hulking')?.15*effectiveDefense(s,b):0;
 const adjacent=(s?.units??[]).filter(u=>u.id!==a.id&&active(u)&&distance(u,a)===1).length;
 const isolated=has(a,'the-thrill')&&n.length===0, defenderIsolated=has(b,'the-thrill')&&neighbors(s,b).length===0;
 const mage=b.magical||Array.isArray(b.classProfile?.type);
 let {offense,defense}=attackStats(a,b,a.magical);
 if(a.magical&&has(a,'fireheart'))offense=a.str+5;
 if(a.magical&&has(a,'unwavering-heat'))offense+=.25*a.str;
 if(!a.magical){defense=effectiveDefense(s,b)*(tacticalStatus(s,b,'shield')?1.2:1);if(has(a,'savage'))defense*=.5;}
 if(a.magical)defense*=(b.guideFor??1)*(1+.15*neighbors(s,b).filter(u=>personal(u,'vesta')).length);
 if(has(a,'hit-and-run')&&adjacent===1)defense*=.5;
 if(a.magical&&equipped(b,'almadessa')&&!neighbors(s,b).length)defense+=10;
 if(has(a,'dreamwalker'))defense*=.8;if(personal(a,'wren'))defense*=1-clamp(a.mas*.005,0,.75);
 if(cosmic&&has(a,'cosmic-tides'))defense*=.75;
 let power=combatPower(a,b,w,s,speed,luckA);
 if(equipped(a,'linhera'))[power,speed]=[speed,power];
 if(equipped(b,'linhera'))other=combatPower(b,a,v,s,other,luckB);
 const aura=(u,id)=>(s?.units??[]).filter(v=>v.id!==u.id&&v.team===u.team&&active(v)&&distance(v,u)<=2&&has(v,id)).length;
 const adv=armorAdvantage(a.type,b.armor);let avoid=equipped(b,'kitara')?accuracyStat(b,v,s,bd):dodgeStat(b,v,s,other,bd,luckB);
 let crit=.7*a.lck+w.crit+ad+6*(a.furor||0)+(has(a,'burning-heart')?100*(1-a.hp/a.maxHP):0)+(has(a,'specialist')?7.5*n.length:0)+(has(a,'outcast')&&adjacent<=1?30:0)+(has(a,'deft')?2.5*(a.tilesMoved||0):0)+(has(a,'precision')?.2*(dodge(speed,a.dex,a.level)+ad):0);
 crit+=(personal(a,'benji')?.33*(s?.units??[]).filter(u=>active(u)&&u.level<a.level).length:0)+(a.personalCrits||0)+8*(s?.units??[]).filter(u=>u.id!==a.id&&active(u)&&u.team===a.team&&personal(u,'faust')&&distance(u,a)<=2).length;
 const guaranteed=has(a,'cruel-efficiency')&&b.hp/b.maxHP<.4;
 let acc=equipped(a,'kitara')?dodgeStat(a,w,s,speed,ad,luckA):accuracyStat(a,w,s,ad);
 if(equipped(a,'malice'))crit*=1.3;if(equipped(a,'theron'))crit+=a.aspectCrits||0;if(equipped(a,'vosh'))crit+=Math.min(8,.1*a.maxHP);if(equipped(a,'kyne'))crit*=1+.01*Math.max(0,(s?.turn??1)-1);if(equipped(a,'darmena'))power=crit=(power+crit)/2;
 let damage=masteryDamage(power,defense,a.mas*(1+.08*(s?.units??[]).filter(u=>u.id!==a.id&&active(u)&&u.team===a.team&&personal(u,'corvan')&&distance(u,a)<=2).length)+(has(a,'ancient-wisdom')?.2*power:0),adv)+(has(a,'magebane')&&mage?Math.round(b.mag*.5):0);
 if(has(a,'measured-strike'))damage+=Math.round(Math.max(0,a.spd)/200*defense);
 if(a.magical&&(s?.units??[]).some(u=>active(u)&&u.team===b.team&&equipped(u,'huss')&&distance(u,a)<=2))damage*=.85;damage=Math.round(damage*resistance(b,a.type)*(b.aspectMarkedUntil>=(s?.turn??1)?1.1:1));if(personal(a,'fenton'))damage+=Math.round(.2*a.level);if(personal(a,'alexa'))damage+=Math.max(0,a.tilesMoved||0);damage=Math.round(damage*lanceMultiplier(s,a,b,path));damage=Math.round(damage*crystalPower(s,a));const rawDamage=damage;if(has(b,'indomitable'))damage=indomitableDamage(damage,b.maxHP);damage=personalCap(b,damage);
 return {damage,rawDamage,guaranteed,procSkills:(a.skills||[]).filter(id=>bardProcIds.includes(id)),hit:guaranteed||has(a,'bladestorm')&&a.hp/a.maxHP<.4?100:equipped(a,'manos')?50:clamp(acc*(1+.1*aura(a,'maestro'))*(isolated?1.15:1)*(has(a,'preparation')&&!a.tilesMoved?1.35:1)-avoid+(s?.mapRate??0)+(personal(a,'sloane')&&distance(a,b)===1?15:0)+(personal(a,'caius')&&a.tilesMoved?20:0)+(equipped(a,'orion')?15:0)-(frightened(s,a)?fearRules.hit:0)+(tacticalStatus(s,a,'bless')?10:0)+bondBonus(s,a).hit,0,100),critMultiplier:2*(personal(a,'garrick')?1.15:1)*(personal(a,'brooke')&&b.hp===b.maxHP?1.3:1)+.5*Number(has(a,'ruthless'))+.5*Number(has(a,'brutality'))+(has(a,'creed')?.2*(s?.units??[]).filter(u=>active(u)&&u.team===a.team&&abilityKey(u)==='rogue').length:0),followMultiplier:1+.25*Number(has(a,'relentless'))+.25*Number(equipped(a,'pelagiel')),crit:guaranteed||a.noCritical?0:clamp(crit*(isolated?1.15:1)+(a.relish?50:0),0,100),count:!has(a,'might')&&doubles(speed,other)?2:1,adv,extraChance:has(a,'mayhem')?clamp(100*(1-b.hp/b.maxHP),0,100):0};}
export function extensionDamage(s,u,amount,type,source){
 if(!active(u))return;
 u.hp=Math.max(0,u.hp-amount);for(const linked of syncSharedHealth(s,u))if(source?.team==='ally')collectDrop(s,source,linked);s.log.push(u.name+' takes '+amount+' hazard damage.');
 if(!u.hp){recordWound(s,u,type);if(source?.team==='ally')collectDrop(s,source,u);deathThroe(s,u,source,(v,n,t,k)=>extensionDamage(s,v,n,t,k),{magical:true});}
}
export function resolve(s,a,b,path=a.path,rng=Math.random,record=null){if(!s.units.includes(a)||!s.units.includes(b)||!Number.isInteger(path)||path<0||path>3||!canAttack(a,b,path)||a.done||a.team!==(s.phase==='player'?'ally':'enemy')||outcome(s))return false;const trappedAtStart=a.petrifiedWeapon;Object.assign(a,applyClass(a,path));const exchange=record?{units:[a,b].map(u=>({id:u.id,name:u.name,className:u.className||u.name,team:u.team,hp:u.hp,maxHP:u.maxHP})),events:[]}:null;const f=forecast(a,b,path,s),g=canAttack(b,a)?forecast(b,a,b.path,s):null;function strike(x,y,z,follow=false){let chain=0;do{if(!x.hp||!y.hp)return false;z=forecast(x,y,x.path,s);const before=[x.hp,y.hp],effects=[];const proc=bardProcRolls(x,rng);if(proc.eye)effects.push('Eye of the Storm');if(proc.damageMultiplier>1)effects.push('Damage amplification');if(chain)effects.push('Swiftwind');if(!z.guaranteed&&!(has(x,'bladestorm')&&x.hp/x.maxHP<.4)&&!proc.eye&&((personal(y,'ford')&&rng()<.08)||!hitRoll(z.hit,rng))){if(has(y,'dancers-grace'))y.dodges=Math.min(15,(y.dodges||0)+1);if(equipped(y,'shamac'))y.hp=Math.min(y.maxHP,y.hp+5);s.log.push(x.name+' missed.');exchange?.events.push({actor:x.id,target:y.id,kind:'miss',damage:0,before,after:[x.hp,y.hp],effects});}else{const normalCrit=!x.noCritical&&!z.guaranteed&&rng()*100<clamp(z.crit+(proc.eye?25:0),0,100);const soulCrit=!x.noCritical&&personal(x,'elias')&&!z.guaranteed&&rng()<.1;const crit=normalCrit||soulCrit;const current=proc.cosmic?forecast(x,y,x.path,s,true):z;let multiplier=crit?z.critMultiplier:1;if(crit&&has(x,'ride-the-lightning')&&rng()<.5)multiplier*=1.6;if(crit&&has(x,'catalyst')&&y.hp===y.maxHP)multiplier*=1.6;let n=Math.round(current.rawDamage*multiplier*(follow?z.followMultiplier:1)*proc.damageMultiplier*(personal(x,'sophia')&&rng()<.2?1.2:1)*aspectDamage(x,rng)*(x===b&&equipped(x,'kaithir')?1.25:1));if(crit&&equipped(x,'theron'))x.aspectCrits=(x.aspectCrits||0)+1;if(equipped(x,'sarathel')||personal(x,'sara'))y.aspectMarkedUntil=s.turn;if(proc.cosmic){effects.push('Cosmic Tides');x.hp=Math.min(x.maxHP,x.hp+Math.round(.2*x.maxHP));}if(crit&&has(x,'dazzling-display')&&rng()*100<clamp(x.spd,0,100))n=Math.round(n*1.5);if(has(x,'sorcerers-sting')&&rng()<.35)n+=Math.round(.15*x.hp);if(has(x,'dragon-soul')&&rng()<.35)n+=Math.round(.2*x.hp);if(has(y,'indomitable'))n=indomitableDamage(n,y.maxHP);if(has(x,'fatal')&&rng()<.05)n=Math.max(n,y.hp);n=personalCap(y,n);const dealt=Math.min(y.hp,n);y.hp=Math.max(0,y.hp-n);for(const linked of syncSharedHealth(s,y))collectDrop(s,x,linked);if(dealt>0&&x.magical&&has(y,'warded-armor'))for(const ally of neighbors(s,y))grantWard(s,ally,s.phase==='enemy'?2:1);const steal=.2*(Number(has(x,'sorcerers-siphon'))+Number(has(x,'consumption'))+Number(has(x,'dream-eater')));if(steal)x.hp=Math.min(x.maxHP,x.hp+Math.round(steal*dealt));if(crit&&has(x,'flourish'))x.hp=Math.min(x.maxHP,x.hp+Math.round(.2*x.maxHP));if(crit&&personal(x,'iris'))x.hp=Math.min(x.maxHP,x.hp+Math.round(.1*x.maxHP));if(!y.hp){collectDrop(s,x,y);if(personal(x,'irving'))for(const ally of s.units.filter(u=>u.id!==x.id&&u.team===x.team&&active(u)&&distance(u,x)<=2))grantXP(s,ally,5,rng);if(personal(x,'aurima'))x.personalCrits=(x.personalCrits||0)+3;if(personal(x,'maeve'))x.personalDodgeTurn=s.turn;if(equipped(x,'soleric'))for(const ally of neighbors(s,x))ally.hp=Math.min(ally.maxHP,ally.hp+Math.round(.1*ally.maxHP));recordWound(s,y,x.type);deathThroe(s,y,x,(v,n,t,k)=>extensionDamage(s,v,n,t,k),classWeapon(x,x.path));x.kills=(x.kills||0)+1;x.turnKills=(x.turnKills||0)+1;if(has(x,'relish-in-death')&&x.kills%2===0){x.relish=true;x.relishUntil=s.turn+1;}if(has(x,'pillage')&&rng()<.03){if(x.team==='ally')awardReward(s,{kind:'item',id:'boost-'+Math.min(8,Math.floor(rng()*9))},'Pillage');}}syncSharedHealth(s,x);syncSharedHealth(s,y);if(steal&&x.hp>before[0])effects.push('Life steal');if(has(x,'flourish')&&crit)effects.push('Flourish');exchange?.events.push({actor:x.id,target:y.id,kind:crit?'critical':'hit',damage:dealt,before,after:[x.hp,y.hp],effects});s.log.push(x.name+' → '+y.name+': '+n+(crit?' critical':'')+' damage.');}chain++;}while(x.hp&&y.hp&&has(x,'swiftwind')&&chain<64&&rng()<.15); return true; }strike(a,b,f);const countered=g&&strike(b,a,g);if(f.count===2)strike(a,b,f,true);if(countered&&g?.count===2)strike(b,a,g,true);if(a.hp&&b.hp){const next=forecast(a,b,a.path,s);if(next.extraChance&&rng()*100<next.extraChance)strike(a,b,next);}if(countered&&a.hp&&b.hp){const next=forecast(b,a,b.path,s);if(next.extraChance&&rng()*100<next.extraChance)strike(b,a,next);}if(has(a,'divine-purpose'))a.divinePurpose=(a.divinePurpose||0)+1;a.furor=0;if(countered){if(has(b,'divine-purpose')&&b.hp)b.divinePurpose=(b.divinePurpose||0)+1;b.furor=0;}for(const actor of [a,...(countered?[b]:[])])if(active(actor)&&has(actor,'superconductor'))for(const u of neighbors(s,actor)){u.superconductor=.15;u.superconductorUntil=s.turn;}if(!b.structure)awardXP(s,a,b,b.hp?'combat':'kill',rng);if(countered)awardXP(s,b,a,a.hp?'combat':'kill',rng);a.done=true;if(a.petrifiedWeapon&&a.petrifiedWeapon===trappedAtStart)delete a.petrifiedWeapon;runEvents(s);if(exchange)record(exchange);return true;}
export function outcome(s){return objectiveOutcome(s);}
// AI reconstruction from player observations; fixed weapon styles, local aggro, vulnerable targets.
// Sources: Steam discussions 3058490685016514083, GameFAQs guide 81179.
export function enemyTiles(s,e){
 const tiles=new Set([...reachable(s,e)].map(k=>{const [x,y]=k.split(',').map(Number),d=movementDestination(s,e,x,y);return d.x+','+d.y;}));
 if(e.aiMode==='stationary')return new Set([e.x+','+e.y]);
 if(e.aiMode==='guard'){const home=e.aiHome??e;return new Set([...tiles].filter(k=>{const [x,y]=k.split(',').map(Number);return distance(home,{x,y})<=(e.guardRadius??1)}));}
 return tiles;
}
function enemyMoveDistance(s,e,x,y){
 const entries=[...reachable(s,e)].map(k=>{const [a,b]=k.split(',').map(Number);return movementDestination(s,e,a,b);}).filter(d=>d.x===x&&d.y===y);
 return entries.length?Math.min(...entries.map(d=>d.moved)):anchorDistance(e,{x,y});
}
export function enemyChoices(s,e){
 const allies=s.units.filter(u=>(u.team==='ally'||u.protectedNpc)&&active(u)),choices=[];
 for(const k of enemyTiles(s,e)){const [x,y]=k.split(',').map(Number),p={...e,x,y,tilesMoved:enemyMoveDistance(s,e,x,y)};const w=classWeapon(p,e.path);
 for(const a of allies){const d=distance(p,a),gap=Math.max(0,w.minRange-d,d-w.range);
 if(!gap){const f=forecast(p,a,e.path,s);choices.push({x,y,target:a,gap,priority:targetPriority(a),damage:f.damage*f.count,moved:p.tilesMoved});}
 else choices.push({x,y,target:null,gap,priority:0,damage:0,moved:p.tilesMoved});}}
 return choices.sort((a,b)=>Number(!!b.target)-Number(!!a.target)||a.gap-b.gap||a.priority-b.priority||b.damage-a.damage||a.moved-b.moved);
}
export function activateEnemies(s){
 const enemies=s.units.filter(u=>u.team==='enemy'&&active(u));
 for(const e of enemies){if(e.structure)continue;if(!e.aiMode||e.aiMode==='advance'||e.aiMode==='escape')e.alerted=true;else if(enemyChoices(s,e).some(c=>c.target))e.alerted=true;}
 const groups=new Set(enemies.filter(e=>e.alerted&&e.aiGroup).map(e=>e.aiGroup));
 for(const e of enemies)if(e.aiGroup&&groups.has(e.aiGroup))e.alerted=true;
}
export function enemyPhase(s,rng=Math.random,record=null){const gateStart=s.objective?.kind==='hold-gates'?gateHolders(s):null;if(gateStart)s.gatePhasePassed=false;s.phase='enemy';tickTactics(s,(v,n,t,k)=>extensionDamage(s,v,n,t,k));applyDragonFear(s,rng);tickDraconianHazards(s,(v,n,t,k)=>extensionDamage(s,v,n,t,k));activateEnemies(s);for(const e of s.units.filter(u=>u.team==='enemy'&&active(u))){if(outcome(s))break;if(!e.hp||e.structure||e.passiveSegment)continue;e.done=false;if(e.supportHeal){const targets=s.units.filter(v=>v.team===e.team&&v.sharedHealth===e.supportHeal.group&&active(v)&&v.hp<v.maxHP&&distance(e,v)<=e.supportHeal.range);if(targets.length){const n=healLinked(s,targets[0],e.supportHeal.amount);s.log.push(e.name+' restores '+n+' shared HP.');e.done=true;continue;}}if(e.bossActions){if(e.pendingBreath?.due<=s.turn){for(const v of s.units.filter(v=>v.team==='ally'&&active(v)&&footprint(v).some(t=>e.pendingBreath?.tiles.some(p=>p.x===t.x&&p.y===t.y))))extensionDamage(s,v,Math.max(1,Math.round(v.maxHP*(e.pendingBreath.fraction??.2))),'fire',e);delete e.pendingBreath;}for(let i=0;i<e.bossActions&&active(e)&&!outcome(s);i++){e.done=false;const choice=enemyChoices(s,e).find(c=>c.target);if(!choice)break;resolve(s,e,choice.target,e.path,rng,record);}e.done=true;if(active(e)&&!outcome(s)&&!e.pendingBreath&&e.bossBreathPatterns?.length){const tiles=e.bossBreathPatterns[s.turn%e.bossBreathPatterns.length];e.pendingBreath={tiles,due:s.turn+1,type:'fire',fraction:e.bossBreathFraction??.2,name:'Manifestation Breath'};}continue;}if(s.extensions?.dragonBreath&&e.pendingBreath){if(resolveBreath(s,e,(v,n,t,k)=>extensionDamage(s,v,n,t,k)))continue;e.done=true;continue;}if(s.extensions?.dragonBreath){const aim=chooseBreath(s,e);if(aim&&scheduleBreath(s,e,aim))continue;}if(!e.alerted){e.done=true;continue;}if(e.aiMode==='escape'){const exits=e.escapeTiles??[];const choices=[...enemyTiles(s,e)].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y,gap:Math.min(...exits.map(t=>distance(t,{x,y}))),moved:enemyMoveDistance(s,e,x,y)};}).sort((a,b)=>a.gap-b.gap||a.moved-b.moved);if(choices.length){const c=choices[0];e.tilesMoved=c.moved;e.x=c.x;e.y=c.y;if(c.gap===0){e.escaped=true;s.log.push(e.name+' escaped.');}}e.done=true;runEvents(s);continue;}const c=enemyChoices(s,e)[0];let tactic=null;if(s.extensions?.tactics&&equippedTechniques(e).length){for(const key of enemyTiles(s,e)){const [x,y]=key.split(',').map(Number),probe={...e,x,y},board={...s,units:s.units.map(v=>v===e?probe:v)};const aim=chooseTechnique(board,probe);if(!aim)continue;const score=aim.score-enemyMoveDistance(s,e,x,y)*.2;if(!tactic||score>tactic.score)tactic={...aim,x,y,score};}}
 if(tactic&&(!c?.target||tactic.score>=Math.max(12,c.damage*.75))){const old={x:e.x,y:e.y,tilesMoved:e.tilesMoved};e.tilesMoved=enemyMoveDistance(s,e,tactic.x,tactic.y);e.x=tactic.x;e.y=tactic.y;if(useTechnique(s,e,tactic.id,tactic.t,tactic.dest)){runEvents(s);continue;}Object.assign(e,old);}if(c){e.tilesMoved=c.moved;e.x=c.x;e.y=c.y;if(c.target)resolve(s,e,c.target,e.path,rng,record);}e.done=true;}for(const u of s.units){if(u.team==='enemy'){u.bound=false;u.disarmed=false;u.haste=0;u.guideDef=1;u.guideFor=1;}else{u.done=false;u.tilesMoved=0;u.haste=0;u.guideDef=1;u.guideFor=1;u.bound=false;u.disarmed=false;}}s.completedTurns=(s.completedTurns??0)+1;tickProtectedAssets(s);tickEnvironmentalHazards(s);s.turn++;runEvents(s);if(!outcome(s))spawnReinforcements(s,(x,y)=>Number.isFinite(movementCost(s,x,y)),u=>{const rate=settings(s).enemy/100;if(u.team==='enemy'&&!u.difficultyScaled){for(const k of ['maxHP','str','mag','def','for','dex','mas','spd','lck'])u[k]=Math.max(k==='maxHP'?1:0,Math.round(u[k]*rate));u.hp=u.maxHP;u.difficultyScaled=true;}});for(const u of s.units){u.righteousCause=false;tickHealing(u,s);u.turnKills=0;if(u.superconductorUntil<s.turn)u.superconductor=0;if(u.relishUntil<s.turn)u.relish=false;}s.phase='player';tickTactics(s,(v,n,t,k)=>extensionDamage(s,v,n,t,k));for(const u of s.units.filter(v=>v.team==='ally'&&v.pendingBreath))resolveBreath(s,u,(v,n,t,k)=>extensionDamage(s,v,n,t,k));applyDragonFear(s,rng);tickDraconianHazards(s,(v,n,t,k)=>extensionDamage(s,v,n,t,k));runEvents(s);if(gateStart){const end=gateHolders(s);s.gatePhasePassed=gateStart.length>0&&gateStart.every((id,i)=>id&&id===end[i]);}}

export const abilities={fighter:{name:'Shove',description:'Push an adjacent unit one tile away.'},ranger:{name:'Guide',description:'Grant an adjacent ally +1 movement this turn.'},rogue:{name:'Disarm',description:'Suppress an adjacent enemy’s weapon stats through its next phase.'},wizard:{name:'Dimension Step',description:'Move an adjacent ally to your opposite side.'},cleric:{name:'Cure Wounds',description:'Restore HP to an adjacent ally.'},bard:{name:'Enthralling Melody',description:'Prevent an adjacent enemy moving during its next phase.'}};
export const abilityKey=u=>u.tree||u.name.toLowerCase();
// Base formula: https://darkdeity.wiki.gg/wiki/Healing
// Apply the same personal/aspect stat transforms as combat. Rounding and stacking remain provisional.
export function healingAmount(u){const a=aspectStats(personalStats(u));return Math.max(0,Math.floor((a.mag+.2*a.for+.5*a.level)*(equipped(a,'ellis')?1.5:1)*(1+.1*(a.divinePurpose||0))*(has(a,'resonance')?1.25:1)));}
export function abilityPreview(s,a,b){
 if(!a||!b||!s.units.includes(a)||!s.units.includes(b)||a.team!==(s.phase==='player'?'ally':'enemy')||a.done||!active(a)||!active(b)||(distance(a,b)<1||distance(a,b)>1+(abilityKey(a)==='fighter'?Number(has(a,'shove'))+Number(has(a,'vigor')):abilityKey(a)==='rogue'?2*(Number(has(a,'nimble-fingers'))+Number(has(a,'sleight-of-hand'))):abilityKey(a)==='wizard'?Number(has(a,'beam-me-up'))+Number(has(a,'projection')):abilityKey(a)==='cleric'?Number(has(a,'righteous-horizon'))+Number(has(a,'light-of-shaliz')):abilityKey(a)==='bard'?2*Number(has(a,'fettering-winds')):0)))return null;
 const key=abilityKey(a),ally=a.team===b.team;
 if(!abilities[key])return null;
 if(key==='fighter'||key==='wizard'){
  if(key==='wizard'&&!ally)return null;
  if(key==='fighter'&&a.x!==b.x&&a.y!==b.y)return null;
  const x=key==='fighter'?b.x+Math.sign(b.x-a.x):2*a.x-b.x,y=key==='fighter'?b.y+Math.sign(b.y-a.y):2*a.y-b.y;
  if(footprintSize(a)>1||footprintSize(b)>1||!landingLegal(s,b,x,y))return null;
  return {key,x,y,text:'Move '+b.name+' to tile '+(x+1)+', '+(y+1)};
 }
 if(key==='ranger'&&ally)return {key,text:'+1 movement'+(has(a,'stand-together')?', +40% DEF':'')+(has(a,'foresters-blessing')?', +40% FOR':'')};
 if(key==='rogue'&&!ally)return {key,text:'Weapon stats suppressed'};
 if(key==='bard'&&!ally)return {key,text:'Movement reduced to zero'};
 if(key==='cleric'&&ally&&b.hp<b.maxHP){const total=healingAmount(a);const installments=has(a,'resonance')?[Math.ceil(total/3),Math.ceil((total-Math.ceil(total/3))/2),Math.floor((total-Math.ceil(total/3))/2)]:[total];const heal=Math.min(b.maxHP-b.hp,Math.round(installments[0]*wardMultiplier(s,b)));return {key,heal,installments,text:'Restore '+heal+' HP'+(installments.length>1?' now; '+(total-installments[0])+' over next two turns':'')};}
 return null;
}
export function useAbility(s,a,b,rng=Math.random){
 const p=abilityPreview(s,a,b);if(!p)return false;
 switch(p.key){case 'fighter':case 'wizard':b.x=p.x;b.y=p.y;break;case 'ranger':b.haste=1;if(has(a,'stand-together'))b.guideDef=(b.guideDef??1)*1.4;if(has(a,'foresters-blessing'))b.guideFor=(b.guideFor??1)*1.4;break;case 'rogue':b.disarmed=true;break;case 'bard':b.bound=true;break;case 'cleric':b.hp+=p.heal;syncSharedHealth(s,b);if(has(a,'saviors-grace'))grantWard(s,b,3);if(personal(a,'maren'))a.hp=Math.min(a.maxHP,a.hp+Math.round(.4*p.heal));if(p.installments.length>1){b.healingQueue??=[];b.healingQueue.push({due:s.turn+1,amount:p.installments[1]},{due:s.turn+2,amount:p.installments[2]});}if(has(a,'righteous-cause'))a.righteousCause=true;if(has(a,'unholy-furor'))a.furor=Math.min(4,(a.furor||0)+1);a.divinePurpose=0;break;}
 awardXP(s,a,b,'utility',rng);a.done=true;runEvents(s);s.log.push(a.name+' used '+abilities[p.key].name+' on '+b.name+' — '+p.text+'.');return true;
}

export function indomitableDamage(damage,maxHP){const threshold=.2*maxHP;return Math.round(Math.min(damage,threshold)+.5*Math.max(0,damage-threshold));}
export function tickHealing(u,s){if(!active(u)){u.healingQueue=[];return;}for(const item of u.healingQueue??[])if(item.due<=s.turn){const amount=Math.min(u.maxHP-u.hp,Math.round(item.amount*wardMultiplier(s,u)));u.hp+=amount;syncSharedHealth(s,u);if(amount)s.log.push(u.name+' recovered '+amount+' HP from Resonance.');}u.healingQueue=(u.healingQueue??[]).filter(item=>item.due>s.turn);}

export const bardProcIds=['storm-strike','swiftwind','heat-flash','eye-of-the-storm','squall-strike','tempest-strike','magnetic-flux','ride-the-lightning','catalyst','cosmic-tides'];
export function bardProcRolls(u,rng=Math.random){let damageMultiplier=1;for(const id of ['storm-strike','squall-strike','tempest-strike'])if(has(u,id)&&rng()<.5)damageMultiplier*=1.3;if(has(u,'heat-flash')&&rng()<.33)damageMultiplier*=1.6;if(has(u,'magnetic-flux')&&rng()<.33)damageMultiplier*=2;return {damageMultiplier,eye:has(u,'eye-of-the-storm')&&rng()<.35,cosmic:has(u,'cosmic-tides')&&rng()<.3};}

// Original hit checks succeed when either independent roll succeeds.
export function hitRoll(chance,rng=Math.random){const a=rng()*100,b=rng()*100;return a<chance||b<chance;}
export const actualHitChance=chance=>100*(1-(1-clamp(chance,0,100)/100)**2);

// Provisional relative AI preference, not an original numerical coefficient.
export function targetPriority(u){return (equipped(u,'hecleon')?-100000:equipped(u,'samaran')||personal(u,'rose')?100000:0)+u.hp;}

// Provisional ward strength and Aegis duration; Paladin duration documented.
export function grantWard(s,u,duration){u.wardUntil=Math.max(u.wardUntil||0,s.turn+duration-1);}
export function wardMultiplier(s,u){return (u.wardUntil||0)>=s.turn?1.25:1;}
