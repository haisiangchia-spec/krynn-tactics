// Original preset names; numerical values are sandbox approximations.
export const difficulties={
 mortal:{name:'Mortal',enemy:85,xp:125,gold:125},
 hero:{name:'Hero',enemy:100,xp:100,gold:100},
 deity:{name:'Deity',enemy:115,xp:75,gold:75}
};
export const settings=s=>s.difficulty??difficulties.hero;
export function setDifficulty(p,id){
 if(p.started||!Object.hasOwn(difficulties,id))return false;
 const d=difficulties[id];p.state.difficulty={...d,id};return true;
}
// Fixed chapter coefficients calibrated against a favourable reachable campaign path.
// Apply equally to all backgrounds; never scale based on player performance.
export const campaignEnemyRates=Object.freeze({2:80,7:91,8:94,10:91,14:109,16:128,18:60,22:99,26:95});
export function enemyRate(s){return settings(s).enemy/100*(s.calibrationEnemyRate!==undefined?s.calibrationEnemyRate/100:(campaignEnemyRates[s.campaignChapter]??100)/100);}
export function scaleEnemies(s){
 const rate=enemyRate(s);
 for(const u of s.units.filter(u=>u.team==='enemy')){
 if(u.difficultyScaled)continue;
 for(const k of ['maxHP','str','mag','def','for','dex','mas','spd','lck'])u[k]=Math.max(k==='maxHP'?1:0,Math.round(u[k]*rate));
 u.hp=u.maxHP;u.difficultyScaled=true;
 }
}

export const modifierBounds={enemy:[50,200],xp:[25,200],gold:[25,200]};
export function setModifier(p,key,value){if(p.started||!Object.hasOwn(modifierBounds,key)||!Number.isInteger(value))return false;const [lo,hi]=modifierBounds[key];if(value<lo||value>hi)return false;p.state.difficulty={...settings(p.state),[key]:value,id:'custom',name:'Custom'};return true;}
