import {randomInt,randomUUID} from 'node:crypto';
import {query,transact,type Database} from './db';
import {lockOrder,setOrderState,queueOrderUpdate,settings} from './store';
import {customerPaymentsEnabled} from './payment-availability';
import {EcoCashOnlinePayments,ecoCashNumber,ecoCashOutcome,type EcoCashCharge} from './ecocash-online';
import {matchesApprovedMerchant,type LiveEcoCashConfig} from './ecocash-live-config';

export type DirectEcoCashStatus='ready'|'pending'|'paid'|'failed';
type Attempt={
 correlator:string;order_id:string;subscriber:string;merchant_code:string;merchant_number:string;
 amount:number;state:Exclude<DirectEcoCashStatus,'ready'>;ecocash_reference:string|null;
};
type CheckoutOptions={
 env?:Readonly<Record<string,string|undefined>>;
 provider?:Pick<EcoCashOnlinePayments,'initiate'|'lookup'>;
};
const actor='EcoCash';
const selectLatest='select * from public.ecocash_direct_attempts where order_id=$1 order by created_at desc,correlator desc limit 1';

async function latestAttempt(orderId:string,db?:Database){
 return (await query<Attempt>(selectLatest,[orderId],db))[0];
}
export async function directEcoCashStatus(orderId:string){
 const attempt=await latestAttempt(orderId);
 return attempt?{state:attempt.state,correlator:attempt.correlator,reference:attempt.ecocash_reference}:null;
}
const chargeFor=(attempt:Attempt):EcoCashCharge=>({
 clientCorrelator:attempt.correlator,referenceCode:'SHP_'+attempt.correlator,endUserId:attempt.subscriber,amount:attempt.amount
});

export async function startDirectCheckout(token:string,phone:string,live:LiveEcoCashConfig,options:CheckoutOptions={}):Promise<DirectEcoCashStatus>{
 const subscriber=ecoCashNumber(phone);
 if(!subscriber)throw new Error('Enter a valid Zimbabwean EcoCash number.');
 const merchantNumber=ecoCashNumber(live.credentials.merchantNumber);
 const attempt=await transact(async db=>{
  const order=await lockOrder(db,token,true);
  if(order.demo||order.payment_method!=='ecocash_direct')throw new Error('This reservation does not use an EcoCash phone prompt.');
  const prior=await latestAttempt(order.id,db);
  if(prior&&(prior.state==='pending'||prior.state==='paid'))return {attempt:prior,send:false};
  if(!customerPaymentsEnabled(await settings(db),options.env,'ecocash_direct')||
     !order.receiving_account||!matchesApprovedMerchant(order.receiving_account,live))
   throw new Error('New EcoCash prompts are currently unavailable. Contact SHASPER for help.');
  if(!['awaiting_deposit','payment_rejected'].includes(order.status)||order.received||!order.deposit)
   throw new Error('This reservation is no longer awaiting an EcoCash deposit.');
  const correlator=String(randomInt(1_000_000_000_000,10_000_000_000_000));
  const [created]=await query<Attempt>(
   'insert into public.ecocash_direct_attempts(correlator,order_id,subscriber,merchant_code,merchant_number,amount) values($1,$2,$3,$4,$5,$6) returning *',
   [correlator,order.id,subscriber,live.credentials.merchantCode,merchantNumber,order.deposit],db
  );
  await setOrderState(db,order,'payment_review','customer');
  return {attempt:created,send:true};
 });
 if(!attempt.send)return attempt.attempt.state;
 const provider=options.provider??new EcoCashOnlinePayments(live.base,live.credentials);
 try {
  await provider.initiate(chargeFor(attempt.attempt),'SHASPER USD reservation deposit');
 }catch{
  // EcoCash may have received the request. Resolve this correlator by lookup only.
 }
 return 'pending';
}

async function reconcileAttempt(orderId:string,live:LiveEcoCashConfig,options:CheckoutOptions={}):Promise<DirectEcoCashStatus>{
 const attempt=await latestAttempt(orderId);
 if(!attempt)return 'ready';
 if(attempt.state!=='pending')return attempt.state;
 const [available]=await query<Attempt>(
  "update public.ecocash_direct_attempts set next_lookup_at=now()+interval '15 seconds' where correlator=$1 and state='pending' and merchant_code=$2 and merchant_number=$3 and next_lookup_at<=now() returning *",
  [attempt.correlator,live.credentials.merchantCode,ecoCashNumber(live.credentials.merchantNumber)]
 );
 if(!available)return attempt.state;

 const provider=options.provider??new EcoCashOnlinePayments(live.base,live.credentials);
 const charge=chargeFor(available);
 let result;
 try{
  result=ecoCashOutcome(await provider.lookup(charge),charge);
 }catch{
  return 'pending';
 }
 if(result.state==='pending')return 'pending';

 return transact(async db=>{
  const order=await lockOrder(db,orderId);
  const [current]=await query<Attempt>('select * from public.ecocash_direct_attempts where correlator=$1 for update',[available.correlator],db);
  if(current.state!=='pending')return current.state;
  if(order.demo||order.payment_method!=='ecocash_direct'||order.status!=='payment_review'||order.received||
     order.deposit!==current.amount)throw new Error('The EcoCash attempt requires owner reconciliation.');
  if(result.state==='failed'){
   await query("update public.ecocash_direct_attempts set state='failed' where correlator=$1",[current.correlator],db);
   await setOrderState(db,order,'payment_rejected',actor);
   return 'failed';
  }
  if(result.state!=='paid')return 'pending';
  const claimId=randomUUID();
  await query('insert into public.payment_claims(id,order_id,reference) values($1,$2,$3)',[claimId,orderId,result.reference],db);
  await query('select public.record_verified_deposit($1,$2,$3,$4,$5,$6)',[orderId,randomUUID(),randomUUID(),result.reference,current.amount,'USD'],db);
  await query("update public.payment_claims set status='confirmed' where id=$1",[claimId],db);
  await query("insert into public.payment_verification_records(id,claim_id,actor,decision) values($1,$2,$3,'confirmed')",[randomUUID(),claimId,actor],db);
  await query("update public.ecocash_direct_attempts set state='paid',ecocash_reference=$2 where correlator=$1",[current.correlator,result.reference],db);
  await setOrderState(db,order,'deposit_confirmed',actor);
  await queueOrderUpdate(db,orderId,'Deposit verified');
  return 'paid';
 });
}

export async function checkDirectCheckout(token:string,live:LiveEcoCashConfig,options?:CheckoutOptions){
 const order=await transact(db=>lockOrder(db,token,true));
 if(order.demo||order.payment_method!=='ecocash_direct')throw new Error('This reservation does not use an EcoCash phone prompt.');
 return reconcileAttempt(order.id,live,options);
}

export async function checkDirectOrderAsAdmin(orderId:string,live:LiveEcoCashConfig){
 const status=await reconcileAttempt(orderId,live);
 if(status==='ready')throw new Error('This order has no EcoCash phone payment to check.');
 return status;
}

export async function reconcileDueDirectPayments(live:LiveEcoCashConfig){
 const due=await query<{order_id:string}>(
  "select order_id from public.ecocash_direct_attempts where state='pending' and merchant_code=$1 and merchant_number=$2 and next_lookup_at<=now() order by next_lookup_at limit 10",
  [live.credentials.merchantCode,ecoCashNumber(live.credentials.merchantNumber)]
 );
 const results=await Promise.allSettled(due.map(row=>reconcileAttempt(row.order_id,live)));
 const needsReview=results.filter(result=>result.status==='rejected').length;
 if(needsReview)console.error('SHASPER EcoCash attempts require reconciliation',needsReview);
 return {checked:due.length,needsReview};
}
