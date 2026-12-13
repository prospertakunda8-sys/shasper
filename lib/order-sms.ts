import {createHash} from 'node:crypto';
import {demoMode,query,transact,type Database} from './db';
import {makeTracking} from './auth';
import type {Order} from './domain';
import {sendInboxText,type TextJob} from './inboxiq';

const messages:Record<string,string>={
 'New reservation':'Reservation saved. Deposit and tracking:',
 'Deposit verified':'Deposit confirmed. Track:',
 'Payment rejected':'Please check your payment. Details:',
 'Payment clarification requested':'Please check your payment. Details:',
 'Delivery scheduled':'Delivery scheduled. Details:',
 'Delivery rescheduled':'New delivery time. Details:',
 'Delivery fee proposed':'A delivery fee needs your approval:',
 'Out for delivery':'Out for delivery. Track:',
 'Completed':'Order complete. Details:',
 'Deposit refunded':'Refund recorded. Details:'
};

export function smsConfig(){
 const {SHASPER_ORIGIN:base,SHASPER_SMS_ENABLED:enabled,INBOXIQ_USERNAME:user,INBOXIQ_PASSWORD:password,INBOXIQ_APPLICATION_KEY:key}=process.env;
 if(demoMode()||enabled!=='1'||!base||!URL.canParse(base)||!user||!password||!key)return null;
 const site=new URL(base);
 if(site.protocol!=='https:'||site.origin.length>85)return null;
 return {base:site.origin,user,password,key};
}

export function orderSmsText(event:string,trackingUrl:string){
 const prefix=messages[event];
 if(!prefix||trackingUrl.length>146)return null;
 return ('SHASPER: '+prefix).slice(0,159-trackingUrl.length)+' '+trackingUrl;
}

export async function queueOrderSms(db:Database,order:Order&{submission_key:string},event:string,eventId:string){
 if(order.customer.updates!=='sms'||order.sms_opt_out_at)return;
 const base=demoMode()?process.env.SHASPER_ORIGIN??'http://127.0.0.1:3000':smsConfig()?.base;
 if(!base)return;
 const destination=order.customer.phone.replace(/^\+/,'').replace(/^0/,'263');
 const text=orderSmsText(event,new URL('/track/'+makeTracking(order.submission_key),base).href);
 if(!text||!/^2637\d{8}$/.test(destination))return;
 if(!order.demo&&event==='New reservation'){
  const key=createHash('sha256').update('order-sms-reservation:'+destination).digest('hex');
  const allowed=await query(`insert into public.rate_limits(key,hits,expires) values($1,1,now()+interval '10 minutes')
   on conflict(key) do update set hits=1,expires=excluded.expires where public.rate_limits.expires<=now() returning key`,[key],db);
  if(!allowed.length){
   await query("insert into public.order_sms(id,order_id,event,destination,message,status,error) values($1,$2,$3,$4,$5,'stopped','Recent reservation text already queued to this number') on conflict do nothing",[eventId,order.id,event,destination,text],db);
   return;
  }
 }
 await query('insert into public.order_sms(id,order_id,event,destination,message,status) values($1,$2,$3,$4,$5,$6) on conflict do nothing',
  [eventId,order.id,event,destination,text,order.demo?'preview':'queued'],db);
}

export async function flushOrderSms(){
 const config=smsConfig();
 if(!config)return {configured:false,processed:0};
 const dailyLimit=Number(process.env.SHASPER_SMS_DAILY_LIMIT??'25');
 if(!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>500)return {configured:false,processed:0};
 await query("update public.order_sms set status='review',error='Send was interrupted. Check InboxIQ before resending.' where status='sending' and next_at<=now()");
 await query("update public.order_sms set status='stopped',error='Text expired' where status='queued' and created_at<now()-interval '24 hours'");
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',dateStyle:'short'}).format(new Date());
 const key=createHash('sha256').update('order-sms-day:'+day).digest('hex');
 const jobs=await transact(async db=>{
  const [quota]=await query<{hits:number}>(`insert into public.rate_limits(key,hits,expires) values($1,0,now()+interval '3 days')
   on conflict(key) do update set hits=public.rate_limits.hits returning hits`,[key],db);
  if(quota.hits>=dailyLimit)return [];
  const batch=await query<TextJob>(`with due as (select s.id from public.order_sms s join public.orders o on o.id=s.order_id
   where s.status='queued' and s.next_at<=now() and not o.demo and o.sms_opt_out_at is null
   order by s.next_at limit $1 for update of s skip locked)
   update public.order_sms s set status='sending',next_at=now()+interval '5 minutes' from due where s.id=due.id returning s.id,s.destination,s.message`,[Math.min(dailyLimit-quota.hits,6)],db);
  if(batch.length)await query('update public.rate_limits set hits=hits+$2 where key=$1',[key,batch.length],db);
  return batch;
 });
 await Promise.all(jobs.map(async job=>{
  const [allowed]=await query("select 1 from public.order_sms where id=$1 and status='sending'",[job.id]);
  if(!allowed)return;
  const result=await sendInboxText(config,job);
  await query("update public.order_sms set status=$2,provider_reference=$3,error=$4 where id=$1 and status='sending'",[job.id,result.status,result.reference,result.error]);
 }));
 return {configured:true,processed:jobs.length};
}
