// Campaign-only promotion restrictions. Affiliation is narrative metadata, never a combat modifier.
export const convictionAxes={f:'Institutional duty / Independent honour',w:'Pursuit of power / Responsible freedom',c:'Imposed salvation / Individual freedom',r:'Inherited prejudice / Reconciliation',b:'Resentment / Reconciliation',q:'Avoidance / Responsibility'};
export const convictionRequirements={
 f:{knight:[-100,25],defender:[-25,100],barbarian:[25,100],champion:[-50,50],sentinel:[-100,25],berserker:[25,100]},
 w:{battlemage:[-100,25],conjurer:[-25,100],aegis:[25,100],pyromancer:[-100,-25]},
 c:{inquisitor:[-100,25],priest:[-25,100],crusader:[-100,25],prophet:[25,100]},
 r:{witch-hunter:[-100,25],strider:[-25,100],green-knight:[-100,25],blade-dancer:[25,100]},
 b:{blaze:[-100,25],reverie:[-25,100],firelord:[-100,25],astral-seeker:[25,100]},
 q:{raider:[-100,25],duelist:[-25,100],slayer:[-100,25],gladiator:[25,100]}
};
// Use two unrestricted options at each tier (Aldren's advanced tier has a conditional third option).
export function convictionRequirement(u,id){return u.campaignProtagonist?convictionRequirements[u.id]?.[id]:undefined;}
export function convictionAllows(u,id){const r=convictionRequirement(u,id),v=u.conviction??0;return !r||v>=r[0]&&v<=r[1];}
export function convictionLabel(u,id){const r=convictionRequirement(u,id);return r?'Conviction '+r[0]+' to '+r[1]:'Unrestricted';}
export function changeConviction(u,delta){if(!u.campaignProtagonist||!Number.isFinite(delta))return false;u.conviction=Math.max(-100,Math.min(100,(u.conviction??0)+delta));return true;}
export const affiliations={f:['Crown','Sword','Rose','Independent'],w:['White Robes','Red Robes','Black Robes','Renegade'],c:['Mishakal','Paladine','Kiri-Jolith','Majere','Branchala']};
export function setAffiliation(u,id){if(!u.campaignProtagonist||!affiliations[u.id]?.includes(id))return false;u.affiliation=id;return true;}
