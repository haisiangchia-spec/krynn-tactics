// Joint envelope calibration: one fixed coefficient per chapter, three coherent paths.
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {serialize,deserialize} from 'node:v8';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {runTrial} from './calibration-worker.mjs';
import {analyze} from './campaign-reachability.mjs';
import {createCampaign,nextPreparation} from './preparation.mjs';
import {setDifficulty,campaignEnemyRates} from './difficulty.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
const policy='full-progression',samples=Number(process.argv[2])||24,limit=Number(process.argv[3])||28;
const seedOffset=Number(process.env.CALIBRATION_SEED_OFFSET)||9000000;
const checkpointCount=3,checkpointFile=process.env.CALIBRATION_CHECKPOINT;
const captureDir=process.env.CALIBRATION_CAPTURE_DIR;
const captureChapters=new Set(Array.from({length:28},(_,i)=>i+1));
const keys=['strong','mixed','weak'];
const origin=process.env.ENVELOPE_ORIGIN||null;
const reach=analyze(24,origin).candidates;
const paths={strong:reach.lifetimeStrong,mixed:reach.lifetimeMixed??reach.mixed,weak:reach.lifetimeWeak};
// First joint benchmark coefficients, retained unless a path breaches the safety bracket.
const anchors=[88,86,88,98,119,83,86,96,139,86,95,109,114,99,100,131,113,105,96,121,130,94,125,40,106,150,105,147];
const low=.1,high=.9;
const violation=p=>Math.max(0,low-p,p-high);
let armies=Object.fromEntries(keys.map(k=>{const p=createCampaign(classes,paths[k].origin);setDifficulty(p,'hero');return [k,[p]];})),rows=[],start=1;
if(process.env.CALIBRATION_RESUME){const s=deserialize(readFileSync(process.env.CALIBRATION_RESUME));if(s.version!==2||s.samples!==samples||s.seedOffset!==seedOffset||JSON.stringify(s.paths)!==JSON.stringify(paths))throw Error('Incompatible envelope checkpoint');({armies,rows,start}=s);}
function save(next){if(!checkpointFile)return;writeFileSync(checkpointFile+'.tmp',serialize({version:2,samples,seedOffset,paths,armies,rows,start:next}));renameSync(checkpointFile+'.tmp',checkpointFile);}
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
 if(captureDir&&captureChapters.has(chapter)){mkdirSync(captureDir,{recursive:true});writeFileSync(captureDir+'/chapter-'+chapter+'.bin',serialize({chapter,armies,paths}));}
 const target=targets(chapter),special=chapter===15,cache=new Map(),seed=seedOffset+chapter*10000;
 const active=keys.filter(k=>armies[k].length);
 if(!active.length)break;
 const get=async(rate,n,base=seed)=>{
  rate=Math.max(25,Math.min(220,Math.round(rate)));const id=rate+':'+base,prior=cache.get(id),by={};
  for(const k of active)by[k]=prior?.by[k]?.summary.n>=n?prior.by[k]:await evaluate(armies[k],paths[k].choices[chapter-1],rate,n,base,prior?.by[k]?.trials??[]);
  const error=active.reduce((s,k)=>s+by[k].summary.errors.length,0);
  const loss=active.reduce((s,k)=>s+violation(by[k].summary.winRate)**2,0)/active.length;
  const curveLoss=active.reduce((s,k)=>s+(by[k].summary.winRate-target[k])**2,0)/active.length;
  const viable=active.every(k=>by[k].wins.length>0);
  const out={rate,by,loss,curveLoss,error,viable};cache.set(id,out);return out;
 };
 const anchor=anchors[chapter-1],rank=(a,b)=>a.error-b.error||Number(b.viable)-Number(a.viable)||a.loss-b.loss||Math.abs(a.rate-anchor)-Math.abs(b.rate-anchor)||a.curveLoss-b.curveLoss||b.rate-a.rate;
 // Baseline holdout is evaluated first. Only bracket violations trigger a coefficient search.
 const replayRate=process.env.CALIBRATION_REPLAY==='live'?(campaignEnemyRates[chapter]??100):process.env.CALIBRATION_REPLAY==='1'?[88,86,98,98,119,83,86,96,139,86,95,119,104,109,100,131,113,50,96,131,140,104,125,40,106,170,105,147][chapter-1]:anchor;
 const replayChanged=replayRate!==anchor;
 const baseline=await get(replayRate,samples*2,seed+(replayChanged?6000:2000));
 let chosen=baseline,hold=baseline;
 if(!['1','live'].includes(process.env.CALIBRATION_REPLAY)&&!special&&!baseline.error&&baseline.loss>0){
  const pilot=Math.min(samples,12);
  const rates=[...new Set([anchor, ...[10,20,35,55,80,115].flatMap(d=>[Math.max(25,anchor-d),Math.min(220,anchor+d)]),25,220])];
  const probes=[];for(const rate of rates)probes.push(await get(rate,pilot));
  const finalists=[];for(const p of probes.sort(rank).slice(0,3))finalists.push(await get(p.rate,samples));
  const candidate=finalists.sort(rank)[0];
  if(candidate&&!candidate.error){chosen=candidate;hold=await get(chosen.rate,samples*2,seed+6000);}
  // Never abandon a viable chapter merely because a small pilot was misleading.
  if(!hold.error&&!hold.viable&&baseline.viable){chosen=baseline;hold=baseline;}
  // If all candidates still have zero wins for a path, try easier coefficients before declaring blocked.
  if(!hold.error&&!hold.viable){
   for(const rate of [...new Set([Math.max(25,chosen.rate-25),Math.max(25,chosen.rate-50),25])]){
    const v=await get(rate,samples*2,seed+8000);
    if(rank(v,hold)<0){chosen=v;hold=v;}
    if(hold.viable)break;
   }
  }
 }
 const summary=Object.fromEntries(active.map(k=>[k,hold.by[k].summary]));
 const status=hold.error?'error':special?'special-encounter':active.length===3&&active.every(k=>violation(summary[k].winRate)===0)?'within-band':'outside-band';
 const row={chapter,rate:chosen.rate,target,status,holdout:summary,missing:keys.filter(k=>!active.includes(k)),baselineRate:anchor,baselineHoldout:Object.fromEntries(active.map(k=>[k,baseline.by[k].summary])),changed:chosen.rate!==anchor,screenLoss:chosen.loss,observedSpread:summary.strong&&summary.weak?summary.strong.winRate-summary.weak.winRate:null,progression:{}};
 const rescueAll=chapter<28&&!hold.error&&active.some(k=>!hold.by[k].wins.length)?await get(chosen.rate,samples*4,seed+4000):null;
 for(const k of active){
  let wins=hold.by[k].wins;
  // Rescue sampling at exactly the same coefficient, never secretly weaken a path.
  if(!wins.length&&chapter<28&&!hold.error){const rescue=rescueAll;wins=rescue.by[k].wins;row.rescue??={};row.rescue[k]=rescue.by[k].summary;}
  // Select representative successful retry outcomes without favouring uninjured armies.
  wins.sort((a,b)=>a.seed-b.seed);
  const n=Math.min(checkpointCount,wins.length),picked=Array.from({length:n},(_,i)=>wins[Math.floor((i+.5)*wins.length/n)]);
  const woundSummary=p=>p.army.map(u=>({id:u.id,count:u.wounds?.length??0,losses:(u.wounds??[]).reduce((a,w)=>{if(w.stat)a[w.stat]=(a[w.stat]??0)+(w.loss??0);return a;},{}),stats:Object.fromEntries(['maxHP','str','mag','def','for','dex','mas','spd','lck'].map(stat=>[stat,u[stat]]))}));
  row.progression[k]=picked.map(t=>({seed:t.seed,resources:t.row.resources,injuries:t.row.injuries,survivors:t.row.survivors,graveWounds:woundSummary(t.p),startingGraveWounds:woundSummary(armies[k][t.armyIndex])}));
  if(chapter<28){armies[k]=picked.map(t=>{const next=nextPreparation(t.p);if(next)for(const u of t.p.army){const v=next.army.find(x=>x.id===u.id);if(v&&JSON.stringify(v.wounds??[])!==JSON.stringify(u.wounds??[]))throw Error('Grave wounds lost on chapter transition: '+u.id);}return next;}).filter(Boolean);}
 }
 rows.push(row);console.error(JSON.stringify({chapter,rate:row.rate,target,status,winRates:Object.fromEntries(active.map(k=>[k,summary[k].winRate])),missing:row.missing,errors:hold.error,changed:row.changed,graveWounds:Object.fromEntries(active.map(k=>[k,row.progression[k].map(p=>p.injuries)])),executed}));save(chapter+1);
 if(hold.error||Object.values(row.rescue??{}).some(x=>x.errors.length))break;
}
}finally{await Promise.all(workers.map(w=>w.terminate()));}
console.log(JSON.stringify({method:'Bracket-only fixed-coefficient calibration; 10–90% inclusive, smooth curve diagnostic only; preserve representative victorious army stats and grave wounds; failed attempts restart from the same preparation; coherent heuristic paths, not proven bounds.',policy,executed,paths:Object.fromEntries(keys.map(k=>[k,{origin:paths[k].origin,choices:paths[k].choices}])),rows,proposedRates:Object.fromEntries(rows.map(r=>[r.chapter,r.rate]))},null,2));
