import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPreparation,roster,train,choosePromotion,launch} from './preparation.mjs';
import {forecast,resolve,canAttack,reachable,enemyPhase,outcome,terrain,abilityPreview,useAbility} from './battle.mjs';
import {distance,promotionOptions,classWeapon} from './engine.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
function rngFor(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function invariant(s){const occupied=new Set();for(const u of s.units){assert(Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHP,u.id+' invalid HP');if(u.hp){assert(Number.isInteger(u.x)&&Number.isInteger(u.y)&&u.x>=0&&u.x<10&&u.y>=0&&u.y<8);assert.notEqual(terrain(u.x,u.y),'water');const key=u.x+','+u.y;assert(!occupied.has(key),'Overlap '+key);occupied.add(key);}}}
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
