import {z} from 'zod';
import {admin} from '@/lib/auth';
import {query} from '@/lib/db';
import {emailContact} from '@/lib/email';
import {renderEmail,type EmailContent} from '@/lib/email-template';
import {previewCampaign,type Campaign} from '@/lib/newsletter';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 if(!await admin())return new Response(null,{status:404});
 const identifier=z.uuid().safeParse((await params).id);
 if(!identifier.success)return new Response(null,{status:404});
 const id=identifier.data;
 const draft=new URL(req.url).searchParams.get('type')==='campaign';
 let content:EmailContent|undefined;
 if(draft){
  const [campaign]=await query<Campaign>('select subject,body from public.newsletter_campaigns where id=$1',[id]);
  if(campaign)content=previewCampaign(campaign);
 }else{
  const [row]=await query<{content:EmailContent}>('select content from public.email_outbox where id=$1',[id]);
  content=row?.content;
 }
 if(!content)return new Response(null,{status:404});
 const base=new URL(req.url).origin;
 return new Response(renderEmail(content,base,await emailContact()).html,{headers:{
  'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','referrer-policy':'no-referrer',
  'x-robots-tag':'noindex, nofollow'
 }});
}
