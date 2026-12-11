import {readFileSync} from 'node:fs';
import {deserialize} from 'node:v8';
import {runTrial} from './calibration-worker.mjs';
import {relocateObjectives} from './objective-layout-experiment.mjs';
import assert from 'node:assert/strict';
const chapter=Number(process.argv[2]),n=Number(process.env.TRIALS)||24;
const s=deserialize(readFileSync('entries/chapter-'+chapter+'.bin'));
assert.equal(s.chapter,chapter);
const rates={16:[128],17:[100,113],18:[50,60,70],26:[100,130,160]};
const variants=chapter===17?['protected','protected-midexit']:chapter===18?['midfar-exit']:chapter===26?['rear-boss','rear-boss-waves']:['original'];
let errors=0;
for(const rate of rates[chapter])for(const variant of variants)for(const k of ['strong','mixed','weak']){
 const bases=s.armies[k];assert(bases.length);
 const trials=Array.from({length:n},(_,i)=>{
  const base=structuredClone(bases[i%bases.length]);
  relocateObjectives(base.state,variant);
  return runTrial(base,s.paths[k].choices[chapter-1],'full-progression',rate,33000000+chapter*10000+i,i%bases.length);
 });
 const wins=trials.filter(t=>t.row.result==='Victory'),failures=trials.filter(t=>['Error','SetupError'].includes(t.row.result)).map(t=>({seed:t.seed,armyIndex:t.armyIndex,error:t.row.error}));
 errors+=failures.length;
 console.log(JSON.stringify({chapter,rate,variant,path:k,n,wins:wins.length,winRate:wins.length/n,errors:failures,defeats:trials.filter(t=>t.row.result==='Defeat').length,timeouts:trials.filter(t=>t.row.result==='Timeout').length,meanWinningWounds:wins.length?wins.reduce((a,t)=>a+t.row.injuries,0)/wins.length:null}));
}
if(errors)process.exitCode=1;
