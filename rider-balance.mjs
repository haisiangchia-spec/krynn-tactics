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
import {breathPreview,breathTargets,scheduleBreath} from './dragons.mjs';
const arms=['baseline','mounted','lesserFoot','greaterFoot','lesserMounted','greaterMounted'];
const pairs=[];
function setup(seed,tier,difficulty,map,kind){
 const rng=rngFor(seed),p=createPreparation(classes);assert(selectMap(p,map));assert(setDifficulty(p,difficulty));
 for(const u of roster(p)){for(let i=0;i<tier;i++){while(train(p,u,classes,rng)){}const options=promotionOptions(u,classes);const pick=u.id==='f'?options.find(v=>v.id===(i===0?'dragoon':'dragon-knight')):null;assert(choosePromotion(p,u,(pick??options[Math.floor(rng()*options.length)]).id,classes));}}
 const s=launch(p);assert(s);const rider=s.units.find(u=>u.id==='f');assert(Array.from({length:4},(_,path)=>classWeapon(rider,path)).some(w=>w.family==='spear'),'rider must have spear path');
 for(const u of s.units.filter(v=>v.team==='enemy')){u.level=tier===1?10:30;for(const k of ['str','mag','def','for','spd','dex','mas','lck'])u[k]+=tier*5;u.hp=u.maxHP+=tier*15;}
 const chooseSpot=(u,side)=>{const probe={...u,size:2},spots=Array.from({length:height(s)},(_,y)=>Array.from({length:width(s)},(_,x)=>({x,y}))).flat().filter(t=>(side==='ally'?t.x<=1:t.x>=Math.floor(width(s)/2))&&landingLegal(s,probe,t.x,t.y));const spot=spots.sort((a,b)=>Math.abs(a.y-3)-Math.abs(b.y-3)||Math.abs(a.x-u.x)-Math.abs(b.x-u.x))[0];assert(spot);Object.assign(u,spot,{aiHome:{...spot}});};
 chooseSpot(rider,'ally');
 if(kind==='dragon'){const dragon=s.units.find(u=>u.team==='enemy');chooseSpot(dragon,'enemy');Object.assign(dragon,{size:2,flying:true,dragon:'red'});dragon.hp=dragon.maxHP=Math.max(1,Math.round(dragon.maxHP*.9));}
 return s;
}
function run(initial,arm,seed){
 const s=structuredClone(initial),rng=rngFor(seed),rider=s.units.find(u=>u.id==='f');
 s.extensions={flight:true,dragonFear:true,dragonBreath:true,dragonlance:true};
 if(arm==='mounted'||arm.endsWith('Mounted'))Object.assign(rider,{size:2,flying:true,dragon:'silver',mountedDragon:'silver'});
 if(arm!=='mounted'&&arm!=='baseline')rider.dragonlance=arm;
 let breathUses=0,lanceAttacks=0;
 for(let round=0;round<40&&!outcome(s);round++){
  for(const u of s.units.filter(v=>v.team==='ally'&&active(v)&&!v.done)){
   if(outcome(s))break;
   const enemies=s.units.filter(v=>v.team==='enemy'&&active(v));let attack=null,breath=null;
   for(const key of reachable(s,u)){
    const [x,y]=key.split(',').map(Number),probe={...u,x,y,tilesMoved:anchorDistance(u,{x,y})},board={...s,units:s.units.map(v=>v===u?probe:v)};
    const penalty=probe.tilesMoved*.2;
    if(u.mountedDragon)for(const v of enemies)for(const tile of footprint(v)){
     const p=breathPreview(board,probe,tile);if(!p)continue;const targets=breathTargets(board,probe,p.tiles);const hits=targets.filter(v=>v.team==='enemy'),friendly=targets.some(v=>v.team==='ally');if(friendly||hits.length<2)continue;
     const score=hits.reduce((n,v)=>n+Math.min(v.hp,v.maxHP*p.fraction),0)*.5-penalty;if(!breath||score>breath.score)breath={x,y,tile,score};
    }
    for(let path=0;path<4;path++){const w=classWeapon(probe,path);for(const v of enemies){const d=distance(probe,v),gap=Math.max(0,w.minRange-d,d-w.range);let score=-gap*100-penalty;if(!gap){const f=forecast(probe,v,path,board);score+=10+f.damage*f.count*f.hit/100;}if(!attack||score>attack.score)attack={x,y,path,v,gap,score};}}
   }
   if(breath&&(!attack||attack.gap||breath.score>attack.score-10)){u.tilesMoved=anchorDistance(u,breath);u.x=breath.x;u.y=breath.y;assert(scheduleBreath(s,u,breath.tile));breathUses++;}
   else if(attack){u.tilesMoved=anchorDistance(u,attack);u.x=attack.x;u.y=attack.y;if(!attack.gap){if(u===rider&&u.dragonlance&&attack.v.dragon&&classWeapon(u,attack.path).family==='spear')lanceAttacks++;assert(resolve(s,u,attack.v,attack.path,rng));}else u.done=true;}else u.done=true;
  }
  if(!outcome(s))enemyPhase(s,rng);
  for(const u of s.units.filter(active))assert(landingLegal(s,u,u.x,u.y),'illegal occupancy '+u.id);
 }
 const allies=s.units.filter(u=>u.team==='ally');return {result:outcome(s)??'Timeout',turns:s.turn,survivors:allies.filter(active).length,injuries:allies.reduce((n,u)=>n+(u.wounds?.length??0),0),breathUses,lanceAttacks};
}
for(const kind of ['ordinary','dragon'])for(const tier of [1,2])for(const difficulty of ['hero','deity'])for(const map of ['forest','river'])for(let sample=0;sample<6;sample++){
 const seed=1300000+pairs.length,initial=setup(seed,tier,difficulty,map,kind),results={};
 for(const arm of arms)results[arm]=run(initial,arm,seed+500000);
 pairs.push({kind,tier,difficulty,map,seed,results});
}
const summary=['ordinary','dragon'].flatMap(kind=>arms.map(arm=>{const group=pairs.filter(p=>p.kind===kind),rows=group.map(p=>p.results[arm]),base=group.map(p=>p.results.baseline);return {kind,arm,battles:rows.length,wins:rows.filter(r=>r.result==='Victory').length,defeats:rows.filter(r=>r.result==='Defeat').length,timeouts:rows.filter(r=>r.result==='Timeout').length,meanTurns:rows.reduce((n,r)=>n+r.turns,0)/rows.length,meanSurvivors:rows.reduce((n,r)=>n+r.survivors,0)/rows.length,injuries:rows.reduce((n,r)=>n+r.injuries,0),breathUses:rows.reduce((n,r)=>n+r.breathUses,0),lanceAttacks:rows.reduce((n,r)=>n+r.lanceAttacks,0),winsGained:rows.filter((r,i)=>r.result==='Victory'&&base[i].result!=='Victory').length,winsLost:rows.filter((r,i)=>r.result!=='Victory'&&base[i].result==='Victory').length};}));
assert.equal(pairs.length,96);console.log(JSON.stringify({matchedBoards:pairs.length,totalBattles:pairs.length*arms.length,summary,pairs},null,2));
