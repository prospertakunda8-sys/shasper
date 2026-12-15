import {createHash,randomUUID} from 'node:crypto';
import {demoMode,query,transact,type Database} from './db';
import {renderEmail,type EmailContent} from './email-template';
import type {Order} from './domain';
import {money,orderBalance,showDate} from './domain';
import {makeTracking} from './auth';
import {resendFailure} from './resend-retry';

type MailConfig={key:string;sender:string;base:string};
type Job={id:string;recipient:string;subject:string;content:EmailContent;kind:string;attempts:number;first_attempt_at?:Date};
export function mailConfig():MailConfig|null{
 const {RESEND_API_KEY:key,SHASPER_EMAIL_FROM:sender,SHASPER_ORIGIN:base}=process.env;
 return !demoMode()&&key&&sender&&base?.startsWith('https://')?{key,sender,base}:null;
}
export const emailMode=()=>demoMode()?'preview':mailConfig()?'configured':'unavailable';
type MailInput={kind:string;recipient:string;subject:string;content:EmailContent;key?:string;campaign?:string;sendAt?:string};
export async function queueEmail(db:Database,input:MailInput){
 const initial=demoMode()?'preview':'queued';
 await query("insert into public.email_outbox(id,event_key,kind,recipient,subject,content,status,campaign_id,next_at) values($1,$2,$3,$4,$5,$6,$7,$8,coalesce($9,now())) on conflict(event_key) do nothing",
  [randomUUID(),input.key??null,input.kind,input.recipient,input.subject,input.content,initial,input.campaign??null,input.sendAt??null],db);
}
const descriptions:Record<string,[string,string]> = {
 'New reservation':['Your SHASPER reservation is saved','Your reservation has been recorded. Use your order link to see the deposit, payment instructions and delivery progress.'],
 'Payment rejected':['Please review your EcoCash reference','We could not verify the submitted payment details. Open your private order link to review the next step.'],
 'Payment clarification requested':['Please check your EcoCash details','SHASPER needs more details to verify your deposit. Open your private order link to check your submission.'],
 'Deposit verified':['Your deposit has been verified','We matched your EcoCash transfer and verified your reservation deposit. We will source your item and confirm delivery.'],
 'Delivery scheduled':['Your SHASPER delivery is scheduled','Your delivery window is confirmed. Please have the remaining balance ready when your order arrives.'],
 'Delivery rescheduled':['Your SHASPER delivery window has changed','Please check the updated delivery window below.'],
 'Delivery fee proposed':['Review a proposed delivery fee','Open your private tracking link to review the new delivery fee. Your current price stays in effect until you approve the change.'],
 'Out for delivery':['Your order is out for delivery','Use your order link to check your delivery and the balance due.'],
 'Completed':['Your SHASPER order is complete','Thank you for shopping with SHASPER. Keep your order link for your records.'],
 'Deposit refunded':['Your SHASPER deposit refund is confirmed','We recorded the verified outgoing EcoCash refund. Your order page shows its updated status.']
};
export async function queueOrderEmail(db:Database,order:Order&{submission_key:string},event:string,eventId:string){
 const description=descriptions[event];
 if(!description||!order.customer.email||(order.customer.updates&&order.customer.updates!=='email'))return;
 const [heading,message]=description;
 const lines=[message, 'Order '+order.reference];
 if(event==='New reservation')lines.push('Order total '+money(order.subtotal+order.delivery_fee),'Deposit toward product price '+money(order.deposit),'Balance on delivery '+money(orderBalance(order)));
 if(event==='Deposit verified')lines.push('Deposit received '+money(order.received),'Balance on delivery '+money(orderBalance(order)));
 if(order.delivery&&['Delivery scheduled','Delivery rescheduled'].includes(event)){
  lines.push('Delivery '+showDate(order.delivery.date)+' · '+order.delivery.start+'–'+order.delivery.end+' CAT');
 }
 if(event==='Deposit refunded')lines.push('Refund recorded '+money(order.refunded));
 await queueEmail(db,{kind:'order',recipient:order.customer.email,subject:heading+' · '+order.reference,
  key:eventId,content:{heading,body:lines.join('\n\n'),action:{label:'View my order',path:'/track/'+makeTracking(order.submission_key)}}});
}
export async function emailContact(){
 return (await query<{email?:string;address?:string}>("select data->>'email' email,data->>'businessAddress' address from public.store_settings where id"))[0]??{};
}
function statusFor(event:string){
 return ({'email.delivered':'delivered','email.bounced':'bounced','email.complained':'bounced','email.failed':'failed','email.suppressed':'failed'} as Record<string,string>)[event];
}
async function applyLatestEvent(db:Database,provider:string){
 await query("update public.email_outbox m set status=e.state,event_at=e.event_at,error=null from (select state,event_at from public.email_provider_events where provider_id=$1 order by event_at desc,id desc limit 1) e where m.provider_id=$1 and (m.event_at is null or m.event_at<=e.event_at)",[provider],db);
 await query("update public.newsletter_subscriptions n set status='suppressed' from public.email_outbox m where m.provider_id=$1 and m.status='bounced' and n.email=lower(m.recipient) and n.status in ('confirmed','pending')",[provider],db);
}
export async function recordEmailEvent(input:{id:string;provider:string;type:string;occurred:Date}){
 const status=statusFor(input.type);
 if(!status)return;
 await transact(async db=>{
  await query('insert into public.email_provider_events(id,provider_id,state,event_at) values($1,$2,$3,$4) on conflict do nothing',[input.id,input.provider,status,input.occurred],db);
  await applyLatestEvent(db,input.provider);
 });
}
async function retry(job:Job,reason:string,seconds?:number,permanent=false){
 await query(`update public.email_outbox set status=case when $2 or attempts>=8 then 'failed' else 'retry' end,
  next_at=now()+$3*interval '1 second',error=$4 where id=$1 and status='sending'`,
  [job.id,permanent,seconds??Math.min(14400,45*2**job.attempts),reason]);
}
export async function flushEmail(){
 const config=mailConfig();
 if(!config)return {configured:false,processed:0};
 await query("update public.email_outbox set status='failed',error='Provider retry window expired' where status in ('sending','retry') and (attempts>=8 and next_at<=now() or first_attempt_at<now()-interval '23 hours')");
 const jobs=await transact(db=>query<Job>(`with due as (
  select id from public.email_outbox where status in ('queued','sending','retry') and attempts<8 and next_at<=now()
  order by case when kind='campaign' then 1 else 0 end,next_at limit 8 for update skip locked
 ) update public.email_outbox m set status='sending',attempts=attempts+1,next_at=now()+interval '5 minutes',
 first_attempt_at=coalesce(first_attempt_at,now()) from due where m.id=due.id returning m.*`,[],db));
 const business=await emailContact();
 for(const job of jobs){
  if(job.kind==='campaign'){
   const [active]=await query("select 1 from public.newsletter_subscriptions where email=$1 and status='confirmed'",[job.recipient]);
   if(!active){
    await query("update public.email_outbox set status='suppressed',error='Subscriber no longer eligible' where id=$1",[job.id]);
    continue;
   }
  }
  if(job.kind==='newsletter-confirm'){
   const token=job.content.action?new URL(job.content.action.path,config.base).searchParams.get('token'):null;
   const hash=token?createHash('sha256').update(token).digest('hex'):'';
   const [active]=await query("select 1 from public.newsletter_subscriptions where email=$1 and status='pending' and confirmation_expires>now() and confirmation_hash=$2",[job.recipient,hash]);
   if(!active){await query("update public.email_outbox set status='suppressed',error='Confirmation is no longer active' where id=$1",[job.id]);continue;}
  }
  let response:Response;
  try{
   const rendered=renderEmail(job.content,config.base,business);
   const headers=job.kind==='campaign'&&job.content.unsubscribe?{
    'List-Unsubscribe':'<'+new URL('/api/newsletter/unsubscribe?'+job.content.unsubscribe.split('?')[1],config.base).href+'>',
    'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'
   }:undefined;
   response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json','Idempotency-Key':'shasper/'+job.id},
    body:JSON.stringify({from:config.sender,to:[job.recipient],subject:job.subject,...rendered,headers}),signal:AbortSignal.timeout(6000)
   });
  }catch{await retry(job,'Email provider connection timed out');continue;}
  if(!response.ok){
   const providerError=await response.json().catch(()=>null) as {name?:string}|null;
   const disposition=resendFailure(response.status,providerError?.name??'',Number(response.headers.get('retry-after')??NaN),job.attempts);
   if(disposition.deferWithoutAttempt){
    await query("update public.email_outbox set status='retry',first_attempt_at=null,attempts=0,next_at=now()+interval '2 hours',error='Email provider quota reached' where id=$1 and status='sending'",[job.id]);
    continue;
   }
   await retry(job,'Email provider returned HTTP '+response.status,disposition.delay,disposition.permanent);
   continue;
  }
  const result=await response.json().catch(()=>null) as {id?:string}|null;
  if(!result?.id){await retry(job,'Email provider acceptance could not be verified');continue;}
  const provider=result.id;
  await transact(async db=>{
   await query("update public.email_outbox set status='accepted',provider_id=$2,error=null where id=$1 and status='sending'",[job.id,provider],db);
   await applyLatestEvent(db,provider);
  });
 }
 return {configured:true,processed:jobs.length};
}
