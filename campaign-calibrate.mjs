// Calibrate one coherent favourable narrative path, preserving real earned progression.
// Scale ordinary and scripted enemy stats via the existing difficulty machinery,
// leaving XP, gold, recruitment, objectives and narrative modifiers unchanged.
import {readFileSync} from 'node:fs';
import {analyze} from './campaign-reachability.mjs';
import {createCampaign,nextPreparation} from './preparation.mjs';
import {prepare,fight,rngFor} from './campaign-playtest.mjs';
import {setDifficulty} from './difficulty.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
const target=.8,policy=process.env.CALIBRATION_POLICY??'kill-counter',samples=Number(process.argv[2])||20,limit=Number(process.argv[3])||28;
const reach=analyze(24),path=reach.candidates.lifetimeStrong;
let checkpoint=createCampaign(classes,path.origin);setDifficulty(checkpoint,'hero');
const rows=[];
function trial(base,chapter,percent,seed){
 const p=structuredClone(base),rng=rngFor(seed);
 // Simulation-only experimental rate, including below the public custom slider floor.
 p.state.difficulty={...p.state.difficulty,id:'hero',enemy:100,xp:100,gold:100};p.state.calibrationEnemyRate=percent;
 try{prepare(p,path.choices[chapter-1],rng,policy);const row=fight(p,rng,policy);return {p,row,seed};}
 catch(e){return {p,row:{result:'Error',error:e.message},seed};}
}
function evaluate(base,chapter,rate,count,seedBase){
 const trials=Array.from({length:count},(_,i)=>trial(base,chapter,rate,seedBase+i));
 const wins=trials.filter(t=>t.row.result==='Victory');
 return {rate,trials,wins,summary:{rate,n:count,wins:wins.length,winRate:wins.length/count,defeats:trials.filter(t=>t.row.result==='Defeat').length,timeouts:trials.filter(t=>t.row.result==='Timeout').length,errors:trials.filter(t=>['Error','SetupError'].includes(t.row.result)).map(t=>t.row.error??t.row.result)}};
}
for(let chapter=1;chapter<=limit;chapter++){
 const results=new Map(),screenSeed=910000+chapter*1000,validationSeed=1910000+chapter*1000;
 const get=rate=>{if(!results.has(rate))results.set(rate,evaluate(checkpoint,chapter,rate,samples,screenSeed));return results.get(rate);};
 // Coarse scan, then fine scan around best observed rate. No monotonicity assumption.
 for(const rate of [100,85,70,55,40,25])get(rate);
 const rank=(a,b)=>Math.abs(a.summary.winRate-target)-Math.abs(b.summary.winRate-target)||b.rate-a.rate;
 const coarse=[...results.values()].sort(rank)[0];
 for(let rate=Math.max(25,coarse.rate-10);rate<=Math.min(110,coarse.rate+10);rate+=5)get(rate);
 const fine=[...results.values()].sort(rank)[0];
 for(let rate=Math.max(25,fine.rate-4);rate<=Math.min(110,fine.rate+4);rate++)get(rate);
 const selected=[...results.values()].filter(x=>!x.summary.errors.length&&x.wins.length).sort(rank)[0];
 if(!selected){rows.push({chapter,status:'blocked',screen:[...results.values()].map(r=>r.summary)});break;}
 const validated=evaluate(checkpoint,chapter,selected.rate,samples*2,validationSeed);
 const winRate=validated.summary.winRate;
 const status=validated.summary.errors.length?'error':Math.abs(winRate-target)<=.1?'within-band':'outside-band';
 // Keep a typical real winning army, not the luckiest or a synthetic victory.
 const winning=validated.wins.length?validated.wins:selected.wins;
 winning.sort((a,b)=>(a.row.injuries??0)-(b.row.injuries??0)||(a.row.survivors??0)-(b.row.survivors??0)||a.seed-b.seed);
 const chosen=winning[Math.floor(winning.length/2)];
 rows.push({chapter,status,selectedRate:selected.rate,screen:selected.summary,holdout:validated.summary,representativeSeed:chosen.seed,representative:{levels:chosen.row.levels,injuries:chosen.row.injuries,survivors:chosen.row.survivors,gold:chosen.row.gold},grid:[...results.values()].map(r=>r.summary).sort((a,b)=>a.rate-b.rate)});
 if(chapter===28||chapter===limit)break;
 checkpoint=nextPreparation(chosen.p);if(!checkpoint)break;
}
console.log(JSON.stringify({target,policy,path:{origin:path.origin,choices:path.choices},method:'Sequential real winning army checkpoint; coarse/fine matched seed search, independent holdout. Conditional chapter win rates, not whole campaign success. No shipped coefficient changes.',rows,proposedRates:Object.fromEntries(rows.filter(r=>r.selectedRate!==undefined).map(r=>[r.chapter,r.selectedRate]))},null,2));
