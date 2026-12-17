import Link from 'next/link';
import { notFound,redirect } from 'next/navigation';
import { LayoutDashboard,ShoppingBag,Boxes,Truck,ChartNoAxesCombined,Settings,Store,ClipboardList,Bell,CircleDollarSign,Wallet,PackageCheck,CalendarDays,Archive,ArrowUpRight,Mail,MessageSquare,PanelsTopLeft } from 'lucide-react';
import { admin,authConfigured,hasOwnerRole } from '@/lib/auth';
import { demoMode,query } from '@/lib/db';
import { categories,products,orderDetail,settings } from '@/lib/store';
import { orders,dashboard,financials,suppliers,supplierLinks } from '@/lib/admin-data';
import { harareToday,money,orderLabels,showDate,type Order } from '@/lib/domain';
import {z} from 'zod';
import { Brand } from '@/components/shop';
import { LocalOwnerShortcut,LoginForm,Logout,ProductEditor,OrderEditor,SettingsEditor,CategoryEditor,SupplierEditor,SourceEditor,ExpenseEditor,QuickAdmin } from '@/components/admin-forms';
import {CommentModeration,StorefrontEditor} from '@/components/storefront-editor';
import {homeForReservationTerms} from '@/lib/home-content';
import {commentStatus,moderationComments} from '@/lib/storefront-comments';
import {PaymentSettings} from '@/components/payment-settings';
import {OwnerNewsletterPage} from '@/components/owner-newsletter-page';
import {checkoutPaymentMethod,customerPaymentsEnabled} from '@/lib/payment-availability';
import {directEcoCashStatus} from '@/lib/ecocash-checkout';
import {liveEcoCashConfig,matchesApprovedMerchant} from '@/lib/ecocash-live-config';
const nav=[['Overview','',LayoutDashboard],['Orders','orders',ShoppingBag],['Payment settings','payments',Wallet],['Products','products',Boxes],['Storefront','storefront',PanelsTopLeft],['Comments','comments',MessageSquare],['Categories','categories',Archive],['Deliveries','deliveries',Truck],['Suppliers','suppliers',Store],['Financials','finance',ChartNoAxesCombined],['Newsletter','newsletter',Mail],['Notifications','notifications',Bell],['Settings','settings',Settings]] as const;
export default async function Page({params,searchParams}:{params:Promise<{section?:string[]}>;searchParams:Promise<{period?:string;state?:string;next?:string;q?:string}>}){
 const [section='',id]=((await params).section??[]),sp=await searchParams;
 const returnTo=typeof sp.next==='string'&&/^\/admin\/(?:orders\/[a-f0-9-]{36}|payments|newsletter|products|storefront|comments)$/.test(sp.next)?sp.next:'/admin';
 const user=await admin();
 if(!user){
  if(section!=='login'){
   const next=section==='orders'&&z.uuid().safeParse(id).success?'/admin/orders/'+id:['payments','newsletter','products','storefront','comments'].includes(section)?'/admin/'+section:null;
   redirect(next?'/admin/login?next='+encodeURIComponent(next):'/admin/login');
  }
  const local=demoMode(),configured=authConfigured();
  return <main className="admin-login"><section className="panel"><Brand/><h1>Owner sign-in</h1><p>Manage the SHASPER catalog, reservations and deliveries.</p>{local&&<LocalOwnerShortcut returnTo={returnTo}/>}<LoginForm local={local} configured={configured} admin returnTo={returnTo}/>{configured&&!local&&<p><Link className="text-link" href="/account?mode=forgot">Reset your password</Link></p>}</section></main>;
 }
 if(section==='login')redirect(returnTo);
 if(!nav.some(([,slug])=>slug===section))notFound();
 const owner=await hasOwnerRole(user.id);
 let content;
 if(section==='orders'&&id){
  if(!z.uuid().safeParse(id).success)notFound();
  const detail=await orderDetail(id);if(!detail)notFound();
  const payment=detail.order.payment_method==='ecocash_direct'?await directEcoCashStatus(id):null;
  content=<><Heading title={detail.order.reference} subtitle={orderLabels[detail.order.status]} action={<Link href="/admin/orders" className="button secondary">All orders</Link>}/><OrderEditor {...detail} directPayment={payment}/></>;
 }else if(section==='orders'){
  const list=await orders(), states=Object.entries(orderLabels);
  content=<><Heading title="Orders" subtitle="Reservations, payment claims and fulfillment." action={<a href="/api/admin/orders.csv" className="button secondary">Export orders</a>}/><div className="admin-pills"><Link href="/admin/orders" className={'button '+(!sp.state?'primary':'secondary')}>All orders</Link>{states.filter(([k])=>list.some(o=>o.status===k)).map(([k,v])=><Link key={k} className={'button '+(sp.state===k?'primary':'secondary')} href={'/admin/orders?state='+k}>{v}</Link>)}</div><OrderTable orders={list.filter(o=>!sp.state||o.status===sp.state)}/></>;
 }else if(section==='products'){
  const [list,cat]=await Promise.all([products({all:true}),categories()]);
  if(id){
   const found=id==='new'?undefined:list.find(p=>p.id===id);
   if(id!=='new'&&!found)notFound();
   content=<><Heading title={found?'Edit product':'Add product'} action={<Link href="/admin/products" className="button secondary">All products</Link>}/><ProductEditor product={found} categories={cat}/></>;
  }else content=<><Heading title="Products" subtitle="Manage listings, stock status and deposits." action={<Link className="button primary" href="/admin/products/new">Add product</Link>}/><div className="panel table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>Availability</th><th>Listing</th></tr></thead><tbody>{list.map(p=><tr key={p.id}><td><Link className="admin-product-link" href={'/admin/products/'+p.id}><img src={p.data.images[0]} alt=""/>{p.name}</Link></td><td>{money(p.promo??p.price)}</td><td>{p.data.availability}</td><td>{p.archived?'Archived':p.demo?'Demo':'Live'}</td></tr>)}</tbody></table>{!list.length&&<p>No products yet.</p>}</div><div className="admin-gap"><QuickAdmin action="archive-demo" label="Archive all demo products" confirm="Archive all demonstration listings?" /></div></>;
 }else if(section==='categories'){
  const list=await categories();
  content=<><Heading title="Categories" subtitle="Rename, reorder and control category visibility."/><div className="admin-editor-grid"><div className="panel"><h2>Add category</h2><CategoryEditor/></div>{list.map(c=><details key={c.slug} className="panel"><summary>{c.name}{c.hidden?' · Hidden':''}</summary><CategoryEditor category={c}/></details>)}</div></>;
 }else if(section==='deliveries'){
  const list=(await orders()).filter(o=>o.delivery&&['scheduled','out_for_delivery'].includes(o.status)).sort((a,b)=>a.delivery!.date.localeCompare(b.delivery!.date));
  const today=harareToday();
  const calendar=Array.from({length:21},(_,i)=>{const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});
  content=<><Heading title="Delivery calendar" subtitle="The next 21 days, in Africa/Harare time."/><div className="admin-calendar panel">{calendar.map(date=><div key={date}><strong>{showDate(date)}</strong>{list.filter(o=>o.delivery?.date===date).map(o=><Link key={o.id} href={'/admin/orders/'+o.id}>{o.delivery?.start} · {o.reference}</Link>)}</div>)}</div><div className="admin-gap"><OrderTable orders={list}/></div></>;
 }else if(section==='finance'){
  const f=await financials();
  const metrics=[['Completed sales',f.sales],['Deposits collected',f.deposits],['Deposit liabilities',f.liability],['Outstanding balances',f.outstanding],['Refunds paid',f.refunds],['Supplier costs',f.cogs],['Processing fees',f.fees],['Delivery income',f.deliveryIncome],['Delivery expenses',f.deliveryExpenses],['Operating expenses',f.operating],['Gross profit',f.gross],['Net profit',f.net],['Estimated open-order profit',f.estimate],['Available funds',f.funds],['Sourcing funding shortfall',f.sourcingShortfall]] as const;
  content=<><Heading title="Financial reports" subtitle="Real orders and recorded expenses. Demonstration orders are excluded." action={<a href="/api/admin/finance.csv" className="button secondary">Export finance</a>}/>
  {f.shortfall>0&&<p className="feedback error">Recorded funds fall {money(f.shortfall)} short of refundable deposit liabilities.</p>}
  <div className="metrics">{metrics.map(([label,value])=><Metric key={label} label={label} value={money(value)} icon={CircleDollarSign}/>)}</div>
  <div className="admin-two admin-gap"><div className="panel"><h2>Record an expense</h2><ExpenseEditor/></div><div className="panel"><h2>Recorded expenses</h2>{f.costs.length?<ul className="admin-list">{f.costs.map(e=><li key={e.id}><span>{e.description}</span><strong>{money(e.amount)}</strong></li>)}</ul>:<p>No expenses recorded.</p>}</div></div></>;
 }else if(section==='suppliers'){
  const [list,links,items]=await Promise.all([suppliers(),supplierLinks(),products({all:true})]);
  content=<><Heading title="Suppliers" subtitle="Private sourcing contacts and product cost comparisons."/><div className="admin-two"><div className="panel"><h2>Add supplier</h2><SupplierEditor/></div><div className="panel"><h2>Link a product to a supplier</h2><SourceEditor products={items.map(p=>({id:p.id,name:p.name}))} suppliers={list.map(s=>({id:s.id,name:s.name}))}/></div></div>
  <div className="panel admin-gap"><h2>Cost comparison</h2><ul className="admin-list">{links.map(l=><li key={l.product_id+l.supplier_id}><span>{l.product} · {l.supplier}</span><strong>{money(l.cost)}</strong></li>)}</ul>{!links.length&&<p>No links yet.</p>}</div><div className="admin-editor-grid admin-gap">{list.map(s=><details key={s.id} className="panel"><summary>{s.name}</summary><SupplierEditor supplier={s}/></details>)}</div></>;
 }else if(section==='storefront'){
  const configuration=owner?await settings():null;
  content=<><Heading title="Storefront" subtitle="Edit the announcement, animated banners and homepage text." action={<Link href="/" className="button secondary">View homepage</Link>}/>{configuration?<StorefrontEditor initial={homeForReservationTerms(configuration.home)} announcement={configuration.banner??''}/>:<p className="notice">The store owner publishes homepage changes.</p>}</>;
 }else if(section==='comments'){
  const chosen=commentStatus.safeParse(sp.state),status=chosen.success?chosen.data:'pending';
  content=<><Heading title="Comments" subtitle="Approve, hide or reply to homepage and product comments."/><div className="admin-pills">{commentStatus.options.map(value=><Link key={value} aria-current={value===status?'page':undefined} className={'button '+(value===status?'primary':'secondary')} href={'/admin/comments?state='+value}>{value[0].toUpperCase()+value.slice(1)}</Link>)}</div><CommentModeration comments={await moderationComments(status)}/></>;
 }else if(section==='payments'){
  if(owner){
   const configuration=await settings();
   const direct=checkoutPaymentMethod()==='ecocash_direct';
   const liveConfig=liveEcoCashConfig();
   const merchantReady=Boolean(liveConfig&&matchesApprovedMerchant(configuration,liveConfig));
   content=<><Heading title="Payment settings" subtitle="Manage the authorized EcoCash receiving account and deposits toward product prices."/><PaymentSettings configuration={configuration} live={customerPaymentsEnabled(configuration)} local={demoMode()} direct={direct} merchantReady={merchantReady}/></>;
  }else content=<><Heading title="Payment settings"/><p className="notice">The store owner manages the receiving account and payment release settings.</p></>;
 }else if(section==='newsletter'){
  content=<OwnerNewsletterPage search={typeof sp.q==='string'?sp.q.slice(0,254):''} owner={owner}/>;
 }else if(section==='settings'){
  const config=await settings(),coupons=await query<{code:string;percent:number;active:boolean}>('select * from public.coupons order by code');
  content=<><Heading title="Store settings" subtitle="Business contact information, commercial policies and discounts."/><SettingsEditor settings={config} coupons={coupons}/></>;
 }else if(section==='notifications'){
  const [list,texts]=await Promise.all([
   query<{id:string;event:string;status:string;attempts:number;error:string|null}>('select id,event,status,attempts,error from public.notification_logs order by created_at desc limit 100'),
   query<{id:string;order_id:string;event:string;status:string;provider_reference:string|null;error:string|null;message:string;last_digits:string}>("select id,order_id,event,status,provider_reference,error,case when status='preview' then message else '' end message,right(destination,4) last_digits from public.order_sms order by created_at desc limit 100")
  ]);
  content=<><Heading title="Notifications" subtitle="Owner notifications and customer text updates."/><div className="panel table-wrap"><h2>Owner Telegram notifications</h2><table><thead><tr><th>Event</th><th>Status</th><th>Attempts</th><th>Last error</th></tr></thead><tbody>{list.map(x=><tr key={x.id}><td>{x.event}</td><td>{x.status}</td><td>{x.attempts}</td><td>{x.error??'—'}</td></tr>)}</tbody></table>{!list.length&&<p>No notifications queued.</p>}</div><div className="panel table-wrap admin-gap"><h2>Customer texts</h2><p>Check the InboxIQ dashboard for confirmed delivery using the provider reference.</p><table><thead><tr><th>Order event</th><th>Number ends in</th><th>Status</th><th>Provider details</th></tr></thead><tbody>{texts.map(x=><tr key={x.id}><td><Link className="text-link" href={'/admin/orders/'+x.order_id}>{x.event}</Link></td><td>{x.last_digits}</td><td>{x.status}</td><td>{x.message?<details><summary>Preview text</summary><p className="comment-text">{x.message}</p></details>:x.error??x.provider_reference??'—'}</td></tr>)}</tbody></table>{!texts.length&&<p>No customer texts queued.</p>}</div></>;
 }else{
  const period=sp.period??'weekly',d=await dashboard(period);
  const list=d.all;
  const metrics=[['Reservations',list.length,ClipboardList],['Awaiting payment',list.filter(o=>['awaiting_deposit','payment_review','payment_rejected'].includes(o.status)).length,Wallet],['Deposits received',money(d.deposits),CircleDollarSign],['Awaiting sourcing',list.filter(o=>['deposit_confirmed','sourcing'].includes(o.status)).length,Boxes],['Scheduled deliveries',list.filter(o=>o.status==='scheduled').length,Truck],['Completed orders',list.filter(o=>o.status==='completed').length,PackageCheck],['Outstanding balances',money(d.outstanding),Wallet],['Refund liabilities',money(d.liability),CircleDollarSign],['Recorded sales',money(d.sales),ShoppingBag],['Actual expenses',money(d.operating+d.deliveryExpenses+d.cogs+d.fees),ChartNoAxesCombined],['Estimated profit',money(d.estimate),ChartNoAxesCombined],['Realized profit',money(d.net),ChartNoAxesCombined]] as const;
  const max=Math.max(1,...d.chart.map(x=>x.count));
  content=<><Heading title="Dashboard" subtitle={demoMode()?'Local demonstration · Track reservations and manage SHASPER.':'Track reservations and manage SHASPER.'} action={<Link href="/admin/products/new" className="button primary">Add product</Link>}/><div className="admin-pills"><Link className="button secondary" href="/admin/products">Edit products</Link>{owner&&<Link className="button secondary" href="/admin/storefront">Edit homepage</Link>}<Link className="button secondary" href="/admin/comments">Review comments</Link>{owner&&<Link className="button secondary" href="/admin/payments">Configure EcoCash</Link>}</div><div className="metrics">{metrics.map(([label,value,icon])=><Metric key={label} label={label} value={value} icon={icon}/>)}</div>
  <div className="admin-two admin-gap overview-panels"><section className="panel"><div className="section-head"><h2>Live reservations</h2><div className="periods">{['daily','weekly','monthly'].map(p=><Link key={p} href={'/admin?period='+p} aria-current={period===p?'page':undefined}>{p}</Link>)}</div></div><div className="bar-chart" aria-label="Reservations by date">{d.chart.map(x=><div key={x.date} title={x.date+' · '+x.count+' reservations · '+money(x.sales)+' sales'}><span style={{height:Math.max(1,x.count/max*100)+'%'}}/></div>)}</div><div className="chart-labels"><span>{d.chart[0]?.date}</span><span>{d.chart.at(-1)?.date}</span></div></section><section className="panel"><h2>Delivery activity</h2><ul className="admin-list">{list.filter(o=>o.delivery&&['scheduled','out_for_delivery'].includes(o.status)).slice(0,5).map(o=><li key={o.id}><Link href={'/admin/orders/'+o.id}>{o.reference}</Link><span>{o.delivery?.date}</span></li>)}</ul><Link className="text-link" href="/admin/deliveries"><CalendarDays size={16}/> View delivery calendar</Link></section></div>
  <div className="admin-gap"><div className="section-head"><h2>Recent orders</h2><Link className="text-link" href="/admin/orders">All orders <ArrowUpRight size={14}/></Link></div><OrderTable orders={list.slice(0,6)}/></div></>;
 }
 return <div className="admin-shell"><aside className="admin-sidebar"><Brand/><span className="admin-label">OWNER WORKSPACE</span><nav aria-label="Administration">{nav.filter(([,slug])=>owner||slug!=='storefront'&&slug!=='payments').map(([title,slug,Icon])=><Link aria-current={slug===section?'page':undefined} href={'/admin'+(slug?'/'+slug:'')} key={slug}><Icon size={18}/><span>{title}</span></Link>)}</nav><div className="admin-logout"><Link href="/" className="text-link"><Store size={17}/> View storefront</Link><Logout/></div></aside><main className="admin-main">{content}</main></div>;
}
function Heading({title,subtitle,action}:{title:string;subtitle?:string;action?:React.ReactNode}){return <div className="admin-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>;}
function Metric({label,value,icon:Icon}:{label:string;value:string|number;icon:typeof Wallet}){return <article className="metric"><span className="metric-icon"><Icon size={17}/></span><div><small>{label}</small><strong>{value}</strong></div></article>;}
function OrderTable({orders}:{orders:Order[]}){
 return <div className="panel table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Deposit</th><th>Delivery</th></tr></thead><tbody>
 {orders.map(o=><tr key={o.id}><td><Link className="text-link" href={'/admin/orders/'+o.id}>{o.reference}</Link>{o.demo&&<small className="table-note">Demo</small>}</td><td>{o.customer.name}<small className="table-note">{o.customer.city}</small></td><td><span className={'status-pill '+o.status}>{orderLabels[o.status]}</span></td><td>{money(o.subtotal+o.delivery_fee)}</td><td>{money(o.deposit)}</td><td>{o.delivery?.date??'—'}</td></tr>)}
 </tbody></table>{!orders.length&&<p className="table-empty">No orders in this view.</p>}</div>;
}
