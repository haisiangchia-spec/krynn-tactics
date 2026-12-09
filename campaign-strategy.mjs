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

export function incomeMultiplier(n){const t=n?.trust??{};return 1+.003*((t.solamnic??0)+(t.freePeoples??0))/2;}
export function campaignStockAllowed(p,item){
 const chapter=p.state.campaignChapter;if(!chapter)return true;
 const t=p.narrative?.trust??{};
 if(item.tier!==undefined)return item.tier===0||chapter>=1+item.tier*6&&Math.max(t.solamnic??0,t.arcane??0)>=[-100,0,20,40][item.tier];
 if(item.id.startsWith('heal-')){const amount=Number(item.id.slice(5));return amount<=30||chapter>=7&&(t.divine??0)>=amount-50;}
 if(item.id.startsWith('percent-'))return chapter>=10&&(t.divine??0)>=Number(item.id.slice(8))/2-20;
 if(item.id.startsWith('boost-'))return chapter>=12&&Math.max(t.arcane??0,t.solamnic??0)>=25;
 return true;
}
export function coalitionDeployment(c,n,available){const v=n?.world?.coalitionStrength??50;const delta=c.chapter<8?0:v>=75?1:v<=25?-1:0;return Math.min(available,14,Math.max(Math.min(8,c.deployLimit),c.deployLimit+delta));}
export function intelligenceAdvance(c,n){return c.chapter>=8&&(n?.world?.intelligence??50)>=75&&[8,11,21,25,26].includes(c.chapter)?1:0;}

export const prologues={
 standard:{name:'Original fellowship',party:['f','r','w','c'],gold:750,tokens:[3,0,0,0],trust:{},world:{},description:'Four companions; balanced supplies and neutral relations.'},
 solamnic:{name:'Solamnic expedition',party:['f','r','w','c'],gold:850,tokens:[4,0,0,0],trust:{solamnic:15,arcane:-10},world:{},description:'More steel and weapon materials; reduced arcane trust.'},
 covenant:{name:'Covenant mission',party:['f','r','w','c','b'],gold:650,tokens:[2,0,0,0],trust:{divine:15,solamnic:-10},world:{},description:'Borin joins early; fewer funds and weaker knightly support.'},
 arcane:{name:'Arcane investigation',party:['f','r','w','c'],gold:750,tokens:[3,1,0,0],trust:{arcane:15,metallic:-10},world:{},description:'Advanced weapon material and arcane contacts; dragon suspicion.'},
 independent:{name:'Independent fellowship',party:['f','r','w','c','q'],gold:600,tokens:[2,0,0,0],trust:{freePeoples:15,solamnic:-15},world:{},description:'Pip joins early; less steel and institutional support.'},
 united:{name:'Shared undertaking',party:['f','r','w','c','b','q'],gold:350,tokens:[1,0,0,0],trust:{solamnic:-15,arcane:-10},world:{coalitionStrength:55},description:'All six companions start together; scarce funds, materials and institutional support.'}
};
export function coalitionReinforcementCount(c,n){const v=n?.world?.coalitionStrength??50;return [11,22,26].includes(c.chapter)?v>=90?2:v>=75?1:0:0;}
export function eliteRole(i,cohesion){const roles=cohesion>=75?[['cleric','guardian','paladin'],['wizard','battlemage','aegis'],['fighter','defender','sentinel'],['ranger','witch-hunter','green-knight']]:[['fighter','dragoon','dragon-knight'],['ranger','archer','sniper'],['wizard','arcanist','wizard'],['rogue','duelist','gladiator']];return roles[i%roles.length];}
