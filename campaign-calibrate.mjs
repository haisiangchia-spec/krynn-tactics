// Calibrate one coherent favourable narrative path, preserving real earned progression.
// Scale ordinary and scripted enemy stats via the existing difficulty machinery,
// leaving XP, gold, recruitment, objectives and narrative modifiers unchanged.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {serialize,deserialize} from 'node:v8';
import {analyze} from './campaign-reachability.mjs';
import {createCampaign,nextPreparation} from './preparation.mjs';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {runTrial} from './calibration-worker.mjs';
import {setDifficulty} from './difficulty.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
const target=.8,policy=process.env.CALIBRATION_POLICY??'kill-counter',samples=Number(process.argv[2])||20,limit=Number(process.argv[3])||28;
const reach=analyze(24),path=reach.candidates.lifetimeStrong;
let checkpoint=createCampaign(classes,path.origin);setDifficulty(checkpoint,'hero');
const rows=[];
const seedOffset=Number(process.env.CALIBRATION_SEED_OFFSET)||0;
const checkpointCount=Math.max(1,Number(process.env.CALIBRATION_ARMIES)||3);
let checkpoints=[checkpoint],startChapter=1;
const checkpointFile=process.env.CALIBRATION_CHECKPOINT;
if(process.env.CALIBRATION_RESUME){const saved=deserialize(readFileSync(process.env.CALIBRATION_RESUME));if(saved.policy!==policy||saved.seedOffset!==seedOffset||saved.samples!==samples||saved.checkpointCount!==checkpointCount||JSON.stringify(saved.path)!==JSON.stringify(path))throw Error('Incompatible calibration checkpoint');rows.push(...saved.rows);checkpoints=saved.checkpoints;startChapter=saved.nextChapter;}
function saveCheckpoint(nextChapter){if(!checkpointFile)return;writeFileSync(checkpointFile+'.tmp',serialize({policy,seedOffset,samples,checkpointCount,path,rows,checkpoints,nextChapter}));renameSync(checkpointFile+'.tmp',checkpointFile);}
const workerCount=Math.max(1,Math.min(8,Number(process.env.CALIBRATION_WORKERS)||availableParallelism()));
const workers=workerCount>1?Array.from({length:workerCount},()=>new Worker(new URL('./calibration-worker.mjs',import.meta.url))):[];
let sequence=0,executed=0;
function dispatch(worker,payload){return new Promise((resolve,reject)=>{
 const onMessage=message=>{cleanup();if(message.id!==payload.id)reject(Error('Mismatched worker response'));else resolve(message.trials);};
 const onError=e=>{cleanup();reject(e);};
 const onExit=code=>{cleanup();reject(Error('Worker exited '+code));};
 function cleanup(){worker.off('message',onMessage);worker.off('error',onError);worker.off('exit',onExit);}
 worker.once('message',onMessage);worker.once('error',onError);worker.once('exit',onExit);worker.postMessage(payload);
 });}
async function evaluate(bases,chapter,rate,count,seedBase,previous=[]){
 const indices=Array.from({length:count-previous.length},(_,i)=>i+previous.length);
 const flag=path.choices[chapter-1];
 let added;
 if(workers.length){
  const chunks=workers.map((_,w)=>indices.filter((_,i)=>i%workers.length===w));
  added=(await Promise.all(workers.map((worker,w)=>chunks[w].length?dispatch(worker,{id:++sequence,bases,flag,policy,rate,indices:chunks[w],seedBase}):[]))).flat();
 }else added=indices.map(i=>runTrial(bases[i%bases.length],flag,policy,rate,seedBase+i,i%bases.length));
 executed+=added.length;
 const trials=[...previous,...added].sort((a,b)=>a.seed-b.seed),wins=trials.filter(t=>t.row.result==='Victory');
 return {rate,trials,wins,summary:{rate,n:count,armyCount:bases.length,byArmy:bases.map((_,i)=>({army:i,trials:trials.filter(t=>t.armyIndex===i).length,wins:wins.filter(t=>t.armyIndex===i).length})),wins:wins.length,winRate:wins.length/count,defeats:trials.filter(t=>t.row.result==='Defeat').length,timeouts:trials.filter(t=>t.row.result==='Timeout').length,errors:trials.filter(t=>['Error','SetupError'].includes(t.row.result)).map(t=>t.row.error??t.row.result)}};
}
const adaptive=process.env.CALIBRATION_SEARCH!=='exhaustive';
const refine=process.env.CALIBRATION_REFINE==='1';
const anchors=[88,86,83,83,104,88,86,96,129,86,90,109,109,114,100,126,78,70,81,131,135,94,125,150,106,150,105,147];
const maxRate=refine?220:150;
console.error(JSON.stringify({event:'calibration-start',workers:workerCount,adaptive,chapter:startChapter,limit,samples}));
try {
for(let chapter=startChapter;chapter<=limit;chapter++){
 const results=new Map(),screenSeed=910000+chapter*1000+seedOffset,validationSeed=1910000+chapter*1000+seedOffset;
 const get=async(rate,count=samples)=>{
  rate=Math.max(25,Math.min(maxRate,Math.round(rate)));
  const prior=results.get(rate);
  if(!prior||prior.trials.length<count)results.set(rate,await evaluate(checkpoints,chapter,rate,count,screenSeed,prior?.trials??[]));
  return results.get(rate);
 };
 const rank=(a,b)=>Math.abs(a.summary.winRate-target)-Math.abs(b.summary.winRate-target)||b.rate-a.rate;
 if(adaptive){
  // Small, balanced pilot across each persistent army; retain exact trial results for expansion.
  const pilot=Math.min(samples,Math.max(6,2*checkpoints.length));
  const middle=Math.min(samples,Math.max(pilot,12));
  const anchor=refine?anchors[chapter-1]:(rows.at(-1)?.selectedRate??85);
  for(const rate of [anchor,anchor-10,anchor+10])await get(rate,pilot);
  // Expand towards the target only as needed; never assume strict monotonicity.
  for(let step=0;step<7;step++){
   const values=[...results.values()].filter(x=>!x.summary.errors.length).sort((a,b)=>a.rate-b.rate);
   if(!values.length)break;
   let next;
   const pairs=values.slice(1).map((v,i)=>[values[i],v]).filter(([a,b])=>(a.summary.winRate-target)*(b.summary.winRate-target)<=0&&b.rate-a.rate>1);
   if(pairs.length){pairs.sort((a,b)=>(b[1].rate-b[0].rate)-(a[1].rate-a[0].rate));next=Math.floor((pairs[0][0].rate+pairs[0][1].rate)/2);}
   else if(values.every(v=>v.summary.winRate>target))next=Math.min(maxRate,values.at(-1).rate+15);
   else if(values.every(v=>v.summary.winRate<target))next=Math.max(25,values[0].rate-15);
   else {const best=values.slice().sort(rank)[0];next=[best.rate-1,best.rate+1,best.rate-2,best.rate+2].find(v=>v>=25&&v<=maxRate&&!results.has(v));}
   if(next===undefined||results.has(next))break;
   await get(next,pilot);
  }
  // Promote only promising candidates, but probe adjacent integer coefficients.
  const shortlist=[...results.values()].filter(x=>!x.summary.errors.length).sort(rank).slice(0,3);
  for(const r of shortlist)for(const delta of [-1,0,1])await get(r.rate+delta,middle);
  const finalists=[...results.values()].filter(x=>!x.summary.errors.length&&x.summary.n>=middle).sort(rank).slice(0,3);
  for(const r of finalists)await get(r.rate,samples);
  // Safety fallback for unusual/non-monotonic encounters or no winning pilot.
  if(![...results.values()].some(r=>r.summary.n===samples&&r.wins.length&&!r.summary.errors.length)){
   for(const rate of [25,40,55,70,85,100,125,150])await get(rate,pilot);
   for(const r of [...results.values()].filter(x=>x.wins.length&&!x.summary.errors.length).sort(rank).slice(0,3))await get(r.rate,samples);
  }
 }else{
  for(const rate of [125,110,100,85,70,55,40,25])await get(rate);
  const coarse=[...results.values()].sort(rank)[0];
  for(let rate=Math.max(25,coarse.rate-10);rate<=Math.min(150,coarse.rate+10);rate+=5)await get(rate);
  const fine=[...results.values()].sort(rank)[0];
  for(let rate=Math.max(25,fine.rate-4);rate<=Math.min(150,fine.rate+4);rate++)await get(rate);
 }
 let selected=[...results.values()].filter(x=>x.summary.n===samples&&!x.summary.errors.length&&x.wins.length).sort(rank)[0];
 if(!selected){rows.push({chapter,status:'blocked',screen:[...results.values()].map(r=>r.summary)});break;}
 let validated=await evaluate(checkpoints,chapter,selected.rate,samples*2,validationSeed);
 // Re-screen on a separate seed block when the first holdout misses badly; final validation is fresh.
 if(refine&&chapter!==15&&!validated.summary.errors.length&&Math.abs(validated.summary.winRate-target)>.1){
  const direction=validated.summary.winRate>target?1:-1;
  const candidates=[...new Set([selected.rate, ...[5,10,20,35,55,75].map(d=>Math.max(25,Math.min(maxRate,selected.rate+direction*d)))])];
  const probes=[];for(const rate of candidates)probes.push(await evaluate(checkpoints,chapter,rate,samples,validationSeed+100000));
  const best=probes.filter(x=>!x.summary.errors.length&&x.wins.length).sort(rank)[0];
  if(best){selected=best;validated=await evaluate(checkpoints,chapter,best.rate,samples*2,validationSeed+200000);}
 }
 if(refine&&chapter===15){selected=await get(100);validated=await evaluate(checkpoints,chapter,100,samples*2,validationSeed);}
 const winRate=validated.summary.winRate;
 const status=validated.summary.errors.length?'error':refine&&chapter===15?'special-encounter':Math.abs(winRate-target)<=.1?'within-band':'outside-band';
 // Keep a typical real winning army, not the luckiest or a synthetic victory.
 const winning=validated.wins.length?validated.wins:selected.wins;
 winning.sort((a,b)=>(a.row.injuries??0)-(b.row.injuries??0)||(a.row.survivors??0)-(b.row.survivors??0)||a.seed-b.seed);
 const chosen=winning[Math.floor(winning.length/2)];
 const nextArmies=Array.from({length:Math.min(checkpointCount,winning.length)},(_,i)=>winning[Math.min(winning.length-1,Math.floor((i+.5)*winning.length/Math.min(checkpointCount,winning.length)))]);
 const progression=chosen.row.resources??null;
 rows.push({chapter,status,selectedRate:selected.rate,screen:selected.summary,holdout:validated.summary,representativeSeed:chosen.seed,representative:{progression,levels:chosen.row.levels,injuries:chosen.row.injuries,survivors:chosen.row.survivors,gold:chosen.row.gold},grid:[...results.values()].map(r=>r.summary).sort((a,b)=>a.rate-b.rate)});
 console.error(JSON.stringify({chapter,status,rate:selected.rate,wins:validated.summary.wins,n:validated.summary.n,armies:checkpoints.length,errors:validated.summary.errors.length,totalTrials:executed}));
 if(chapter===28){saveCheckpoint(29);break;}
 checkpoints=nextArmies.map(t=>nextPreparation(t.p)).filter(Boolean);if(!checkpoints.length)break;saveCheckpoint(chapter+1);
 if(chapter===limit)break;
}
} finally {await Promise.all(workers.map(w=>w.terminate()));}
console.log(JSON.stringify({target,policy,executed,workerCount,adaptive,path:{origin:path.origin,choices:path.choices},method:'Sequential stratified winning army checkpoints; adaptive or exhaustive matched seed search, independent holdout. Conditional chapter win rates, not whole campaign success. No shipped coefficient changes.',checkpointCount,rows,proposedRates:Object.fromEntries(rows.filter(r=>r.selectedRate!==undefined).map(r=>[r.chapter,r.selectedRate]))},null,2));
