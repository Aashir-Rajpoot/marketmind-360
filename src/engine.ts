export type Line={orderId:string;customerId:string;date:string;product:string;qty:number;price:number;cost:number|null};
const sum=(a:number[])=>a.reduce((s,x)=>s+x,0);
const group=<T,>(a:T[],k:(x:T)=>string)=>a.reduce((m,x)=>m.set(k(x),[...(m.get(k(x))??[]),x]),new Map<string,T[]>());
const rev=(a:Line[])=>sum(a.map(l=>l.qty*l.price));
export const ratio=(a:number,b:number)=>b>0?a/b:null;

export function validate(rows:Record<string,string>[]){
 const lines:Line[]=[],errors:string[]=[];
 rows.forEach((r,i)=>{
  const qty=Number(r.quantity),price=Number(r.unit_price),cost=r.unit_cost?.trim()?Number(r.unit_cost):null;
  const d=new Date(r.date+'T00:00:00Z');
  const ok=r.order_id&&r.customer_id&&r.product&&/^\d{4}-\d\d-\d\d$/.test(r.date??'')&&!isNaN(+d)&&d.toISOString().startsWith(r.date)
   &&qty>0&&r.unit_price?.trim()&&price>=0&&(cost===null||cost>=0);
  ok?lines.push({orderId:r.order_id,customerId:r.customer_id,date:r.date,product:r.product,qty,price,cost}):errors.push(`Row ${i+2} skipped: missing or invalid value`);
 });
 return {lines,errors};
}
export function kpis(l:Line[]){
 const orders=group(l,x=>x.orderId).size,cust=group(l,x=>x.customerId);
 const revenue=rev(l),repeat=[...cust.values()].filter(c=>group(c,x=>x.orderId).size>1).length;
 const costed=l.length>0&&l.every(x=>x.cost!==null);
 return {revenue,orders,customers:cust.size,aov:ratio(revenue,orders),repeatRate:ratio(repeat,cust.size),
  grossProfit:costed?revenue-sum(l.map(x=>x.qty*x.cost!)):null};
}
/** Complete calendar months only; months with no sales count as 0. */
export function monthly(l:Line[]){
 if(!l.length)return [];
 const dates=l.map(x=>x.date).sort(),m=group(l,x=>x.date.slice(0,7));
 const out:{month:string;revenue:number}[]=[];
 const d=new Date(dates[0].slice(0,7)+'-01T00:00:00Z');
 if(!dates[0].endsWith('-01'))d.setUTCMonth(d.getUTCMonth()+1);
 const last=new Date(dates[dates.length-1]+'T00:00:00Z');
 for(;Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)<=+last;d.setUTCMonth(d.getUTCMonth()+1)){
  const k=d.toISOString().slice(0,7);out.push({month:k,revenue:rev(m.get(k)??[])});
 }
 return out;
}
/** Least-squares linear trend. Needs 3+ months. */
export function forecast(y:number[],ahead=3){
 const n=y.length;if(n<3)return null;
 const mx=(n-1)/2,my=sum(y)/n;
 const b=sum(y.map((v,i)=>(i-mx)*(v-my)))/sum(y.map((_,i)=>(i-mx)**2));
 return Array.from({length:ahead},(_,i)=>Math.max(0,my+b*(n+i-mx)));
}
/** Scores 1-5 by rank; ties share a score. */
export function rfm(l:Line[]){
 const end=Math.max(...l.map(x=>Date.parse(x.date)));
 const c=[...group(l,x=>x.customerId)].map(([id,a])=>({id,days:(end-Math.max(...a.map(x=>Date.parse(x.date))))/864e5,freq:group(a,x=>x.orderId).size,money:rev(a)}));
 const score=(v:number,all:number[])=>all.length<2?3:1+Math.floor(4*all.filter(x=>x<v).length/(all.length-1));
 const R=c.map(x=>-x.days),F=c.map(x=>x.freq),M=c.map(x=>x.money);
 return c.map(x=>{const r=score(-x.days,R),f=score(x.freq,F),m=score(x.money,M);
  const segment=r>=4&&f>=4?'Champions':r<=2&&(f>=3||m>=4)?'At risk':r>=4&&x.freq===1?'New or one-time':r<=2?'Inactive':'Regular';
  return {...x,r,f,m,segment};});
}
export type Advice={issue:string;evidence:string;rule:string;action:string;priority:'High'|'Medium';limit:string};
export function recommend(l:Line[]):Advice[]{
 if(!l.length)return [];
 const out:Advice[]=[],k=kpis(l),mo=monthly(l),pc=(x:number)=>(x*100).toFixed(1)+'%';
 const [a,b]=mo.slice(-2);
 if(b&&a.revenue>0&&b.revenue<a.revenue*0.9)out.push({issue:'Revenue fell',evidence:`${a.month}: ${a.revenue.toFixed(2)}; ${b.month}: ${b.revenue.toFixed(2)}; change ${pc(b.revenue/a.revenue-1)}`,rule:'Latest complete month is over 10% below the one before',action:'Compare order count, average order value and top products for both months',priority:'High',limit:'Two months cannot separate seasonality from decline'});
 if(k.customers>=20&&k.repeatRate!<0.2)out.push({issue:'Few repeat buyers',evidence:`Repeat rate ${pc(k.repeatRate!)} of ${k.customers} customers`,rule:'Repeat rate below 20% with 20+ customers (adjust for your industry)',action:'Test a follow-up offer for first-time buyers',priority:'Medium',limit:'Short histories understate repeat buying'});
 const top=[...group(l,x=>x.product)].map(([p,x])=>({p,r:rev(x)})).sort((x,y)=>y.r-x.r)[0];
 if(k.orders>=20&&top.r/k.revenue>0.5)out.push({issue:'Revenue depends on one product',evidence:`${top.p}: ${pc(top.r/k.revenue)} of revenue`,rule:'One product exceeds 50% of revenue',action:'Protect its stock and promote a second product',priority:'Medium',limit:'Does not consider margin'});
 return out;
}
/** One row per order and product (the database key): quantities add, prices become weighted averages. */
export function mergeLines(lines:Line[]):Line[]{
 return [...group(lines,l=>JSON.stringify([l.orderId,l.product]))].map(([,a])=>{const qty=sum(a.map(x=>x.qty));
  return {...a[0],qty,price:rev(a)/qty,cost:a.every(x=>x.cost!==null)?sum(a.map(x=>x.qty*x.cost!))/qty:null};});
}
export const toRows=(l:Line[])=>l.map(x=>({order_id:x.orderId,customer_id:x.customerId,date:x.date,product:x.product,quantity:x.qty,unit_price:x.price,unit_cost:x.cost??''}));
/** Per-product totals. recent/previous are revenue in the last 30 days of data and the 30 before. */
export function products(l:Line[]){
 const end=Math.max(...l.map(x=>Date.parse(x.date))),age=(x:Line)=>(end-Date.parse(x.date))/864e5,total=rev(l);
 return [...group(l,x=>x.product)].map(([name,a])=>{const revenue=rev(a),profit=a.every(x=>x.cost!==null)?revenue-sum(a.map(x=>x.qty*x.cost!)):null;
  return {name,units:sum(a.map(x=>x.qty)),revenue,share:ratio(revenue,total),profit,margin:profit===null?null:ratio(profit,revenue),
   recent:rev(a.filter(x=>age(x)<30)),previous:rev(a.filter(x=>age(x)>=30&&age(x)<60))};}).sort((a,b)=>b.revenue-a.revenue);
}
/** Product pairs bought in the same order. */
export function pairs(l:Line[]){
 const count=new Map<string,number>();
 for(const a of group(l,x=>x.orderId).values()){const p=[...new Set(a.map(x=>x.product))].sort();
  p.forEach((x,i)=>p.slice(i+1).forEach(y=>{const k=x+' + '+y;count.set(k,(count.get(k)??0)+1);}));}
 return [...count].sort((a,b)=>b[1]-a[1]).slice(0,10);
}
