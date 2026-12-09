import {convictionAllows} from './convictions.mjs';
import {syncPersonalHP} from './personal.mjs';
// Reference-backed primitives; damage and weapon tables remain pending audit.
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const accuracy=(dex,weaponAccuracy,level)=>Math.ceil(115+(dex*1.25+weaponAccuracy)*5*Math.max(.3,(50-level)/50));
export const dodge=(trueSpeed,dex,level)=>Math.ceil(40+(trueSpeed*1.5+dex*.5)*5*Math.max(.25,(50-level)/50));
export const doubles=(speed,enemySpeed)=>speed-enemySpeed>=5;
export const criticalDamage=damage=>damage*2;
export const anchorDistance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const footprintSize=u=>u.size===2?2:1;
export function footprint(u,x=u.x,y=u.y){const n=footprintSize(u);return Array.from({length:n*n},(_,i)=>({x:x+i%n,y:y+Math.floor(i/n)}));}
export function distance(a,b){const na=footprintSize(a),nb=footprintSize(b);return Math.max(0,a.x-b.x-nb+1,b.x-a.x-na+1)+Math.max(0,a.y-b.y-nb+1,b.y-a.y-na+1);}

export const inRange=(a,b,min,max)=>distance(a,b)>=min&&distance(a,b)<=max;
export function promotionOptions(unit,classes){
 const tier=unit.tier===1&&unit.level>=10?2:unit.tier===2&&unit.level>=30?3:0;
 return classes.filter(c=>c.tree===unit.tree&&c.tier===tier&&convictionAllows(unit,c.id));
}
export function promote(unit,id,classes){
 const c=promotionOptions(unit,classes).find(c=>c.id===id);
 if(!c)throw Error("Illegal promotion");
 const next={...unit,tier:c.tier,classId:c.id,history:[...(unit.history||[]),c.id],className:c.name,classProfile:c.stats,skills:[...new Set([...(unit.skills||[]),...(c.skills||[]).map(s=>s.id)])]};
 if(next.skills.includes('sturdy')&&!unit.skills?.includes('sturdy')&&Number.isFinite(unit.maxHP)){next.maxHP=Math.round(unit.maxHP*1.35);next.hp=Math.min(next.maxHP,(unit.hp??unit.maxHP)+next.maxHP-unit.maxHP);}
 return applyClass(next);
}
export const attackStats=(attacker,defender,magical)=>({offense:magical?attacker.mag:attacker.str,defense:magical?defender.for:defender.def});

// Provisional reconstruction from 2021 community measurements, NOT verified for v1.5.
// https://steamcommunity.com/app/1374840/discussions/0/3058490685013558040/
// Armor matchup table: Adventure Rules v1.54 (May 2022), https://adventurerulez.wordpress.com/2021/07/05/dark-deity-weapon-guide-understanding-advantage-and-investing-tokens/
export const armorTypes=['plate','mail','leather','robes'];
export const advantageTable=Object.freeze(Object.fromEntries(Object.entries({slashing:[-5,-10,30,20],cleaving:[20,-5,-10,30],piercing:[-10,40,-5,10],bludgeoning:[35,15,-10,-5],projectile:[-5,20,30,-10],force:[35,15,-10,-5],fire:[-5,-10,30,20],lightning:[-5,20,30,-10],radiant:[20,-5,-10,30]}).map(([k,v])=>[k,Object.freeze(v)])));
export function armorAdvantage(type,armor){const i=armorTypes.indexOf(armor);if(i<0||!Object.hasOwn(advantageTable,type))throw Error('Unknown damage or armor type');return advantageTable[type][i];}
export function masteryDamage(power,defense,mastery,advantage){
 const shifted=mastery*defense/30;
 const multiplier=(1+advantage/100)*(1+.004*mastery);
 return Math.max(0,Math.round((power-defense+shifted)*multiplier-shifted));
}

export function classWeapon(unit,path=unit.path??3){
 const p=unit.classProfile;
 const family=Array.isArray(p?.family)?p.family[path]:p?.family;
 const type=Array.isArray(p?.type)?p.type[path]:p?.type??unit.type;
 const magical=['force','fire','lightning','radiant'].includes(type);
 // Promoted ranges are provisional until individual class audit.
 const minRange=p?.minRange??(p?.family?(family==='bow'||type==='projectile'?2:1):unit.minRange??1);
 const range=p?.range??(p?.family?(magical||type==='projectile'?2:1):unit.range??1);
 return {family,type,magical,minRange,range:range+(unit.skills?.includes('from-three')&&type==='projectile'&&range===2?1:0)};
}
export function applyClass(unit,path=unit.path??3){
 const w=classWeapon(unit,path),p=unit.classProfile;
 return {...unit,path,type:w.type,magical:w.magical,minRange:w.minRange,range:w.range,weaponFamily:w.family??unit.weaponFamily,armor:p?.armor??unit.armor,mov:p?.mov??unit.mov,growth:p?.growth??unit.growth};
}
export const growthKeys=['maxHP','str','mag','def','for','dex','mas','spd','lck'];
export function gainLevel(unit,rng=Math.random,linear=false){
 const growth=unit.classProfile?.growth??unit.growth;
 if(!growth||growth.length!==9)throw Error('Missing class growth data');
 if((unit.tier===1&&unit.level>=10)||(unit.tier===2&&unit.level>=30))throw Error('Promotion required');
 const next={...unit,level:unit.level+1,aspectCrits:0,personalCrits:0};
 if(linear)next.growthRemainders=[...(unit.growthRemainders??Array(9).fill(0))];
 for(const [i,k] of growthKeys.entries()){
  const total=Math.max(0,growth[i]+(unit.personalGrowth?.[i]??0));
  const accumulated=total+(linear?next.growthRemainders[i]:0);const gain=(k==='maxHP'?1:0)+Math.floor(accumulated/100)+(linear?0:Number(rng()*100<total%100));if(linear)next.growthRemainders[i]=accumulated%100;
  next[k]=(unit[k]??0)+gain;
  if(k==='maxHP')next.hp=Math.min(next.maxHP,(unit.hp??0)+gain);
 }
 if(unit.personalSkill==='alden'){let gained=growthKeys.filter(k=>next[k]>unit[k]).length;const remaining=growthKeys.filter(k=>next[k]===unit[k]);while(gained<4&&remaining.length){const i=Math.min(remaining.length-1,(linear?remaining.reduce((best,k,i)=>next.growthRemainders[growthKeys.indexOf(k)]>next.growthRemainders[growthKeys.indexOf(remaining[best])]?i:best,0):Math.floor(rng()*remaining.length)));next[remaining.splice(i,1)[0]]++;gained++;}}
 return syncPersonalHP(next);
}
