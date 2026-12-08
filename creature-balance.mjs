// Matched creature substitutions: same enemy count, starting positions, stats and seeds except explicit treatment.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPreparation,roster,train,choosePromotion,launch} from './preparation.mjs';
import {selectMap} from './maps.mjs';
import {setDifficulty} from './difficulty.mjs';
import {active} from './objectives.mjs';
import {reachable,forecast,resolve,enemyPhase,outcome} from './battle.mjs';
import {distance,anchorDistance,classWeapon,promotionOptions,footprint} from './engine.mjs';
import {landingLegal,width,height} from './terrain.mjs';
import {setBond} from './bonds.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
function rngFor(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const arms=['baseline','full-hp','budget-85','budget-70','calibrated'];

const pairs=[];
function setup(seed,tier,difficulty,map){
 const rng=rngFor(seed),p=createPreparation(classes);assert(selectMap(p,map));assert(setDifficulty(p,difficulty));
 for(const u of roster(p)){for(let i=0;i<tier;i++){while(train(p,u,classes,rng)){}const options=promotionOptions(u,classes);assert(choosePromotion(p,u,options[Math.floor(rng()*options.length)].id,classes));}}
 const s=launch(p);assert(s);
 const specs=tier===1?['knight','archer','magician','thief']:['champion','sniper','illusionist','assassin'];
 s.units.filter(u=>u.team==='enemy').forEach((u,i)=>{Object.assign(u,{tier,level:tier===1?10:30,classId:specs[i],history:[]});for(const k of ['str','mag','def','for','spd','dex','mas','lck'])u[k]+=tier*5;u.hp=u.maxHP+=tier*15;});
 const allies=s.units.filter(u=>u.team==='ally'),enemies=s.units.filter(u=>u.team==='enemy');
 for(const army of [allies,enemies])for(let i=0;i+1<army.length;i+=2)setBond(army[i],army[i+1],i%4===0?'A':'B');
 return s;
}
function run(initial,arm,seed){
 const s=structuredClone(initial),rng=rngFor(seed),uses={ally:0,enemy:0};
 s.extensions={};const kind=s.creatureExperiment,foes=s.units.filter(u=>u.team==='enemy');
 if(arm!=='baseline'){
 const ratio=arm==='budget-85'?.85:arm==='budget-70'?.7:arm==='calibrated'?({draconians:.95,sivak:1,dragon:.9}[kind]):1;
 const affected=kind==='draconians'?foes:[foes[0]];
 if(kind==='draconians'){s.extensions.draconians=true;affected.forEach((u,i)=>u.draconian=['baaz','kapak','bozak','aurak'][i]);}
 if(kind==='sivak'){s.extensions.flight=true;s.extensions.draconians=true;affected[0].flying=true;affected[0].draconian='sivak';}
 if(kind==='dragon'){s.extensions={flight:true,dragonBreath:true,dragonFear:true};Object.assign(affected[0],{size:2,flying:true,dragon:'red'});}
 for(const u of affected){u.maxHP=Math.max(1,Math.round(u.maxHP*ratio));u.hp=u.maxHP;}
 }
 for(let round=0;round<40&&!outcome(s);round++){
  for(const u of s.units.filter(v=>v.team==='ally'&&active(v)&&!v.done)){
   if(outcome(s))break;
   const enemies=s.units.filter(v=>v.team==='enemy'&&active(v));let attack=null;
   for(const key of reachable(s,u)){
    const [x,y]=key.split(',').map(Number),probe={...u,x,y,tilesMoved:anchorDistance(u,{x,y})},board={...s,units:s.units.map(v=>v===u?probe:v)};
    const movePenalty=probe.tilesMoved*.2;
    for(let path=0;path<4;path++){const w=classWeapon(probe,path);for(const v of enemies){const d=distance(probe,v),gap=Math.max(0,w.minRange-d,d-w.range);let score=-gap*100-movePenalty;
      if(!gap){const f=forecast(probe,v,path,board);score+=10+f.damage*f.count*f.hit/100;}
      if(!attack||score>attack.score)attack={x,y,path,v,gap,score};}}
   }
   if(attack){u.tilesMoved=anchorDistance(u,attack);u.x=attack.x;u.y=attack.y;if(!attack.gap)assert(resolve(s,u,attack.v,attack.path,rng));else u.done=true;}else u.done=true;
  }
  if(!outcome(s))enemyPhase(s,rng);
  for(const u of s.units.filter(active))assert(landingLegal(s,u,u.x,u.y),'illegal occupancy '+u.id);
 }
 uses.enemy=s.log.filter(line=>s.units.some(v=>v.team==='enemy'&&line.startsWith(v.name+' uses '))).length;
 const allies=s.units.filter(v=>v.team==='ally');
 return {result:outcome(s)??'Timeout',turns:s.turn,survivors:allies.filter(active).length,injuries:allies.reduce((n,u)=>n+(u.wounds?.length??0),0),uses};
}

for(const kind of ['draconians','sivak','dragon'])for(const tier of [1,2])for(const difficulty of ['hero','deity'])for(let sample=0;sample<12;sample++){
 const seed=1100000+pairs.length,map=kind==='sivak'?'river':'forest',initial=setup(seed,tier,difficulty,map);
 initial.creatureExperiment=kind;
 if(kind==='dragon'){
 const u=initial.units.find(v=>v.team==='enemy'),probe={...u,size:2};
 const spots=Array.from({length:height(initial)},(_,y)=>Array.from({length:width(initial)},(_,x)=>({x,y}))).flat().filter(t=>t.x>=Math.floor(width(initial)/2)&&landingLegal(initial,probe,t.x,t.y));
 const spot=spots.sort((a,b)=>Math.abs(a.y-3)-Math.abs(b.y-3)||b.x-a.x)[0];assert(spot);Object.assign(u,spot,{aiHome:{...spot}});
 }
 const results={};for(const arm of arms)results[arm]=run(initial,arm,seed+500000);
 pairs.push({kind,seed,tier,difficulty,map,results});
}
const summary=['draconians','sivak','dragon'].flatMap(kind=>arms.map(arm=>{
 const group=pairs.filter(p=>p.kind===kind),rows=group.map(p=>p.results[arm]),base=group.map(p=>p.results.baseline);
 return {kind,arm,battles:rows.length,wins:rows.filter(r=>r.result==='Victory').length,defeats:rows.filter(r=>r.result==='Defeat').length,timeouts:rows.filter(r=>r.result==='Timeout').length,meanTurns:rows.reduce((n,r)=>n+r.turns,0)/rows.length,meanSurvivors:rows.reduce((n,r)=>n+r.survivors,0)/rows.length,injuries:rows.reduce((n,r)=>n+r.injuries,0),winsGained:rows.filter((r,i)=>r.result==='Victory'&&base[i].result!=='Victory').length,winsLost:rows.filter((r,i)=>r.result!=='Victory'&&base[i].result==='Victory').length};
}));
assert.equal(pairs.length,144);console.log(JSON.stringify({matchedBoards:pairs.length,totalBattles:pairs.length*arms.length,summary,pairs},null,2));
