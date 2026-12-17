import { randomUUID,createHash } from 'node:crypto';
import { query,transact,demoMode,type Database } from './db';
import { type Product,type Category,type Settings,type CartLine,type Order,type Delivery,type ReceivingAccount,type State,quoteFor,transitions,orderLabels,orderBalance,money,DEFAULT_DEPOSIT,depositFor } from './domain';
import { fingerprintReservation,makeTracking } from './auth';
import {delivery as deliverySchema,type Checkout} from './validation';
import { checkoutPaymentMethod,customerPaymentsEnabled } from './payment-availability';
import { mailConfig,queueOrderEmail } from './email';
import { queueOrderSms,smsConfig } from './order-sms';

export const categories=(db?:Database)=>query<Category>('select * from public.categories order by position,name',[],db);
export async function products(options:{all?:boolean;db?:Database}={}){
 const list=await query<Product>(options.all?'select p.* from public.products p order by p.created_at desc,p.slug':'select p.* from public.products p join public.categories c on c.slug=p.category where not p.archived and not c.hidden order by p.created_at desc,p.slug',[],options.db);
 if(options.all) return list;
 return list.map(p=>{const data={...p.data};delete data.supplierCost;return {...p,data};});
}
export async function settings(db?:Database){return (await query<{data:Settings}>('select data from public.store_settings where id=true',[],db))[0].data;}
export async function catalog(){
 const [productsList,categoryList,configuration]=await Promise.all([products(),categories(),settings()]);
 const {banner,home,deposit,whatsapp,support,email,instagram,facebook}=configuration;
 return {products:productsList,categories:categoryList.filter(c=>!c.hidden),settings:{banner,home,deposit,whatsapp,support,email,instagram,facebook}};
}
export async function orderQuote(lines:CartLine[],couponCode?:string,db?:Database){
 let coupon=0;
 if(couponCode){
   const [match]=await query<{percent:number}>('select percent from public.coupons where code=$1 and active',[couponCode.trim().toUpperCase()],db);
   if(!match) throw new Error('That discount code is unavailable.');
   coupon=match.percent;
 }
 const [p,c,s]=await Promise.all([products({db}),categories(db),settings(db)]);
 return quoteFor(lines,p,c,s,coupon);
}
export const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
type Created={reference:string;token_hash:string;request_fingerprint:string|null;customer_id:string|null};
export async function reserve(data:Checkout,user:string|null){
 const token=makeTracking(data.submission), hash=digest(token);
 const fingerprint=fingerprintReservation(JSON.stringify([user,data.customer,data.lines,data.coupon?.trim().toUpperCase()??'']));
 const priorOrder=(prior:Created)=>{
   if(prior.token_hash!==hash||prior.customer_id!==user||(prior.request_fingerprint&&prior.request_fingerprint!==fingerprint)){
     throw new Error('This checkout has already been submitted with different details. Reload checkout to start a new reservation.');
   }
   return {reference:prior.reference,token};
 };
 return transact(async db=>{
   const lookup='select reference,token_hash,request_fingerprint,customer_id from public.orders where submission_key=$1';
   const [existing]=await query<Created>(lookup,[data.submission],db);
   if(existing) return priorOrder(existing);
   const config=await settings(db);
   const demo=demoMode();
   const method=demo?'manual':checkoutPaymentMethod();
   if(!demo&&!customerPaymentsEnabled(config)) throw new Error('Online reservations are currently closed. Contact SHASPER for assistance.');
   if(!demo&&(data.customer.updates==='email'&&!mailConfig()||data.customer.updates==='sms'&&!smsConfig())) throw new Error('That update method is unavailable. Choose another option at checkout.');
   const quote=await orderQuote(data.lines,data.coupon,db);
   if(!demo&&quote.lines.some(line=>line.demo)) throw new Error('Demonstration products are unavailable for reservations.');
   const id=randomUUID(), initial=quote.deposit===0?'deposit_confirmed':'awaiting_deposit';
   const [sequence]=await query<{n:string}>("select nextval('public.order_numbers')::text n",[],db);
   const year=new Intl.DateTimeFormat('en',{timeZone:'Africa/Harare',year:'numeric'}).format(new Date());
   const ref='SHP-'+year+'-'+sequence.n.padStart(6,'0');
   const inserted=await query<{id:string}>(
     'insert into public.orders(id,reference,token_hash,submission_key,customer_id,customer,status,payment_status,subtotal,delivery_fee,deposit,demo,request_fingerprint,receiving_account,payment_method) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict(submission_key) do nothing returning id',
     [id,ref,hash,data.submission,user,data.customer,initial,quote.deposit===0?'not_required':'awaiting',quote.subtotal,quote.deliveryFee,quote.deposit,demo,fingerprint,
      demo?null:{phone:config.phone,name:config.name,instructions:config.instructions,merchantCode:config.merchantCode},method],db);
   if(!inserted.length){
     const [prior]=await query<Created>(lookup,[data.submission],db);
     return priorOrder(prior);
   }
   for(const item of quote.lines){
     await query('insert into public.order_items values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),id,item.id,item.name,item.variant,item.quantity,item.price,item.deposit,item.deliveryDays],db);
   }
   await history(db,id,initial,'customer');
   await notify(db,id,'New reservation');
   return {reference:ref,token};
 });
}
type OrderItem={name:string;variant:string;quantity:number;price:number;deposit:number;delivery_days:string};
type Claim={id:string;reference:string;phone:string|null;receipt:string|null;status:string;created_at:Date};
type History={status:State;created_at:Date;actor:string};
export async function orderDetail(id:string,byToken=false){
 const [order]=await query<Order & {receiving_account:ReceivingAccount|null}>(byToken?'select * from public.orders where token_hash=$1':'select * from public.orders where id=$1',[byToken?digest(id):id]);
 if(!order)return null;
 const [items,history,claims,refunds,proposals]=await Promise.all([
   query<OrderItem>('select * from public.order_items where order_id=$1 order by name',[order.id]),
   query<History>('select * from public.order_status_history where order_id=$1 order by created_at,id',[order.id]),
   query<Claim>('select * from public.payment_claims where order_id=$1 order by created_at desc',[order.id]),
   query<{reference:string|null;amount:number;status:string}>('select reference,amount,status from public.refunds where order_id=$1',[order.id]),
   query<{id:string;proposed_fee:number}>("select id,proposed_fee from public.delivery_fee_proposals where order_id=$1 and status='pending'",[order.id])
 ]);
 return {order,items,history,claims,refunds,feeProposal:proposals[0]};
}
async function locked(db:Database,key:string,token=false){
 const [order]=await query<Order & {receiving_account:ReceivingAccount|null}>(token?'select * from public.orders where token_hash=$1 for update':'select * from public.orders where id=$1 for update',[token?digest(key):key],db);
 if(!order) throw new Error('Order unavailable.');
 return order;
}
function ensureTransition(o:Order,to:State){
 if(!transitions[o.status].includes(to)&&!(o.status==='scheduled'&&to==='scheduled')) throw new Error('That change is unavailable at the current order stage.');
}
async function history(db:Database,id:string,state:State,actor:string){
 await query('insert into public.order_status_history(id,order_id,status,actor) values($1,$2,$3,$4)',[randomUUID(),id,state,actor],db);
}
export async function audit(db:Database,actor:string,action:string,target:string|null=null){
 await query('insert into public.audit_logs(id,actor,action,target) values($1,$2,$3,$4)',[randomUUID(),actor,action,target],db);
}
async function state(db:Database,o:Order,to:State,actor:string){
 ensureTransition(o,to);
 const pay:Partial<Record<State,string>>={payment_review:'review',payment_rejected:'rejected',deposit_confirmed:'confirmed'};
 const sourcing:Partial<Record<State,string>>={sourcing:'sourcing',sourced:'sourced',supplier_unavailable:'unavailable'};
 const delivery:Partial<Record<State,string>>={scheduled:'scheduled',out_for_delivery:'out_for_delivery',delivered:'delivered'};
 const refund:Partial<Record<State,string>>={refund_requested:'requested',refund_processing:'processing',refunded:'refunded'};
 await query('update public.orders set status=$2,payment_status=$3,sourcing_status=$4,delivery_status=$5,refund_status=$6,updated_at=now(),completed_at=case when $2=\'completed\' then now() else completed_at end where id=$1',
   [o.id,to,pay[to]??o.payment_status,sourcing[to]??o.sourcing_status,delivery[to]??o.delivery_status,refund[to]??o.refund_status],db);
 await history(db,o.id,to,actor);
 if(['cancelled','supplier_unavailable','refund_requested','refunded','delivered','completed'].includes(to)){
   await query("update public.notification_logs set status='cancelled' where order_id=$1 and event='Upcoming delivery' and status in ('pending','failed')",[o.id],db);
   await query("update public.delivery_fee_proposals set status='replaced',answered_at=now() where order_id=$1 and status='pending'",[o.id],db);
 }
 if(actor!=='customer')await audit(db,actor,to,o.id);
}
export async function claimPayment(token:string,ref:string,phone:string,receipt:string|null){
 return transact(async db=>{
  const o=await locked(db,token,true);
  if(o.payment_method==='ecocash_direct')throw new Error('Use the EcoCash phone payment and status check on your payment page.');
  if(o.status==='payment_review'){
    const [duplicate]=await query<{id:string}>("select id from public.payment_claims where order_id=$1 and reference=$2 and status='pending'",[o.id,ref],db);
    if(duplicate)return false;
  }
  ensureTransition(o,'payment_review');
  const inserted=await query(
   "insert into public.payment_claims(id,order_id,reference,phone,receipt) values($1,$2,$3,$4,$5) on conflict(reference) do update set phone=coalesce(excluded.phone,payment_claims.phone),receipt=coalesce(excluded.receipt,payment_claims.receipt),status='pending' where payment_claims.order_id=excluded.order_id and payment_claims.status='clarification' returning id",
   [randomUUID(),o.id,ref,phone||null,receipt],db);
  if(!inserted.length) throw new Error('This transaction reference has already been submitted.');
  await state(db,o,'payment_review','customer');await notify(db,o.id,'EcoCash payment reference submitted');
  return true;
 });
}
export async function stopOrderTexts(token:string){
 return transact(async db=>{
  const order=await locked(db,token,true);
  if(order.customer.updates!=='sms'||order.sms_opt_out_at)return;
  await query('update public.orders set sms_opt_out_at=now() where id=$1',[order.id],db);
  await query("update public.order_sms set status='stopped',error='Customer stopped order texts' where order_id=$1 and status in ('queued','sending')",[order.id],db);
 });
}
async function ledger(db:Database,id:string,kind:string,amount:number){
 await query('insert into public.financial_ledger(id,order_id,kind,amount) values($1,$2,$3,$4)',[randomUUID(),id,kind,amount],db);
}
export async function requestRefund(token:string){
 return transact(async db=>{
  const o=await locked(db,token,true);
  if(o.payment_method==='ecocash_direct'&&o.status==='payment_review')throw new Error('Check the existing EcoCash payment before cancelling this reservation.');
  if(o.balance_received)throw new Error('Contact SHASPER to review a refund after the balance has been paid.');
  const to=transitions[o.status].includes('cancelled')?'cancelled':'refund_requested';
  if(to==='refund_requested'&&!o.received){
    ensureTransition(o,'refund_requested');
    await query("update public.orders set status='cancelled', updated_at=now() where id=$1",[o.id],db);
    await history(db,o.id,'cancelled','customer');
    await notify(db,o.id,'Reservation cancelled');
    return;
  }
  await state(db,o,to,'customer');
  await notify(db,o.id,to==='cancelled'?'Reservation cancelled':'Refund requested');
 });
}
export type AdminAction=
 |{type:'verify';decision:'confirmed'|'rejected'|'clarification';amount:number;currency:string;checked:boolean}
 |{type:'move';to:State}
 |{type:'schedule';delivery:Delivery}
 |{type:'balance';amount:number;checked:boolean}
 |{type:'refund';ref:string;checked:boolean;amount:number;currency:string}
 |{type:'note';note:string;supplierCost:number;processingFee:number};
async function scheduleDelivery(db:Database,o:Order,delivery:Delivery,actor:string){
 const fee=delivery.fee??o.delivery_fee;
 await state(db,o,'scheduled',actor);
 await query('update public.orders set delivery=$2,delivery_fee=$3 where id=$1',[o.id,delivery,fee],db);
 await query('insert into public.delivery_schedules(id,order_id,data) values($1,$2,$3)',[randomUUID(),o.id,delivery],db);
 await query("update public.notification_logs set status='cancelled' where order_id=$1 and event='Upcoming delivery' and status in ('pending','failed')",[o.id],db);
 await notify(db,o.id,o.delivery?'Delivery rescheduled':'Delivery scheduled');
 const due=new Date(delivery.date+'T'+delivery.start+':00+02:00').getTime()-3600000;
 await notify(db,o.id,'Upcoming delivery',new Date(Math.max(Date.now(),due)));
}
export async function answerDeliveryFee(token:string,proposal:string,accept:boolean){
 return transact(async db=>{
  const o=await locked(db,token,true);
  const [pending]=await query<{delivery:Delivery;proposed_fee:number}>("select delivery,proposed_fee from public.delivery_fee_proposals where id=$1 and order_id=$2 and status='pending' for update",[proposal,o.id],db);
  if(!pending)throw new Error('This delivery proposal is no longer available.');
  if(accept){
   if(o.balance_received)throw new Error('The balance has already been paid.');
   const delivery=deliverySchema.safeParse(pending.delivery);
   if(!delivery.success)throw new Error('This delivery window expired. Contact SHASPER for a new proposal.');
   await scheduleDelivery(db,o,{...delivery.data,fee:pending.proposed_fee},'customer');
  }else await notify(db,o.id,'Delivery fee declined');
  await query('update public.delivery_fee_proposals set status=$2,answered_at=now() where id=$1',[proposal,accept?'accepted':'declined'],db);
  await audit(db,'customer',accept?'delivery-fee-accepted':'delivery-fee-declined',o.id);
 });
}
export async function manageOrder(id:string,action:AdminAction,actor:string){
 return transact(async db=>{
  const o=await locked(db,id);
  if(action.type==='verify'){
    if(o.payment_method==='ecocash_direct')throw new Error('Check this deposit directly with EcoCash.');
    if(o.status!=='payment_review')throw new Error('No payment claim is awaiting review.');
    const [claim]=await query<Claim>("select * from public.payment_claims where order_id=$1 and status='pending' for update",[id],db);
    if(!claim)throw new Error('No pending claim.');
    if(action.decision==='confirmed'){
      if(!action.checked||action.currency!=='USD'||action.amount!==o.deposit)throw new Error('Confirm the actual incoming EcoCash transaction and match the exact USD deposit.');
      await query('select public.record_verified_deposit($1,$2,$3,$4,$5,$6)',[id,randomUUID(),randomUUID(),claim.reference,action.amount,action.currency],db);
    }
    await query('update public.payment_claims set status=$2 where id=$1',[claim.id,action.decision],db);
    await query('insert into public.payment_verification_records(id,claim_id,actor,decision) values($1,$2,$3,$4)',[randomUUID(),claim.id,actor,action.decision],db);
    await state(db,o,action.decision==='confirmed'?'deposit_confirmed':'payment_rejected',actor);
    if(action.decision==='clarification')await query("update public.orders set payment_status='clarification' where id=$1",[id],db);
    await notify(db,id,action.decision==='confirmed'?'Deposit verified':action.decision==='clarification'?'Payment clarification requested':'Payment rejected');return;
  }
  if(action.type==='schedule'){
    const fee=action.delivery.fee??o.delivery_fee;
    if(o.balance_received&&fee!==o.delivery_fee)throw new Error('Keep the agreed delivery fee once the balance has been recorded.');
    ensureTransition(o,'scheduled');
    await query("update public.delivery_fee_proposals set status='replaced',answered_at=now() where order_id=$1 and status='pending'",[id],db);
    if(fee!==o.delivery_fee){
      await query('insert into public.delivery_fee_proposals(id,order_id,proposed_fee,delivery,proposed_by) values($1,$2,$3,$4,$5)',[randomUUID(),id,fee,action.delivery,actor],db);
      await audit(db,actor,'delivery-fee-proposed',id);
      await notify(db,id,'Delivery fee proposed');
    }else await scheduleDelivery(db,o,action.delivery,actor);
    return;
  }
  if(action.type==='balance'){
    if(!['scheduled','out_for_delivery','delivered'].includes(o.status)||!action.checked||action.amount<=0||action.amount!==orderBalance(o))throw new Error('Record the full outstanding balance after receiving it.');
    await query("insert into public.payments(id,order_id,kind,amount,currency) values($1,$2,'balance',$3,'USD')",[randomUUID(),id,action.amount],db);
    await query('update public.orders set balance_received=$2 where id=$1',[id,action.amount],db);
    await ledger(db,id,'balance_received',action.amount);await audit(db,actor,'record_balance',id);return;
  }
  if(action.type==='refund'){
    ensureTransition(o,'refunded');
    if(!action.checked||!o.received||o.refunded||action.amount!==o.received||action.currency!=='USD') throw new Error('Verify the outgoing EcoCash transaction and enter the exact USD refund.');
    if((await query('select 1 from public.payments where tx_reference=$1',[action.ref],db)).length){
      throw new Error('Use the outgoing refund reference from EcoCash.');
    }
    const refunded=await query("update public.refunds set reference=$2,status='refunded' where order_id=$1 and amount=$3 and status='processing' returning id",[id,action.ref,action.amount],db);
    if(!refunded.length)throw new Error('There is no matching refund awaiting confirmation.');
    await query('update public.orders set refunded=received where id=$1',[id],db);
    await ledger(db,id,'refund_paid',o.received);
    await state(db,o,'refunded',actor);await notify(db,id,'Deposit refunded');return;
  }
  if(action.type==='note'){
    await query('update public.orders set note=$2,supplier_cost=$3,processing_fee=$4 where id=$1',[id,action.note,action.supplierCost,action.processingFee],db);
    await audit(db,actor,'order_notes',id);return;
  }
  const to=action.to;
  if(!['sourcing','sourced','out_for_delivery','delivered','completed','supplier_unavailable','cancelled','refund_requested','refund_processing'].includes(to))throw new Error('Use the corresponding action.');
  if(to==='completed'){
    if(orderBalance(o)!==0)throw new Error('Record the outstanding balance before completing the order.');
    await ledger(db,id,'completed_sale',o.subtotal+o.delivery_fee);
    await ledger(db,id,'deposit_applied',o.received);
  }
  if(to==='refund_processing'){
    if(!o.received||o.balance_received)throw new Error('Refund requires a verified deposit and no collected balance.');
    await query("insert into public.refunds(id,order_id,amount,status) values($1,$2,$3,'processing')",[randomUUID(),id,o.received],db);
  }
  if(to==='refund_requested'&&o.balance_received)throw new Error('Review this order outside the deposit-only refund process because the balance was collected.');
  if(to==='refund_requested'&&!o.received){
    ensureTransition(o,to);
    await query("update public.orders set status='cancelled', updated_at=now() where id=$1",[id],db);
    await history(db,id,'cancelled',actor);await audit(db,actor,'cancelled',id);await notify(db,id,'Reservation cancelled');return;
  }
  await state(db,o,to,actor);
  if(to==='out_for_delivery'||to==='cancelled'||to==='refund_requested'||to==='completed'||to==='supplier_unavailable')await notify(db,id,orderLabels[to]);
 });
}
async function notify(db:Database,id:string,event:string,due=new Date()){
 const [o]=await query<Order&{submission_key:string}>('select * from public.orders where id=$1',[id],db);
 const items=await query<OrderItem>('select name,quantity from public.order_items where order_id=$1',[id],db);
 const base=process.env.SHASPER_ORIGIN;
 const payload=['SHASPER — '+event,o.reference,...items.map(x=>x.quantity+' × '+x.name),'Order total: '+money(o.subtotal+o.delivery_fee),'Deposit: '+money(o.deposit),'Balance: '+money(orderBalance(o)),orderLabels[o.status],o.customer.city,base?new URL('/admin/orders/'+id,base).href:''].filter(Boolean).join('\n');
 const eventId=randomUUID();
 await query('insert into public.notification_logs(id,order_id,event,payload,due_at) values($1,$2,$3,$4,$5)',[eventId,id,event,payload,due],db);
 await queueOrderEmail(db,o,event,eventId);
 await queueOrderSms(db,o,event,eventId);
}
export {locked as lockOrder,state as setOrderState,notify as queueOrderUpdate};
export async function saveProduct(p:Product,actor:string){
 if(!p.demo&&p.data.images.some(image=>image.startsWith('/images/')))throw new Error('Upload accurate photographs of the product before listing it for sale.');
 return transact(async db=>{
   const [category]=await query<Category>('select * from public.categories where slug=$1',[p.category],db);
   if(!category)throw new Error('Select an existing category.');
   depositFor(p.promo??p.price,p.data.deposit??category.deposit??(await settings(db)).deposit??DEFAULT_DEPOSIT);
   const id=p.id||randomUUID();
   await query('insert into public.products(id,slug,name,category,price,promo,demo,archived,data) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(id) do update set slug=excluded.slug,name=excluded.name,category=excluded.category,price=excluded.price,promo=excluded.promo,demo=excluded.demo,archived=excluded.archived,data=excluded.data',[id,p.slug,p.name,p.category,p.price,p.promo,p.demo,p.archived,p.data],db);
   await query('delete from public.product_images where product_id=$1',[id],db);
   await query('delete from public.product_variants where product_id=$1',[id],db);
   for(const [i,image] of p.data.images.entries())await query('insert into public.product_images values($1,$2,$3,$4,$5)',[randomUUID(),id,image,p.name,i],db);
   for(const variant of p.data.variants)await query('insert into public.product_variants values($1,$2,$3)',[randomUUID(),id,variant],db);
   await audit(db,actor,'save_product',id);
   return id;
 });
}
