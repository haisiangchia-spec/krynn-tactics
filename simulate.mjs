import {setBond} from './bonds.mjs';
import {chooseTechnique,useTechnique} from './tactics.mjs';
import {mountDragon,breathPreview,breathTargets,scheduleBreath} from './dragons.mjs';
import {footprint} from './engine.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPreparation,roster,train,choosePromotion,launch} from './preparation.mjs';
import {forecast,resolve,canAttack,reachable,enemyPhase,outcome,terrain,abilityPreview,useAbility} from './battle.mjs';
import {width,height,movementCost} from './terrain.mjs';
import {maps,selectMap,exitTiles} from './maps.mjs';
import {encounters,selectEncounter} from './encounters.mjs';
import {active,escapeUnit,canEscape} from './objectives.mjs';
import {pendingPromotions,promoteInBattle} from './progression.mjs';
import {setDifficulty,setModifier} from './difficulty.mjs';
import {runEvents} from './events.mjs';
import {availableObjects,interact} from './rewards.mjs';
import {recruits,recruit} from './recruitment.mjs';
import {consumeItem,itemById} from './inventory.mjs';
import {nextPreparation} from './preparation.mjs';
import {distance,promotionOptions,classWeapon} from './engine.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
function rngFor(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function invariant(s){const occupied=new Set();for(const u of s.units){assert(Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHP,u.id+' invalid HP');if(active(u)){assert(Number.isInteger(u.x)&&Number.isInteger(u.y)&&u.x>=0&&u.x<width(s)&&u.y>=0&&u.y<height(s),`${s.mapId??'training'}: ${u.id} outside map at ${u.x},${u.y}`);assert(Number.isFinite(movementCost(s,u.x,u.y)),`${s.mapId??'training'}: ${u.id} on impassable tile ${u.x},${u.y}`);for(const t of footprint(u)){assert(Number.isFinite(movementCost(s,t.x,t.y)));const key=t.x+','+t.y;assert(!occupied.has(key),'Overlap '+key);occupied.add(key);}}}}
let duels=0, strikes=0;
for(const base of classes.filter(c=>c.tier===1))for(const mid of classes.filter(c=>c.tree===base.tree&&c.tier===2))for(const end of classes.filter(c=>c.tree===base.tree&&c.tier===3))for(let path=0;path<4;path++)for(let sample=0;sample<12;sample++){
 const rng=rngFor(1+duels);const p=createPreparation(classes),u=roster(p).find(v=>v.tree===base.tree);while(train(p,u,classes,rng)){}assert(choosePromotion(p,u,mid.id,classes));while(train(p,u,classes,rng)){}assert(choosePromotion(p,u,end.id,classes));
 const s=launch(p),enemy=s.units.filter(v=>v.team==='enemy')[sample%4];s.units=[u,enemy];Object.assign(u,{x:6,y:3,path,upgrades:Array(4).fill(sample%8)});const w=classWeapon(u,path);Object.assign(enemy,{x:6+w.minRange,y:3,hp:80,maxHP:80,def:20,for:20,str:25,mag:25,level:30});if(sample%3===1)u.hp=Math.max(1,Math.floor(u.maxHP*.3));if(sample%3===2)enemy.hp=25;
 assert(canAttack(u,enemy,path));assert(resolve(s,u,enemy,path,rng));assert(u.done);invariant(s);assert(!resolve(s,u,enemy,path,rng));duels++;strikes+=s.log.length-1;
}
let victories=0,defeats=0,timeouts=0,turns=0;const cohorts=Array.from({length:3},(_,tier)=>({tier,battles:0,victories:0,defeats:0,timeouts:0,turns:0,survivors:0}));
for(let sample=0;sample<120;sample++){
 const rng=rngFor(50000+sample),p=createPreparation(classes);
 // Balanced sandbox cohorts, with comparable enemy stats; not campaign balance data.
 const tier=sample%3;
 for(const u of roster(p))for(let stage=0;stage<tier;stage++){while(train(p,u,classes,rng)){}const options=promotionOptions(u,classes);assert(choosePromotion(p,u,options[Math.floor(rng()*options.length)].id,classes));}
 const s=launch(p);if(tier)for(const e of s.units.filter(u=>u.team==='enemy')){e.level=tier===1?10:30;for(const k of ['str','mag','def','for','spd','dex','mas','lck'])e[k]+=tier*5;e.hp=e.maxHP+=tier*15;}
 for(let round=0;round<40&&!outcome(s);round++){
 for(const u of s.units.filter(v=>v.team==='ally'&&v.hp>0)){if(outcome(s))break;const targets=s.units.filter(v=>v.team==='enemy'&&v.hp>0);let best=null;
 for(const key of reachable(s,u)){const [x,y]=key.split(',').map(Number),probe={...u,x,y,tilesMoved:distance(u,{x,y})};for(let path=0;path<4;path++){const w=classWeapon(probe,path);for(const v of targets){const d=distance(probe,v),gap=Math.max(0,w.minRange-d,d-w.range);let score=-gap*100-distance(u,probe)*.1;if(!gap){const f=forecast(probe,v,path,s);score+=f.damage*f.count*(f.hit/100)+10;}if(!best||score>best.score)best={x,y,path,v,gap,score};}}}
 if(best){u.tilesMoved=distance(u,best);u.x=best.x;u.y=best.y;if(!best.gap)assert(resolve(s,u,best.v,best.path,rng));else u.done=true;}invariant(s);
 }
 if(!outcome(s))enemyPhase(s,rng);invariant(s);
 }
 const result=outcome(s),cohort=cohorts[tier];cohort.battles++;if(result==='Victory'){victories++;cohort.victories++;}else if(result==='Defeat'){defeats++;cohort.defeats++;}else{timeouts++;cohort.timeouts++;}turns+=s.turn;cohort.turns+=s.turn;cohort.survivors+=s.units.filter(u=>u.team==='ally'&&u.hp>0).length;
}
console.log(JSON.stringify({duels,strikes,battles:120,victories,defeats,timeouts,meanTurns:turns/120,cohorts:cohorts.map(c=>({...c,meanTurns:c.turns/c.battles,meanSurvivors:c.survivors/c.battles}))},null,2));
assert.equal(duels,4608);
assert.equal(victories+defeats+timeouts,120);

 // Objective-aware stress tests, independent of the legacy training cohorts.
 const scenarios=[...Object.keys(maps).map(id=>({id:'map:'+id,map:id})),...Object.keys(encounters).map(id=>({id:'encounter:'+id,encounter:id})),...['defend','timed-rout','quota','escape-one','escape-all'].map(kind=>({id:'objective:'+kind,map:'river',kind}))];
 const report=[];const support={heals:0,items:0,recruits:0,abilities:{},techniques:{},enemyTechniques:{}};
 function promotions(s,rng){for(let i=0;i<100;i++){const u=pendingPromotions(s)[0];if(!u)return;const options=promotionOptions(u,classes);assert(options.length);assert(promoteInBattle(s,u,options[Math.floor(rng()*options.length)].id,classes,rng));}throw Error('Promotion loop');}
 for(const scenario of scenarios)for(const difficulty of ['mortal','hero','deity','custom']){
  const row={scenario:scenario.id,difficulty,battles:0,victories:0,defeats:0,timeouts:0,turns:0};
  for(let sample=0;sample<4;sample++){
   const rng=rngFor(80000+report.length*100+sample),p=createPreparation(classes);
   if(scenario.encounter)assert(selectEncounter(p,scenario.encounter));else assert(selectMap(p,scenario.map));
   if(scenario.kind)p.state.objective={kind:scenario.kind,turns:7,count:3,tiles:exitTiles(p.state)};
   if(difficulty==='custom'){assert(setModifier(p,'enemy',130));assert(setModifier(p,'xp',150));}else assert(setDifficulty(p,difficulty));
   for(const u of roster(p)){for(let i=0;i<sample*3;i++){if(!train(p,u,classes,rng)){const opts=promotionOptions(u,classes);if(opts.length)assert(choosePromotion(p,u,opts[0].id,classes));}}}
   for(const u of roster(p)){const opts=promotionOptions(u,classes);if(opts.length)assert(choosePromotion(p,u,opts[0].id,classes));}
   if(scenario.encounter==='tactics'){for(const u of roster(p)){while(u.level<10&&train(p,u,classes,rng)){}const opts=promotionOptions(u,classes);if(opts.length)assert(choosePromotion(p,u,opts[0].id,classes));}}
   if(scenario.encounter==='bonds'){const army=roster(p);setBond(army[0],army[1],'A');setBond(army[2],army[3],'B');setBond(army[4],army[5],'C');}
   if(scenario.encounter==='dragonrider')assert(mountDragon(p,roster(p)[0]));
   const s=launch(p);assert(s,scenario.id+' '+difficulty+' sample '+sample+' deployment failed');invariant(s);
   for(let round=0;round<40&&!outcome(s);round++){
    for(const u of s.units.filter(v=>v.team==='ally'&&active(v)&&!v.done)){
     if(outcome(s))break;promotions(s,rng);
     if(s.extensions?.tactics){const tactic=chooseTechnique(s,u);if(tactic&&useTechnique(s,u,tactic.id,tactic.t,tactic.dest)){support.techniques[tactic.id]=(support.techniques[tactic.id]??0)+1;invariant(s);continue;}}
     if(u.mountedDragon){const aims=s.units.filter(v=>active(v)&&v.team==='enemy').map(v=>({x:v.x,y:v.y}));const aim=aims.find(t=>{const p=breathPreview(s,u,t);return p&&breathTargets(s,u,p.tiles).filter(v=>v.team==='enemy').length>=2&&!breathTargets(s,u,p.tiles).some(v=>v.team==='ally');});if(aim&&scheduleBreath(s,u,aim)){invariant(s);continue;}}
     if(u.hp/u.maxHP<=.5){const slot=u.inventory?.findIndex(id=>['heal','percent'].includes(itemById(id)?.kind))??-1;if(slot>=0){assert(consumeItem(p,u,slot));support.items++;invariant(s);continue;}}
     const o=s.objective??{kind:'rout'},escaping=o.kind.startsWith('escape'),targets=s.units.filter(v=>v.team==='enemy'&&active(v));let best=null;
     for(const key of reachable(s,u)){
      const [x,y]=key.split(',').map(Number),probe={...u,x,y,tilesMoved:distance(u,{x,y})};
      const consider=(score,path=null,target=null,action=null)=>{if(!best||score>best.score)best={x,y,score,path,target,action};};
      if(o.kind==='activate-any'||o.kind==='liberate'||s.encounterId==='relic'&&!(s.objects??[]).find(v=>v.id==='relic')?.opened){
       const objects=(s.objects??[]).filter(v=>!v.opened&&(['liberate','activate-any'].includes(o.kind)?o.ids.includes(v.id):v.id==='relic'));
       for(const obj of objects){const gap=Math.max(0,distance(probe,obj)-1);consider(5000-gap*100-distance(u,probe)*.1,null,gap?null:obj,gap?null:'interact');}
      }
      if(o.kind==='reach-npc'){const npc=s.units.find(v=>v.id===o.id);if(npc)consider(5000-Math.max(0,distance(probe,npc)-1)*100-distance(u,probe)*.1);}
      if(!escaping){
       // Preview the actual hypothetical board, not a detached actor (abilityPreview checks membership).
       const board={...s,units:s.units.map(v=>v===u?probe:v)};
       const gapToEnemy=t=>Math.min(Infinity,...targets.map(v=>distance(t,v)));
       for(const v of board.units.filter(v=>active(v)&&v.id!==u.id)){
        const d=distance(probe,v);
        if(v.team==='neutral'){if(v.recruitable&&d===1)consider(10000,null,v,'recruit');continue;}
        const ability=abilityPreview(board,probe,v);if(!ability)continue;
        let score=-Infinity;
        switch(ability.key){
         case 'cleric':if(v.hp/v.maxHP<.75&&ability.heal>0)score=300+ability.heal;break;
         case 'fighter':case 'wizard':{
          if(v.team!=='ally'||v.done)break;
          const gain=gapToEnemy(v)-gapToEnemy({x:ability.x,y:ability.y});
          if(gain>0&&gapToEnemy(v)>2)score=8+gain*10;
          break;
         }
         case 'ranger':if(!v.done&&!v.haste&&gapToEnemy(v)>v.mov)score=24;break;
         case 'rogue':if(v.team==='enemy'&&!v.disarmed&&v.hp>10)score=12+Math.max(v.str??0,v.mag??0)*.6;break;
         case 'bard':if(v.team==='enemy'&&!v.bound&&v.hp>10&&v.aiMode!=='stationary')score=12+(o.kind==='intercept'&&o.ids?.includes(v.id)?80:0);break;
        }
        if(Number.isFinite(score))consider(score-distance(u,probe)*.1,null,v,'ability');
       }
      }
      if(escaping){const gap=Math.min(...o.tiles.map(t=>distance(probe,t)));consider(-gap*100-distance(u,probe)*.1+(gap===0?10000:0));}
      for(let path=0;path<4;path++){const w=classWeapon(probe,path);for(const v of targets){const dist=distance(probe,v),gap=Math.max(0,w.minRange-dist,dist-w.range);let score=-gap*100-distance(u,probe)*.1;if(!gap){const f=forecast(probe,v,path,s);score+=f.damage*f.count*f.hit/100+10;if(o.ids?.includes(v.id))score+=50;}if(escaping)score-=1000;consider(score,gap?null:path,gap?null:v);}}
     }
     if(best){u.tilesMoved=distance(u,best);u.x=best.x;u.y=best.y;
      if(canEscape(s,u))assert(escapeUnit(s,u));
      else if(best.action==='interact'){assert(interact(s,u,best.target.id));}
      else if(best.action==='recruit'){assert(recruits(s,u).includes(best.target));assert(recruit(p,u,best.target.id));support.recruits++;}
      else if(best.action==='ability'){const preview=abilityPreview(s,u,best.target);assert(preview,'Selected ability no longer legal: '+u.id);assert(useAbility(s,u,best.target,rng));assert(u.done);support.abilities[preview.key]=(support.abilities[preview.key]??0)+1;if(preview.key==='cleric')support.heals++;}
      else if(best.target)assert(resolve(s,u,best.target,best.path,rng));
      else {const door=availableObjects(s,u).find(v=>v.kind==='door');if(door)interact(s,u,door.id);else u.done=true;}
      runEvents(s);
     }else u.done=true;
     promotions(s,rng);invariant(s);
    }
    if(!outcome(s))enemyPhase(s,rng);promotions(s,rng);invariant(s);
   }
   if(s.extensions?.tactics)for(const line of s.log){const match=/^(.*?) uses (.*)\.$/.exec(line);if(match&&s.units.some(v=>v.team==='enemy'&&v.name===match[1]))support.enemyTechniques[match[2]]=(support.enemyTechniques[match[2]]??0)+1;}
   const result=outcome(s);row.battles++;row.turns+=s.turn;
   if(result==='Victory'){row.victories++;const next=nextPreparation(p);assert(next);assert.equal(next.state.chapter,s.chapter+1);assert(next.army.every(u=>u.hp===u.maxHP&&!u.escaped));assert.equal(next.state.difficulty.id,s.difficulty.id);invariant(next.state);}
   else if(result==='Defeat')row.defeats++;else row.timeouts++;
  }
  report.push(row);
 }
 const total=report.reduce((a,r)=>({battles:a.battles+r.battles,victories:a.victories+r.victories,defeats:a.defeats+r.defeats,timeouts:a.timeouts+r.timeouts}),{battles:0,victories:0,defeats:0,timeouts:0});
 assert.equal(total.battles,scenarios.length*4*4);for(const scenario of scenarios)assert.equal(report.filter(r=>r.scenario===scenario.id).reduce((n,r)=>n+r.battles,0),16);assert.equal(total.battles,total.victories+total.defeats+total.timeouts);
 // Coverage gates: do not silently lose an entire mechanic when the bot changes.
 for(const key of ['fighter','ranger','rogue','wizard','cleric','bard'])assert(support.abilities[key]>0,'No simulated uses of '+key);
 assert(support.items>0,'No simulated consumable uses');
 assert.equal(support.recruits,16,'Rescue scenario failed to recruit');
 assert.equal(total.timeouts,0,'Seeded scenarios stalled');

 console.log(JSON.stringify({expandedScenarios:total,support,byScenario:report},null,2));
