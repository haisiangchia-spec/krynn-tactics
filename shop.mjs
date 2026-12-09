import {campaignStockAllowed} from './campaign-strategy.mjs';
import {items} from './inventory.mjs';
// Published purchase prices: https://darkdeity.wiki.gg/wiki/Items and https://w.atwiki.jp/dark_deity/pages/40.html
// Unlisted food prices and resale ratio remain provisional.
const foodPrices={10:40,20:60,30:90,40:130,50:180};
export const stock=[...items.filter(i=>i.kind!=='aspect').map(i=>({id:i.id,name:i.name,price:i.kind==='boost'?5000:i.kind==='percent'?i.amount*12:(foodPrices[i.amount]??i.amount*8),priceVerified:i.kind==='boost'||(i.kind==='heal'&&Object.hasOwn(foodPrices,i.amount))})),...[350,850,2200,6000].map((price,tier)=>({id:'token-'+tier,name:'Tier '+(tier+1)+' weapon token',price,tier,priceVerified:true}))];
export const availableStock=p=>stock.filter(i=>campaignStockAllowed(p,i));
export function purchase(p,id){const item=availableStock(p).find(i=>i.id===id);if(p.started||!item||!Number.isFinite(p.gold)||p.gold<item.price)return false;p.gold-=item.price;if(item.tier!==undefined)p.tokens[item.tier]++;else p.convoy.push(id);return true;}
export function sell(p,index){if(p.started||!Number.isInteger(index)||index<0||index>=p.convoy.length)return false;const item=stock.find(i=>i.id===p.convoy[index]);if(!item)return false;p.convoy.splice(index,1);p.gold+=Math.floor(item.price/2);return true;}
