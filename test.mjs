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
