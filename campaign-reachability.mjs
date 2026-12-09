import {choiceDefinitions} from './campaign-choices.mjs';
import {createNarrativeState,recordChoice,resolveDue,rankFromScore} from './narrative-state.mjs';
import {chapters} from './campaign-data.mjs';
import {prologues,recruitEligible,strategicEnemyCount,eliteBudget,incomeMultiplier,coalitionDeployment,coalitionReinforcementCount,intelligenceAdvance,campaignStockAllowed} from './campaign-strategy.mjs';
import {eligibleDragons,dragonBattlefields} from './campaign-allies.mjs';
import {convictionAllows} from './convictions.mjs';
import {stock} from './shop.mjs';
import {readFileSync} from 'node:fs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url),'utf8')).classes;
const trees={f:'fighter',r:'ranger',w:'wizard',c:'cleric',b:'bard',q:'rogue'};
const sum=a=>a.reduce((x,y)=>x+y,0);
function seed(id){const o=prologues[id],n=createNarrativeState();Object.assign(n.trust,o.trust);Object.assign(n.world,o.world);n.facts.prologue=id;return {origin:id,n,roster:[...o.party],dragons:[],income:o.gold,history:[]};}
function step(parent,c,opt){
 const p=structuredClone(parent),n=p.n;resolveDue(n,c.chapter);
 for(const id of c.recruits)if(!p.roster.includes(id)&&recruitEligible(n,id))p.roster.push(id);
 const enemy= strategicEnemyCount(c,n),elite=eliteBudget(enemy,n.world.dragonarmyCohesion),deployment=coalitionDeployment({...c,deployLimit:c.chapter===1?prologues[p.origin].party.length:c.deployLimit},n,p.roster.length),support=coalitionReinforcementCount(c,n),scouting=intelligenceAdvance(c,n),income=Math.round(c.gold*incomeMultiplier(n));p.income+=income;
 p.dragons=[...new Set([...p.dragons,...eligibleDragons(n,c.chapter)])];
 recordChoice(n,c.chapter,opt.flag);p.dragons=[...new Set([...p.dragons,...eligibleDragons(n,c.chapter)])];
 const bonds=Object.values(n.bonds).map(rankFromScore),promotionOptions=sum(p.roster.filter(id=>trees[id]).map(id=>classes.filter(k=>k.tree===trees[id]&&k.tier>1&&convictionAllows({id,campaignProtagonist:true,conviction:n.convictions[id]},k.id)).length));
 const equipment=stock.filter(i=>campaignStockAllowed({state:{campaignChapter:c.chapter},narrative:n},i)).length;
 p.history.push({chapter:c.chapter,flag:opt.flag,roster:p.roster.length,dragons:p.dragons.length,mount:dragonBattlefields.includes(c.chapter)&&p.dragons.length?1:0,enemy,elite,deployment,support,scouting,income,totalIncome:p.income,equipment,bonds:bonds.filter(b=>b!=='none').length,promotionOptions,trust:{...n.trust},world:{...n.world}});
 return p;
}
const metrics={roster:h=>h.roster,dragons:h=>h.dragons,enemy:h=>h.enemy,elite:h=>h.elite,deployment:h=>h.deployment,support:h=>h.support,totalIncome:h=>h.totalIncome,equipment:h=>h.equipment,bonds:h=>h.bonds,promotionOptions:h=>h.promotionOptions,advantage:h=>2*h.deployment+h.roster*.5+h.mount*3+h.support*2+h.scouting+h.bonds*.4+h.equipment*.15+h.totalIncome/2000-h.enemy-h.elite*.5};
const last=p=>p.history.at(-1);
const trace=p=>({origin:p.origin,choices:p.history.map(h=>h.flag)});
const key=p=>p.origin+':'+p.history.map(h=>h.flag).join(',');
export function analyze(width=24,origin=null){
 if(origin&&!Object.hasOwn(prologues,origin))throw Error('Unknown prologue '+origin);
 let beam=(origin?[origin]:Object.keys(prologues)).map(seed),examined=0;const perChapter=[];
 for(const c of chapters){
  const opts=choiceDefinitions.find(d=>d.chapter===c.chapter).options;
  const next=beam.flatMap(p=>opts.map(o=>step(p,c,o)));examined+=next.length;
  const keep=new Map(),ranges={};
  for(const [name,score] of Object.entries(metrics)){
   const ranked=next.slice().sort((a,b)=>score(last(a))-score(last(b)));
   const low=ranked[0],high=ranked.at(-1);
   ranges[name]={min:score(last(low)),max:score(last(high)),minPath:trace(low),maxPath:trace(high)};
   for(const p of [...ranked.slice(0,width),...ranked.slice(-width)])keep.set(key(p),p);
  }
  const cumulative=p=>sum(p.history.map(metrics.advantage))/p.history.length;
  const lifetime=next.slice().sort((a,b)=>cumulative(a)-cumulative(b));for(const p of [...lifetime.slice(0,width),...lifetime.slice(-width)])keep.set(key(p),p);
  // Preserve each background and a deterministic sample of middle paths.
  for(const id of Object.keys(prologues)){const group=next.filter(p=>p.origin===id);for(const p of group.slice(0,width))keep.set(key(p),p);}
  for(let i=0;i<next.length;i+=Math.max(1,Math.floor(next.length/width)))keep.set(key(next[i]),next[i]);
  beam=[...keep.values()];perChapter.push({chapter:c.chapter,examined:next.length,retained:beam.length,ranges});
 }
 const ranked=beam.slice().sort((a,b)=>metrics.advantage(last(a))-metrics.advantage(last(b)));
 const candidates={weak:ranked[0],mixed:ranked[Math.floor(ranked.length/2)],strong:ranked.at(-1)};
 const cumulative=p=>sum(p.history.map(metrics.advantage))/p.history.length;
 const lifetime=beam.slice().sort((a,b)=>cumulative(a)-cumulative(b));candidates.lifetimeWeak=lifetime[0];candidates.lifetimeMixed=lifetime[Math.floor(lifetime.length/2)];candidates.lifetimeStrong=lifetime.at(-1);
 for(const name of ['roster','dragons','enemy','totalIncome','promotionOptions','bonds']){const a=beam.slice().sort((p,q)=>metrics[name](last(p))-metrics[name](last(q)));candidates[name+'Min']=a[0];candidates[name+'Max']=a.at(-1);}
 return {method:'Multi-objective deterministic beam search; observed reachable bounds, not proven global extrema. Counts are target formations, not actual board counts; income excludes spending and loot. Advantage is a heuristic, not win probability.',width,examined,summary:{final:perChapter.at(-1).ranges,candidates:Object.fromEntries(Object.entries(candidates).map(([k,p])=>[k,{...trace(p),final:last(p)}]))},perChapter,candidates:Object.fromEntries(Object.entries(candidates).map(([k,p])=>[k,{...trace(p),history:p.history}]))};
}
if(process.argv[1]&&process.argv[1].endsWith('campaign-reachability.mjs'))console.log(JSON.stringify(analyze(Number(process.argv[2])||24),null,2));
