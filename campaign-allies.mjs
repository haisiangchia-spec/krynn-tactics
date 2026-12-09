// Recruitment is governed by metallic trust and a chapter opportunity, not unrelated individual dialogue flags.
export const dragonRecruitment=Object.freeze({bronze:{offer:13,minimumTrust:10},silver:{offer:19,minimumTrust:25},gold:{offer:27,minimumTrust:45}});
export const dragonBattlefields=[19,21,22,25,26,27];
export function eligibleDragons(n,chapter){return Object.entries(dragonRecruitment).filter(([id,r])=>chapter>=r.offer&&(n?.trust?.metallic??0)>=r.minimumTrust).map(([id])=>id);}
export function refreshDragonAllies(p){
 const s=p.state;if(!s.campaignChapter)return;
 p.dragonAllies=[...new Set([...(p.dragonAllies??[]),...eligibleDragons(p.narrative,s.campaignChapter)])];
 s.availableDragons=dragonBattlefields.includes(s.campaignChapter)?[...p.dragonAllies]:[];
 s.extensions={...s.extensions,dragonMount:s.availableDragons.length>0};
 if(s.availableDragons.length)Object.assign(s.extensions,{flight:true,dragonBreath:true,dragonFear:true});
}
