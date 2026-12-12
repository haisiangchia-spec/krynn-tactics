import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as r from './engine.mjs';
const rules=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url)));
assert.equal(rules.classes.length,54);
assert.equal(new Set(rules.classes.map(c=>c.id)).size,54);
for(const tree of Object.keys(rules.abilities)){
 const base={tree,tier:1,level:10};
 const options=r.promotionOptions(base,rules.classes);
 assert.equal(options.length,4);
 for(const c of options){
  const unit=r.promote(base,c.id,rules.classes);
  assert.equal(r.promotionOptions({...unit,level:30},rules.classes).length,4);
  assert.equal(r.promotionOptions({...unit,level:29},rules.classes).length,0);
 }
}
assert.equal(r.accuracy(10,0,10),165);
assert.equal(r.dodge(10,10,10),120);
assert.equal(r.doubles(15,10),true);
assert.equal(r.doubles(14,10),false);
assert.equal(r.criticalDamage(7),14);
assert.equal(r.inRange({x:0,y:0},{x:1,y:1},2,2),true);
assert.deepEqual(r.attackStats({str:9,mag:15},{def:7,for:3},true),{offense:15,defense:3});
console.log('Reference primitive and class registry tests passed');

const b=await import('./battle.mjs');
const s=b.createBattle(), f=s.units[0], e=s.units.find(u=>u.team==='enemy');
assert.equal(s.units.filter(u=>u.team==='ally').length,6);
assert(b.reachable(s,f).has('4,3'));
assert(!b.reachable(s,f).has('5,2'));
assert(!b.resolve(s,f,e,0,()=>0));
f.x=6;f.y=3;
assert(b.canAttack(f,e));
assert(b.resolve(s,f,e,0,()=>0));
assert(f.done);
assert(e.hp<e.maxHP);
assert(!b.resolve(s,f,e,0,()=>0));
b.enemyPhase(s,()=>.99);
assert.equal(s.turn,2);
assert.equal(s.phase,'player');
assert(!f.done);
console.log('Sandbox battle tests passed');

const mage=s.units.find(u=>u.id==='w'), cleric=s.units.find(u=>u.id==='c'), ranger=s.units.find(u=>u.id==='r');
assert.equal(mage.type,'force');assert.equal(cleric.magical,false);assert.equal(cleric.armor,'plate');assert.equal(ranger.mov,6);
const foe={...e,x:mage.x+1,y:mage.y,hp:30};
assert(b.canAttack(mage,foe));foe.x++;assert(b.canAttack(mage,foe));foe.x++;assert(!b.canAttack(mage,foe));
assert.equal(b.forecast({...mage,lck:20},foe,0).crit,14);
console.log('Base class fidelity tests passed');

for(const [id,targetTeam] of [['f','enemy'],['r','ally'],['q','enemy'],['w','ally'],['c','ally'],['b','enemy']]){
 const state=b.createBattle(),a=state.units.find(u=>u.id===id),v=state.units.find(u=>u.team===targetTeam&&u!==a);
 for(const u of state.units)if(u!==a&&u!==v)u.hp=0;
 Object.assign(a,{x:3,y:3});Object.assign(v,{x:4,y:3,hp:v.maxHP-10});
 const before=v.hp;
 assert(b.abilityPreview(state,a,v),id);
 assert(b.useAbility(state,a,v),id);
 assert(a.done);assert(!b.useAbility(state,a,v));
 if(id==='f')assert.equal(v.x,5);
 if(id==='w')assert.equal(v.x,2);
 if(id==='r')assert.equal(b.movement(v),v.mov+1);
 if(id==='q')assert.deepEqual(b.weaponFor(v),{power:0,hit:0,crit:0,weight:0});
 if(id==='c')assert(v.hp>before&&v.hp<=v.maxHP);
 if(id==='b'){assert.equal(b.movement(v),0);assert.equal(b.reachable(state,v).size,1);}
 b.enemyPhase(state,()=>.99);
 assert(!v.bound&&!v.disarmed&&!v.haste);
}
console.log('Six innate ability tests passed');

const weaponData=await import('./weapons.mjs');
const fresh=b.createBattle(), fighter=fresh.units[0];
assert.deepEqual(weaponData.referenceWeapon(fighter,0),{power:5,hit:1,crit:0,weight:4});
assert.equal(weaponData.tables.sword.flat().length,32);
assert.equal(weaponData.tables.axe.flat().length,32);
const tokens=[2,1,0,0];
assert(weaponData.upgradeWeapon(fighter,0,tokens));
assert.equal(b.weaponFor(fighter,0).power,6);
assert(weaponData.upgradeWeapon(fighter,0,tokens));
assert.equal(b.weaponFor(fighter,0).power,8);
assert.equal(tokens[0],0);
assert(weaponData.upgradeWeapon(fighter,0,tokens));
assert(!weaponData.upgradeWeapon(fighter,0,tokens));
assert.deepEqual(weaponData.referenceWeapon(fresh.units.find(u=>u.id==='q'),0),{power:4,hit:0,crit:1,weight:3});
console.log('Weapon reference and upgrade tests passed');

assert.equal(r.masteryDamage(20,10,0,30),13);
assert.equal(r.masteryDamage(20,10,0,-10),9);
assert(r.masteryDamage(20,10,30,30)>r.masteryDamage(20,10,0,30));
assert.equal(r.masteryDamage(1,30,0,0),0);
assert.equal(Object.values(weaponData.tables).flat(2).filter(Boolean).length,320);
assert.deepEqual(weaponData.tables.lightning[2][4],[4,19,0,4]);
const phaseTest=b.createBattle();const a=phaseTest.units[0],enemy=phaseTest.units.find(u=>u.team==='enemy');a.x=6;a.y=3;phaseTest.phase='enemy';assert(!b.resolve(phaseTest,a,enemy,0,()=>0));phaseTest.phase='player';assert(!b.resolve(phaseTest,a,enemy,4,()=>0));
console.log('Mastery and phase legality tests passed');

const passiveState=b.createBattle(), pa=passiveState.units[0], pb=passiveState.units.find(u=>u.id==='e1');
pa.x=6;pa.y=3;pa.spd=30;
const baseline=b.forecast(pa,pb,0,passiveState);
assert.equal(b.forecast({...pa,skills:['might']},pb,0,passiveState).count,1);
assert(b.forecast({...pa,skills:['might']},pb,0,passiveState).damage>baseline.damage);
assert(b.forecast({...pa,skills:['savage']},pb,0,passiveState).damage>=baseline.damage);
assert(b.forecast({...pa,skills:['deft'],tilesMoved:4},pb,0,passiveState).crit>baseline.crit);
assert.equal(b.forecast({...pa,skills:['mayhem']},{...pb,hp:pb.maxHP/2},0,passiveState).extraChance,50);
const knight=r.promote({...pa,tree:'fighter',tier:1,level:10},'knight',rules.classes);
assert.equal(knight.maxHP,Math.round(pa.maxHP*1.35));
const dragon=r.promote({...knight,level:30},'dragon-knight',rules.classes);
assert(dragon.skills.includes('chivalry')&&dragon.skills.includes('fireheart'));
assert.equal(r.classWeapon(dragon,0).magical,true);
assert.equal(r.classWeapon(dragon,1).magical,false);
console.log('Warrior passive regression tests passed');

const rs=b.createBattle(),ra=rs.units.find(u=>u.id==='r'),rb=rs.units.find(u=>u.id==='e1');
ra.x=5;ra.y=3;rb.x=7;rb.y=3;
const baseR=b.forecast(ra,rb,1,rs);
assert.equal(b.forecast({...ra,skills:['ruthless','brutality']},rb,1,rs).critMultiplier,3);
assert.equal(b.forecast({...ra,skills:['relentless']},rb,1,rs).followMultiplier,1.25);
assert.equal(b.forecast({...ra,skills:['bladestorm'],hp:1},rb,1,rs).hit,100);
assert(b.forecast({...ra,skills:['dancers-grace'],dodges:15},rb,1,rs).damage>=baseR.damage);
const marksman={...ra,skills:['from-three']};assert.equal(r.classWeapon(marksman,1).range,3);
const guideState=b.createBattle(),guide=guideState.units.find(u=>u.id==='r'),recipient=guideState.units[0];
guide.skills=['stand-together','foresters-blessing'];guide.x=recipient.x;guide.y=recipient.y+1;
assert(b.useAbility(guideState,guide,recipient));assert.equal(recipient.guideDef,1.4);assert.equal(recipient.guideFor,1.4);
b.enemyPhase(guideState,()=>.99);assert.equal(recipient.guideDef,1);assert.equal(recipient.guideFor,1);
console.log('Ranger passive regression tests passed');

const rogueState=b.createBattle(), rogue=rogueState.units.find(u=>u.id==='q'), victim=rogueState.units.find(u=>u.id==='e1');
Object.assign(rogue,{x:6,y:3});Object.assign(victim,{x:7,y:3});
const normalRogue=b.forecast(rogue,victim,0,rogueState);
assert(b.forecast({...rogue,skills:['ambush','annihilation']},victim,0,rogueState).damage>=normalRogue.damage);
const execute=b.forecast({...rogue,skills:['cruel-efficiency']},{...victim,hp:1},0,rogueState);
assert.equal(execute.hit,100);assert.equal(execute.crit,0);
assert.equal(b.effectiveDefense(rogueState,{...rogue,skills:['dexterous-style']}),rogue.def+.2*rogue.dex);
rogue.skills=['nimble-fingers','sleight-of-hand'];rogue.x=2;rogue.y=3;
assert(b.abilityPreview(rogueState,rogue,victim));
assert(b.useAbility(rogueState,rogue,victim));assert(victim.disarmed);
console.log('Rogue passive regression tests passed');

const ms=b.createBattle(),ma=ms.units.find(u=>u.id==='w'),mb=ms.units.find(u=>u.id==='e1');
ma.x=6;ma.y=3;
const baseM=b.forecast(ma,mb,0,ms);
assert(b.forecast({...ma,skills:['focused'],tilesMoved:0},mb,0,ms).damage>=baseM.damage);
assert.equal(b.forecast({...ma,skills:['focused'],tilesMoved:1},mb,0,ms).damage,baseM.damage);
assert(b.forecast({...ma,skills:['arcane-overload','ancient-wisdom']},mb,0,ms).damage>=baseM.damage);
assert.equal(b.effectiveDefense(ms,{...ma,skills:['strength-of-storms','shroud-of-the-eye']}),ma.def+.2*ma.mag);
assert(b.forecast({...ma,skills:['burning-heart'],hp:1},mb,0,ms).crit>=baseM.crit);
const warp=b.createBattle(),caster=warp.units.find(u=>u.id==='w'),friend=warp.units[0];
for(const u of warp.units)if(u!==caster&&u!==friend)u.hp=0;
Object.assign(caster,{x:4,y:3,skills:['beam-me-up','projection']});Object.assign(friend,{x:1,y:3});
assert(b.useAbility(warp,caster,friend));assert.equal(friend.x,7);
console.log('Mage passive regression tests passed');

const cs=b.createBattle(),ca=cs.units.find(u=>u.id==='c'),cb=cs.units[0];
Object.assign(ca,{x:2,y:3,mag:20,for:10,level:10,skills:['righteous-horizon','light-of-shaliz','unholy-furor','divine-purpose']});
Object.assign(cb,{x:5,y:3,hp:1,maxHP:100,for:99});
assert.equal(b.abilityPreview(cs,ca,cb).heal,27);
ca.divinePurpose=2;
assert.equal(b.abilityPreview(cs,ca,cb).heal,32);
assert(b.useAbility(cs,ca,cb));assert.equal(ca.furor,1);assert.equal(ca.divinePurpose,0);
assert.equal(b.indomitableDamage(40,100),30);
const regen=b.createBattle(),healer=regen.units.find(u=>u.id==='c'),patient=regen.units[0];
Object.assign(healer,{x:2,y:3,mag:20,for:10,level:10,skills:['resonance']});
Object.assign(patient,{x:3,y:3,hp:1,maxHP:100});
assert(b.useAbility(regen,healer,patient));assert.equal(patient.hp,12);
regen.turn++;b.tickHealing(patient,regen);assert.equal(patient.hp,23);
regen.turn++;b.tickHealing(patient,regen);assert.equal(patient.hp,34);
assert.equal(patient.healingQueue.length,0);
const rush={...healer,skills:['zealous-rush'],bondedIds:[patient.id]};
patient.hp=1;assert.equal(b.movement(rush,regen),rush.mov+3);
console.log('Cleric passive regression tests passed');

const bardState=b.createBattle(), bard=bardState.units.find(u=>u.id==='b'), bardEnemy=bardState.units.find(u=>u.id==='e1');
const trio={...bard,skills:['storm-strike','squall-strike','tempest-strike']};
assert(Math.abs(b.bardProcRolls(trio,()=>0).damageMultiplier-1.3**3)<1e-9);
assert.equal(b.bardProcRolls(trio,()=>.99).damageMultiplier,1);
assert.equal(b.bardProcRolls({...bard,skills:['eye-of-the-storm']},()=>.34).eye,true);
assert.equal(b.bardProcRolls({...bard,skills:['eye-of-the-storm']},()=>.35).eye,false);
Object.assign(bard,{x:4,y:3,skills:['fettering-winds']});Object.assign(bardEnemy,{x:7,y:3});
assert(b.useAbility(bardState,bard,bardEnemy));assert.equal(b.movement(bardEnemy),0);
assert.equal(rules.classes.filter(c=>c.tier>1).flatMap(c=>c.skills||[]).length,96);
console.log('Bard proc and registry regression tests passed');

let rolls=[.8,.2];assert(b.hitRoll(30,()=>rolls.shift()));rolls=[.8,.4];assert(!b.hitRoll(30,()=>rolls.shift()));assert.equal(b.actualHitChance(50),75);
const audit=b.createBattle(),att=audit.units[0],def=audit.units.find(u=>u.id==='e1');att.spd=40;assert(b.forecast({...att,skills:['measured-strike']},def,0,audit).damage>b.forecast(att,def,0,audit).damage);
let combos=0;for(const base of rules.classes.filter(c=>c.tier===1)){for(const mid of r.promotionOptions({tree:base.tree,tier:1,level:10},rules.classes)){for(const end of r.promotionOptions({tree:base.tree,tier:2,level:30},rules.classes)){const unit=r.promote({...r.promote({...att,tree:base.tree,tier:1,level:10},mid.id,rules.classes),level:30},end.id,rules.classes);assert.equal(unit.skills.length,4);for(let p=0;p<4;p++){const f=b.forecast(unit,def,p,audit);assert(Number.isFinite(f.damage)&&Number.isFinite(f.hit)&&Number.isFinite(f.crit),end.id+' '+p);}combos++;}}}assert.equal(combos,96);console.log('96 promotion combinations and 384 weapon forecasts passed');

for(const [family,styles] of Object.entries(weaponData.tables)){assert.equal(styles.length,4);for(const style of styles){assert.equal(style.length,8);for(const row of style)assert(row.length===4&&row.every(Number.isFinite),family);}}
for(const id of ['dragon-knight','astral-seeker']){const profile=rules.classes.find(c=>c.id===id).stats;const hybrid={classProfile:profile,path:0,upgrades:[0,0,0,0]};for(let p=0;p<4;p++){assert.equal(weaponData.family(hybrid,p),profile.family[p]);assert.deepEqual(weaponData.referenceWeapon(hybrid,p),Object.fromEntries(['power','hit','crit','weight'].map((k,i)=>[k,weaponData.tables[profile.family[p]][p][0][i]])));}}
console.log('Complete weapon coverage and hybrid family regression tests passed');

const prep=await import('./preparation.mjs');const army=prep.createPreparation(rules.classes),hero=prep.roster(army)[0];assert.equal(hero.tier,1);for(let i=0;i<9;i++)assert(prep.train(army,hero,rules.classes,()=>.99));assert.equal(hero.level,10);assert(!prep.train(army,hero,rules.classes));assert(prep.choosePromotion(army,hero,'knight',rules.classes));assert(hero.skills.includes('sturdy'));for(let i=0;i<20;i++)assert(prep.train(army,hero,rules.classes,()=>.99));assert(prep.choosePromotion(army,hero,'dragon-knight',rules.classes));assert.equal(hero.skills.length,4);assert(prep.buyUpgrade(army,hero,0));assert.equal(army.tokens[0],11);assert.equal(hero.upgrades[0],1);const other=prep.roster(army)[1],old={x:hero.x,y:hero.y};assert(prep.deployAt(army,hero,other.x,other.y));assert.equal(other.x,old.x);assert.equal(other.y,old.y);other.deployed=false;const launched=prep.launch(army);assert.equal(launched.units.filter(u=>u.team==='ally').length,5);assert.equal(launched.units.find(u=>u.id===hero.id).classId,'dragon-knight');assert(!prep.buyUpgrade(army,hero,0));assert.equal(prep.launch(army),null);console.log('Army preparation integration tests passed');

// Replays must be observational: same RNG calls and identical resolved state.
const replayBattle=()=>{const s=b.createBattle();const a=s.units[0],e=s.units.find(u=>u.id==='e1');a.x=6;a.y=3;return {s,a,e}};
const replayA=replayBattle(),replayB=replayBattle();let callsA=0,callsB=0;const events=[];assert(b.resolve(replayA.s,replayA.a,replayA.e,0,()=>{callsA++;return .1}));assert(b.resolve(replayB.s,replayB.a,replayB.e,0,()=>{callsB++;return .1},e=>events.push(e)));assert.equal(callsA,callsB);assert.deepEqual(replayA.s,replayB.s);assert.equal(events.length,1);const hp=new Map(events[0].units.map(u=>[u.id,u.hp]));for(const e of events[0].events){assert.equal(hp.get(e.actor),e.before[0]);assert.equal(hp.get(e.target),e.before[1]);hp.set(e.actor,e.after[0]);hp.set(e.target,e.after[1]);}assert.equal(hp.get(replayB.a.id),replayB.a.hp);assert.equal(hp.get(replayB.e.id),replayB.e.hp);console.log('Combat replay determinism and HP continuity passed');

const prog=await import('./progression.mjs');
assert(prog.xpFor({level:5},{level:10},'combat')>15);
assert(prog.xpFor({level:15},{level:10},'combat')<15);
const pp=prep.createPreparation(rules.classes),pu=prep.roster(pp)[0],pv=pp.state.units.find(u=>u.team==='enemy');pu.xp=95;const oldHP=pu.maxHP;prog.awardXP(pp.state,pu,pv,'combat',()=>.99);assert.equal(pu.level,2);assert.equal(pu.maxHP,oldHP+1);assert.equal(pu.xp,10);
prog.recordWound(pp.state,pu,'fire');assert.equal(pu.wounds[0].damageType,'fire');
const benched=prep.roster(pp)[1];benched.deployed=false;assert(prep.launch(pp));pu.hp=0;for(const e of pp.state.units.filter(u=>u.team==='enemy'))e.hp=0;const np=prep.nextPreparation(pp);assert.equal(prep.roster(np).length,6);assert.equal(prep.roster(np)[0].hp,pu.maxHP);assert.equal(prep.roster(np)[0].wounds.length,1);assert.equal(np.tokens[0],14);assert.equal(np.state.chapter,2);
console.log('XP and post-battle persistence tests passed');

const relics=await import('./aspects.mjs');
assert.equal(relics.aspects.length,40);assert.equal(relics.aspects.filter(a=>a.status==='pending').length,0);
const rp=prep.createPreparation(rules.classes),ru=prep.roster(rp)[0],rv=prep.roster(rp)[1];
assert(relics.equipAspect(rp,ru,'innileth'));assert(!relics.equipAspect(rp,rv,'innileth'));
const swapped=relics.aspectStats(ru);assert.equal(swapped.str,ru.def);assert.equal(swapped.def,ru.str);
assert(relics.equipAspect(rp,ru,null));assert(relics.equipAspect(rp,rv,'innileth'));
assert(!relics.equipAspect(rp,ru,'invalid-aspect'));assert.equal(relics.resistance({aspect:'aethe'},'fire'),.6);assert.equal(relics.resistance({aspect:'aethe'},'force'),1);
assert.equal(relics.aspectDamage({aspect:'cassara'},()=>0),1.5);assert.equal(relics.aspectDamage({aspect:'cassara'},()=>.99),1);
const re=rp.state.units.find(u=>u.team==='enemy');for(const aspect of relics.aspects.filter(a=>a.status!=='pending')){const f=b.forecast({...ru,aspect:aspect.id},re,0,rp.state);assert(Number.isFinite(f.damage)&&Number.isFinite(f.hit)&&Number.isFinite(f.crit),aspect.id);}
assert.equal(b.forecast({...ru,aspect:'manos'},re,0,rp.state).hit,50);
console.log('Aspect registry, equipment exclusivity and combat forecast tests passed');

const inv=await import('./inventory.mjs');
assert.equal(inv.items.filter(i=>i.kind!=='aspect').length,22);
const ip=prep.createPreparation(rules.classes),ia=prep.roster(ip)[0],ib=prep.roster(ip)[1];
const ci=ip.convoy.indexOf('ellis');assert(inv.exchangeItems(ip,null,ci,ia,0));assert.equal(ia.aspect,'ellis');
assert(inv.exchangeItems(ip,ia,0,ia,2));assert.equal(ia.aspect,null);assert(inv.exchangeItems(ip,ia,2,ib,0));assert.equal(ib.aspect,'ellis');
const boost=ip.convoy.indexOf('boost-1');assert(inv.exchangeItems(ip,null,boost,ia,3));const strength=ia.str;assert(inv.consumeItem(ip,ia,3));assert.equal(ia.str,strength+2);
assert(prep.launch(ip));ia.hp=1;assert(inv.consumeItem(ip,ia,1));assert.equal(ia.hp,Math.min(ia.maxHP,21));assert(ia.done);assert(!inv.exchangeItems(ip,ib,0,ia,0));assert(!ib.done);
ip.state.phase='enemy';assert(!inv.exchangeItems(ip,ib,0,null,ip.convoy.length));
console.log('Four-slot inventory, item consumption and trade legality tests passed');

const shop=await import('./shop.mjs'),save=await import('./save.mjs');
const ep=prep.createPreparation(rules.classes),eu=prep.roster(ep)[0];
assert.equal(ep.gold,5000);const oldTokens=ep.tokens[0];assert(shop.purchase(ep,'token-0'));assert.equal(ep.gold,4650);assert.equal(ep.tokens[0],oldTokens+1);
assert(shop.purchase(ep,'heal-20'));assert.equal(ep.gold,4590);assert(shop.sell(ep,ep.convoy.length-1));assert.equal(ep.gold,4620);
assert(!shop.purchase(ep,'not-an-item'));assert(!shop.sell(ep,ep.convoy.indexOf('ellis')));
assert(relics.equipAspect(ep,eu,'ellis'));eu.xp=35;const loaded=save.decodeSave(save.encodeSave(ep));assert.deepEqual(loaded,JSON.parse(JSON.stringify(ep)));assert.equal(loaded.army[0],prep.roster(loaded)[0]);assert.equal(loaded.army[0].aspect,'ellis');assert.equal(loaded.army[0].xp,35);
const store=new Map(),storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)??null};assert.equal(save.loadCheckpoint(storage),null);save.saveCheckpoint(ep,storage);assert.deepEqual(save.loadCheckpoint(storage),JSON.parse(JSON.stringify(ep)));
assert.throws(()=>save.decodeSave('not-json'));assert.throws(()=>save.decodeSave('{"version":2}'));assert(prep.launch(loaded));assert(!shop.purchase(loaded,'token-0'));assert.throws(()=>save.encodeSave(loaded));
console.log('Shop economy and persistent checkpoint tests passed');

const auditMap=b.createBattle(),mapA=auditMap.units[0],mapB=auditMap.units.find(u=>u.id==='e1');const neutral=b.forecast(mapA,mapB,0,auditMap).hit;auditMap.mapRate=-20;assert(b.forecast(mapA,mapB,0,auditMap).hit<=neutral);auditMap.mapRate=20;assert(b.forecast(mapA,mapB,0,auditMap).hit>=neutral);const normalDodge=b.forecast(mapA,mapB,0,auditMap).hit;assert(b.forecast(mapA,{...mapB,skills:['weightless']},0,auditMap).hit<=normalDodge);console.log('Map rate and true speed dodge tests passed');

const aspectAudit=b.createBattle(),aa=aspectAudit.units[0],ab=aspectAudit.units.find(u=>u.id==='e1');
assert(b.targetPriority({...aa,aspect:'hecleon'})<b.targetPriority(aa));assert(b.targetPriority({...aa,aspect:'samaran'})>b.targetPriority(aa));
for(const id of ['ancara','linhera','huss','varden','vosh','theron','sarathel']){const f=b.forecast({...aa,aspect:id},ab,0,aspectAudit);assert(Number.isFinite(f.damage)&&Number.isFinite(f.hit)&&Number.isFinite(f.crit),id);}
const theronPrep=prep.createPreparation(rules.classes),theronUnit=prep.roster(theronPrep)[0];theronUnit.aspectCrits=7;assert(prep.launch(theronPrep));for(const e of theronPrep.state.units.filter(u=>u.team==='enemy'))e.hp=0;const theronNext=prep.nextPreparation(theronPrep);assert.equal(prep.roster(theronNext)[0].aspectCrits,7);assert(prep.train(theronNext,prep.roster(theronNext)[0],rules.classes,()=>.99));assert.equal(prep.roster(theronNext)[0].aspectCrits,0);
console.log('Expanded aspect targeting, forecast and persistence tests passed');

const personalData=await import('./personal.mjs');
assert.equal(personalData.personalSkills.length,30);
assert.equal(Object.keys(personalData.personalGrowths).length,30);
for(const entry of personalData.personalSkills){const rates=personalData.personalGrowths[entry.id];assert.equal(rates.length,9);assert(rates.every(n=>Number.isFinite(n)&&n>=0));}
const personalPrep=prep.createPreparation(rules.classes),personalUnit=prep.roster(personalPrep)[0],baseHP=personalUnit.maxHP;
assert(personalData.selectPersonal(personalUnit,'monroe'));assert.equal(personalUnit.maxHP,baseHP+Math.floor(personalUnit.mas/2));const withBonus=personalUnit.maxHP;
personalData.syncPersonalHP(personalUnit);assert.equal(personalUnit.maxHP,withBonus);
personalUnit.mas+=2;personalData.syncPersonalHP(personalUnit);assert.equal(personalUnit.maxHP,withBonus+1);
assert(personalData.selectPersonal(personalUnit,'irving'));assert.equal(personalUnit.maxHP,baseHP);assert.deepEqual(personalUnit.personalGrowth,personalData.personalGrowths.irving);
assert(personalData.selectPersonal(personalUnit,'alden'));const oldPersonal={...personalUnit};assert(prep.train(personalPrep,personalUnit,rules.classes,()=>.99));assert(['maxHP','str','mag','def','for','dex','mas','spd','lck'].filter(k=>personalUnit[k]>oldPersonal[k]).length>=4);
assert(personalData.selectPersonal(personalUnit,'samara'));assert.equal(b.movement(personalUnit,personalPrep.state),personalUnit.mov+1);
assert(!personalData.selectPersonal(personalUnit,'invalid-template'));
for(const skill of personalData.personalSkills.filter(s=>s.status!=='pending')){const f=b.forecast({...personalUnit,personalSkill:skill.id},personalPrep.state.units.find(u=>u.team==='enemy'),0,personalPrep.state);assert(Number.isFinite(f.damage)&&Number.isFinite(f.hit)&&Number.isFinite(f.crit),skill.id);}
console.log('Personal growth registry, HP bonus, template switching and passive forecast tests passed');

{
const s=b.createBattle(),a=s.units[0],v=s.units.find(u=>u.id==='e1');
const f=(changes={},target=v)=>b.forecast({...a,...changes},target,0,s);
assert.equal(f({personalSkill:'brooke',skills:['ruthless']}).critMultiplier,3.1);
assert.equal(f({personalSkill:'brooke',skills:['ruthless']},{...v,hp:v.hp-1}).critMultiplier,2.5);
assert.equal(f({personalSkill:'alexa',tilesMoved:4,skills:['deft']}).damage,f({personalSkill:'alexa',tilesMoved:0,skills:['deft']}).damage+4);
assert(f({personalSkill:'wren',mas:80,skills:['savage']}).damage>=f({mas:80,skills:['savage']}).damage);
const converted=relics.aspectStats({...a,mag:20,aspect:'ylundera'});assert.equal(converted.mag,0);assert.equal(converted.def,a.def+10);assert.equal(converted.for,a.for+10);
assert(f({skills:['sharpened-will'],aspect:'ziegrich'}).hit>=f({aspect:'ziegrich'}).hit);
b.grantWard(s,a,3);b.grantWard(s,a,1);assert.equal(b.wardMultiplier(s,a),1.25);s.turn+=2;assert.equal(b.wardMultiplier(s,a),1.25);s.turn++;assert.equal(b.wardMultiplier(s,a),1);
console.log('Remaining passive interaction and ward duration tests passed');
}

{
const diff=await import('./difficulty.mjs');
for(const id of ['mortal','hero','deity']){const p=prep.createPreparation(rules.classes),a=prep.roster(p)[0],e=p.state.units.find(u=>u.team==='enemy'),base=e.maxHP;assert(diff.setDifficulty(p,id));assert(prep.launch(p));assert.equal(e.maxHP,Math.round(base*diff.difficulties[id].enemy/100));const hp=e.maxHP;diff.scaleEnemies(p.state);assert.equal(e.maxHP,hp);assert(!diff.setDifficulty(p,'hero'));prog.awardXP(p.state,a,e,'combat',()=>.99);assert.equal(a.xp,Math.round(15*diff.difficulties[id].xp/100));for(const enemy of p.state.units.filter(u=>u.team==='enemy'))enemy.hp=0;const next=prep.nextPreparation(p);assert.equal(next.gold,5000+Math.round(1000*diff.difficulties[id].gold/100));assert.equal(next.state.difficulty.id,id);}
console.log('Difficulty scaling, XP, gold and persistence tests passed');
}

{
 const s=b.createBattle(),e=s.units.find(u=>u.id==='e1'),a=s.units.find(u=>u.id==='f');s.units=[e,a];e.aiMode='reactive';e.alerted=false;a.x=0;a.y=0;b.activateEnemies(s);assert(!e.alerted);const oldPath=e.path;const pos=[e.x,e.y];b.enemyPhase(s,()=>.99);assert.deepEqual([e.x,e.y],pos);a.x=e.x-1;a.y=e.y;b.activateEnemies(s);assert(e.alerted);assert(b.enemyChoices(s,e).some(c=>c.target===a));b.enemyPhase(s,()=>.99);assert.equal(e.path,oldPath);
 const g=b.createBattle(),en=g.units.filter(u=>u.team==='enemy');for(const u of en){u.aiMode='reactive';u.aiGroup='patrol';u.alerted=false;}en[0].alerted=true;b.activateEnemies(g);assert(en.every(u=>u.alerted));en[0].aiMode='stationary';assert.equal(b.enemyTiles(g,en[0]).size,1);en[0].aiMode='guard';en[0].guardRadius=1;for(const k of b.enemyTiles(g,en[0])){const [x,y]=k.split(',').map(Number);assert(Math.abs(x-en[0].aiHome.x)+Math.abs(y-en[0].aiHome.y)<=1);}
 console.log('Original-inspired enemy activation, guard and fixed weapon tests passed');
}

{
const obj=await import('./objectives.mjs');const s=b.createBattle(),a=s.units.find(u=>u.team==='ally'),e=s.units.find(u=>u.team==='enemy');s.objective={kind:'boss',ids:[e.id]};assert.equal(b.outcome(s),null);e.hp=0;assert.equal(b.outcome(s),'Victory');s.objective={kind:'defend',turns:7};s.completedTurns=6;assert.equal(b.outcome(s),null);s.completedTurns=7;assert.equal(b.outcome(s),'Victory');s.objective={kind:'quota',count:1};assert.equal(b.outcome(s),'Victory');s.objective={kind:'escape-one',tiles:[{x:a.x,y:a.y}]};assert(obj.escapeUnit(s,a));assert.equal(b.outcome(s),'Victory');assert.equal(b.at(s,a.x,a.y),undefined);assert(!b.canAttack(e,a));
const r=b.createBattle(),unit={...r.units.find(u=>u.team==='enemy'),id:'reinforcement-test',x:9,y:0};r.reinforcements=[{turn:2,unit}];obj.spawnReinforcements(r,()=>true);assert(!r.reinforcements[0].spawned);r.turn=2;obj.spawnReinforcements(r,()=>true);assert(r.reinforcements[0].spawned);assert.equal(r.units.filter(u=>u.id===unit.id).length,1);obj.spawnReinforcements(r,()=>true);assert.equal(r.units.filter(u=>u.id===unit.id).length,1);
console.log('Objective variants, escape legality and scheduled reinforcement tests passed');
}

{
 const mapsMod=await import('./maps.mjs'),terrainMod=await import('./terrain.mjs'),rw=await import('./rewards.mjs');
 for(const id of Object.keys(mapsMod.maps)){const p=prep.createPreparation(rules.classes);assert(mapsMod.selectMap(p,id));const s=p.state;const seen=new Set();for(const u of s.units){assert(Number.isFinite(terrainMod.movementCost(s,u.x,u.y)));const k=u.x+','+u.y;assert(!seen.has(k));seen.add(k);for(const tile of b.reachable(s,u)){const [x,y]=tile.split(',').map(Number);assert(Number.isFinite(terrainMod.movementCost(s,x,y)));}}assert(mapsMod.exitTiles(s).length>0);}
 const p=prep.createPreparation(rules.classes);assert(mapsMod.selectMap(p,'fortress'));const s=prep.launch(p),a=s.units.find(u=>u.id==='f'),e=s.units.find(u=>u.team==='enemy');Object.assign(a,{x:4,y:3});assert.equal(terrainMod.movementCost(s,5,3),Infinity);assert(rw.interact(s,a,'gate'));assert.equal(terrainMod.movementCost(s,5,3),1);assert(a.done);assert(!rw.interact(s,a,'gate'));Object.assign(a,{x:7,y:4,done:false});assert(rw.interact(s,a,'chest'));assert(!rw.interact(s,a,'chest'));e.hp=0;assert(rw.collectDrop(s,a,e));assert(!rw.collectDrop(s,a,e));for(const u of s.units.filter(u=>u.team==='enemy'))u.hp=0;const next=prep.nextPreparation(p);assert(next);assert.equal(next.tokens[0],15);assert.equal(next.convoy.filter(id=>id==='boost-1').length,p.convoy.filter(id=>id==='boost-1').length+1);
 console.log('Five map layouts, door opening, chest collection and loot persistence tests passed');
}

{
 const enc=await import('./encounters.mjs'),evt=await import('./events.mjs'),rec=await import('./recruitment.mjs'),rw=await import('./rewards.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'fortress'));const s=prep.launch(p);s.objects.find(o=>o.id==='gate').opened=true;evt.runEvents(s);assert(s.units.filter(u=>u.aiGroup==='garrison').every(u=>u.alerted));const log=s.log.length;evt.runEvents(s);assert.equal(s.log.length,log);s.units.find(u=>u.id==='e1').hp=0;evt.runEvents(s);assert.equal(s.objective.kind,'escape-all');assert.equal(b.outcome(s),null);
 const q=prep.createPreparation(rules.classes);assert(enc.selectEncounter(q,'twins'));const twin=prep.launch(q),a=twin.units.find(u=>u.id==='e1'),z=twin.units.find(u=>u.id==='e3');assert.equal(a.hp,z.hp);a.hp-=5;enc.syncSharedHealth(twin,a);assert.equal(a.hp,z.hp);a.hp=0;enc.syncSharedHealth(twin,a);assert.equal(z.hp,0);assert.equal(b.outcome(twin),'Victory');
 const ip=prep.createPreparation(rules.classes);assert(enc.selectEncounter(ip,'intercept'));const is=prep.launch(ip);is.units.find(u=>u.id==='e1').escaped=true;assert.equal(b.outcome(is),'Defeat');
 const rp=prep.createPreparation(rules.classes);assert(enc.selectEncounter(rp,'rescue'));const rs=prep.launch(rp),recruiter=rs.units.find(u=>u.id==='f'),npc=rs.units.find(u=>u.team==='neutral');Object.assign(recruiter,{x:npc.x-1,y:npc.y});assert(rec.recruit(rp,recruiter,npc.id));assert.equal(rp.army.length,7);assert(!rec.recruit(rp,recruiter,npc.id));assert.equal(npc.team,'ally');assert(npc.done);rs.turn=5;for(const e of rs.units.filter(u=>u.team==='enemy'))e.hp=0;assert.equal(rw.speedReward(rs),400);const next=prep.nextPreparation(rp);assert.equal(next.army.length,7);assert.equal(next.gold,6400);assert.equal(new Set(next.army.map(u=>u.x+','+u.y)).size,7);assert(next.army.some(u=>u.id===npc.id));
 console.log('Scripted events, linked bosses, interception, recruitment and speed rewards passed');
}

{
const eng=await import('./engine.mjs'),xp=await import('./progression.mjs');
// Original wiki table, transposed from armor rows; independent expected fixtures.
const types=['bludgeoning','piercing','slashing','cleaving','projectile','force','fire','radiant','lightning'];
const expected=[[35,-10,-5,20,-5,35,-5,20,-5],[15,40,-10,-5,20,15,-10,-5,20],[-10,-5,30,-10,30,-10,30,-10,30],[-5,10,20,30,-10,-5,20,30,-10]];
for(const [i,armor] of eng.armorTypes.entries())for(const [j,type] of types.entries())assert.equal(eng.armorAdvantage(type,armor),expected[i][j]);
assert.throws(()=>eng.armorAdvantage('invalid','plate'));
assert.equal(eng.masteryDamage(30,10,30,30),34);
assert.equal(eng.masteryDamage(30,10,30,-10),20);
for(const kind of ['combat','kill','utility'])for(let d=-12;d<12;d++){const a={level:20},v={level:20+d};assert(xp.xpFor(a,v,kind)<=xp.xpFor(a,{level:v.level+1},kind));assert(xp.xpFor(a,v,kind)>=1&&xp.xpFor(a,v,kind)<=100);}
assert.equal(xp.xpFor({level:20},{level:17},'kill'),4);assert.equal(xp.xpFor({level:20},{level:20},'kill'),35);
console.log('Verified armor matchup fixtures, mastery formula examples and level-based XP tests passed');
}

{
 const p=prep.createPreparation(rules.classes),u=prep.roster(p)[0];assert(prep.setLinearLevels(p,true));
 const eng=await import('./engine.mjs'),pr=await import('./progression.mjs');
 const base={...u,tier:3,level:1,classProfile:{...u.classProfile,growth:Array(9).fill(60)},personalGrowth:Array(9).fill(0)};
 let v=base;for(let i=0;i<10;i++)v=eng.gainLevel(v,()=>{throw Error('Linear growth must not use RNG');},true);
 for(const k of eng.growthKeys)assert.equal(v[k]-base[k],k==='maxHP'?16:6);
 assert(v.growthRemainders.every(n=>n===0));
 u.level=9;u.xp=90;const s=prep.launch(p);assert(s);pr.grantXP(s,u,130,()=>.99);assert.equal(u.level,10);assert.equal(u.xp,120);assert(pr.pendingPromotions(s).includes(u));
 const mid=eng.promotionOptions(u,rules.classes)[0];assert(pr.promoteInBattle(s,u,mid.id,rules.classes,()=>.99));assert.equal(u.level,11);assert.equal(u.xp,20);assert.equal(u.tier,2);
 u.level=29;u.xp=95;pr.grantXP(s,u,10,()=>.99);assert.equal(u.level,30);assert.equal(u.xp,5);const end=eng.promotionOptions(u,rules.classes);assert.equal(end.length,4);assert(pr.promoteInBattle(s,u,end[3].id,rules.classes));assert.equal(u.tier,3);assert.equal(u.xp,5);assert(!pr.pendingPromotions(s).length);
 assert(!prep.setLinearLevels(p,false));for(const e of s.units.filter(u=>u.team==='enemy'))e.hp=0;assert.equal(prep.nextPreparation(p).state.linearLevels,true);
 console.log('Linear growth and both mid-battle promotion milestones passed');
}

{
const d=await import('./difficulty.mjs'),pers=await import('./personal.mjs');const p=prep.createPreparation(rules.classes);assert(d.setModifier(p,'enemy',150));assert(d.setModifier(p,'xp',125));assert(d.setModifier(p,'gold',80));assert(!d.setModifier(p,'enemy',201));assert(!d.setModifier(p,'xp',NaN));const u=prep.roster(p)[0];assert(pers.applyBaseTemplate(u));assert.equal(u.maxHP,28);assert.equal(u.str,8);assert.equal(u.personalSkill,'irving');assert(!pers.applyBaseTemplate(u));const e=p.state.units.find(v=>v.team==='enemy'),hp=e.maxHP;assert(prep.launch(p));assert.equal(e.maxHP,Math.round(hp*1.5));assert(!d.setModifier(p,'gold',100));for(const v of p.state.units.filter(v=>v.team==='enemy'))v.hp=0;const next=prep.nextPreparation(p);assert.equal(next.gold,5800);assert.equal(next.state.difficulty.enemy,150);assert.equal(next.state.difficulty.xp,125);
console.log('Custom difficulty and original level-one template tests passed');
}

{
 // Isolated fixtures avoid saturation and accidental nearby-unit bonuses.
 const s=b.createBattle(),a=s.units[0],d=s.units.find(u=>u.id==='e1'),friend=s.units.find(u=>u.id==='r');
 Object.assign(a,{x:3,y:3,str:40,spd:24,dex:12,mas:10,lck:10,skills:[],hp:32,maxHP:32});
 Object.assign(d,{x:4,y:3,hp:100,maxHP:100,def:20,spd:24,dex:20,skills:[]});
 Object.assign(friend,{x:3,y:4,skills:[],hp:25,escaped:false});s.units=[a,d,friend];
 const f=(skills,extra={})=>b.forecast({...a,skills,...extra},d,0,s);
 const plain=f([]);
 assert(f(['bloodlust'],{hp:8}).damage>plain.damage);
 assert(f(['precision']).crit>plain.crit);
 assert(f(['specialist']).crit>plain.crit);
 assert(f(['deadeye']).hit>=plain.hit);
 assert(f(['thumbs-down'],{turnKills:2}).damage>plain.damage);
 assert(f(['rampage'],{kills:3}).damage>plain.damage);
 assert(f(['bonfire'],{kills:3}).damage>plain.damage);
 assert(f(['dreamwalker']).damage>plain.damage);
 friend.skills=['bastion'];assert(b.effectiveDefense(s,a)>a.def);
 friend.skills=['bulwark'];assert.equal(b.effectiveDefense(s,a),a.def+.2*friend.def);
 friend.skills=['towering'];assert(f([]).damage>plain.damage);
 friend.escaped=true;assert.equal(f([]).damage,plain.damage);assert.equal(f(['specialist']).crit,plain.crit);
 friend.escaped=false;friend.skills=[];
 assert.equal(b.indomitableDamage(40,100),30);
 assert.equal(b.bardProcRolls({skills:['heat-flash']},()=>.32).damageMultiplier,1.6);
 assert.equal(b.bardProcRolls({skills:['magnetic-flux']},()=>.32).damageMultiplier,2);
 assert.equal(b.bardProcRolls({skills:['cosmic-tides']},()=>.29).cosmic,true);
 assert.equal(b.bardProcRolls({skills:['cosmic-tides']},()=>.30).cosmic,false);
 console.log('Targeted passive modifiers, proc boundaries and evacuated aura exclusion passed');
}

{
 // Exercise actual strike resolution, not just preview values. Isolate melee
 // attackers from a ranged target so counterattacks cannot obscure outcomes.
 function fixture(skills=[],extra={}){
  const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e2');
  Object.assign(a,{x:3,y:3,str:30,dex:300,spd:10,lck:0,mas:0,skills,hp:20,maxHP:100,path:0,...extra});
  Object.assign(d,{x:4,y:3,hp:200,maxHP:200,def:10,spd:60,dex:0,skills:[],path:0});
  s.units=[a,d];s.progression=false;return {s,a,d};
 }
 function strike(f,rng){const q=[];assert(b.resolve(f.s,f.a,f.d,0,rng,x=>q.push(x)));return q[0].events;}
 for(const skill of ['sorcerers-siphon','consumption','dream-eater']){
  const f=fixture([skill]),hits=strike(f,()=>.99);assert.equal(hits.length,1);assert(hits[0].damage>0);assert.equal(f.a.hp,20+Math.round(.2*hits[0].damage),skill);
 }
 const plain=fixture(),base=strike(plain,()=>.99)[0].damage;
 for(const [id,bonus] of [['sorcerers-sting',3],['dragon-soul',4]]){
  const f=fixture([id]);let i=0;const hits=strike(f,()=>[.5,.5,.99,.1][i++]??.99);assert.equal(hits[0].damage,base+bonus,id);
 }
 const f=fixture(['cruel-efficiency','eye-of-the-storm'],{personalSkill:'elias',lck:100});
 f.d.hp=60;f.d.personalSkill='ford';const hit=strike(f,()=>0)[0];assert.equal(hit.kind,'hit');
 const g=fixture(['bladestorm']);g.d.personalSkill='ford';assert.notEqual(strike(g,()=>0)[0].kind,'miss');
 const h=fixture(['fatal']);let i=0;strike(h,()=>[.5,.5,.99,.01][i++]??.99);assert.equal(h.d.hp,0);
 const k=fixture(['flourish'],{lck:150});const critical=strike(k,()=>0)[0];assert.equal(critical.kind,'critical');assert.equal(k.a.hp,40);
 const swift=fixture(['swiftwind']);let j=0;const chain=strike(swift,()=>[.5,.5,.99,.1,.5,.5,.99,.99][j++]??.99);assert.equal(chain.length,2);
 const cosmic=fixture(['cosmic-tides']);let m=0;const hits=strike(cosmic,()=>[.1,.5,.5,.99][m++]??.99);assert.equal(cosmic.a.hp,40);assert(hits[0].effects.includes('Cosmic Tides'));
 console.log('Actual attack life steal, HP damage procs, guaranteed hits, Fatal, Flourish, Swiftwind and Cosmic Tides passed');
}

{
 const raw={str:12,mag:20,def:8,for:4,spd:15,mas:10,lck:6};
 const cases={quintare:{mas:6,lck:10},innileth:{str:8,def:12},koeli:{def:4,for:8},zeltar:{str:15,spd:12},njallum:{mas:12},malice:{def:4,for:2},ylundera:{mag:0,def:18,for:14},jahno:{def:18,for:14}};
 for(const [aspect,expected] of Object.entries(cases)){const input={...raw,aspect};assert.deepEqual(relics.aspectStats(input),{...input,...expected});assert.deepEqual(input,{...raw,aspect});}
 for(const [type,aspect] of Object.entries({fire:'aethe',radiant:'izn',force:'ylmar',lightning:'prisbel'}))for(const other of ['fire','radiant','force','lightning','slashing'])assert.equal(relics.resistance({aspect},other),type===other?.6:1);
 assert.equal(relics.aspectDamage({aspect:'chamden'},()=>0),.7);assert(Math.abs(relics.aspectDamage({aspect:'chamden'},()=>1)-1.3)<1e-9);assert.equal(relics.aspectDamage({aspect:'cassara'},()=>.1),1);
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e2'),friend=s.units.find(u=>u.id==='r');
 Object.assign(a,{x:3,y:3,str:40,dex:300,spd:10,lck:0,mas:0,skills:[],hp:20,maxHP:100,path:0});
 Object.assign(d,{x:4,y:3,hp:200,maxHP:200,def:10,spd:60,dex:0,skills:[],path:0});
 Object.assign(friend,{x:3,y:4,hp:10,maxHP:30});s.units=[a,d,friend];
 const f=(aspect,extra={},target=d)=>b.forecast({...a,aspect,...extra},target,0,s);
 const base=f(null);
 assert(f('ylandra').damage>base.damage);assert(f('vosh').damage>base.damage);assert(f('vigmar',{kills:10}).damage>base.damage);
 assert.equal(f('pelagiel').followMultiplier,1.25);assert.equal(f('manos').hit,50);assert.equal(f('manos',{skills:['bladestorm']}).hit,100);
 assert(f('faine',{bondedIds:[friend.id]}).damage>base.damage);assert.equal(f('faine',{bondedIds:[a.id]}).damage,base.damage);
 assert.equal(f('theron',{aspectCrits:8}).crit,base.crit+8);s.turn=10;assert(f('kyne').damage>base.damage);s.turn=1;
 function execute(aspect,rng,setup){const state=structuredClone(s),x=state.units[0],y=state.units[1],ally=state.units[2];x.aspect=aspect;setup?.(x,y,ally);const queue=[];assert(b.resolve(state,x,y,0,rng,e=>queue.push(e)));return {state,x,y,ally,events:queue[0].events};}
 const marked=execute('sarathel',()=>.99);assert.equal(marked.y.aspectMarkedUntil,1);
 const killed=execute('soleric',()=>.99,(x,y)=>{y.hp=1});assert.equal(killed.y.hp,0);assert.equal(killed.ally.hp,13);
 const critical=execute('theron',()=>0,x=>{x.lck=150});assert.equal(critical.x.aspectCrits,1);
 const missed=execute(null,()=>.99,(x,y)=>{x.dex=0;y.aspect='shamac';y.hp=100;});assert.equal(missed.events[0].kind,'miss');assert.equal(missed.y.hp,105);
 console.log('Aspect conversions, resistances, conditional bonuses and combat triggers passed');
}

{
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e1');
 Object.assign(a,{x:3,y:3,level:30,str:40,mag:40,dex:20,spd:20,lck:10,mas:0,hp:100,maxHP:100,path:0,skills:[]});
 Object.assign(d,{x:4,y:3,level:30,str:15,dex:20,spd:22,lck:0,mas:0,hp:200,maxHP:200,def:10,for:10,path:0,skills:[]});
 s.units=[a,d];s.progression=false;
 const f=(extra={},target=d)=>b.forecast({...a,...extra},target,0,s);
 const plain=f(),w=b.weaponFor(a,0),v=b.weaponFor(d,0),speed=a.spd-w.weight,other=d.spd-v.weight;
 const baseAcc=r.accuracy(a.dex,w.hit,a.level),baseAvoid=r.dodge(other,d.dex,d.level);
 assert.equal(f({aspect:'orion'}).hit,r.clamp(baseAcc-baseAvoid+15,0,100));
 assert.equal(f({}, {...d,aspect:'altum'}).hit,r.clamp(baseAcc-baseAvoid-.3*d.str,0,100));
 assert.equal(f({aspect:'kitara'}).hit,r.clamp(r.dodge(speed,a.dex,a.level)-baseAvoid,0,100));
 assert.equal(f({}, {...d,aspect:'kitara'}).hit,r.clamp(baseAcc-r.accuracy(d.dex,v.hit,d.level),0,100));
 const mean=(a.str+w.power+.7*a.lck+w.crit)/2;
 assert.equal(f({aspect:'darmena'}).crit,r.clamp(mean,0,100));
 assert.equal(f({aspect:'darmena'}).damage,r.masteryDamage(mean,d.def,0,plain.adv));
 assert.equal(f({aspect:'ayn',hp:30}).count,plain.count);
 assert.equal(f({aspect:'ayn',hp:29}).count,2);
 assert.equal(f({aspect:'linhera'}).count,2);
 assert.equal(f({}, {...d,aspect:'linhera',skills:['focused'],magical:false}).count,Number(r.doubles(speed,(d.str+v.power)*1.25))+1);
 const mage=s.units[0]={...a,magical:true,type:'fire',name:'Caster'};
 assert(b.forecast(mage,{...d,aspect:'almadessa'},0,s).damage<b.forecast(mage,d,0,s).damage);
 const ally={...d,id:'friend',x:4,y:4};s.units.push(ally);
 assert.equal(b.forecast(mage,{...d,aspect:'almadessa'},0,s).damage,b.forecast(mage,d,0,s).damage);
 s.units=[a,d];a.dex=300;d.dex=300;a.spd=10;d.spd=10;d.aspect='kaithir';
 const expected=b.forecast(d,a,0,s).damage,queue=[];assert(b.resolve(s,a,d,0,()=>.99,x=>queue.push(x)));const counter=queue[0].events.find(e=>e.actor===d.id);assert(counter);assert.equal(counter.damage,Math.min(100,Math.round(expected*1.25)));
 console.log('Remaining aspect accuracy swaps, averaged stats, thresholds, isolation and counterdamage passed');
}

{
 const pers=await import('./personal.mjs'), inventory=await import('./inventory.mjs');
 const raw={str:20,mag:20,def:10,for:20};
 assert.equal(pers.personalStats({...raw,personalSkill:'lincoln'}).mag,24);
 assert.equal(pers.personalStats({...raw,personalSkill:'helena'}).for,25);
 assert.equal(pers.personalStats({...raw,personalSkill:'liberty'}).def,12);
 assert.equal(pers.personalCap({personalSkill:'thaelanel',maxHP:100},80),30);
 assert.equal(pers.personalCap({personalSkill:'thaelanel',maxHP:100},20),20);
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e2'),friend=s.units.find(u=>u.id==='r');
 Object.assign(a,{x:3,y:3,level:30,str:40,mag:40,dex:20,spd:20,lck:10,mas:20,hp:100,maxHP:100,path:0,skills:[]});
 Object.assign(d,{x:4,y:3,level:30,str:15,dex:20,spd:22,lck:0,mas:0,hp:200,maxHP:200,def:10,for:10,path:0,skills:[]});
 Object.assign(friend,{x:3,y:4,level:20,skills:[]});s.units=[a,d,friend];
 const f=(skill,extra={})=>b.forecast({...a,personalSkill:skill,...extra},d,0,s),plain=f(null);
 assert.equal(f('garrick').critMultiplier,2.3);
 assert.equal(f('sloane').hit,r.clamp(plain.hit+15,0,100));
 assert.equal(f('caius',{tilesMoved:1}).hit,r.clamp(plain.hit+20,0,100));
 assert(Math.abs(f('benji').crit-plain.crit-.33)<1e-9);
 assert.equal(f('fenton').damage,plain.damage+6);
 friend.personalSkill='bianca';assert(f(null).damage>plain.damage);
 friend.personalSkill='faust';assert.equal(f(null).crit,plain.crit+8);
 friend.personalSkill='corvan';assert(f(null).damage>=plain.damage);
 friend.escaped=true;assert.equal(f(null).damage,plain.damage);friend.escaped=false;friend.personalSkill=null;
 const mage={...a,magical:true,type:'fire',name:'Caster'},guard={...d,id:'guard',x:4,y:4,personalSkill:'vesta'};s.units=[mage,d,guard];assert(b.forecast(mage,d,0,s).damage<b.forecast(mage,d,0,{...s,units:[mage,d]}).damage);
 assert(b.targetPriority({...a,personalSkill:'rose'})>b.targetPriority(a));
 const p=prep.createPreparation(rules.classes),u=prep.roster(p)[0];u.personalSkill='cia';u.maxHP=100;u.hp=10;u.inventory[1]='heal-20';assert(inventory.consumeItem(p,u,1));assert.equal(u.hp,40);
 const heal=b.createBattle(),cleric=heal.units.find(v=>v.id==='c'),patient=heal.units.find(v=>v.id==='f');Object.assign(cleric,{x:2,y:3,personalSkill:'maren',hp:5,maxHP:100,mag:20});Object.assign(patient,{x:3,y:3,hp:5,maxHP:100});const h=b.abilityPreview(heal,cleric,patient).heal;assert(b.useAbility(heal,cleric,patient));assert.equal(cleric.hp,5+Math.round(.4*h));
 console.log('Personal stat transforms, support auras, accuracy bonuses and healing effects passed');
}

{
 function fixture(skill=null){
  const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e2');
  Object.assign(a,{x:3,y:3,str:40,dex:300,spd:10,lck:0,mas:0,skills:[],hp:20,maxHP:100,path:0,personalSkill:skill});
  Object.assign(d,{x:4,y:3,hp:200,maxHP:200,def:10,spd:60,dex:0,skills:[],path:0});
  s.units=[a,d];s.progression=false;return {s,a,d};
 }
 function strike(f,rng){const q=[];assert(b.resolve(f.s,f.a,f.d,0,rng,e=>q.push(e)));return q[0].events[0];}
 const base=strike(fixture(),()=>.99).damage;
 for(const [roll,multiplier] of [[.19,1.2],[.20,1]]){
  let i=0;assert.equal(strike(fixture('sophia'),()=>[.5,.5,.99,roll][i++]??.99).damage,Math.round(base*multiplier));
 }
 const sara=fixture('sara');strike(sara,()=>.99);assert.equal(sara.d.aspectMarkedUntil,sara.s.turn);
 assert.equal(b.forecast(sara.a,sara.d,0,sara.s).damage,Math.round(base*1.1));sara.s.turn++;assert.equal(b.forecast(sara.a,sara.d,0,sara.s).damage,base);
 const aurima=fixture('aurima');aurima.d.hp=1;strike(aurima,()=>.99);assert.equal(aurima.a.personalCrits,3);
 const p=prep.createPreparation(rules.classes),u=prep.roster(p)[0];u.personalSkill='aurima';u.personalCrits=3;assert(prep.launch(p));for(const e of p.state.units.filter(v=>v.team==='enemy'))e.hp=0;const next=prep.nextPreparation(p);const v=prep.roster(next)[0];assert.equal(v.personalCrits,3);assert(prep.train(next,v,rules.classes,()=>.99));assert.equal(v.personalCrits,0);
 const iris=fixture('iris');iris.a.lck=150;assert.equal(strike(iris,()=>0).kind,'critical');assert.equal(iris.a.hp,30);
 const noCrit=fixture('iris');strike(noCrit,()=>.99);assert.equal(noCrit.a.hp,20);
 const maeve=fixture('maeve');maeve.d.hp=1;strike(maeve,()=>.99);assert.equal(maeve.a.personalDodgeTurn,maeve.s.turn);
 const attacker={...maeve.d,hp:100,level:30,dex:20,spd:15};const defender={...maeve.a,level:30,dex:20,spd:15};const normal=b.forecast(attacker,{...defender,personalDodgeTurn:0},0,maeve.s).hit;
 assert.equal(b.forecast(attacker,defender,0,maeve.s).hit,Math.max(0,normal-30));maeve.s.turn++;assert.equal(b.forecast(attacker,defender,0,maeve.s).hit,normal);
 console.log('Personal combat procs, mark expiry, critical healing and kill bonus persistence passed');
}

{
 const wd=await import('./weapons.mjs');
 for(const [family,styles] of Object.entries(wd.tables))for(let path=0;path<4;path++){
  const u={classProfile:{family},path,upgrades:[0,0,0,0]},tokens=[2,2,2,1];
  for(let stage=0;stage<8;stage++){
   assert.deepEqual(wd.referenceWeapon(u,path),Object.fromEntries(['power','hit','crit','weight'].map((k,i)=>[k,styles[path][stage][i]])));
   assert.equal(u.upgrades[path],stage);
   if(stage<7){const before=[...tokens];assert(wd.upgradeWeapon(u,path,tokens));before[Math.floor(stage/2)]--;assert.deepEqual(tokens,before);}
  }
  assert.deepEqual(tokens,[0,0,0,0]);assert(!wd.upgradeWeapon(u,path,[9,9,9,9]));
  assert(u.upgrades.every((n,i)=>i===path?n===7:n===0));
 }
 for(const bad of [-1,1.5,8,NaN]){const u={classProfile:{family:'sword'},path:0,upgrades:[bad,0,0,0]},tokens=[2,2,2,2];assert(!wd.upgradeWeapon(u,0,tokens));assert.deepEqual(tokens,[2,2,2,2]);}
 for(const c of rules.classes){const p=prep.createPreparation(rules.classes);const u=prep.roster(p).find(v=>v.tree===c.tree);Object.assign(u,{classProfile:c.stats,skills:(c.skills??[]).map(v=>v.id)});
 for(let path=0;path<4;path++){const w=r.classWeapon(u,path);assert(wd.referenceWeapon(u,path));assert(w.minRange>=1&&w.range>=w.minRange&&w.range<=3,c.id);for(let dist=0;dist<5;dist++){const target={...u,id:'test',team:'enemy',x:u.x+dist};assert.equal(b.canAttack(u,target,path),dist>=w.minRange&&dist<=w.range,c.id+' '+path+' '+dist);}}}
 console.log('All 320 weapon stages, token transitions and 216 class weapon ranges tested');
}

assert.deepEqual(weaponData.tables.axe[0][1],[8,0,7,6]); // Official wiki Double Axe+1

{
 const s=b.createBattle(),u=s.units.find(v=>v.id==='q');
 Object.assign(u,{classProfile:rules.classes.find(c=>c.id==='trickster').stats});
 for(let p=0;p<4;p++){assert.equal(r.classWeapon(u,p).minRange,1);assert.equal(r.classWeapon(u,p).range,2);for(const dist of [1,2,3])assert.equal(b.canAttack(u,{...u,id:'target',team:'enemy',x:u.x+dist},p),dist<=2);}
 console.log('Trickster adjacent and ranged attack regression passed');
}

{
 const healer={mag:20,for:10,str:20,level:10,skills:[]};
 assert.equal(b.healingAmount(healer),27);
 assert.equal(b.healingAmount({...healer,personalSkill:'lincoln'}),31);
 assert.equal(b.healingAmount({...healer,personalSkill:'helena'}),27);
 assert.equal(b.healingAmount({...healer,aspect:'ellis'}),40);
 assert.equal(b.healingAmount({...healer,aspect:'jahno'}),29);
 assert.equal(b.healingAmount({...healer,aspect:'ylundera',def:10}),9);
 assert.equal(b.healingAmount({...healer,skills:['resonance']}),33);
 assert.equal(b.healingAmount({...healer,divinePurpose:2}),32);
 const s=b.createBattle(),a=s.units.find(u=>u.id==='c'),d=s.units.find(u=>u.id==='f');
 Object.assign(a,healer,{x:2,y:3,personalSkill:'lincoln'});Object.assign(d,{x:3,y:3,hp:1,maxHP:100});
 assert.equal(b.abilityPreview(s,a,d).heal,31);assert(b.useAbility(s,a,d));assert.equal(d.hp,32);
 console.log('Documented healing formula, personal and aspect transforms, preview and execution passed');
}

{
 const p=prep.createPreparation(rules.classes),enc=await import('./encounters.mjs'),rec=await import('./recruitment.mjs');
 assert(enc.selectEncounter(p,'rescue'));const s=prep.launch(p),u=s.units.find(v=>v.id==='f'),n=s.units.find(v=>v.team==='neutral'),e=s.units.find(v=>v.team==='enemy');
 u.x=n.x-1;u.y=n.y;
 for(let path=0;path<4;path++){assert(!b.canAttack(u,n,path));assert(!b.canAttack(n,u,path));assert(!b.canAttack(e,n,path));}
 assert(!b.resolve(s,u,n,0,()=>0));assert(!u.done);assert(rec.recruit(p,u,n.id));assert.equal(n.team,'ally');assert(p.army.includes(n));
 console.log('Neutral recruit attack exclusion and legal recruitment passed');
}

{
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),d=s.units.find(u=>u.id==='e1');
 Object.assign(a,{level:30,str:40,dex:20,spd:20,lck:0,mas:0,skills:[],path:0,hp:100,maxHP:100});
 Object.assign(d,{level:30,def:10,dex:20,spd:20,lck:0,skills:[],path:0,hp:29,maxHP:100});s.units=[a,d];
 const plain=b.forecast(a,d,0,s),w=b.weaponFor(a,0);
 assert.equal(b.forecast({...a,aspect:'ylandra'},d,0,s).damage,r.masteryDamage((a.str+w.power)*1.2,d.def,0,plain.adv));
 assert.equal(b.forecast(a,{...d,aspect:'ayn'},0,s).hit,plain.hit);
 console.log('Ylandra 20 percent power and Ayn dodge exclusion passed');
}

{
 const p=prep.createPreparation(rules.classes),u=prep.roster(p)[0],s=p.state;
 assert.equal(Object.keys(prog.woundStats).length,9);
 assert.equal(new Set(Object.values(prog.woundStats)).size,9);
 for(const [type,stat] of Object.entries(prog.woundStats)){const v={...u,wounds:[],hp:0,[stat]:40};prog.recordWound(s,v,type);assert.equal(v[stat],36,type);assert.equal(v.wounds[0].loss,4);assert.equal(v.wounds[0].stat,stat);assert.equal(v.hp,0);}
 u.str=40;u.hp=0;for(const expected of [36,32,29]){prog.recordWound(s,u,'slashing');assert.equal(u.str,expected);}
 u.maxHP=1;prog.recordWound(s,u,'piercing');assert.equal(u.maxHP,1);
 u.mag=0;prog.recordWound(s,u,'lightning');assert.equal(u.mag,0);
 u.def=1;prog.recordWound(s,u,'cleaving');assert.equal(u.def,0);
 assert(prep.launch(p));for(const e of s.units.filter(v=>v.team==='enemy'))e.hp=0;
 const next=prep.nextPreparation(p),v=prep.roster(next)[0];assert.equal(v.str,29);assert.equal(v.hp,1);assert.equal(v.wounds.length,6);
 console.log('Approved Grave Wound mapping, stacking, floors and chapter persistence passed');
}

{
 // Three consecutive chapters with real lethal strikes, checkpoint round-trips,
 // ordinary stat boosters and level growth. A second ally survives each battle.
 const save=await import('./save.mjs'),inv=await import('./inventory.mjs');
 let p=prep.createPreparation(rules.classes);
 const first=prep.roster(p)[0];first.str=40;first.maxHP=40;first.hp=40;
 first.inventory[2]='boost-1';
 for(let chapter=1;chapter<=3;chapter++){
  const u=prep.roster(p).find(v=>v.id===first.id);
  const previous=u.str,oldCount=u.wounds?.length??0;
  const s=prep.launch(p);assert(s);
  const e=s.units.find(v=>v.id==='e4');
  // Isolate the strike without deleting the surviving army.
  u.x=7;u.y=3;u.hp=1;
  Object.assign(e,{x:8,y:3,str:300,dex:300,lck:0,path:0,type:'slashing',done:false,skills:[]});
  for(const other of s.units.filter(v=>v!==u&&v!==e&&v.x===u.x&&v.y===u.y))other.x=0;
  s.phase='enemy';assert(b.resolve(s,e,u,0,()=>.5));assert.equal(u.hp,0);
  assert.equal(u.str,previous-Math.max(1,Math.round(previous*.1)));
  assert.equal(u.wounds.length,oldCount+1);assert.equal(u.wounds.at(-1).chapter,chapter);
  for(const enemy of s.units.filter(v=>v.team==='enemy'))enemy.hp=0;
  assert.equal(b.outcome(s),'Victory');
  p=save.decodeSave(save.encodeSave(prep.nextPreparation(p)));
  const restored=prep.roster(p).find(v=>v.id===first.id);
  assert.equal(restored.str,u.str);assert.equal(restored.hp,restored.maxHP);
  assert.deepEqual(restored.wounds,u.wounds);assert(p.army.includes(restored));
  if(chapter===1){const before=restored.str;assert(inv.consumeItem(p,restored,2));assert.equal(restored.str,before+2);}
  if(chapter===2){const before=restored.str;assert(prep.train(p,restored,rules.classes,()=>0));assert(restored.str>=before);}
 }
 assert.equal(p.state.chapter,4);
 console.log('Three-chapter real defeat, wound persistence, checkpoint, booster and growth integration passed');
}

{
 const expected={'token-0':350,'token-1':850,'token-2':2200,'token-3':6000,'heal-10':40,'heal-20':60,'heal-30':90,'heal-40':130,'heal-50':180};
 for(let i=0;i<9;i++)expected['boost-'+i]=5000;
 for(const [id,price] of Object.entries(expected)){const item=shop.stock.find(v=>v.id===id);assert.equal(item.price,price);assert.equal(item.priceVerified,true);const p=prep.createPreparation(rules.classes);p.gold=price-1;assert(!shop.purchase(p,id));p.gold=price;assert(shop.purchase(p,id));assert.equal(p.gold,0);}
 assert.equal(shop.stock.filter(v=>v.priceVerified).length,18);
 console.log('All 18 documented shop prices and purchase affordability boundaries passed');
}

{
 // Independent algebraic form of July 2021 community-derived damage equation.
 for(const power of [0,20,50,100])for(const defense of [0,10,40])for(const mastery of [0,10,30,60])for(const advantage of [-10,-5,0,20,40]){
  const bonuses=(1+advantage/100)*(1+.004*mastery);
  const expected=Math.max(0,Math.round((power-defense)*bonuses+(mastery*defense/30)*(bonuses-1)+1e-9));
  const actual=r.masteryDamage(power,defense,mastery,advantage);
  // Floating point order may differ at exact half-point boundaries.
  assert(Math.abs(actual-expected)<=1);assert(Number.isInteger(actual)&&actual>=0);
 }
 for(const kind of ['combat','kill','utility']){
  let last=0;for(let level=1;level<=50;level++){const xp=prog.xpFor({level:25},{level},kind);assert(xp>=last&&xp>=1&&xp<=100);last=xp;}
 }
 console.log('Mastery algebra and relative-level XP monotonicity regression passed');
}

{
 const s=b.createBattle(),mage=s.units.find(v=>v.id==='e3'),aegis=s.units.find(v=>v.id==='w'),ally=s.units.find(v=>v.id==='f');
 s.units=[mage,aegis,ally];s.phase='enemy';
 Object.assign(mage,{x:4,y:3,mag:30,dex:300,lck:0,spd:0,path:0,done:false});
 Object.assign(aegis,{x:3,y:3,hp:200,maxHP:200,for:0,mag:0,skills:['warded-armor'],spd:0});
 Object.assign(ally,{x:2,y:3,hp:20,maxHP:100});
 assert(b.resolve(s,mage,aegis,0,()=>.5));assert(aegis.hp<200);assert.equal(b.wardMultiplier(s,ally),1.25);
 s.turn++;s.phase='player';assert.equal(b.wardMultiplier(s,ally),1.25);
 s.turn++;assert.equal(b.wardMultiplier(s,ally),1);
 console.log('Warded Armor magical hit and next-player-turn duration passed');
}

{
 const theme=await import('./theme.mjs'),inv=await import('./inventory.mjs'),pers=await import('./personal.mjs');
 assert.equal(Object.keys(theme.classNames).length,54);
 for(const c of rules.classes){assert(theme.classNames[c.id]);for(const s of c.skills??[])assert(theme.skillNames[s.id],s.id);}
 assert.equal(Object.keys(theme.skillNames).length,96);
 for(const i of inv.items)assert(theme.itemNames[i.id],i.id);
 for(const trait of pers.personalSkills)assert(theme.traitNames[trait.id]);
 for(const type of Object.keys(prog.woundStats))assert(theme.injuryNames[type]);
 assert.equal(Object.keys(theme.attackNames).length,10);
 for(const names of Object.values(theme.attackNames))assert.equal(names.length,4);
 console.log('Complete Krynn theme mappings for classes, passives, equipment, traits and injuries passed');
}

{
 const dr=await import('./draconians.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs');
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),v=s.units.find(u=>u.id==='e1'),other=s.units.find(u=>u.id==='e2');
 s.units=[a,v,other];s.extensions={draconians:true};Object.assign(a,{x:3,y:3,hp:100,maxHP:100});Object.assign(v,{x:4,y:3,hp:0,draconian:'baaz'});Object.assign(other,{x:5,y:3,hp:100,maxHP:100});
 const hurt=(u,n,type,source)=>b.extensionDamage(s,u,n,type,source);
 dr.deathThroe(s,v,a,hurt,{magical:false});assert.equal(a.petrifiedWeapon,1);assert.equal(b.weaponFor(a).power,0);
 dr.deathThroe(s,v,a,hurt,{magical:false});assert.equal(a.petrifiedWeapon,1);
 v.deathThroeTriggered=false;dr.deathThroe(s,v,a,hurt,{magical:true});assert.equal(a.petrifiedWeapon,1);
 v.deathThroeTriggered=false;v.draconian='bozak';dr.deathThroe(s,v,a,hurt,{magical:false});assert.equal(a.hp,85);assert.equal(other.hp,85);
 v.deathThroeTriggered=false;v.draconian='kapak';dr.deathThroe(s,v,a,hurt,{magical:false});a.x=4;
 assert.equal(dr.hazardLabels(s,4,3)[0].kind,'acid');dr.tickDraconianHazards(s,hurt);assert.equal(a.hp,75);dr.tickDraconianHazards(s,hurt);assert.equal(a.hp,75);
 v.deathThroeTriggered=false;v.draconian='aurak';dr.deathThroe(s,v,a,hurt,{magical:false});assert.equal(dr.hazardLabels(s,5,3)[0].kind,'burst');s.turn++;dr.tickDraconianHazards(s,hurt);assert.equal(a.hp,45);assert.equal(other.hp,65);
 s.turn++;dr.tickDraconianHazards(s,hurt);assert.equal(s.hazards.length,0);
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'draconians'));assert.equal(p.state.units.filter(u=>u.draconian).length,4);assert(maps.selectMap(p,'forest'));assert(!p.state.extensions);assert(!p.state.units.some(u=>u.draconian));assert.equal(p.state.units.find(u=>u.id==='e1').maxHP,30);
 console.log('Draconian death effects, duplicate prevention, hazard timing and baseline reset passed');
}

{
 const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),e=s.units.find(u=>u.id==='e1');
 s.units=[a,e];Object.assign(a,{x:4,y:2,mov:3,flying:true});Object.assign(e,{x:6,y:2});
 const ground=b.reachable(s,a);assert(!ground.has('7,2'));assert(!ground.has('5,2'));
 s.extensions={flight:true};const air=b.reachable(s,a);
 assert(air.has('7,2'));assert(!air.has('5,2'));assert(!air.has('6,2'));assert(!air.has('8,2'));
 a.bound=true;assert.deepEqual([...b.reachable(s,a)],['4,2']);
 const terrain=await import('./terrain.mjs');assert.equal(terrain.traversalCost(s,a,2,0),1);assert.equal(terrain.traversalCost(s,a,-1,0),Infinity);
 const p=prep.createPreparation(rules.classes),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs');assert(enc.selectEncounter(p,'sivak'));assert(p.state.units.find(u=>u.id==='e1').flying);assert(maps.selectMap(p,'river'));assert(!p.state.units.some(u=>u.flying));assert(!p.state.extensions);
 console.log('Flight obstacle crossing, occupied landing exclusion, movement budget and baseline isolation passed');
}

{
 const enc=await import('./encounters.mjs'),terrain=await import('./terrain.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'dragon'));
 const s=p.state,d=s.units.find(u=>u.id==='e1');assert.equal(r.footprint(d).length,4);
 assert(terrain.landingLegal(s,d,d.x,d.y));
 for(const tile of r.footprint(d))assert.equal(b.at(s,tile.x,tile.y),d);
 assert.equal(r.distance({...d,x:4,y:3},{x:6,y:4}),1);
 assert.equal(r.anchorDistance({...d,x:4,y:3},{x:6,y:4}),3);
 assert(!terrain.landingLegal(s,d,terrain.width(s)-1,0));
 for(const key of b.reachable(s,d)){const [x,y]=key.split(',').map(Number);assert(terrain.landingLegal(s,d,x,y));}
 console.log('Large creature spawn, occupancy, nearest-edge distance and landing regression passed');
}

{
 const dragons=await import('./dragons.mjs'),s=b.createBattle(),d=s.units.find(u=>u.id==='e1'),a=s.units.find(u=>u.id==='f'),friend=s.units.find(u=>u.id==='e2');
 s.units=[d,a,friend];s.extensions={dragonBreath:true};s.phase='enemy';
 Object.assign(d,{dragon:'red',size:2,x:1,y:1,done:false});
 Object.assign(a,{size:2,x:4,y:1,maxHP:100,hp:100});
 Object.assign(friend,{x:3,y:2,maxHP:100,hp:100});
 const aim={x:4,y:2},p=dragons.breathPreview(s,d,aim);assert(p);
 assert.equal(dragons.breathTargets(s,d,p.tiles).length,2);
 assert(dragons.scheduleBreath(s,d,aim));assert(d.done);assert.equal(dragons.breathWarnings(s,4,2).length,1);
 const hurt=(v,n,type,source)=>b.extensionDamage(s,v,n,type,source);
 assert(!dragons.resolveBreath(s,d,hurt));s.turn++;d.done=false;
 assert(dragons.resolveBreath(s,d,hurt));assert.equal(a.hp,75);assert.equal(friend.hp,75);assert(d.done);
 d.done=false;assert(!dragons.breathPreview(s,d,aim));s.turn=d.breathReady;assert(dragons.breathPreview(s,d,aim));
 assert(dragons.scheduleBreath(s,d,aim));d.hp=0;s.turn++;assert(!dragons.resolveBreath(s,d,hurt));assert.equal(a.hp,75);
 console.log('Dragon breath telegraph, friendly fire, footprint deduplication, cooldown and death cancellation passed');
}

{
 const dr=await import('./dragons.mjs'),enc=await import('./encounters.mjs'),terrain=await import('./terrain.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'dragonrider'));const u=p.army[0],before=[u.level,u.maxHP,u.classId,...u.upgrades];assert(dr.mountDragon(p,u));assert.deepEqual([u.level,u.maxHP,u.classId,...u.upgrades],before);assert(terrain.landingLegal(p.state,u,u.x,u.y));assert(!dr.mountDragon(p,p.army[1]));assert(dr.dismount(u));assert(!u.size);
 const s=b.createBattle(),a=s.units.find(v=>v.id==='f'),d=s.units.find(v=>v.id==='e1');s.units=[a,d];s.extensions={dragonFear:true,dragonlance:true};Object.assign(a,{x:3,y:3,for:20,classProfile:{family:'spear',type:'piercing'},dragonlance:'lesserFoot'});Object.assign(d,{x:4,y:3,dragon:'red'});
 dr.applyDragonFear(s,()=>.9);assert(dr.frightened(s,a));assert.equal(dr.fearResistance(a),.5);s.turn++;a.fearless=true;dr.applyDragonFear(s,()=>.99);assert(!dr.frightened(s,a));a.fearless=false;dr.applyDragonFear(s,()=>0);assert(!dr.frightened(s,a));
 assert.equal(dr.lanceMultiplier(s,a,d,0),1.25);a.dragonlance='greaterFoot';assert.equal(dr.lanceMultiplier(s,a,d,0),1.5);a.mountedDragon='silver';assert.equal(dr.lanceMultiplier(s,a,d,0),1);a.dragonlance='greaterMounted';assert.equal(dr.lanceMultiplier(s,a,d,0),1.75);delete d.dragon;assert.equal(dr.lanceMultiplier(s,a,d,0),1);d.dragon='red';a.classProfile.family='sword';assert.equal(dr.lanceMultiplier(s,a,d,0),1);
 console.log('Dragon mount, fear immunity and resistance, and dragonlance eligibility tests passed');
}

{
 const t=await import('./tactics.mjs'),s=b.createBattle(),a=s.units.find(u=>u.id==='w'),e=s.units.find(u=>u.id==='e3');
 s.units=[a,e];s.extensions={tactics:true};Object.assign(a,{x:2,y:3,level:10,tier:2,classId:'magician',techniques:['web']});Object.assign(e,{x:4,y:3,level:10,tier:2,classId:'magician',techniques:['web']});
 assert.equal(t.capacity(a),1);assert.deepEqual(t.equippedTechniques(a),['web']);assert.equal(t.capacity({...a,level:9}),0);assert.equal(t.capacity({...a,level:30,tier:3}),2);
 assert(t.useTechnique(s,a,'web',{x:4,y:3}));assert(a.done);assert.equal(b.movement(e,s),0);assert(!t.ready(s,a,'web'));s.turn++;a.done=false;assert(!t.status(s,e,'web'));assert(!t.previewTechnique(s,a,'web',{x:4,y:3}));
 s.turn=5;s.phase='enemy';e.done=false;assert(t.useTechnique(s,e,'web',{x:2,y:3}));s.turn++;s.phase='player';assert.equal(b.movement(a,s),0);s.turn++;assert(!t.status(s,a,'web'));assert(a.controlUntil>=s.turn);
 console.log('Shared player/enemy technique access, action cost, web expiry and control resistance passed');
}

{
 const t=await import('./tactics.mjs'),terrain=await import('./terrain.mjs');
 const specs={grease:'arcanist',web:'magician',gust:'battlemage',firewall:'pyromancer',dimension:'wizard',dispel:'aegis',shield:'knight',rally:'knight',caltrops:'drifter',suppress:'archer',smoke:'stalker',hamstring:'duelist',bless:'priest',inspire:'gale'};
 for(const [id,cls] of Object.entries(specs)){
  for(const team of ['ally','enemy']){
   const s=b.createBattle(),a=s.units.find(u=>u.id==='f'),v=s.units.find(u=>u.id==='r'),e=s.units.find(u=>u.id==='e1');
   s.units=[a,v,e];s.extensions={tactics:true,dragonFear:true};s.phase=team==='ally'?'player':'enemy';
   Object.assign(a,{team,x:2,y:3,tier:3,level:30,classId:cls,techniques:[id]});Object.assign(v,{team,x:2,y:4,hp:100,maxHP:100,fearUntil:1});Object.assign(e,{team:team==='ally'?'enemy':'ally',x:3,y:3,hp:100,maxHP:100,tacticalStatus:{bless:1}});
   const self=['shield','rally','bless','inspire'].includes(id),aim=self?{x:2,y:3}:id==='dimension'||id==='smoke'?{x:2,y:4}:{x:3,y:3},dest=id==='dimension'?{x:1,y:4}:null;
   assert(t.previewTechnique(s,a,id,aim,dest),id+' '+team+' preview');assert(t.useTechnique(s,a,id,aim,dest));assert(a.done);assert(!t.ready(s,a,id));assert.equal(a.tacticalReady[id],1+t.techniques[id].cooldown);
   if(id==='grease'||id==='caltrops')assert.equal(terrain.traversalCost(s,e,3,3),terrain.movementCost(s,3,3)+1);
   if(id==='web')assert.equal(b.movement(e,s),0);
   if(id==='suppress'||id==='hamstring')assert.equal(b.movement(e,s),e.mov-2);
   if(id==='gust')assert.equal(e.x,4);
   if(id==='dimension')assert.equal(v.x,1);
   if(id==='dispel')assert(!t.status(s,e,'bless'));
   if(id==='rally')assert.equal(v.fearUntil,0);
   if(['shield','smoke','bless','inspire'].includes(id))assert(t.status(s,v,id));
   if(id==='firewall'){s.phase=team==='ally'?'enemy':'player';t.tickTactics(s,(v,n,type,source)=>b.extensionDamage(s,v,n,type,source));assert.equal(e.hp,85);t.tickTactics(s,(v,n,type,source)=>b.extensionDamage(s,v,n,type,source));assert.equal(e.hp,85);}
  }
 }
 console.log('All fourteen techniques exercised for both factions: 28 focused cases passed');
}

{
 const bonds=await import('./bonds.mjs'),s=b.createBattle(),a=s.units.find(u=>u.id==='f'),e=s.units.find(u=>u.id==='e1'),friends=s.units.filter(u=>u.team==='ally'&&u!==a).slice(0,3);
 s.units=[a,e,...friends];s.extensions={bonds:true};
 Object.assign(a,{x:3,y:3,aspect:'faine',skills:['zealous-rush'],str:40,dex:10});Object.assign(e,{x:4,y:3,hp:100,maxHP:100,def:0,dex:10});
 friends.forEach((v,i)=>Object.assign(v,{x:2+i,y:2,hp:20,maxHP:20}));
 const initial=b.forecast(a,e,0,s).rawDamage;
 for(let i=0;i<3;i++)assert(bonds.setBond(a,friends[i],['C','B','A'][i]));
 assert(friends.every(v=>bonds.isBonded(a,v)&&bonds.isBonded(v,a)));
 assert.deepEqual(bonds.bondBonus(s,a),{hit:5,dodge:5,rank:3});assert(b.forecast(a,e,0,s).rawDamage>initial);
 const enhanced=b.forecast(a,e,0,s);delete s.extensions;
 assert.equal(b.forecast(a,e,0,s).rawDamage,enhanced.rawDamage);assert.deepEqual(bonds.bondBonus(s,a),{hit:0,dodge:0,rank:0});
 s.extensions={bonds:true};const mov=b.movement(a,s);friends[0].hp=1;assert.equal(b.movement(a,s),mov+3);friends[0].hp=0;assert.equal(b.movement(a,s),mov);
 friends[2].x=9;assert.deepEqual(bonds.bondBonus(s,a),{hit:5,dodge:0,rank:2});assert(bonds.setBond(a,friends[1],'C'));assert.deepEqual(bonds.bondBonus(s,a),{hit:0,dodge:0,rank:1});
 assert(bonds.setBond(a,friends[1],'none'));assert(!bonds.isBonded(a,friends[1]));assert(!bonds.isBonded(friends[1],a));assert.equal(bonds.bondBonus(s,a).rank,0);
 console.log('C+ legacy bond effects, independent generic bonuses, strongest-rank cap, range, death and downgrade passed');
}

{
 const s=b.createBattle(),u=s.units[0];
 s.waygates=[{id:'A',ends:[{x:2,y:3},{x:6,y:3}]}];
 assert(b.reachable(s,u).has('2,3'));
 assert.deepEqual(b.movementDestination(s,u,2,3),{x:6,y:3,moved:1,gate:'A'});
 assert(b.enemyTiles(s,u).has('6,3'));
 u.x=6;u.y=3;
 assert.deepEqual(b.movementDestination(s,u,6,3),{x:6,y:3,moved:0});
 u.x=1;u.y=3;
 const blocker=s.units.find(v=>v.team==='enemy');blocker.x=6;blocker.y=3;
 assert.equal(b.movementDestination(s,u,2,3),null);
 assert(!b.reachable(s,u).has('2,3'));
 console.log('Paired Waygate movement, AI destinations, no bounce and blocked exit tests passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs'),terrain=await import('./terrain.mjs');
 const p=prep.createPreparation(rules.classes),budget=p.state.units.filter(u=>u.team==='enemy').reduce((n,u)=>n+u.maxHP,0);
 assert(enc.selectEncounter(p,'aspect'));
 let heads=p.state.units.filter(u=>u.aspectHead);
 assert.equal(heads.length,5);
 assert.equal(new Set(heads.map(u=>u.x+','+u.y)).size,5);
 assert(heads.every(u=>terrain.landingLegal(p.state,u,u.x,u.y)));
 assert.equal(heads.reduce((n,u)=>n+u.maxHP,0),budget);
 assert(maps.selectMap(p,'forest'));
 assert.equal(p.state.units.filter(u=>u.team==='enemy').length,4);
 assert(!p.state.units.some(u=>u.aspectHead||u.sharedHealth));
 assert(enc.selectEncounter(p,'aspect'));
 const s=prep.launch(p);heads=s.units.filter(u=>u.aspectHead);
 const hp=heads[0].hp;enc.initSharedHealth(s);assert.equal(heads[0].hp,hp);
 heads[2].hp-=5;enc.syncSharedHealth(s,heads[2]);assert(heads.every(u=>u.hp===hp-5));
 heads[4].hp=0;enc.syncSharedHealth(s,heads[4]);assert(heads.every(u=>u.hp===0));assert.equal(b.outcome(s),'Victory');
 console.log('Aspect segmented boss shared pool, map reset and victory tests passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs'),evt=await import('./events.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'destroy'));
 assert.equal(p.state.units.filter(u=>u.structure).length,2);
 assert(maps.selectMap(p,'forest'));assert(!p.state.units.some(u=>u.structure));assert.equal(p.state.objective.kind,'rout');
 assert(enc.selectEncounter(p,'destroy'));const s=prep.launch(p),targets=s.units.filter(u=>u.structure),a=s.units.find(u=>u.team==='ally');
 const z=targets[0];a.x=z.x-1;a.y=z.y;
 assert(!b.canAttack(z,a));assert(b.canAttack(a,z));
 z.hp=1;assert(b.resolve(s,a,z,a.path,()=>0));assert.equal(z.hp,0);
 assert(evt.matches(s,{kind:'destroyed',id:z.id}));assert.equal(b.outcome(s),null);
 targets[1].hp=0;assert.equal(b.outcome(s),'Victory');
 assert(s.units.some(u=>u.team==='enemy'&&!u.structure&&u.hp>0));
 console.log('Destructible objectives: normal combat, no retaliation, reset and victory passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'deployment'));
 const [a,b,c,d,e]=prep.roster(p);
 assert.equal(prep.deploymentError(p),'');
 assert(!prep.setDeployed(p,a,false));
 assert(!prep.setDeployed(p,e,true));
 assert(!prep.deployAt(p,a,1,0));
 assert(!prep.deployAt(p,b,1,1));
 assert(!prep.deployAt(p,c,0,0));
 assert(prep.setDeployed(p,d,false));assert(prep.setDeployed(p,e,true));
 assert.equal(prep.deploymentError(p),'');
 e.deployed=false;a.deployed=false;assert(prep.deploymentError(p));assert.equal(prep.launch(p),null);a.deployed=true;
 assert(maps.selectMap(p,'forest'));assert(!p.state.deployment);assert(prep.roster(p).every(u=>u.deployed));
 assert(enc.selectEncounter(p,'deployment'));const s=prep.launch(p);assert(s);assert.equal(s.units.filter(u=>u.team==='ally').length,4);assert.equal(p.army.length,6);
 console.log('Deployment cap, fixed positions, split zones, mandatory units and roster persistence passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),obj=await import('./objectives.mjs'),terrain=await import('./terrain.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'arrivals'));const s=prep.launch(p);assert(s);
 const valid=(x,y)=>Number.isFinite(terrain.movementCost(s,x,y));
 s.turn=1;obj.spawnReinforcements(s,valid);assert(!s.units.some(u=>u.scriptedArrival));
 s.turn=2;obj.spawnReinforcements(s,valid);const join=s.units.find(u=>u.id==='arrival-mage');assert(join&&join.team==='ally'&&!join.done);
 obj.spawnReinforcements(s,valid);assert.equal(s.units.filter(u=>u.id===join.id).length,1);
 s.turn=3;obj.spawnReinforcements(s,valid);assert(s.units.some(u=>u.id==='arrival-aid'));
 for(const e of s.units.filter(u=>u.team==='enemy'))e.hp=0;
 assert.equal(b.outcome(s),'Victory');const next=prep.nextPreparation(p);assert(next.army.some(u=>u.id===join.id));assert(!next.army.some(u=>u.id==='arrival-aid'));
 console.log('Scheduled allied arrivals, duplicate prevention and permanent versus temporary roster persistence passed');
}

{
 const obj=await import('./objectives.mjs');
 const s=b.createBattle(),enemies=s.units.filter(u=>u.team==='enemy');
 s.objective={kind:'timed-rout',turns:9};s.completedTurns=8;assert.equal(b.outcome(s),null);
 s.completedTurns=9;assert.equal(b.outcome(s),'Defeat');
 s.completedTurns=8;for(const u of enemies)u.hp=0;assert.equal(b.outcome(s),'Victory');
 s.objective={kind:'defend',turns:7};s.completedTurns=6;assert.equal(b.outcome(s),null);s.completedTurns=7;assert.equal(b.outcome(s),'Victory');
 const p=b.createBattle(),e=p.units.filter(u=>u.team==='enemy');p.objective={kind:'protect-assets',ids:e.map(u=>u.id)};
 e[0].size=2;p.protectedAssets=[{name:'Aqueduct',hp:10,maxHP:10,mode:'occupying',damagePerEnemy:2,tiles:[{x:e[0].x,y:e[0].y},{x:e[0].x+1,y:e[0].y}],attackerIds:[e[0].id]}];
 p.completedTurns=1;obj.tickProtectedAssets(p);assert.equal(p.protectedAssets[0].hp,8);
 obj.tickProtectedAssets(p);assert.equal(p.protectedAssets[0].hp,8);
 p.protectedAssets[0].mode='surviving';p.completedTurns=2;obj.tickProtectedAssets(p);assert.equal(p.protectedAssets[0].hp,6);
 e[0].hp=0;p.completedTurns=3;obj.tickProtectedAssets(p);assert.equal(p.protectedAssets[0].hp,6);
 p.protectedAssets[0].hp=0;assert.equal(b.outcome(p),'Defeat');
 console.log('Timed objectives and protected asset pressure, footprint deduplication and round idempotence passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),evt=await import('./events.mjs'),rw=await import('./rewards.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'relic'));const s=prep.launch(p),u=s.units.find(v=>v.team==='ally');
 u.x=3;u.y=3;assert(rw.interact(s,u,'relic'));evt.runEvents(s);evt.runEvents(s);
 assert.equal(s.environmentalHazards.length,1);assert.equal(s.objective.kind,'escape-one');
 u.hp=2;s.completedTurns=1;evt.tickEnvironmentalHazards(s);assert.equal(u.hp,1);evt.tickEnvironmentalHazards(s);assert.equal(u.hp,1);
 const q=prep.createPreparation(rules.classes);assert(enc.selectEncounter(q,'mirror'));const a=prep.roster(q)[0];a.str+=5;a.aspect='chamden';a.upgrades[0]=2;prep.roster(q)[1].deployed=false;
 const m=prep.launch(q);assert(m);const v=m.units.find(u=>u.mirrorOf===a.id);assert(v);assert.equal(v.str,a.str);assert.equal(v.upgrades[0],2);assert(!v.aspect);assert.equal(m.units.filter(u=>u.team==='enemy').length,5);v.upgrades[0]=0;assert.equal(a.upgrades[0],2);
 console.log('Relic trap activation, nonlethal hazard and final roster mirror tests passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),dr=await import('./dragons.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'aspect'));const s=prep.launch(p);
 const head=s.units.find(u=>u.bossActions),segments=s.units.filter(u=>u.passiveSegment),allies=s.units.filter(u=>u.team==='ally');
 assert.equal(segments.length,4);assert.equal(head.bossActions,2);
 assert(segments.every(u=>!b.canAttack(u,allies[0])));assert(b.canAttack(head,allies[0]));
 assert.equal(b.forecast(head,allies[0],head.path,s).crit,0);
 const hp=head.hp;b.extensionDamage(s,segments[0],1,'fire',allies[0]);assert.equal(head.hp,hp-1);assert(segments.every(u=>u.hp===head.hp));
 for(const u of allies){u.hp=u.maxHP=1000;u.def=u.for=100;u.str=u.mag=1;}
 const marked=allies[0],safe=allies[1];head.pendingBreath={tiles:[{x:marked.x,y:marked.y}],due:s.turn,fraction:.2,name:'Manifestation Breath'};
 assert(dr.breathWarnings(s,marked.x,marked.y).length);assert(!dr.breathWarnings(s,safe.x,safe.y).length);
 const exchanges=[];b.enemyPhase(s,()=>.99,x=>exchanges.push(x));
 assert.equal(exchanges.length,2);assert(exchanges.every(x=>x.units[0].id===head.id));
 assert.equal(marked.hp,800);assert.equal(safe.hp,1000);
 assert.equal(head.pendingBreath.due,s.turn);
 console.log('Segmented boss two actions, passive sections, critical suppression, shared hazard HP and breath warnings passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),evt=await import('./events.mjs'),rw=await import('./rewards.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'liberation'));const s=prep.launch(p);assert(s);
 const prisoners=s.units.filter(v=>v.protectedNpc),a=s.units.find(v=>v.team==='ally');
 assert.equal(prisoners.length,2);assert.equal(s.objective.kind,'liberate');
 const enemies=s.units.filter(v=>v.team==='enemy');for(const e of enemies)e.hp=0;
 assert.equal(b.outcome(s),null);
 for(const [i,cell] of s.objects.filter(v=>v.kind==='prison').entries()){
  a.x=cell.x-1;a.y=cell.y;a.done=false;assert(rw.interact(s,a,cell.id));evt.runEvents(s);
  if(i===0)assert.equal(s.objective.kind,'liberate');
 }
 assert.equal(s.objective.kind,'escape-one');assert(prisoners.every(v=>v.team==='ally'&&v.scriptedArrival));
 assert.equal(b.outcome(s),null);
 const q=prep.createPreparation(rules.classes);assert(enc.selectEncounter(q,'reach'));const t=prep.launch(q),npc=t.units.find(v=>v.protectedNpc),u=t.units.find(v=>v.team==='ally');
 npc.hp=0;assert.equal(b.outcome(t),'Defeat');npc.hp=npc.maxHP;
 u.x=npc.x-1;u.y=npc.y;evt.runEvents(t);assert.equal(t.objective.kind,'escape-one');assert.equal(npc.permanentArrival,false);
 console.log('Staged liberation, protected NPC failure and extraction transitions passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),evt=await import('./events.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'ritual'));
 const hero=prep.roster(p)[0];assert(!prep.setDeployed(p,hero,false));assert(!prep.deployAt(p,hero,0,0));
 const s=prep.launch(p);assert(s);const boss=s.units.find(u=>u.id==='e1'),guards=s.units.filter(u=>u.team==='enemy'&&u!==boss);
 assert(!b.canAttack(boss,hero));assert.equal(b.outcome(s),null);
 boss.hp-=5;const before=boss.hp,loss=Math.floor(boss.maxHP*.2);
 guards[0].hp=0;evt.runEvents(s);assert.equal(boss.hp,before-loss);evt.runEvents(s);assert.equal(boss.hp,before-loss);
 guards[1].hp=0;guards[2].hp=0;evt.runEvents(s);assert.equal(boss.hp,before-3*loss);
 assert.equal(b.outcome(s),null);boss.hp=1;
 s.events.push({id:'final-ritual',trigger:{kind:'defeated',id:guards[0].id},actions:[{kind:'weaken-boss',id:boss.id,damage:10,nonlethal:true}]});
 evt.runEvents(s);assert.equal(boss.hp,1);boss.hp=0;assert.equal(b.outcome(s),'Victory');
 console.log('Ritual boss fixed deployment, nonretaliation, additive health loss, one-shot events and victory passed');
}

{
 const obj=await import('./objectives.mjs'),prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'pincer'));const s=prep.launch(p);assert(s);
 const w=s.waves[0];s.turn=1;obj.queueWaves(s);assert.equal(w.emitted,0);
 s.turn=2;obj.queueWaves(s);assert.equal(w.emitted,1);assert.equal(s.reinforcements.length,2);
 obj.queueWaves(s);assert.equal(s.reinforcements.length,2);
 obj.spawnReinforcements(s,()=>false);assert(s.reinforcements.every(r=>!r.spawned));
 obj.spawnReinforcements(s,()=>true);assert(s.reinforcements.every(r=>r.spawned));
 s.turn=5;obj.queueWaves(s);assert.equal(w.emitted,2);assert.equal(new Set(s.reinforcements.map(r=>r.unit.id)).size,4);
 s.turn=8;obj.queueWaves(s);assert.equal(w.emitted,2);
 s.completedTurns=7;assert.equal(b.outcome(s),null);
 s.completedTurns=8;assert.equal(b.outcome(s),'Victory');
 const runner=s.units.find(u=>u.interceptRunner);runner.escaped=true;assert.equal(b.outcome(s),'Defeat');
 const q=prep.createPreparation(rules.classes);assert(enc.selectEncounter(q,'waves'));const t=prep.launch(q);assert(t);
 t.turn=11;obj.queueWaves(t);assert.equal(t.waves[0].emitted,4);
 t.units.find(u=>u.id===t.objective.ids[0]).hp=0;assert.equal(b.outcome(t),'Victory');
 const z=prep.createPreparation(rules.classes);assert(enc.selectEncounter(z,'waves'));assert(maps.selectMap(z,'forest'));assert(!z.state.waves);
 console.log('Recurring waves, blocked arrivals, unique IDs, passage failure and boss victory passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),rw=await import('./rewards.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'linkedhealers'));const s=prep.launch(p);assert(s);
 const linked=s.units.filter(u=>u.sharedHealth==='projections');assert.equal(linked.length,2);
 b.extensionDamage(s,linked[0],10,'fire',s.units.find(u=>u.team==='ally'));
 assert.equal(linked[0].hp,linked[1].hp);
 const hp=linked[0].hp;assert.equal(b.healLinked(s,linked[1],4),4);assert(linked.every(u=>u.hp===hp+4));
 assert.equal(b.healLinked(s,linked[0],10000),linked[0].maxHP-hp-4);assert(linked.every(u=>u.hp===u.maxHP));
 const q=prep.createPreparation(rules.classes);assert(enc.selectEncounter(q,'gateworks'));const t=prep.launch(q);assert(t);
 for(const e of t.units.filter(u=>u.team==='enemy'))e.hp=0;assert.equal(b.outcome(t),null);
 const a=t.units.find(u=>u.team==='ally'),crank=t.objects.find(o=>o.kind==='crank');a.x=crank.x-1;a.y=crank.y;assert(rw.interact(t,a,crank.id));assert.equal(b.outcome(t),'Victory');
 // Campaign-only two-crank rule: one activation is insufficient, even if enemies are gone.
 t.objective={...t.objective,kind:'activate-all'};assert.equal(b.outcome(t),null);
 const other=t.objects.find(o=>o.kind==='crank'&&o.id!==crank.id);a.done=false;a.x=other.x-1;a.y=other.y;assert(rw.interact(t,a,other.id));assert.equal(b.outcome(t),'Victory');
 t.objective={...t.objective,kind:'occupy-gates'};
 const holder=t.units.find(u=>u.team==='ally'&&u!==a);assert(holder);
 a.x=crank.x;a.y=crank.y;holder.x=other.x-1;holder.y=other.y;
 assert.equal(b.outcome(t),null,'Previous activation must not count');
 holder.x=other.x;assert.equal(b.outcome(t),'Victory');
 holder.x--;assert.equal(b.outcome(t),null,'Leaving a mechanism releases it');
 holder.x++;const holderHP=holder.hp;holder.hp=0;assert.equal(b.outcome(t),null,'Fallen holder releases mechanism');holder.hp=holderHP;
 holder.team='enemy';assert.equal(b.outcome(t),null,'Enemy cannot hold mechanism');holder.team='ally';
 assert.equal(b.outcome(t),'Victory');

 const z=prep.createPreparation(rules.classes);assert(enc.selectEncounter(z,'crystals'));const v=prep.launch(z);assert(v);
 const boss=v.units.find(u=>u.crystalLink),foci=v.units.filter(u=>u.structure);
 assert.equal(foci.length,3);assert(Math.abs(b.crystalPower(v,boss)-1.45)<1e-9);
 foci[0].hp=0;assert(Math.abs(b.crystalPower(v,boss)-1.3)<1e-9);
 for(const f of foci)f.hp=0;assert.equal(b.crystalPower(v,boss),1);assert.equal(b.outcome(v),null);
 boss.hp=0;assert.equal(b.outcome(v),'Victory');
 console.log('Linked healing, alternative mechanisms and crystal empowerment passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),obj=await import('./objectives.mjs'),inv=await import('./inventory.mjs'),terrain=await import('./terrain.mjs');
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'arrivals'));const s=prep.launch(p);
 s.turn=2;obj.spawnReinforcements(s,(x,y)=>Number.isFinite(terrain.movementCost(s,x,y)));
 const u=s.units.find(v=>v.id==='arrival-mage');assert(u&&!p.army.includes(u));u.hp=1;u.inventory[1]='heal-20';
 assert(inv.eligible(p,u));assert(inv.consumeItem(p,u,1));assert(u.hp>1&&u.done);assert(!inv.eligible(p,u));
 s.turn=3;obj.spawnReinforcements(s,(x,y)=>Number.isFinite(terrain.movementCost(s,x,y)));
 const temp=s.units.find(v=>v.id==='arrival-aid');assert(temp);temp.hp=1;temp.inventory[1]='heal-20';assert(inv.consumeItem(p,temp,1));
 console.log('Permanent and temporary scripted allies may consume inventory during battle');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),maps=await import('./maps.mjs');
 const ids=Object.keys(enc.encounters);
 const snapshot=s=>JSON.parse(JSON.stringify({terrain:s.terrain,objective:s.objective,objects:s.objects,events:s.events,reinforcements:s.reinforcements,waves:s.waves,extensions:s.extensions,deployment:s.deployment,protectedAssets:s.protectedAssets,mirrorArmy:s.mirrorArmy,speedBonus:s.speedBonus,units:s.units.map(({aspectBase,structureBase,tacticalBase,draconianBase,...u})=>u)}));
 const expected=new Map(ids.map(id=>{const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,id),id);return [id,snapshot(p.state)];}));
 let count=0;
 for(const from of ids)for(const to of ids){
  const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,from),from);assert(enc.selectEncounter(p,to),from+' -> '+to);
  assert.deepEqual(snapshot(p.state),expected.get(to),from+' -> '+to+' leaked encounter state');
  assert.equal(prep.deploymentError(p),'',from+' -> '+to+' invalid deployment');count++;
 }
 console.log(count+' ordered encounter transitions (including reselection) tested against fresh setup');
}

{
 const prep=await import('./preparation.mjs'),camp=await import('./campaign.mjs'),save=await import('./save.mjs');
 const p=prep.createCampaign(rules.classes);assert.equal(p.army.length,4);assert.equal(p.state.campaignChapter,1);assert(p.army.every(u=>u.personalSkill));assert(!prep.train(p,p.army[0],rules.classes));
 assert.equal(prep.launch(p),null);assert((await import('./narrative-state.mjs')).chooseNarrative(p,'justice_mercy'));
 const s=prep.launch(p);assert(s);for(const u of s.units.filter(u=>u.team==='enemy'))u.hp=0;
 const q=prep.nextPreparation(p);assert(q);assert.equal(q.state.campaignChapter,2);assert.equal(q.army.length,6);assert(q.gold>p.gold);assert.equal(save.decodeSave(save.encodeSave(q)).state.campaignChapter,2);
 const u=structuredClone(q.campaignTemplates[0]);camp.developUnit(u,32,rules.classes,['knight','champion']);assert.equal(u.level,32);assert.equal(u.tier,3);assert.equal(u.classId,'champion');assert(u.maxHP>q.campaignTemplates[0].maxHP);
 console.log('Campaign entry, first transition, checkpoint and deterministic promotion passed');
}

{
 const prep=await import('./preparation.mjs'),camp=await import('./campaign.mjs'),terrain=await import('./terrain.mjs'),save=await import('./save.mjs');
 const {chapters}=await import('./campaign-data.mjs');
 let p=prep.createCampaign(rules.classes);
 for(const c of chapters){
  assert.equal(p.state.campaignChapter,c.chapter);
  assert.equal(prep.deploymentError(p),'','Chapter '+c.chapter+' deployment');
  assert.equal(new Set(p.army.map(u=>u.id)).size,p.army.length);
  assert(p.army.every(u=>u.personalSkill&&u.level>=1));
  const saved=save.decodeSave(save.encodeSave(p));assert.equal(saved.state.campaignChapter,c.chapter);
  assert((await import('./narrative-state.mjs')).chooseNarrative(p,(await import('./campaign-choices.mjs')).choiceDefinitions[c.chapter-1].options[0].flag));
  const s=prep.launch(p);assert(s,'Chapter '+c.chapter+' launch');
  const enemies=s.units.filter(u=>u.team==='enemy');assert.equal(enemies.length,c.chapter===15?s.units.filter(u=>u.team==='ally').length:s.campaignFormation.target,'Chapter '+c.chapter+' enemy count');
  for(const u of s.units)assert(terrain.landingLegal(s,u,u.x,u.y),'Chapter '+c.chapter+' invalid footprint '+u.id);
  if([19,21,27].includes(c.chapter))assert(enemies.some(u=>u.dragon&&u.size===2),'Missing dragon '+c.chapter);
  if(c.chapter===28)assert.equal(enemies.find(u=>u.crystalLink).crystalLink.ids.length,8);
  // Synthetic victory: checks transition plumbing, not battle difficulty.
  s.objective={kind:'boss',ids:enemies.map(u=>u.id)};s.protectedAssets=[];for(const u of enemies)u.hp=0;
  const next=prep.nextPreparation(p);
  if(c.chapter===28){assert.equal(next,null);break;}
  assert(next,'Transition after '+c.chapter);assert(next.gold>=p.gold);p=next;
 }
 console.log('All 28 campaign setups, legal deployments, enemy counts, saves and synthetic victory transitions passed');
}

{
 const prep=await import('./preparation.mjs'),eng=await import('./engine.mjs'),cv=await import('./convictions.mjs'),save=await import('./save.mjs');
 const p=prep.createCampaign(rules.classes);
 let checked=0;
 for(const base of p.campaignTemplates)for(const [tier,level] of [[1,10],[2,30]])for(let conviction=-100;conviction<=100;conviction++){
  const u={...structuredClone(base),tier,level,conviction};
  const all=rules.classes.filter(c=>c.tree===u.tree&&c.tier===tier+1);
  const opts=eng.promotionOptions(u,rules.classes);
  assert(opts.length>=2,base.name+' tier '+tier+' conviction '+conviction);
  for(const c of all){assert.equal(opts.some(v=>v.id===c.id),cv.convictionAllows(u,c.id));if(!cv.convictionAllows(u,c.id))assert.throws(()=>eng.promote(u,c.id,rules.classes));}
  assert.equal(eng.promotionOptions({...u,campaignProtagonist:false},rules.classes).length,4);
  checked++;
 }
 const cael=p.army.find(u=>u.id==='w');cael.level=10;cv.changeConviction(cael,-50);
 assert(!prep.choosePromotion(p,cael,'conjurer',rules.classes));
 assert(prep.choosePromotion(p,cael,'battlemage',rules.classes));
 const before=JSON.stringify({...cael,affiliation:null,conviction:null});
 assert(cv.setAffiliation(cael,'Black Robes'));cv.changeConviction(cael,150);
 assert.equal(JSON.stringify({...cael,affiliation:null,conviction:null}),before);
 assert.equal(cael.conviction,100);
 const loaded=save.decodeSave(save.encodeSave(p));assert.equal(loaded.army.find(u=>u.id==='w').affiliation,'Black Robes');assert.equal(loaded.army.find(u=>u.id==='w').conviction,100);
 console.log(checked+' conviction/tier cases; promotion eligibility, unrestricted recruits, affiliation independence and save persistence passed');
}

{
 const ns=await import('./narrative-state.mjs'),defs=await import('./campaign-choices.mjs'),prep=await import('./preparation.mjs'),save=await import('./save.mjs'),dr=await import('./campaign-allies.mjs'),bo=await import('./bonds.mjs');
 const data=JSON.parse((await import('node:fs')).readFileSync(new URL('./campaign-dependencies.json',import.meta.url),'utf8'));
 assert.equal(defs.choiceDefinitions.length,28);assert.equal(Object.keys(data.factions).length,6);assert.equal(Object.keys(data.world).length,4);
 for(const d of defs.choiceDefinitions)for(const o of d.options){
  const n=ns.createNarrativeState();assert(o.effects.some(e=>e.delta>0));assert(o.effects.some(e=>e.delta<0));
  assert(ns.recordChoice(n,d.chapter,o.flag));assert(!ns.recordChoice(n,d.chapter,o.flag));ns.resolveDue(n,28);const before=JSON.stringify(n);ns.resolveDue(n,28);assert.equal(JSON.stringify(n),before);assert.equal(n.applied.length,o.effects.length);
 }
 const p=prep.createCampaign(rules.classes);assert(ns.chooseNarrative(p,'justice_mercy'));assert(!ns.chooseNarrative(p,'justice_strict'));assert.equal(p.army.find(u=>u.id==='f').conviction,12);assert(p.narrative.pending.length>0);
 const checkpoint=save.decodeSave(save.encodeSave(p));assert.deepEqual(checkpoint.narrative,p.narrative);
 const s=prep.launch(p);assert(s);for(const u of s.units.filter(u=>u.team==='enemy'))u.hp=0;const q=prep.nextPreparation(p);assert(q);assert.equal(q.narrative.choices[1],'justice_mercy');assert.equal(q.narrative.convictions.f,12);
 const n=q.narrative;ns.resolveDue(n,3);assert(n.trust.solamnic<0);assert(!bo.setPreparationBond(q,q.army[0],q.army[1],'A'));
 assert.equal(dr.eligibleDragons(ns.createNarrativeState(),27).length,0);n.trust.metallic=50;assert.equal(dr.eligibleDragons(n,27).length,3);
 console.log('56 narrative choices, bounded effects, delayed resolution, duplicate prevention, save persistence, bond restrictions and dragon trust gates passed');
}

{
 const st=await import('./campaign-strategy.mjs'),ns=await import('./narrative-state.mjs'),shop=await import('./shop.mjs'),prep=await import('./preparation.mjs');
 const n=ns.createNarrativeState();assert.equal(st.incomeMultiplier(n),1);
 n.trust.solamnic=n.trust.freePeoples=-100;assert.equal(st.incomeMultiplier(n),.7);
 n.trust.solamnic=n.trust.freePeoples=100;assert.equal(st.incomeMultiplier(n),1.3);
 const p=prep.createCampaign(rules.classes);p.gold=100000;
 assert(shop.availableStock(p).some(i=>i.id==='token-0'));assert(!shop.purchase(p,'token-3'));assert(!shop.purchase(p,'boost-1'));
 p.state.campaignChapter=19;p.narrative.trust.arcane=50;assert(shop.purchase(p,'token-3'));assert(shop.purchase(p,'boost-1'));
 n.world.coalitionStrength=0;assert.equal(st.coalitionDeployment({chapter:20,deployLimit:12},n,17),11);
 n.world.coalitionStrength=100;assert.equal(st.coalitionDeployment({chapter:20,deployLimit:12},n,17),13);
 n.world.intelligence=100;assert.equal(st.intelligenceAdvance({chapter:25},n),1);assert.equal(st.intelligenceAdvance({chapter:15},n),0);
 assert(!st.recruitEligible({trust:{freePeoples:-100}},'elven-scout'));assert(st.recruitEligible(n,'elven-scout'));
 assert.equal(st.strategicEnemyCount({chapter:25,enemy:'dragonarmy',enemyCount:14},{world:{dragonarmyStrength:100}}),20);
 console.log('Strategic recruitment, formation, income, shop and deployment boundaries passed');
}

{
 const prep=await import('./preparation.mjs'),save=await import('./save.mjs'),ns=await import('./narrative-state.mjs');
 const data=new Map(),storage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null};
 const p=prep.createCampaign(rules.classes);
 ns.chooseNarrative(p,'justice_mercy');
 p.army[0].wounds=[{stat:'def',loss:1}];p.army[0].def-=1;
 save.saveCheckpoint(p,storage);const manual=data.get(save.SAVE_KEY);
 assert(save.saveRecovery(p,storage));const expected=save.encodeSave(p);
 const retry=save.retrySnapshot(p);assert.equal(retry.army[0],retry.state.units.find(u=>u.id===retry.army[0].id));
 assert(prep.launch(p));p.army[0].hp=0;p.army[0].wounds.push({stat:'str',loss:2});p.gold=0;p.tokens[0]=0;p.convoy.length=0;
 assert.equal(save.encodeSave(retry),expected);assert.equal(save.encodeSave(save.loadRecovery(storage)),expected);
 assert.equal(data.get(save.SAVE_KEY),manual);
 assert.throws(()=>save.saveRecovery(p,storage));assert.equal(data.get(save.RECOVERY_KEY),expected);
 assert.equal(save.saveRecovery(prep.createPreparation(rules.classes),storage),false);
 data.set(save.RECOVERY_KEY,'broken');assert.throws(()=>save.loadRecovery(storage));assert.equal(data.get(save.SAVE_KEY),manual);
 console.log('Campaign retry isolation, automatic recovery, manual checkpoint independence and corrupted recovery rejection passed');
}

{
 const prep=await import('./preparation.mjs'),ns=await import('./narrative-state.mjs'),ending=await import('./campaign-ending.mjs'),save=await import('./save.mjs');
 const p=prep.createCampaign(rules.classes);
 assert.equal(ending.campaignEnding(p),null);
 p.state.campaignChapter=28;
 assert(ns.chooseNarrative(p,'final_free_alliance'));
 assert(prep.launch(p));
 assert.equal(ending.campaignEnding(p),null);
 p.state.objective={kind:'rout'};
 for(const u of p.state.units.filter(u=>u.team==='enemy'))u.hp=0;
 const before=JSON.stringify(p),report=ending.campaignEnding(p);
 assert(report?.completed);assert.equal(report.finalChoice,'final_free_alliance');
 assert.deepEqual(ending.campaignEnding(p),report);assert.equal(JSON.stringify(p),before);
 assert.equal(prep.nextPreparation(p),null);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 save.saveCompletion(report,storage);assert.deepEqual(save.loadCompletion(storage),report);
 assert.equal(data.has(save.SAVE_KEY),false);assert.equal(data.has(save.RECOVERY_KEY),false);
 assert.throws(()=>save.saveCompletion(null,storage));
 console.log('Final campaign victory, deterministic ending, no chapter 29 and independent completion persistence passed');
}

{
 const prep=await import('./preparation.mjs'),dr=await import('./dragons.mjs'),eng=await import('./engine.mjs');
 const p=prep.createCampaign(rules.classes),s=p.state;
 const u=p.army.find(u=>u.tree==='fighter');assert(u);Object.assign(u,eng.promote({...u,level:10},'dragoon',rules.classes));
 assert(u,'Campaign spear user required');const path=[0,1,2,3].find(i=>eng.classWeapon(u,i).family==='spear'),dragon={dragon:'red'};
 s.extensions={...s.extensions,dragonlance:true};s.campaignLances=[];
 assert(!dr.equipDragonlance(p,u,'lesserFoot'));u.dragonlance='lesserFoot';assert.equal(dr.lanceMultiplier(s,u,dragon,path),1);
 s.campaignLances=['lesserFoot'];assert(dr.equipDragonlance(p,u,'lesserFoot'));assert.equal(dr.lanceMultiplier(s,u,dragon,path),1.25);
 assert(!dr.equipDragonlance(p,u,'greaterFoot'));assert.equal(u.dragonlance,'lesserFoot');
 u.mountedDragon='silver';assert.equal(dr.lanceMultiplier(s,u,dragon,path),1);
 s.campaignLances.push('lesserMounted');assert(dr.equipDragonlance(p,u,'lesserMounted'));assert.equal(dr.lanceMultiplier(s,u,dragon,path),1.35);
 delete u.mountedDragon;assert.equal(dr.lanceMultiplier(s,u,dragon,path),1);
 s.extensions.dragonlance=false;assert(dr.equipDragonlance(p,u,null));assert.equal(u.dragonlance,null);
 s.extensions.dragonMount=true;s.availableDragons=[];assert(!dr.mountDragon(p,u,'gold'));
 console.log('Campaign dragonlance availability, combat eligibility, removal and mount trust gates passed');
}

{
 const prep=await import('./preparation.mjs'),ns=await import('./narrative-state.mjs'),save=await import('./save.mjs');
 const p=prep.createCampaign(rules.classes);
 assert(ns.narrativeDecisionError(p));assert.equal(prep.launch(p),null);
 assert(!ns.chooseNarrative(p,'not-a-choice'));assert(ns.narrativeDecisionError(p));
 assert(ns.chooseNarrative(p,'justice_mercy'));assert.equal(ns.narrativeDecisionError(p),'');
 const before=JSON.stringify(p.narrative);assert(!ns.chooseNarrative(p,'justice_strict'));assert.equal(JSON.stringify(p.narrative),before);
 const q=save.retrySnapshot(p);assert.equal(ns.narrativeDecisionError(q),'');assert(prep.launch(q));assert(!ns.chooseNarrative(q,'justice_strict'));
 assert.equal(JSON.stringify(q.narrative),before);
 assert.equal(ns.narrativeDecisionError(prep.createPreparation(rules.classes)),'');
 console.log('Mandatory explicit campaign choices, invalid choice rejection, retry persistence and sandbox independence passed');
}

{
 const prep=await import('./preparation.mjs'),ns=await import('./narrative-state.mjs'),defs=await import('./campaign-choices.mjs'),st=await import('./campaign-strategy.mjs'),diff=await import('./difficulty.mjs'),save=await import('./save.mjs');
 let checked=0;
 for(const origin of Object.keys(st.prologues))for(const difficulty of Object.keys(diff.difficulties)){
  const p=prep.createCampaign(rules.classes,origin);
  assert(diff.setDifficulty(p,difficulty));assert(ns.chooseNarrative(p,defs.choiceDefinitions[0].options[checked%2].flag));
  const snapshot=save.retrySnapshot(p);assert.equal(snapshot.narrative.facts.prologue,origin);
  const s=prep.launch(snapshot);assert(s,origin+' '+difficulty+' opening launch');
  for(const u of s.units.filter(u=>u.team==='enemy'))u.hp=0;
  const next=prep.nextPreparation(snapshot);assert(next);assert.equal(next.state.campaignChapter,2);
  assert.equal(next.state.difficulty.id,difficulty);assert.equal(next.narrative.facts.prologue,origin);
  assert.equal(new Set(next.army.map(u=>u.id)).size,next.army.length);
  assert(ns.narrativeDecisionError(next));assert.equal(prep.launch(next),null);
  assert.equal(prep.deploymentError(next),'');
  checked++;
 }
 console.log(checked+' origin/difficulty opening, retry, choice and chapter transition smoke tests passed');
}

{
 const prep=await import('./preparation.mjs'),enc=await import('./encounters.mjs'),obj=await import('./objectives.mjs'),terrain=await import('./terrain.mjs'),dr=await import('./dragons.mjs'),prog=await import('./progression.mjs'),save=await import('./save.mjs');
 // Mounted footprints must stay legal even when control zones and delayed arrivals coexist.
 const p=prep.createPreparation(rules.classes);assert(enc.selectEncounter(p,'dragonrider'));
 const rider=p.army[0];assert(dr.mountDragon(p,rider));const s=prep.launch(p);assert(s);
 s.extensions.tactics=true;s.tacticalZones=[{id:'grease',expires:s.turn+2,tiles:[{x:rider.x,y:rider.y}]}];
 const blocked={...structuredClone(s.units.find(u=>u.team==='enemy')),id:'blocked-mounted-test',x:rider.x,y:rider.y};
 s.reinforcements=[{turn:s.turn,unit:blocked,fallbackTiles:[]}];
 obj.spawnReinforcements(s,(x,y)=>Number.isFinite(terrain.movementCost(s,x,y)));
 assert(!s.units.some(u=>u.id===blocked.id));assert(!s.reinforcements[0].spawned);
 assert(terrain.landingLegal(s,rider,rider.x,rider.y));
 // Protected casualty takes precedence over an otherwise completed boss objective.
 const q=prep.createPreparation(rules.classes);const t=prep.launch(q),a=t.units.find(u=>u.team==='ally'),e=t.units.find(u=>u.team==='enemy');
 t.objective={kind:'boss',ids:[e.id],protect:[a.id]};e.hp=0;a.hp=0;assert.equal(obj.objectiveOutcome(t),'Defeat');
 // Promotion on the last action cannot lose accumulated wounds or XP overflow.
 const v=prep.createPreparation(rules.classes),u=v.army[0];u.level=9;u.xp=95;
 const vs=prep.launch(v);prog.recordWound(vs,u,'cleaving');const wounds=structuredClone(u.wounds);
 prog.grantXP(vs,u,20,()=>.99);assert(prog.pendingPromotions(vs).includes(u));
 for(const foe of vs.units.filter(z=>z.team==='enemy'))foe.hp=0;
 assert(prog.promoteInBattle(vs,u,'knight',rules.classes,()=>.99));assert.equal(u.xp,15);
 const next=prep.nextPreparation(v);assert(next);const restored=save.retrySnapshot(next).army.find(z=>z.id===u.id);
 assert.deepEqual(restored.wounds,wounds);assert.equal(restored.tier,2);assert.equal(restored.xp,15);
 console.log('Combined mounted occupancy, blocked reinforcement, objective precedence and final-action promotion persistence passed');
}
