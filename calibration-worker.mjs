import {parentPort} from 'node:worker_threads';
import {prepare,fight,rngFor} from './campaign-playtest.mjs';

export function runTrial(base,flag,policy,rate,seed,armyIndex){
 const p=structuredClone(base),rng=rngFor(seed);
 p.state.difficulty={...p.state.difficulty,id:'hero',enemy:100,xp:100,gold:100};
 p.state.calibrationEnemyRate=rate;
 try{
  prepare(p,flag,rng,policy);
  const result=fight(p,rng,policy);
  const {initial,diagnostic,combatLog,...row}=result;
  return {p:row.result==='Victory'?p:null,row,seed,armyIndex};
 }catch(e){return {p:null,row:{result:'Error',error:e.message},seed,armyIndex};}
}
if(parentPort)parentPort.on('message',({id,bases,flag,policy,rate,indices,seedBase})=>{
 const trials=indices.map(i=>runTrial(bases[i%bases.length],flag,policy,rate,seedBase+i,i%bases.length));
 parentPort.postMessage({id,trials});
});
