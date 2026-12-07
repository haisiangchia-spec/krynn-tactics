// Reference-backed primitives; damage and weapon tables remain pending audit.
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const accuracy=(dex,weaponAccuracy,level)=>Math.ceil(115+(dex*1.25+weaponAccuracy)*5*Math.max(.3,(50-level)/50));
export const dodge=(trueSpeed,dex,level)=>Math.ceil(40+(trueSpeed*1.5+dex*.5)*5*Math.max(.25,(50-level)/50));
export const doubles=(speed,enemySpeed)=>speed-enemySpeed>=5;
export const criticalDamage=damage=>damage*2;
export const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const inRange=(a,b,min,max)=>distance(a,b)>=min&&distance(a,b)<=max;
export function promotionOptions(unit,classes){
 const tier=unit.tier===1&&unit.level>=10?2:unit.tier===2&&unit.level>=30?3:0;
 return classes.filter(c=>c.tree===unit.tree&&c.tier===tier);
}
export function promote(unit,id,classes){
 const c=promotionOptions(unit,classes).find(c=>c.id===id);
 if(!c)throw Error("Illegal promotion");
 return {...unit,tier:c.tier,classId:c.id,history:[...(unit.history||[]),c.id]};
}
export const attackStats=(attacker,defender,magical)=>({offense:magical?attacker.mag:attacker.str,defense:magical?defender.for:defender.def});

// Provisional reconstruction from 2021 community measurements, NOT verified for v1.5.
// https://steamcommunity.com/app/1374840/discussions/0/3058490685013558040/
export function masteryDamage(power,defense,mastery,advantage){
 const shifted=mastery*defense/30;
 const multiplier=(1+advantage/100)*(1+.004*mastery);
 return Math.max(0,Math.round((power-defense+shifted)*multiplier-shifted));
}
