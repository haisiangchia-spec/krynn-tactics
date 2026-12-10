// Isolated Chapter 24 A/B test using the wound-aware campaign checkpoint at entry.
import {readFileSync} from 'node:fs';
import {deserialize} from 'node:v8';
import {runTrial} from './calibration-worker.mjs';
import assert from 'node:assert/strict';
import {relocateGates} from './gate-layout.mjs';
const s=deserialize(readFileSync(process.argv[2]??'army-checkpoint.bin'));
assert.equal(s.start,24);
const rates=(process.env.GATE_RATES??'70,100,130,160,190,220').split(',').map(Number),n=48,keys=['strong','mixed','weak'];
for(const rate of rates){
const results={};
for(const k of keys){
 const bases=s.armies[k];assert(bases.length>0);
 const variants={};
 for(const layout of ['rear-line']){
  const trials=Array.from({length:n},(_,i)=>{
   const base=structuredClone(bases[i%bases.length]);assert.equal(base.state.campaignChapter,24);
   assert(base.state.objective.ids.length===2);
   base.state.objective.kind='occupy-gates';
   if(layout==='rear-line')relocateGates(base.state);
   return runTrial(base,s.paths[k].choices[23],'full-progression',rate,25000000+i,i%bases.length);
  });
  const wins=trials.filter(t=>t.row.result==='Victory');
  const errors=trials.filter(t=>['Error','SetupError'].includes(t.row.result)).map(t=>t.row.error);
  variants[layout]={wins:wins.length,n,winRate:wins.length/n,errors,meanTurns:trials.reduce((a,t)=>a+(t.row.turns??0),0)/n,meanWinningWounds:wins.length?wins.reduce((a,t)=>a+t.row.injuries,0)/wins.length:null};
  assert.equal(errors.length,0);
 }
 results[k]=variants;
}
console.log(JSON.stringify({chapter:24,rate,results,method:'Matched wound-aware armies and seeds; rear-line placement with simultaneous occupation; fresh matched seeds across intermediate enemy coefficients'}));
}
