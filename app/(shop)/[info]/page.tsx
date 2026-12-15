import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { settings } from '@/lib/store';
import { InfoText, policies } from '@/lib/policies';
type Props={params:Promise<{info:string}>};
export async function generateMetadata({params}:Props){
 const key=(await params).info, entry=policies[key];
 return entry?{title:entry.title,description:entry.intro,alternates:{canonical:'/'+key}}:{title:'Page unavailable'};
}
export default async function Page({params}:Props){
 const key=(await params).info,entry=policies[key];
 if(!entry)notFound();
 const s=await settings();
 if(key==='about')return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link> / About SHASPER</div><section className="brand-editorial"><div className="brand-editorial-copy"><div className="eyebrow">UPGRADE YOUR WORLD</div><h1>{entry.title}</h1><p>{entry.intro}</p><div className="tracking-actions"><Link className="button primary" href="/shop">Explore the store</Link><Link className="button secondary" href="/how-it-works">How reservations work</Link></div></div><div className="brand-editorial-image"><Image src="/collection-1.webp" alt="Concept campaign image of a gaming desk setup" fill sizes="(max-width: 720px) 100vw, 52vw" priority/></div></section><div className="editorial-sections">{entry.sections.map(([heading,copy])=><div className="panel" key={heading}><h2>{heading}</h2><p>{copy}</p></div>)}</div><Link className="text-link" href="/privacy">Read the privacy policy</Link></div>;
 return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link> / {entry.title}</div><div className={key==='privacy'?'policy-layout':''}>
 {key==='privacy'&&<nav className="panel policy-index" aria-label="Privacy policy sections"><strong>On this page</strong>{entry.sections.map(([title],i)=><a key={title} href={'#section-'+(i+1)}>{title}</a>)}</nav>}
 <article className="panel prose">
 {entry.draft&&!s.policyApproved&&<div className="notice">Draft policy. Owner approval is pending.</div>}
 <h1>{entry.title}</h1>
 {key==='privacy'&&<p className="policy-meta">Version 3.0 · {s.policyApproved&&s.policyApprovedOn?'Effective '+s.policyApprovedOn:'Effective when approved by the owner'}</p>}
 <p>{entry.intro}</p><InfoText entry={entry}/>
 {key==='privacy'&&<p>Legal reference: <a className="text-link" href="https://zimlii.org/akn/zw/act/2021/5/eng%402022-03-11">Zimbabwe Cyber and Data Protection Act</a> · <a className="text-link" href="https://www.potraz.gov.zw/">POTRAZ</a></p>}
 {key==='delivery'&&s.deliveryAreas&&<section><h2>Delivery areas</h2><p>{s.deliveryAreas}</p></section>}
 {key==='refunds'&&<p><a className="text-link" href="https://www.mic.gov.zw/wp-content/uploads/2024/09/Consumer-Protection-Act-1.pdf#page=46">Zimbabwe Consumer Protection Act, section 53</a></p>}
 {key==='refunds'&&s.policyApproved&&s.refundTiming&&<section><h2>Refund timing</h2><p>{s.refundTiming}</p></section>}
 {key==='warranty'&&s.policyApproved&&s.warrantyTerms&&<section><h2>Store warranty terms</h2><p>{s.warrantyTerms}</p></section>}
 {['privacy','contact','support'].includes(key)&&<section><h2>Business contact</h2>{s.businessAddress&&<p>{s.businessAddress}</p>}{s.email?<a className="text-link" href={'mailto:'+s.email}>{s.email}</a>:<p>The owner is confirming the business contact details for launch.</p>}</section>}
 {['support','contact'].includes(key)&&<div className="tracking-actions">{s.email&&<a className="button secondary" href={'mailto:'+s.email}>Email support</a>}{s.whatsapp&&<a className="button secondary" href={'https://wa.me/'+s.whatsapp.replace(/\D/g,'').replace(/^0/,'263')}>Open WhatsApp</a>}{s.support&&<p>{s.support}</p>}{!s.email&&!s.whatsapp&&!s.support&&<p>Support contact details will appear here once configured.</p>}</div>}
 {key==='how-it-works'&&<Link className="button primary" href="/shop">Shop now</Link>}
 </article></div></div>;
}
