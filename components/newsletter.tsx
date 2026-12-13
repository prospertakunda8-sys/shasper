'use client';
import {useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {Mail} from 'lucide-react';
import {api,Form,Field,val} from './forms';
export function NewsletterSignup({title='Stay ahead of the game.',copy='Get new gadget drops, gaming accessories, and exclusive offers in your inbox.'}:{title?:string;copy?:string}){
 const [message,setMessage]=useState('');
 return <section className="newsletter-feature shell section" aria-labelledby="newsletter-title">
  <div className="newsletter-visual"><Image src="/collection-2.webp" alt="Concept studio image of wireless audio accessories" fill sizes="(max-width: 620px) 100vw, 44vw"/></div>
  <div className="newsletter-content"><div className="eyebrow"><Mail size={16}/> THE SHASPER NEWSLETTER</div><h2 id="newsletter-title">{title}</h2><p>{copy}</p>
   <Form label="Subscribe" onSubmit={async d=>{
    setMessage('');
    const {mode}=await api<{mode:string}>('/api/newsletter/subscribe',{email:val(d,'email'),consent:d.get('newsletter-consent')==='on'});
    setMessage(mode==='preview'?'Your confirmation is available in the local admin email preview.':'If this address needs confirmation, watch for an email with your sign-up link.');
   }}>
    <Field label="Your email address" name="email" type="email" placeholder="you@example.com" required autoComplete="email"/>
    <label className="checkbox"><input name="newsletter-consent" type="checkbox" required/><span>I agree to receive SHASPER marketing emails. I can unsubscribe at any time. <Link className="text-link" href="/privacy">Privacy policy</Link></span></label>
   </Form>
   {message&&<p className="feedback" role="status">{message}</p>}
  </div>
 </section>;
}
export function NewsletterDecision({action,token}:{action:'confirm'|'unsubscribe';token:string}){
 const [done,setDone]=useState(false);
 const confirm=action==='confirm';
 if(done)return <div className="panel narrow"><h1>{confirm?'You’re part of SHASPER.':'You’re unsubscribed.'}</h1><p>{confirm?'Your newsletter subscription is active.':'Your marketing email preference has been updated.'}</p><Link className="button primary" href="/shop">Browse SHASPER</Link></div>;
 return <div className="panel narrow"><h1>{confirm?'Confirm your subscription':'Unsubscribe from SHASPER'}</h1><p>{confirm?'Confirm that you’d like gadget news and offers from SHASPER.':'Stop receiving SHASPER marketing emails for this subscription.'}</p>
 {token?<Form label={confirm?'Confirm my subscription':'Unsubscribe'} onSubmit={async()=>{await api('/api/newsletter/'+action,{token});setDone(true);}}>{null}</Form>:<p>Open the link from your SHASPER email, or <Link className="text-link" href="/#newsletter-title">visit the newsletter</Link>.</p>}</div>;
}
