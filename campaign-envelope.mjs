// Joint envelope calibration: one fixed coefficient per chapter, three coherent paths.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {serialize,deserialize} from 'node:v8';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {runTrial} from './calibration-worker.mjs';
import {analyze} from './campaign-reachability.mjs';
import {createCampaign,nextPreparation} from './preparation.mjs';
import {setDifficulty} from './difficulty.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
const policy='full-progression',samples=Number(process.argv[2])||24,limit=Number(process.argv[3])||28;
const seedOffset=Number(process.env.CALIBRATION_SEED_OFFSET)||9000000;
const checkpointCount=3,checkpointFile=process.env.CALIBRATION_CHECKPOINT;
const keys=['strong','mixed','weak'];
const origin=process.env.ENVELOPE_ORIGIN||null;
const reach=analyze(24,origin).candidates;
const paths={strong:reach.lifetimeStrong,mixed:reach.lifetimeMixed??reach.mixed,weak:reach.lifetimeWeak};
const anchors=[88,86,83,83,104,88,86,96,129,86,90,109,109,114,100,126,78,70,81,131,135,94,125,150,106,150,105,147];
let armies=Object.fromEntries(keys.map(k=>{const p=createCampaign(classes,paths[k].origin);setDifficulty(p,'hero');return [k,[p]];})),rows=[],start=1;
if(process.env.CALIBRATION_RESUME){const s=deserialize(readFileSync(process.env.CALIBRATION_RESUME));if(s.version!==1||s.samples!==samples||s.seedOffset!==seedOffset||JSON.stringify(s.paths)!==JSON.stringify(paths))throw Error('Incompatible envelope checkpoint');({armies,rows,start}=s);}
function save(next){if(!checkpointFile)return;writeFileSync(checkpointFile+'.tmp',serialize({version:1,samples,seedOffset,paths,armies,rows,start:next}));renameSync(checkpointFile+'.tmp',checkpointFile);}
export function targets(chapter){const t=(chapter-1)/27,f=t*t*(3-2*t);return {strong:.5+.4*f,mixed:.5,weak:.5-.4*f};}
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
async function evaluate(bases,flag,rate,count,seedBase,previous=[]){
 const indices=Array.from({length:count-previous.length},(_,i)=>i+previous.length);
 let added;
 if(workers.length){
  const chunks=workers.map((_,w)=>indices.filter((_,i)=>i%workers.length===w));
  added=(await Promise.all(workers.map((worker,w)=>chunks[w].length?dispatch(worker,{id:++sequence,bases,flag,policy,rate,indices:chunks[w],seedBase}):[]))).flat();
 }else added=indices.map(i=>runTrial(bases[i%bases.length],flag,policy,rate,seedBase+i,i%bases.length));
 executed+=added.length;
 const trials=[...previous,...added].sort((a,b)=>a.seed-b.seed),wins=trials.filter(t=>t.row.result==='Victory');
 return {rate,trials,wins,summary:{rate,n:count,armyCount:bases.length,byArmy:bases.map((_,i)=>({army:i,trials:trials.filter(t=>t.armyIndex===i).length,wins:wins.filter(t=>t.armyIndex===i).length})),wins:wins.length,winRate:wins.length/count,defeats:trials.filter(t=>t.row.result==='Defeat').length,timeouts:trials.filter(t=>t.row.result==='Timeout').length,errors:trials.filter(t=>['Error','SetupError'].includes(t.row.result)).map(t=>t.row.error??t.row.result)}};
}

try{
for(let chapter=start;chapter<=limit;chapter++){
 const target=targets(chapter),special=chapter===15,cache=new Map(),seed=seedOffset+chapter*10000;
 const active=keys.filter(k=>armies[k].length);
 if(!active.length)break;
 const get=async(rate,n,base=seed)=>{
  rate=Math.max(25,Math.min(220,Math.round(rate)));const id=rate+':'+base,prior=cache.get(id),by={};
  for(const k of active)by[k]=prior?.by[k]?.summary.n>=n?prior.by[k]:await evaluate(armies[k],paths[k].choices[chapter-1],rate,n,base,prior?.by[k]?.trials??[]);
  const error=active.reduce((s,k)=>s+by[k].summary.errors.length,0);
  const loss=active.reduce((s,k)=>s+(by[k].summary.winRate-target[k])**2,0)/active.length;
  const viable=active.every(k=>by[k].wins.length>0);
  const out={rate,by,loss,error,viable};cache.set(id,out);return out;
 };
 const rank=(a,b)=>a.error-b.error||a.loss-b.loss||b.rate-a.rate;
 let chosen;
 if(special)chosen=await get(100,samples);
 else{
  const pilot=Math.min(samples,6),mid=Math.min(samples,12),anchor=anchors[chapter-1];
  const pilots=[];for(const d of [0,-15,15,-30,30]){const v=await get(anchor+d,pilot);if(!pilots.includes(v))pilots.push(v);}
  for(let i=0;i<3;i++){
   const best=pilots.slice().sort(rank)[0],rates=pilots.map(x=>x.rate);
   const next=best.rate===Math.min(...rates)?best.rate-25:best.rate===Math.max(...rates)?best.rate+25:null;
   if(next===null||next<25||next>220)break;const v=await get(next,pilot);if(pilots.includes(v))break;pilots.push(v);
  }
  const mids=[];for(const p of pilots.sort(rank).slice(0,2))for(const d of [-5,0,5]){const v=await get(p.rate+d,mid);if(!mids.some(x=>x.rate===v.rate))mids.push(v);}
  const finals=[];for(const p of mids.sort(rank).slice(0,3))finals.push(await get(p.rate,samples));
  chosen=finals.sort(rank)[0];
 }
 let hold=await get(chosen.rate,samples*2,seed+2000);
 const summary=Object.fromEntries(active.map(k=>[k,hold.by[k].summary]));
 const status=hold.error?'error':special?'special-encounter':active.length===3&&active.every(k=>Math.abs(summary[k].winRate-target[k])<=.1)?'within-band':'outside-band';
 const row={chapter,rate:chosen.rate,target,status,holdout:summary,missing:keys.filter(k=>!active.includes(k)),screenLoss:chosen.loss,observedSpread:summary.strong&&summary.weak?summary.strong.winRate-summary.weak.winRate:null,progression:{}};
 for(const k of active){
  let wins=hold.by[k].wins;
  // Rescue sampling at exactly the same coefficient, never secretly weaken a path.
  if(!wins.length&&chapter<28&&!hold.error){const rescue=await get(chosen.rate,samples*4,seed+4000);wins=rescue.by[k].wins;row.rescue??={};row.rescue[k]=rescue.by[k].summary;}
  wins.sort((a,b)=>(a.row.injuries??0)-(b.row.injuries??0)||(a.row.survivors??0)-(b.row.survivors??0)||a.seed-b.seed);
  const n=Math.min(checkpointCount,wins.length),picked=Array.from({length:n},(_,i)=>wins[Math.floor((i+.5)*wins.length/n)]);
  row.progression[k]=picked.map(t=>({seed:t.seed,resources:t.row.resources,injuries:t.row.injuries,survivors:t.row.survivors}));
  if(chapter<28)armies[k]=picked.map(t=>nextPreparation(t.p)).filter(Boolean);
 }
 rows.push(row);console.error(JSON.stringify({chapter,rate:row.rate,target,status,winRates:Object.fromEntries(active.map(k=>[k,summary[k].winRate])),missing:row.missing,errors:hold.error,executed}));save(chapter+1);
 if(hold.error||Object.values(row.rescue??{}).some(x=>x.errors.length))break;
}
}finally{await Promise.all(workers.map(w=>w.terminate()));}
console.log(JSON.stringify({method:'Joint fixed-coefficient conditional encounter calibration; coherent observed heuristic paths, not proven bounds; no synthetic victories or path-dependent scaling.',policy,executed,paths:Object.fromEntries(keys.map(k=>[k,{origin:paths[k].origin,choices:paths[k].choices}])),rows,proposedRates:Object.fromEntries(rows.map(r=>[r.chapter,r.rate]))},null,2));
