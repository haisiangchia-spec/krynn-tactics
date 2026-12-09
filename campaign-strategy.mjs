// Provisional strategic coefficients. Only ordinary reinforcements/formations vary;
 // scripted encounter targets remain intact. Decisions affect next chapter's setup.
export const recruitRequirements={
 'mountain-sentinel':['freePeoples',-20],'gnome-artificer':['arcane',-15],
 'elven-scout':['freePeoples',0],'hill-dwarf-warden':['freePeoples',10],
 'minotaur-captain':['freePeoples',15],'kender-guide':['freePeoples',-10],
 'silvanesti-mage':['arcane',15],'silver-envoy':['metallic',10],
 'solamnic-veteran':['solamnic',20],'covenant-healer':['divine',15],
 'dragonarmy-defector':['dragonarmy',10]
};
export function recruitEligible(n,id){const r=recruitRequirements[id];return !r||(n?.trust?.[r[0]]??0)>=r[1];}
export function enemyMultiplier(strength=50){return strength<=50?.75+strength*.005:1+(strength-50)*.008;}
export function strategicEnemyCount(c,n){return c.chapter<=2||c.chapter===15||!['baaz','kapak','bozak','sivak','aurak','dragonarmy','dragon'].includes(c.enemy)?c.enemyCount:Math.round(c.enemyCount*enemyMultiplier(n?.world?.dragonarmyStrength??50));}
export function eliteBudget(count,cohesion=50){return Math.round(count*(.1+cohesion*.004));}
export function eliteWeaponStage(stage,elite){return Math.min(7,stage+(elite?1:0));}
