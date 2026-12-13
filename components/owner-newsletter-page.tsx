import Link from 'next/link';
import {newsletterDashboard} from '@/lib/newsletter';
import {NewsletterCampaignForm,NewsletterDispatch,WithdrawConsent} from './newsletter-admin';
export async function OwnerNewsletterPage({search,owner}:{search:string;owner:boolean}){
 const result=await newsletterDashboard(search);
 return <>
  <div className="admin-heading"><div><h1>Newsletter</h1><p>{result.mode==='preview'?'Local email preview. Messages stay in this dashboard.':result.mode==='unavailable'?'Connect the sending domain and email provider to send email.':'Send updates to confirmed, opted-in subscribers.'}</p></div><a className="button secondary" href="/api/admin/newsletter.csv">Export subscribers</a></div>
  <div className="admin-editor-grid">{['confirmed','pending','unsubscribed','suppressed','unverified'].map(status=><div className="panel" key={status}><p>{status}</p><strong>{result.counts.find(x=>x.status===status)?.count??0}</strong></div>)}</div>
  <section className="panel admin-gap"><h2>Subscribers</h2><form className="app-form" method="get" action="/admin/newsletter"><label className="field">Search subscriber email<input name="q" type="search" defaultValue={search}/></label><button className="button secondary">Search</button></form>
   <div className="table-wrap"><table><thead><tr><th>Email</th><th>Status</th><th>Consent</th><th>Email delivery</th><th>Manage</th></tr></thead><tbody>{result.subscribers.map(row=><tr key={row.email}><td>{row.email}</td><td>{row.status}</td><td>{row.consent_at?.toISOString().slice(0,10)??'—'}<small className="table-note">{row.consent_version}</small></td><td>{row.delivery??'—'}</td><td>{row.subscriber_id&&['pending','confirmed'].includes(row.status)&&<WithdrawConsent id={row.subscriber_id}/>}</td></tr>)}</tbody></table></div>{!result.subscribers.length&&<p>No matching subscribers.</p>}
  </section>
  <section className="panel admin-gap"><h2>New campaign</h2><NewsletterCampaignForm/></section>
  <section className="panel admin-gap"><h2>Campaigns</h2>{result.campaigns.map(c=><details key={c.id} className="newsletter-campaign"><summary>{c.subject} · {c.status}</summary><div className="newsletter-campaign-body"><Link className="text-link" target="_blank" href={'/api/admin/email-preview/'+c.id+'?type=campaign'}>Preview campaign</Link>
   {c.status==='draft'?<><NewsletterCampaignForm campaign={c}/>{owner?<NewsletterDispatch id={c.id} preview={result.mode==='preview'}/>:<p>The store owner can approve this draft.</p>}</>:<p>{c.send_at?'Scheduled for '+new Intl.DateTimeFormat('en-ZW',{timeZone:'Africa/Harare',dateStyle:'medium',timeStyle:'short'}).format(c.send_at)+' CAT':'Campaign recorded.'}</p>}
  </div></details>)}{!result.campaigns.length&&<p>No campaigns yet.</p>}</section>
  <section className="panel admin-gap"><h2>Email delivery log</h2><div className="table-wrap"><table><thead><tr><th>Subject</th><th>Recipient</th><th>Status</th><th>Attempts</th><th>Detail</th><th>Preview</th></tr></thead><tbody>
  {result.logs.map(row=><tr key={row.id}><td>{row.subject}</td><td>{row.recipient}</td><td>{row.status}</td><td>{row.attempts}</td><td>{row.error??'—'}</td><td><Link target="_blank" className="text-link" href={'/api/admin/email-preview/'+row.id}>Open email</Link></td></tr>)}</tbody></table></div>{!result.logs.length&&<p>No email records yet.</p>}</section>
 </>;
}
