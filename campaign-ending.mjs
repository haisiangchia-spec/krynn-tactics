import {objectiveOutcome} from './objectives.mjs';
import {rankFromScore,resolveDue} from './narrative-state.mjs';
// Immutable final report. Final victory is the only completion gate.
export function campaignEnding(p){
 if(!p?.started||p.state.campaignChapter!==28||objectiveOutcome(p.state)!=='Victory')return null;
 const n=structuredClone(p.narrative);
 resolveDue(n,28);
 const final=n.choices[28]??null;
 const bonds=Object.entries(n.bonds).sort(([a],[b])=>a.localeCompare(b)).map(([pair,score])=>({pair,score,rank:rankFromScore(score)}));
 return {version:1,completed:true,chapter:28,finalChoice:final,
  coalition:n.world.coalitionStrength>=75?'united':n.world.coalitionStrength>=35?'fragile':'fractured',
  trust:{...n.trust},world:{...n.world},choices:{...n.choices},convictions:{...n.convictions},bonds,
  companions:p.army.filter(u=>u.campaignProtagonist).map(u=>({id:u.id,name:u.name,affiliation:u.affiliation??null,level:u.level,wounds:structuredClone(u.wounds??[]),incapacitated:u.hp<=0})),
  dragonAllies:[...(p.dragonAllies??[])]};
}
