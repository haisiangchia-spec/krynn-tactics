import {itemLabel} from './theme.mjs';
import {syncPersonalHP} from './personal.mjs';
import {aspects} from './aspects.mjs';
// Item values: https://mgn.gg/dark-deity-game-manual-player-guide-and-more (section 6b).
export const items=[...['Blood Orange','Vorrin Tuber','Crab Cake','Aramor Oysters','Corn on the Cob','Leg of Mutton','Holy Water','Enchanted Bacon','Lavelle Cheesesteak','Sparkling Mead'].map((name,i)=>({id:'heal-'+(i+1)*10,name,kind:'heal',amount:(i+1)*10})),...['Spicy Meatball','Garlic Bread','Fizzly Drink'].map((name,i)=>({id:'percent-'+[40,80,100][i],name,kind:'percent',amount:[40,80,100][i]})),...['Guga Steak','Raw Egg','Avocado Toast','Jar of Milk','Dwarven Stew','Naja Fishlog','Exquisite Wine','Hot Bean Juice','Dragon Jerky'].map((name,i)=>({id:'boost-'+i,name,kind:'boost',stat:['maxHP','str','mag','def','for','dex','mas','spd','lck'][i],amount:i===0?5:2})),...aspects.filter(a=>a.status!=='pending').map(a=>({...a,kind:'aspect'}))];
export const itemById=id=>items.find(i=>i.id===id);
export function syncAspect(u){u.aspect=itemById(u.inventory?.[0])?.kind==='aspect'?u.inventory[0]:null;}
export function initInventory(p){p.convoy=items.flatMap(i=>Array(i.kind==='aspect'?1:2).fill(i.id));for(const u of p.army){u.inventory=[null,'heal-20',null,null];}return p;}
export function eligible(p,u){return !!u&&u.team==='ally'&&(p.started?(p.army.includes(u)||u.scriptedArrival===true)&&p.state.phase==='player'&&p.state.units.includes(u)&&u.hp>0&&!u.escaped&&!u.done:p.army.includes(u));}
export function exchangeItems(p,a,i,b,j){
 if(a===null&&b===null||a===b&&i===j)return false;
 if(a&&!eligible(p,a)||b&&!eligible(p,b))return false;
 const x=a?a.inventory:p.convoy,y=b?b.inventory:p.convoy;
 if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||i>=x.length||j>y.length||b&&j>=4||!x[i])return false;
 if(!b&&j===y.length){y.push(x[i]);x[i]=null;}else{[x[i],y[j]]=[y[j]??null,x[i]];}
 p.convoy=p.convoy.filter(Boolean);if(a)syncAspect(a);if(b)syncAspect(b);return true;
}
export function consumeItem(p,u,i){
 if(!eligible(p,u)||!Number.isInteger(i)||i<0||i>=4)return false;
 const item=itemById(u.inventory[i]);if(!item||item.kind==='aspect')return false;
 if(item.kind==='boost'){u[item.stat]+=item.amount;if(item.stat==='maxHP')u.hp=Math.min(u.maxHP,u.hp+item.amount);}
 else{if(u.hp>=u.maxHP)return false;u.hp=Math.min(u.maxHP,u.hp+(Math.round((item.kind==='heal'?item.amount:u.maxHP*item.amount/100)*(u.personalSkill==='cia'?1.5:1))));}
 syncPersonalHP(u);u.inventory[i]=null;syncAspect(u);if(p.started){u.done=true;p.state.log.push(u.name+' used '+itemLabel(item)+'.');}return true;
}
export const describeItem=i=>i.kind==='aspect'?i.description:i.kind==='boost'?'Permanent +'+i.amount+' '+i.stat:i.kind==='percent'?'Restore '+i.amount+'% maximum HP':'Restore '+i.amount+' HP';
