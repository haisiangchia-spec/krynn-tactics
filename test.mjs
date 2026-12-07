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
