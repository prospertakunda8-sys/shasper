import {randomInt} from 'node:crypto';
import {demoMode,query} from './db';
import {EcoCashSandbox,type SandboxPaymentProvider} from './ecocash-sandbox';
import {digest} from './store';

export function sandboxCheckoutConfig(){
 const {ECOCASH_SANDBOX_USERNAME:username,ECOCASH_SANDBOX_PASSWORD:password,
   ECOCASH_SANDBOX_MERCHANT_NUMBER:merchantNumber,ECOCASH_SANDBOX_TEST_NUMBER:testNumber}=process.env;
 if(!demoMode()||!username||!password||!merchantNumber||!testNumber)return null;
 const subscriber=testNumber.trim().replace(/^(?:\+?263|0)/,'');
 if(!/^7\d{8}$/.test(subscriber)||!/^(?:263|0)?7\d{8}$/.test(merchantNumber))return null;
 return {subscriber,credentials:{username,password,merchantNumber,merchantCode:'001535',merchantPin:'0000',
   terminalID:'UAT00003',location:'Harare',superMerchantName:'EcoCash Sandbox',merchantName:'SHASPER Sandbox'}};
}

export type SandboxCheckoutStatus={
  correlator:string;
  status:string|null;
  response_code:string|null;
  ecocash_reference:string|null;
};
type Attempt=SandboxCheckoutStatus&{subscriber:string;amount:number};
const readAttempt=async(orderId:string)=>(await query<Attempt>(
 'select correlator,subscriber,amount,status,response_code,ecocash_reference from public.ecocash_sandbox_attempts where order_id=$1',[orderId]
))[0];

function statusFor(attempt:Attempt|undefined):SandboxCheckoutStatus|null{
 if(!attempt)return null;
 const {correlator,status,response_code,ecocash_reference}=attempt;
 return {correlator,status,response_code,ecocash_reference};
}

export async function sandboxCheckoutStatus(orderId:string){return statusFor(await readAttempt(orderId));}

export async function runSandboxCheckout(token:string,operation:'start'|'lookup',config:NonNullable<ReturnType<typeof sandboxCheckoutConfig>>,
 provider:SandboxPaymentProvider=new EcoCashSandbox(config.credentials)){
 const [order]=await query<{id:string}>(
   'select id from public.orders where token_hash=$1 and demo and deposit>0',[digest(token)]
 );
 if(!order)throw new Error('An eligible demonstration order is required.');
 let attempt:Attempt|undefined;
 if(operation==='start'){
  // Reserve the identifier before the network call. A timeout can still mean EcoCash received it.
  const correlator=String(randomInt(1_000_000_000_000,10_000_000_000_000));
  [attempt]=await query<Attempt>(`insert into public.ecocash_sandbox_attempts(order_id,correlator,subscriber,amount)
    select id,$2,$3,deposit from public.orders where id=$1 and demo and status in ('awaiting_deposit','payment_rejected')
    on conflict(order_id) do nothing returning correlator,subscriber,amount,status,response_code,ecocash_reference`,[order.id,correlator,config.subscriber]);
  if(!attempt){
   const prior=statusFor(await readAttempt(order.id));
   if(prior)return prior;
   throw new Error('This demonstration order is no longer awaiting a deposit.');
  }
 }else{
  attempt=await readAttempt(order.id);
  if(!attempt)throw new Error('Send a sandbox phone prompt before checking its status.');
 }

 const request={clientCorrelator:attempt.correlator,endUserId:attempt.subscriber};
 let observed;
 try{
  observed=operation==='start'
   ? await provider.initiate({...request,referenceCode:`TEST_${attempt.correlator}`,amount:attempt.amount})
   : await provider.lookup(request);
 }catch{
  if(operation==='start')return statusFor(attempt);
  throw new Error('EcoCash did not return a usable status. Wait and check this test again.');
 }
 // Only the sandbox record changes. HTTP acceptance never affects the order or its payment ledger.
 const [saved]=await query<Attempt>(`update public.ecocash_sandbox_attempts set status=$2,response_code=$3,ecocash_reference=$4
   where order_id=$1 and ($5 or status is null) returning correlator,subscriber,amount,status,response_code,ecocash_reference`,
   [order.id,observed.status,observed.responseCode??null,observed.ecocashReference??null,operation==='lookup']);
 return statusFor(saved??await readAttempt(order.id));
}
