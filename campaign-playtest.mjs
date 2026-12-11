import {setBond} from './bonds.mjs';
import {chooseTechnique,useTechnique} from './tactics.mjs';
import {mountDragon,equipDragonlance,dragonlances,breathPreview,breathTargets,scheduleBreath} from './dragons.mjs';
import {footprint} from './engine.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPreparation,createCampaign,roster,train,choosePromotion,launch,deploymentError,buyUpgrade,deployAt,setDeployed} from './preparation.mjs';
import {forecast,resolve,canAttack,reachable,enemyPhase,outcome,terrain,abilityPreview,useAbility,enemyTiles,movementDestination,actualHitChance} from './battle.mjs';
import {width,height,movementCost} from './terrain.mjs';
import {maps,selectMap,exitTiles} from './maps.mjs';
import {encounters,selectEncounter} from './encounters.mjs';
import {active,escapeUnit,canEscape,gateOccupied} from './objectives.mjs';
import {pendingPromotions,promoteInBattle} from './progression.mjs';
import {setDifficulty,setModifier} from './difficulty.mjs';
import {runEvents} from './events.mjs';
import {availableObjects,interact} from './rewards.mjs';
import {recruits,recruit} from './recruitment.mjs';
import {consumeItem,itemById,eligible} from './inventory.mjs';
import {nextPreparation} from './preparation.mjs';
import {distance,promotionOptions,classWeapon,promote} from './engine.mjs';
const classes=JSON.parse(readFileSync(new URL('./rules.json',import.meta.url))).classes;
export function rngFor(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function invariant(s){const occupied=new Set();for(const u of s.units){assert(Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHP,u.id+' invalid HP');if(active(u)){assert(Number.isInteger(u.x)&&Number.isInteger(u.y)&&u.x>=0&&u.x<width(s)&&u.y>=0&&u.y<height(s),`${s.mapId??'training'}: ${u.id} outside map at ${u.x},${u.y}`);assert(Number.isFinite(movementCost(s,u.x,u.y)),`${s.mapId??'training'}: ${u.id} on impassable tile ${u.x},${u.y}`);for(const t of footprint(u)){assert(Number.isFinite(movementCost(s,t.x,t.y)));const key=t.x+','+t.y;assert(!occupied.has(key),'Overlap '+key);occupied.add(key);}}}}

import {chooseNarrative} from './narrative-state.mjs';
import {refreshDragonAllies} from './campaign-allies.mjs';
import {purchase,availableStock} from './shop.mjs';
import {equipAspect} from './aspects.mjs';
import {exchangeItems} from './inventory.mjs';
import {choiceDefinitions} from './campaign-choices.mjs';
import {prologues} from './campaign-strategy.mjs';
const support={heals:0,items:0,recruits:0,abilities:{},techniques:{}};
function escapingObjective(s){return s.objective?.kind?.startsWith('escape');}
function combatValue(s,u){
 const enemies=s.units.filter(v=>v.team==='enemy'&&active(v));let attack=0,retaliation=0;
 for(const e of enemies){const choices=Array.from({length:4},(_,i)=>{const w=classWeapon(u,i),a={...u,x:e.x-w.range,y:e.y,path:i};const f=forecast(a,e,i,s);return expected(f,e.hp);});attack+=Math.max(...choices);retaliation+=expected(forecast(e,u,e.path,s),u.hp);}
 const n=Math.max(1,enemies.length);
 return attack/n+.22*u.maxHP+.35*(u.def+u.for)+.5*u.mov-.25*retaliation/n+(u.tree==='cleric'?8+u.mag*.4:0);
}
function promotionChoice(s,u,opts,rng,policy){
 if(policy!=='full-progression')return opts[Math.floor(rng()*opts.length)].id;
 return opts.map(o=>{const v=promote(u,o.id,classes);const g=v.classProfile?.growth??[];return {id:o.id,score:combatValue(s,v)+.025*g.reduce((a,b)=>a+b,0)+.65*(v.skills?.length??0)};}).sort((a,b)=>b.score-a.score)[0].id;
}
function optimiseDeployment(p){
 const s=p.state,d=s.deployment??{},units=p.army.filter(u=>!d.available||d.available.includes(u.id));
 const required=new Set(d.required??[]),selected=new Set(required);
 const scores=new Map(units.map(u=>[u.id,combatValue(s,u)]));
 const cap=d.max??units.length;
 // Preserve a healer if there is room, then choose marginal combat and bond value.
 if(selected.size<cap&&!units.some(u=>selected.has(u.id)&&u.tree==='cleric')){
 const cleric=units.filter(u=>u.tree==='cleric').sort((a,b)=>scores.get(b.id)-scores.get(a.id))[0];if(cleric)selected.add(cleric.id);
 }
 while(selected.size<Math.min(cap,units.length)){
 const score=u=>scores.get(u.id)+units.filter(v=>selected.has(v.id)&&['C','B','A'].includes(u.bonds?.[v.id])).length*1.5;
 const u=units.filter(u=>!selected.has(u.id)).sort((a,b)=>score(b)-score(a))[0];if(!u)break;selected.add(u.id);
 }
 const prior=p.army.map(u=>u.deployed);
 for(const u of p.army.filter(u=>u.deployed&&!selected.has(u.id)))setDeployed(p,u,false);
 for(const u of units.filter(u=>selected.has(u.id)&&!u.deployed))setDeployed(p,u,true);
 if(deploymentError(p))p.army.forEach((u,i)=>u.deployed=prior[i]);
}
 function promotions(s,rng,policy='legacy'){for(let i=0;i<100;i++){const u=pendingPromotions(s)[0];if(!u)return;const options=promotionOptions(u,classes);assert(options.length);assert(promoteInBattle(s,u,promotionChoice(s,u,options,rng,policy),classes,rng));}throw Error('Promotion loop');}

function formation(p){
 const s=p.state;if(s.deployment?.fixed||s.deployment?.zones)return;
 const units=p.army.filter(u=>u.deployed&&!u.mountedDragon);
 const priorities={fighter:0,bard:1,rogue:2,cleric:3,ranger:4,wizard:5};
 const order=units.slice().sort((a,b)=>(priorities[a.tree]??3)-(priorities[b.tree]??3));
 const center=(height(s)-1)/2;
 const slots=units.map(u=>({x:u.x,y:u.y})).sort((a,b)=>b.x-a.x||Math.abs(a.y-center)-Math.abs(b.y-center));
 for(let i=0;i<order.length;i++)deployAt(p,order[i],slots[i].x,slots[i].y);
}
// Preparation uses only legitimately earned resources and the existing public action APIs.
function advancedResources(p){
 const s=p.state, army=p.army.filter(u=>u.deployed), foes=s.units.filter(u=>u.team==='enemy'&&active(u));
 const value=(u)=>{const scores=foes.map(e=>Math.max(...Array.from({length:4},(_,i)=>{const w=classWeapon(u,i),probe={...u,x:e.x-w.range,y:e.y};return expected(forecast(probe,e,i,s),e.hp);})));return scores.reduce((a,b)=>a+b,0)/Math.max(1,scores.length);};
 const aspectValue=(u,id)=>value({...u,aspect:id})+(id==='ellis'&&u.tree==='cleric'?18:0)+(id==='jahno'&&u.tree==='fighter'?10:0)+(id==='huss'?5:0)+(id==='soleric'?5:0)+(id==='sarathel'?5:0);
 for(const u of p.army)if(u.aspect)equipAspect(p,u,null);
 for(const id of [...p.convoy].filter(id=>itemById(id)?.kind==='aspect')){
  const best=army.filter(u=>!u.aspect).map(u=>({u,gain:aspectValue(u,id)-aspectValue(u,u.aspect)})).sort((a,b)=>b.gain-a.gain)[0];
  if(best?.gain>0)equipAspect(p,best.u,id);
 }
 // Apply found stat boosters outside battle; reserve money for food before buying upgrades.
 for(const id of [...p.convoy].filter(id=>itemById(id)?.kind==='boost')){
  const item=itemById(id),best=army.map(u=>({u,gain:value({...u,[item.stat]:u[item.stat]+item.amount})-value(u)+(item.stat==='maxHP'||item.stat==='def'||item.stat==='for'?1:0)})).sort((a,b)=>b.gain-a.gain)[0];
  const slot=best?.u.inventory.findIndex((v,i)=>i>0&&!v)??-1;
  if(slot>=0&&exchangeItems(p,null,p.convoy.indexOf(id),best.u,slot))consumeItem(p,best.u,slot);
 }
 for(const u of army){
  for(let slot=1;slot<=2;slot++){
   if(u.inventory[slot])continue;
   let index=p.convoy.findIndex(id=>['heal','percent'].includes(itemById(id)?.kind));
   if(index<0){const food=availableStock(p).filter(i=>['heal','percent'].includes(itemById(i.id)?.kind)&&i.price<=p.gold).sort((a,b)=>{const amount=i=>Math.min(u.maxHP,itemById(i.id).kind==='heal'?itemById(i.id).amount:u.maxHP*itemById(i.id).amount/100);return amount(b)/b.price-amount(a)/a.price;})[0];if(food&&purchase(p,food.id))index=p.convoy.length-1;}
   if(index>=0)exchangeItems(p,null,index,u,slot);
  }
 }
 // Compare marginal combat forecast gains from each legal upgrade, including affordable shop tokens.
 for(let step=0;step<army.length*4;step++){
  let best=null;
  for(const u of army)for(let path=0;path<4;path++){
   const stage=u.upgrades[path],tier=Math.floor(stage/2);if(stage>=7)continue;
   const shop=availableStock(p).find(i=>i.tier===tier),owned=p.tokens[tier]>0;
   if(!owned&&(!shop||p.gold<shop.price+army.length*60))continue;
   const probe={...u,upgrades:[...u.upgrades]};probe.upgrades[path]++;
   const gain=value(probe)-value(u);const score=gain/(owned?1:1+shop.price/350);
   if(gain>0&&(!best||score>best.score))best={u,path,tier,owned,shop,score};
  }
  // Permanent boosters compete with purchased tokens, but never spend the healing reserve.
  let boost=null;
  for(const shop of availableStock(p).filter(i=>itemById(i.id)?.kind==='boost'&&p.gold>=i.price+army.length*120)){
   const item=itemById(shop.id);
   for(const u of army){const slot=u.inventory.findIndex((v,i)=>i>0&&!v);if(slot<0)continue;
    const probe={...u,[item.stat]:u[item.stat]+item.amount};const gain=combatValue(s,probe)-combatValue(s,u);const score=gain/(1+shop.price/350);
    if(gain>0&&(!boost||score>boost.score))boost={u,slot,shop,score};
   }
  }
  if(boost&&(!best||boost.score>best.score)){if(!purchase(p,boost.shop.id)||!exchangeItems(p,null,p.convoy.length-1,boost.u,boost.slot)||!consumeItem(p,boost.u,boost.slot))break;continue;}
  if(!best)break;if(!best.owned&&!purchase(p,best.shop.id))break;if(!buyUpgrade(p,best.u,best.path))break;
 }
}
export function prepare(p,flag,rng,policy='legacy'){
 assert(chooseNarrative(p,flag));refreshDragonAllies(p);
 for(const u of p.army){const opts=promotionOptions(u,classes);if(opts.length)assert(choosePromotion(p,u,promotionChoice(p.state,u,opts,rng,policy),classes));}
 if(policy==='full-progression')optimiseDeployment(p);
 for(const u of p.army.filter(u=>u.deployed)){
  if(!u.inventory[1]){let i=p.convoy.findIndex(id=>itemById(id)?.kind==='heal');if(i<0&&purchase(p,'heal-20'))i=p.convoy.length-1;if(i>=0)exchangeItems(p,null,i,u,1);}
  const path=['guided','formation','adaptive','upgrade-only','kill-upgrade'].includes(policy)?(u.tree==='fighter'?3:2):u.upgrades.indexOf(Math.min(...u.upgrades));if(policy!=='full-progression'&&u.upgrades[path]<(['guided','upgrade-only','kill-upgrade'].includes(policy)?Math.max(1,Math.floor((p.state.campaignChapter+3)/4)):Math.floor((p.state.campaignChapter+2)/4)))buyUpgrade(p,u,path);
 }
 if(policy==='formation'||policy==='adaptive'){
  formation(p);
  // Use all remaining affordable basic materials on the chosen reliable weapon paths.
  for(const u of p.army.filter(u=>u.deployed).sort((a,b)=>Number(b.tree==='fighter')-Number(a.tree==='fighter'))){
   const path=u.tree==='fighter'?3:2;if(u.upgrades[path]===0)buyUpgrade(p,u,path);
   if(!u.inventory[2]&&p.gold>=120&&purchase(p,'heal-20'))exchangeItems(p,null,p.convoy.length-1,u,2);
  }
 }
 if(policy==='full-progression')advancedResources(p);
 if(p.state.campaignLances?.length){const u=p.army.find(u=>u.deployed&&Array.from({length:4},(_,i)=>classWeapon(u,i)).some(w=>w.family==='spear'));if(u)equipDragonlance(p,u,'lesserFoot');}
 // Mount only when placement is legal. Roll back the attempt if deployment validation fails.
 if(p.state.availableDragons?.length){for(const u of p.army.filter(u=>u.deployed).sort((a,b)=>policy==='full-progression'?combatValue(p.state,b)-combatValue(p.state,a):0)){const before=structuredClone(u);if(mountDragon(p,u,policy==='full-progression'?([...p.state.availableDragons].sort((a,b)=>['bronze','silver','gold'].indexOf(b)-['bronze','silver','gold'].indexOf(a))[0]):p.state.availableDragons[0])){if(!deploymentError(p))break;for(const k of Object.keys(u))delete u[k];Object.assign(u,before);}}}
 if(policy==='full-progression'&&p.state.campaignLances?.length){for(const u of p.army)if(u.dragonlance)equipDragonlance(p,u,null);const candidates=p.army.filter(u=>u.deployed&&Array.from({length:4},(_,i)=>classWeapon(u,i)).some(w=>w.family==='spear'));for(const id of [...p.state.campaignLances].sort((a,b)=>(dragonlances[b]?.bonus??0)-(dragonlances[a]?.bonus??0))){const u=candidates.filter(u=>!u.dragonlance&&!!u.mountedDragon===dragonlances[id]?.mounted).sort((a,b)=>combatValue(p.state,b)-combatValue(p.state,a))[0];if(u)equipDragonlance(p,u,id);}}
}
// Walkthrough-derived policy: ranged softening, safe finishers, protected healers,
 // enemy range checks, counterattack avoidance and holding defensive lines.
 // https://tacticsgames.org/dark-deity/chapter-1/
 // https://tacticsgames.org/dark-deity/chapter-2/
 // https://gamefaqs.gamespot.com/pc/311552-dark-deity/faqs/81179
function expected(f,hp=Infinity){return Math.min(hp,f.damage*f.count*actualHitChance(f.hit)/100*(1+f.crit/100*(f.critMultiplier-1)));}
function threatMap(s,targets){
 return targets.filter(e=>!e.structure&&!e.passiveSegment).map(e=>({e,tiles:[...enemyTiles(s,e)].map(k=>{const [x,y]=k.split(',').map(Number);return {...e,x,y};})}));
}
function exposure(board,u,threats,exclude=null){
 let damage=0,attackers=0;
 for(const {e,tiles} of threats){if(e.id===exclude)continue;const w=classWeapon(e,e.path);
 const pos=tiles.find(t=>{const d=distance(t,u);return d>=w.minRange&&d<=w.range;});
 if(pos){damage+=expected(forecast(pos,u,e.path,board),u.hp);attackers++;}
 }
 return {damage,attackers};
}
export function fight(p,rng,policy='legacy'){
 const diagnostic=[];
 const s=launch(p);if(!s)return {result:'SetupError',error:deploymentError(p)};
 invariant(s);
 const initial=s.units.map(u=>({tier:u.tier,classId:u.classId,skills:u.skills?[...u.skills]:[],aspect:u.aspect,inventory:u.inventory?[...u.inventory]:[],bonds:u.bonds?{...u.bonds}:{},mountedDragon:u.mountedDragon,dragonlance:u.dragonlance,id:u.id,team:u.team,level:u.level,hp:u.hp,str:u.str,mag:u.mag,def:u.def,for:u.for,dex:u.dex,spd:u.spd,mas:u.mas,lck:u.lck,upgrades:u.upgrades?[...u.upgrades]:[]}));
 for(let round=0;round<60&&!outcome(s);round++){
  for(const u of s.units.filter(v=>v.team==='ally'&&active(v)&&!v.done).sort((a,b)=>['guided','order-only','kill-order'].includes(policy)?({ranger:0,wizard:1,rogue:2,bard:3,fighter:4,cleric:5}[a.tree]??3)-({ranger:0,wizard:1,rogue:2,bard:3,fighter:4,cleric:5}[b.tree]??3):0)){
   if(outcome(s))break;promotions(s,rng,policy);
   // Prior actions/events can invalidate an actor in the turn-start snapshot.
   if(!s.units.includes(u)||!active(u)||u.done||u.team!=='ally')continue;
     if(s.extensions?.tactics){const tactic=chooseTechnique(s,u);if(tactic&&useTechnique(s,u,tactic.id,tactic.t,tactic.dest)){support.techniques[tactic.id]=(support.techniques[tactic.id]??0)+1;invariant(s);continue;}}
     if(u.mountedDragon&&!escapingObjective(s)){const aims=s.units.filter(v=>active(v)&&v.team==='enemy').map(v=>({x:v.x,y:v.y}));const aim=aims.find(t=>{const p=breathPreview(s,u,t);return p&&breathTargets(s,u,p.tiles).filter(v=>v.team==='enemy').length>=(policy==='full-progression'&&p.tiles.length===1?1:2)&&!breathTargets(s,u,p.tiles).some(v=>v.team==='ally');});if(aim&&scheduleBreath(s,u,aim)){invariant(s);continue;}}
     if(eligible(p,u)&&u.hp/u.maxHP<=(policy==='heal-only'?.7:.5)&&policy!=='formation'&&policy!=='adaptive'){const slot=u.inventory?.findIndex(id=>['heal','percent'].includes(itemById(id)?.kind))??-1;if(slot>=0){assert(consumeItem(p,u,slot),JSON.stringify({action:'consume',unit:u.id,chapter:s.campaignChapter,turn:s.turn,phase:s.phase,hp:u.hp,done:u.done,slot,army:p.army.includes(u),board:s.units.includes(u)}));support.items++;invariant(s);continue;}}
     const o=s.objective??{kind:'rout'},escaping=o.kind.startsWith('escape'),targets=s.units.filter(v=>v.team==='enemy'&&active(v));let best=null;const guided=policy==='guided',threats=guided?threatMap(s,targets):[];
     for(const key of reachable(s,u)){
      const [tx,ty]=key.split(',').map(Number),dest=(guided||policy==='full-progression')?movementDestination(s,u,tx,ty):{x:tx,y:ty,moved:distance(u,{x:tx,y:ty})}, {x,y}=dest,probe={...u,x,y,tilesMoved:dest.moved};
      const board={...s,units:s.units.map(v=>v===u?probe:v)};
      const risk=guided?exposure(board,probe,threats):{damage:0,attackers:0};
      const friends=board.units.filter(v=>v.id!==u.id&&v.team==='ally'&&active(v));
      const nearestFriend=Math.min(6,...friends.map(v=>distance(probe,v)));
      const front=friends.filter(v=>v.tree==='fighter'||v.tree==='bard');
      const covered=front.some(v=>v.x>=probe.x&&distance(probe,v)<=3);
      const cohesion=(policy==='formation'||policy==='adaptive')?Math.max(0,nearestFriend-2)*12+((u.tree==='wizard'||u.tree==='ranger'||u.tree==='cleric')&&!covered?12:0):0;
      const consider=(score,path=null,target=null,action=null)=>{if(policy==='full-progression'&&!escaping){const bonded=board.units.some(v=>v.id!==u.id&&v.team==='ally'&&active(v)&&distance(probe,v)<=2&&['C','B','A'].includes(u.bonds?.[v.id]));if(bonded)score+=2;}if(guided&&!escaping){const penalty=policy==='adaptive'?risk.damage*.35+Math.max(0,risk.damage-u.hp)*1.1+Math.max(0,risk.attackers-2)*5:risk.damage*(u.tree==='fighter'?.65:1.15)+Math.max(0,risk.damage-u.hp*.65)*3+Math.max(0,risk.attackers-1)*12;score-=penalty+cohesion;}if(!best||score>best.score)best={x,y,score,path,target,action,moved:dest.moved};};
      if(eligible(p,u)&&(policy==='formation'||policy==='adaptive')&&u.hp/u.maxHP<.65){const slot=u.inventory?.findIndex(id=>['heal','percent'].includes(itemById(id)?.kind))??-1;if(slot>=0)consider(35+Math.min(u.maxHP-u.hp,itemById(u.inventory[slot]).kind==='percent'?u.maxHP*itemById(u.inventory[slot]).amount/100:itemById(u.inventory[slot]).amount)*1.8,null,slot,'consume');}
      if(['occupy-gates','hold-gates'].includes(o.kind)){
       const gates=(s.objects??[]).filter(v=>o.ids.includes(v.id));
       const holding=gates.find(v=>u.x===v.x&&u.y===v.y);
       if(holding){if(x===u.x&&y===u.y)consider(10000);}
       else for(const obj of gates.filter(v=>!gateOccupied(s,v.id)))consider(5000-distance(probe,obj)*100-distance(u,probe)*.1);
      }
      if(o.kind==='activate-any'||o.kind==='activate-all'||o.kind==='liberate'||s.encounterId==='relic'&&!(s.objects??[]).find(v=>v.id==='relic')?.opened){
       const objects=(s.objects??[]).filter(v=>!v.opened&&(['liberate','activate-any','activate-all'].includes(o.kind)?o.ids.includes(v.id):v.id==='relic'));
       for(const obj of objects){const d=distance(probe,obj);if(d===0)continue;const gap=d-1;const legal=gap===0&&availableObjects(board,probe).some(v=>v.id===obj.id);if(gap===0&&!legal)continue;consider(5000-gap*100-distance(u,probe)*.1,null,legal?obj:null,legal?'interact':null);}
      }
      if(o.kind==='reach-npc'){const npc=s.units.find(v=>v.id===o.id);if(npc)consider(5000-Math.max(0,distance(probe,npc)-1)*100-distance(u,probe)*.1);}
      if(!escaping){
       // Preview the actual hypothetical board, not a detached actor (abilityPreview checks membership).
       // Board already includes the prospective position.
       const gapToEnemy=t=>Math.min(Infinity,...targets.map(v=>distance(t,v)));
       for(const v of board.units.filter(v=>active(v)&&v.id!==u.id)){
        const d=distance(probe,v);
        if(v.team==='neutral'){if(v.recruitable&&d===1)consider(10000,null,v,'recruit');continue;}
        const ability=abilityPreview(board,probe,v);if(!ability)continue;
        let score=-Infinity;
        switch(ability.key){
         case 'cleric':if(v.hp/v.maxHP<.75&&ability.heal>0)score=guided?Math.min(v.maxHP-v.hp,ability.heal)*2+(v.hp/v.maxHP<.4?45:0):300+ability.heal;break;
         case 'fighter':case 'wizard':{
          if(v.team!=='ally'||v.done)break;
          const gain=gapToEnemy(v)-gapToEnemy({x:ability.x,y:ability.y});
          if(gain>0&&gapToEnemy(v)>2&&policy!=='formation')score=8+gain*10;
          break;
         }
         case 'ranger':if(!v.done&&!v.haste&&gapToEnemy(v)>v.mov)score=24;break;
         case 'rogue':if(v.team==='enemy'&&!v.disarmed&&v.hp>10)score=12+Math.max(v.str??0,v.mag??0)*.6;break;
         case 'bard':if(v.team==='enemy'&&!v.bound&&v.hp>10&&v.aiMode!=='stationary')score=12+(o.kind==='intercept'&&o.ids?.includes(v.id)?80:0);break;
        }
        if(Number.isFinite(score))consider(score-distance(u,probe)*.1,null,v,'ability');
       }
      }
      if(guided&&!escaping){const nearest=Math.min(99,...targets.map(v=>distance(probe,v)));const defensive=o.kind==='defend';consider(defensive?8-distance(u,probe)*.5: -nearest*5+Math.min(nearest,4)*2); }
      if(escaping){const gap=Math.min(...o.tiles.map(t=>distance(probe,t)));consider(-gap*100-distance(u,probe)*.1+(gap===0?10000:0));}
      for(let path=0;path<4;path++){const w=classWeapon(probe,path);for(const v of targets){const dist=distance(probe,v),gap=Math.max(0,w.minRange-dist,dist-w.range);let score=-gap*(guided?8:100)-distance(u,probe)*.1;if(!gap){const f=forecast(probe,v,path,board);if(guided){const attacker={...probe,path};const hit=actualHitChance(f.hit)/100;const kill=f.damage>=v.hp?hit:f.damage*f.count>=v.hp&&f.count===2?hit*hit:0;const retaliation=canAttack(v,attacker,v.path)?expected(forecast(v,attacker,v.path,board),u.hp)*(1-(f.damage>=v.hp?hit:0)):0;score+=policy==='adaptive'?expected(f,v.hp)*2.5+kill*75-retaliation*.9-Math.max(0,retaliation+risk.damage-u.hp)*1.2:expected(f,v.hp)*1.8+kill*55-retaliation*1.5-Math.max(0,retaliation+risk.damage-u.hp*.8)*3;score+=kill*risk.damage*.5;if(policy==='formation'){const followup=friends.filter(a=>!a.done&&distance(a,v)<=a.mov+Math.max(...Array.from({length:4},(_,i)=>classWeapon(a,i).range))).length;score+=Math.min(3,followup)*5*(1-kill)+kill*15;if(u.tree==='fighter'&&risk.attackers===1&&risk.damage<u.hp*.35)score+=12;}}else {score+=f.damage*f.count*f.hit/100+10;if(['kill-only','kill-counter','kill-order','kill-upgrade','full-progression'].includes(policy)){const h=actualHitChance(f.hit)/100;score+=f.damage>=v.hp?30*h:f.count===2&&f.damage*2>=v.hp?30*h*h:0;}if(['counter-only','kill-counter','full-progression'].includes(policy)&&canAttack(v,{...probe,path},v.path))score-=.5*expected(forecast(v,{...probe,path},v.path,board),u.hp);}if(o.ids?.includes(v.id))score+=50;}if(escaping)score-=1000;consider(score,gap?null:path,gap?null:v);}}
     }
     if(best){if(s.chapter<=2)diagnostic.push({turn:s.turn,actor:u.id,from:[u.x,u.y],to:[best.x,best.y],action:best.action??(best.target?'attack':'wait'),target:best.target?.id??best.target??null,path:best.path,score:best.score});u.tilesMoved=best.moved??distance(u,best);u.x=best.x;u.y=best.y;
      if(canEscape(s,u))assert(escapeUnit(s,u));
      else if(best.action==='consume'){assert(consumeItem(p,u,best.target));support.items++;}
      else if(best.action==='interact'){assert(interact(s,u,best.target.id));}
      else if(best.action==='recruit'){assert(recruits(s,u).includes(best.target));assert(recruit(p,u,best.target.id));support.recruits++;}
      else if(best.action==='ability'){const preview=abilityPreview(s,u,best.target);assert(preview,'Selected ability no longer legal: '+u.id);assert(useAbility(s,u,best.target,rng));assert(u.done);support.abilities[preview.key]=(support.abilities[preview.key]??0)+1;if(preview.key==='cleric')support.heals++;}
      else if(best.target)assert(resolve(s,u,best.target,best.path,rng));
      else {const door=availableObjects(s,u).find(v=>v.kind==='door');if(door)interact(s,u,door.id);else u.done=true;}
      runEvents(s);
     }else u.done=true;
     promotions(s,rng,policy);invariant(s);
    }
    if(!outcome(s))enemyPhase(s,rng);promotions(s,rng,policy);invariant(s);
   }

 return {result:outcome(s)??'Timeout',resources:{gold:p.gold,tokens:[...p.tokens],convoy:[...p.convoy],army:p.army.map(u=>({id:u.id,level:u.level,aspect:u.aspect,inventory:[...u.inventory],upgrades:[...u.upgrades],bonds:u.bonds,dragonlance:u.dragonlance,mountedDragon:u.mountedDragon}))},initial,diagnostic,combatLog:s.chapter<=2?s.log:undefined,enemySurvivors:s.units.filter(u=>u.team==='enemy'&&active(u)).length,enemyRemainingHP:s.units.filter(u=>u.team==='enemy').reduce((n,u)=>n+u.hp,0),turns:s.turn,survivors:s.units.filter(u=>u.team==='ally'&&active(u)).length,injuries:p.army.reduce((n,u)=>n+(u.wounds?.length??0),0),levels:p.army.map(u=>[u.id,u.level]),gold:p.gold,roster:p.army.length,enemy:s.units.filter(u=>u.team==='enemy').length};
}
export function runCampaign(path,seed,policy='legacy',limit=28){let p=createCampaign(classes,path.origin),rows=[];const rng=rngFor(seed);for(let chapter=1;chapter<=limit;chapter++){try{prepare(p,path.choices[chapter-1],rng,policy);const row=fight(p,rng,policy);rows.push({chapter,...row});if(row.result!=='Victory'||chapter===limit)break; p=nextPreparation(p);assert(p,'Missing next chapter');}catch(e){rows.push({chapter,result:'Error',error:e.message});break;}}return {origin:path.origin,seed,policy,rows,completed:rows.length===28&&rows.at(-1).result==='Victory'};}

if(process.argv[1]?.endsWith('campaign-playtest.mjs')){
 const opening=process.env.PLAYTEST_OPENING==='1';
 const candidates=opening?Object.fromEntries(Object.keys(prologues).map(origin=>[origin,{origin,choices:choiceDefinitions.map(c=>c.options[0].flag)}])):JSON.parse(readFileSync(new URL('./campaign-reachability-report.json',import.meta.url),'utf8')).candidates;
 const paths=opening?Object.keys(candidates):['weak','mixed','strong','rosterMin','rosterMax','dragonsMin','dragonsMax','lifetimeWeak','lifetimeStrong'].filter(k=>candidates[k]);
 const policies=(process.env.PLAYTEST_POLICIES??'legacy,kill-only,counter-only,heal-only,upgrade-only,order-only').split(',');
 const samples=Number(process.argv[2])||2, runs=[];
 for(const name of paths)for(let sample=0;sample<samples;sample++)for(const policy of policies)runs.push({name,...runCampaign(candidates[name],(Number(process.env.PLAYTEST_SEED_BASE)||(opening?740000:123450))+sample,policy,opening?2:28)});
 const win=(r,ch)=>r.rows.some(x=>x.chapter===ch&&x.result==='Victory');
 const aggregate=policies.map(policy=>{const a=runs.filter(r=>r.policy===policy),base=runs.filter(r=>r.policy==='legacy');let gained=0,lost=0;for(const r of a){const b=base.find(x=>x.name===r.name&&x.seed===r.seed);if(!b)continue;gained+=Number(win(r,1)&&!win(b,1));lost+=Number(!win(r,1)&&win(b,1));}return {policy,runs:a.length,chapter1Wins:a.filter(r=>win(r,1)).length,chapter2Wins:a.filter(r=>win(r,2)).length,errors:a.filter(r=>['Error','SetupError'].includes(r.rows.at(-1)?.result)).length,pairedWinsGained:gained,pairedWinsLost:lost,byOrigin:Object.fromEntries(paths.map(name=>[name,{runs:a.filter(r=>r.name===name).length,wins:a.filter(r=>r.name===name&&win(r,1)).length}]))};});
 console.log(JSON.stringify({method:'Matched policy trials; opening mode uses all six backgrounds and independent seeds; no forced victories or changes to game stats.',aggregate,summary:runs.map(r=>({name:r.name,seed:r.seed,policy:r.policy,completed:r.completed,last:(({initial,diagnostic,combatLog,...rest})=>rest)(r.rows.at(-1))})),runs},null,2));
}
