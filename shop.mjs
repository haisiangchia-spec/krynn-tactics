import {items} from './inventory.mjs';
// Sandbox prices, not original campaign prices.
export const stock=[...items.filter(i=>i.kind!=='aspect').map(i=>({id:i.id,name:i.name,price:i.kind==='boost'?2500:i.kind==='percent'?i.amount*12:i.amount*8})),...[300,600,1200,2400].map((price,tier)=>({id:'token-'+tier,name:'Tier '+(tier+1)+' weapon token',price,tier}))];
export function purchase(p,id){const item=stock.find(i=>i.id===id);if(p.started||!item||!Number.isFinite(p.gold)||p.gold<item.price)return false;p.gold-=item.price;if(item.tier!==undefined)p.tokens[item.tier]++;else p.convoy.push(id);return true;}
export function sell(p,index){if(p.started||!Number.isInteger(index)||index<0||index>=p.convoy.length)return false;const item=stock.find(i=>i.id===p.convoy[index]);if(!item)return false;p.convoy.splice(index,1);p.gold+=Math.floor(item.price/2);return true;}
