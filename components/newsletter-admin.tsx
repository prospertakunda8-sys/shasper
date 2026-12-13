'use client';
import {useRouter} from 'next/navigation';
import {Area,Field,Form,api,val} from './forms';
import type {Campaign} from '@/lib/newsletter';
function scheduledDate(value:string){
 if(!value)return undefined;
 const utc=new Date(value+':00+02:00');
 if(!Number.isFinite(utc.getTime()))throw new Error('Enter a valid schedule using Harare time.');
 return utc.toISOString();
}
export function NewsletterCampaignForm({campaign}:{campaign?:Campaign}){
 const router=useRouter();
 return <Form label={campaign?'Save draft':'Create draft'} success="Draft saved." onSubmit={async d=>{
  await api('/api/admin/newsletter-draft',{id:campaign?.id,subject:val(d,'subject'),body:val(d,'body')});router.refresh();
 }}>
 <Field name="subject" label="Email subject" defaultValue={campaign?.subject} required/>
 <Area name="body" label="Campaign message" defaultValue={campaign?.body}/>
 </Form>;
}
export function NewsletterDispatch({id,preview}:{id:string;preview:boolean}){
 const router=useRouter();
 return <div className="newsletter-dispatch">
 <Form label="Request test email" success={preview?'Test saved to the local email preview.':'Test queued for your verified owner email.'} onSubmit={async d=>{
  await api('/api/admin/newsletter-test',{id,recipient:val(d,'recipient')});router.refresh();
 }}>
 {preview?<Field name="recipient" label="Test email address" type="email" required/>:<p>Uses your signed-in owner email.</p>}
 </Form>
 <Form label="Approve campaign" success={preview?'Campaign saved in the local email preview.':'Campaign queued for confirmed, opted-in subscribers.'} onSubmit={async d=>{
  await api('/api/admin/newsletter-send',{id,approved:d.get('approve')==='on',sendAt:scheduledDate(val(d,'sendAt'))});router.refresh();
 }}>
 <Field name="sendAt" label="Optional schedule (Harare time)" type="datetime-local"/>
 <label className="checkbox"><input type="checkbox" name="approve" required/> I approve this message for confirmed subscribers.</label>
 </Form></div>;
}
export function WithdrawConsent({id}:{id:string}){
 const router=useRouter();
 return <Form label="Unsubscribe contact" style="button secondary" onSubmit={async()=>{
  await api('/api/admin/newsletter-withdraw',{id});router.refresh();
 }}><label className="checkbox"><input type="checkbox" required/> Confirm withdrawal</label></Form>;
}
