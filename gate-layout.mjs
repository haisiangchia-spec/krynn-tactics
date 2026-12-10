// Chapter 24 only: relocate mechanisms behind the existing enemy line.
// No change to unit count, attributes, AI, or deployment.
import {width,height,movementCost} from './terrain.mjs';
import {footprint} from './engine.mjs';
export function relocateGates(s){
 const gates=(s.objects??[]).filter(o=>s.objective.ids.includes(o.id));
 if(gates.length!==2)throw Error('Expected two gate mechanisms');
 const x=width(s)-2;
 const occupied=(x,y)=>s.units.some(u=>u.hp>0&&!u.escaped&&footprint(u).some(t=>t.x===x&&t.y===y));
 for(const [i,g] of gates.entries()){
  const ys=Array.from({length:height(s)},(_,y)=>y).sort((a,b)=>i?b-a:a-b);
  const y=ys.find(y=>!occupied(x,y)&&!(s.objects??[]).some(o=>o!==g&&o.x===x&&o.y===y)&&Number.isFinite(movementCost(s,x,y)));
  if(y===undefined)throw Error('No legal rear gate tile');
  Object.assign(g,{x,y});
 }
 return gates.map(g=>({id:g.id,x:g.x,y:g.y}));
}
