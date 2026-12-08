// Provisional choice hooks. Final narrative wording and consequences are deferred.
export const dragonRecruitment=Object.freeze({
 bronze:{offer:13,groups:[['captain_trust','captain_joint'],['justice_mercy','kharadon_truce','pip_leads']],threshold:2},
 silver:{offer:19,groups:[['elf_civilian_defence','dwarf_truth'],['lethariel_rescue','lethariel_justice'],['coalition_rescue','truce_honoured']],threshold:2},
 gold:{offer:27,groups:[['edran_trial','edran_exposed'],['cael_rejects'],['coalition_open','garran_public','garran_tribunal'],['dragon_oath','dragon_defensive']],threshold:3}
});
export const dragonBattlefields=[19,21,22,25,26,27];
export function eligibleDragons(choices,chapter){
 const flags=new Set(Object.values(choices??{}));
 return Object.entries(dragonRecruitment).filter(([id,r])=>chapter>=r.offer&&r.groups.filter(g=>g.some(f=>flags.has(f))).length>=r.threshold).map(([id])=>id);
}
export function refreshDragonAllies(p){
 const s=p.state;if(!s.campaignChapter)return;
 p.dragonAllies=[...new Set([...(p.dragonAllies??[]),...eligibleDragons(p.campaignChoices,s.campaignChapter)])];
 s.availableDragons=dragonBattlefields.includes(s.campaignChapter)?[...p.dragonAllies]:[];
 s.extensions={...s.extensions,dragonMount:s.availableDragons.length>0};
 if(s.availableDragons.length)Object.assign(s.extensions,{flight:true,dragonBreath:true,dragonFear:true});
}
