import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {secret,safeEqual} from './auth';
import {createHmac} from 'node:crypto';
import {query,transact,type Database} from './db';
import {emailContact,emailMode,queueEmail} from './email';
import type {EmailContent} from './email-template';
import {consumeConfirmation} from './newsletter-query';

export const consentVersion='privacy-v3-2026-12-10';
const code=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const subscriberEmail=z.string().trim().max(254).pipe(z.email()).transform(value=>value.toLowerCase());
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const signature=(id:string)=>createHmac('sha256',secret()).update('newsletter-unsubscribe:'+id).digest('base64url');
const unsubscribe=(id:string)=>'/newsletter/unsubscribe?token='+id+'.'+signature(id);
export const subscriptionInput=z.object({email:subscriberEmail,consent:z.literal(true)});
function activeDelivery(){
 const mode=emailMode();
 if(mode==='unavailable')throw new Error('Email delivery is being configured. Please try again later.');
 return mode;
}
type Subscriber={email:string;subscriber_id:string};
export async function subscribe(input:z.infer<typeof subscriptionInput>){
 const mode=activeDelivery();
 if(mode==='configured'){
  const contact=await emailContact();
  if(!contact.email||!contact.address)throw new Error('Newsletter signup is temporarily unavailable. Please try again later.');
 }
 const token=randomBytes(32).toString('base64url');
 await transact(async db=>{
  const [saved]=await query<Subscriber>(`insert into public.newsletter_subscriptions(email,subscriber_id,status,consent_at,consent_version,source,confirmation_hash,confirmation_expires)
   values($1,$2,'pending',now(),$3,'storefront',$4,now()+interval '24 hours')
   on conflict(email) do update set subscriber_id=coalesce(newsletter_subscriptions.subscriber_id,excluded.subscriber_id),status='pending',
   consent_at=now(),consent_version=excluded.consent_version,source=excluded.source,
   confirmation_hash=excluded.confirmation_hash,confirmation_expires=excluded.confirmation_expires
   where newsletter_subscriptions.status not in ('confirmed','suppressed')
    and (newsletter_subscriptions.status<>'pending' or newsletter_subscriptions.consent_at<now()-interval '15 minutes')
   returning email,subscriber_id`,[input.email,randomUUID(),consentVersion,digest(token)],db);
  if(!saved)return;
  await queueEmail(db,{
   kind:'newsletter-confirm',recipient:saved.email,subject:'Confirm your SHASPER subscription',
   content:{heading:'Confirm your SHASPER subscription',body:'Welcome to SHASPER! You’re one step away from discovering gaming accessories, gadgets and technology updates.\n\nConfirm your email address using the link below. This link expires after 24 hours. If you did not request this subscription, you can ignore this email.',
    action:{label:'Confirm my subscription',path:'/newsletter/confirm?token='+token}}
  });
 });
 return {mode};
}
export async function confirmNewsletter(value:unknown){
 const token=code.parse(value);
 return transact(async db=>{
  const [saved]=await query<Subscriber>(consumeConfirmation,[digest(token)],db);
  if(!saved)return false;
  await queueEmail(db,{kind:'newsletter-welcome',recipient:saved.email,subject:'Welcome to SHASPER',
   content:{heading:'You’re officially part of SHASPER!',body:'Your subscription is confirmed. You’ll receive new gadget drops, gaming accessories and SHASPER news when updates are available.\n\nThank you for joining us.',
    action:{label:'Explore SHASPER',path:'/shop'},unsubscribe:unsubscribe(saved.subscriber_id)}});
  return true;
 });
}
async function suppress(db:Database,subscriberId:string){
 const [row]=await query<{email:string}>(`update public.newsletter_subscriptions set status='unsubscribed',
  unsubscribed_at=coalesce(unsubscribed_at,now()),confirmation_hash=null,confirmation_expires=null
  where subscriber_id=$1 returning email`,[subscriberId],db);
 if(!row)return false;
 await query("update public.email_outbox set status='suppressed',error='Subscription withdrawn' where recipient=$1 and kind in ('campaign','newsletter-confirm','newsletter-welcome') and status in ('queued','retry')",[row.email],db);
 return true;
}
export async function unsubscribeNewsletter(value:unknown){
 if(typeof value!=='string')return false;
 const [id,proof,extra]=value.split('.');
 if(extra||!z.uuid().safeParse(id).success||!code.safeParse(proof).success||!safeEqual(proof,signature(id)))return false;
 return transact(db=>suppress(db,id));
}

export type Campaign={id:string;subject:string;body:string;status:'draft'|'queued';send_at:Date|null};
export const campaignDraft=z.object({id:z.uuid().optional(),subject:z.string().trim().min(3).max(140),body:z.string().trim().min(5).max(12000)});
const placeholderUnsubscribe='/newsletter/unsubscribe';
export const previewCampaign=(campaign:Pick<Campaign,'subject'|'body'>):EmailContent=>({
 heading:campaign.subject,body:campaign.body+'\n\nYou are receiving this email because you confirmed your SHASPER newsletter subscription.',
 action:{label:'Shop SHASPER',path:'/shop'},unsubscribe:placeholderUnsubscribe
});
export async function saveCampaign(input:z.infer<typeof campaignDraft>,actor:string){
 const id=input.id??randomUUID();
 await transact(async db=>{
  const saved=await query("insert into public.newsletter_campaigns(id,subject,body) values($1,$2,$3) on conflict(id) do update set subject=excluded.subject,body=excluded.body where newsletter_campaigns.status='draft' returning id",[id,input.subject,input.body],db);
  if(!saved.length)throw new Error('Only draft campaigns can be edited.');
  await query("insert into public.audit_logs(id,actor,action,target) values($1,$2,'newsletter-draft',$3)",[randomUUID(),actor,id],db);
 });
 return id;
}
export async function sendCampaign(id:string,actor:string,sendAt?:string){
 const mode=activeDelivery();
 const contact=await emailContact();
 if(mode==='configured'&&(!contact.email||!contact.address))throw new Error('Add your real support email and business mailing address before sending marketing.');
 return transact(async db=>{
  const [campaign]=await query<Campaign>("select * from public.newsletter_campaigns where id=$1 and status='draft' for update",[id],db);
  if(!campaign)throw new Error('This campaign is no longer a draft.');
  const members=await query<Subscriber>("select email,subscriber_id from public.newsletter_subscriptions where status='confirmed' and consent_at is not null and subscriber_id is not null",[],db);
  if(!members.length)throw new Error('There are no confirmed subscribers.');
  for(const member of members){
   await queueEmail(db,{kind:'campaign',recipient:member.email,subject:campaign.subject,campaign:id,sendAt,
    key:'campaign:'+id+':'+member.subscriber_id,content:{...previewCampaign(campaign),unsubscribe:unsubscribe(member.subscriber_id)}});
  }
  await query("update public.newsletter_campaigns set status='queued',send_at=coalesce($2,now()),approved_by=$3 where id=$1",[id,sendAt??null,actor],db);
  await query("insert into public.audit_logs(id,actor,action,target) values($1,$2,'newsletter-approved',$3)",[randomUUID(),actor,id],db);
  return {mode,count:members.length};
 });
}
export async function sendCampaignTest(id:string,actor:{email:string|null},demoRecipient:string){
 const mode=activeDelivery();
 const recipient=mode==='preview'?subscriberEmail.parse(demoRecipient):actor.email;
 if(!recipient)throw new Error('Use a verified administrator account for a test email.');
 const [campaign]=await query<Campaign>('select * from public.newsletter_campaigns where id=$1',[id]);
 if(!campaign)throw new Error('Save a draft before requesting a test.');
 const {unsubscribe:unused,...content}=previewCampaign(campaign);
 void unused;
 await transact(db=>queueEmail(db,{kind:'campaign-test',recipient,subject:'[Test] '+campaign.subject,content}));
 return {mode};
}
export async function ownerUnsubscribe(id:string,actor:string){
 return transact(async db=>{
  if(!await suppress(db,id))throw new Error('Subscriber unavailable.');
  await query("insert into public.audit_logs(id,actor,action,target) values($1,$2,'newsletter-unsubscribe',$3)",[randomUUID(),actor,id],db);
 });
}
export async function newsletterDashboard(search:string){
 const [subscribers,counts,campaigns,logs]=await Promise.all([
   query<{email:string;subscriber_id:string|null;status:string;consent_at:Date|null;consent_version:string|null;source:string|null;confirmed_at:Date|null;unsubscribed_at:Date|null;delivery:string|null}>(`select n.email,n.subscriber_id,n.status,n.consent_at,n.consent_version,n.source,n.confirmed_at,n.unsubscribed_at,
   (select m.status from public.email_outbox m where m.recipient=n.email and m.kind like 'newsletter-%' order by m.created_at desc limit 1) delivery
   from public.newsletter_subscriptions n where position($1 in lower(n.email))>0 or $1='' order by n.created_at desc limit 100`,[search.toLowerCase()]),
   query<{status:string;count:number}>('select status,count(*)::int count from public.newsletter_subscriptions group by status'),
   query<Campaign>('select id,subject,body,status,send_at from public.newsletter_campaigns order by created_at desc limit 50'),
   query<{id:string;kind:string;recipient:string;subject:string;status:string;attempts:number;error:string|null}>('select id,kind,recipient,subject,status,attempts,error from public.email_outbox order by created_at desc limit 50')
 ]);
 return {subscribers,counts,campaigns,logs,mode:emailMode()};
}
