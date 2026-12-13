import {query} from './db';
import {settings} from './store';
import {harareToday,type Order} from './domain';
export const orders=()=>query<Order>('select * from public.orders order by created_at desc');
export type Expense={id:string;description:string;amount:number;kind:'operations'|'delivery';created_at:Date};
export const expenses=()=>query<Expense>('select * from public.expenses order by created_at desc');
export type Supplier={id:string;name:string;data:{phone:string;whatsapp:string;location:string;website:string;availability:string;estimate:string;notes:string}};
export const suppliers=()=>query<Supplier>('select * from public.suppliers order by name');
export type SupplierLink={product_id:string;supplier_id:string;cost:number;product:string;supplier:string};
export const supplierLinks=()=>query<SupplierLink>('select l.*,p.name product,s.name supplier from public.product_suppliers l join public.products p on p.id=l.product_id join public.suppliers s on s.id=l.supplier_id order by p.name,l.cost');
export async function financials(){
 const [all,costs,config]=await Promise.all([orders(),expenses(),settings()]);
 const list=all.filter(o=>!o.demo);
 const completed=list.filter(o=>o.status==='completed');
 const active=list.filter(o=>!['completed','refunded','cancelled'].includes(o.status));
 const sum=(array:Order[],get:(o:Order)=>number)=>array.reduce((s,o)=>s+get(o),0);
 const liability=sum(active,o=>o.received-o.refunded);
 const sales=sum(completed,o=>o.subtotal+o.delivery_fee),cogs=sum(completed,o=>o.supplier_cost);
 const fees=sum(list,o=>o.processing_fee);
 const operating=costs.filter(o=>o.kind==='operations').reduce((s,o)=>s+o.amount,0);
 const deliveryExpenses=costs.filter(o=>o.kind==='delivery').reduce((s,o)=>s+o.amount,0);
 const deposits=sum(list,o=>o.received),refunds=sum(list,o=>o.refunded);
 const outstanding=sum(active,o=>o.subtotal+o.delivery_fee-o.deposit-o.balance_received);
 const deliveryIncome=sum(completed,o=>o.delivery_fee),gross=sales-cogs,net=gross-fees-operating-deliveryExpenses;
 const estimate=sum(active.filter(o=>!['refund_requested','refund_processing','supplier_unavailable'].includes(o.status)),o=>o.subtotal+o.delivery_fee-o.supplier_cost-o.processing_fee);
 const funds=config.funds??0, shortfall=Math.max(0,liability-funds);
 const sourcingNeeded=sum(active.filter(o=>['deposit_confirmed','sourcing'].includes(o.status)),o=>o.supplier_cost);
 const sourcingShortfall=Math.max(0,sourcingNeeded-Math.max(0,funds-liability));
 return {all,list,completed,active,costs,liability,sales,cogs,fees,operating,deposits,refunds,outstanding,deliveryIncome,deliveryExpenses,gross,net,estimate,funds,shortfall,sourcingShortfall};
}
export async function dashboard(period:string){
 const finance=await financials();
 const today=harareToday(),days=period==='daily'?1:period==='monthly'?30:7;
 const dates=Array.from({length:days},(_,i)=>{const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-days+1+i);return date.toISOString().slice(0,10);});
 const group=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 const chart=dates.map(date=>({date,count:finance.list.filter(o=>group(o.created_at)===date).length,sales:finance.completed.filter(o=>o.completed_at&&group(o.completed_at)===date).reduce((n,o)=>n+o.subtotal+o.delivery_fee,0)}));
 return {...finance,chart};
}
