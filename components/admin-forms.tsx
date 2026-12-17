'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useState} from 'react';
import {ExternalLink,LogOut,MessageCircle,Upload,Wallet} from 'lucide-react';
import {api,Area,cents,Field,Form,val} from './forms';
import {availability,harareToday,money,orderBalance,orderLabels,showDate,transitions,type Category,type Deposit,type Order,type Product,type Settings,type State} from '@/lib/domain';
import type {Supplier} from '@/lib/admin-data';
const amount=(value?:number)=>(value??0)/100;
const split=(input:string)=>input.split(/[\n,]/).map(x=>x.trim()).filter(Boolean);
const has=(d:FormData,name:string)=>d.get(name)==='on';
export function ManifestRegister(){useEffect(()=>{if('serviceWorker' in navigator)navigator.serviceWorker.register('/admin-sw.js',{scope:'/admin'}).catch(()=>undefined);},[]);return null;}
export function LocalOwnerShortcut({returnTo}:{returnTo:string}){
 const [error,setError]=useState('');
 useEffect(()=>{
  const ticket=new URLSearchParams(window.location.hash.slice(1)).get('launch');
  if(!ticket)return;
  window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
  api('/api/store/local-owner',{ticket}).then(()=>window.location.replace(returnTo),e=>setError(e instanceof Error?e.message:'Open the Admin shortcut again.'));
 },[returnTo]);
 return <>{error&&<p role="alert" className="feedback error">{error}</p>}<p>On this PC, open <strong>OPEN_SHASPER_ADMIN.bat</strong> for a one-time sign-in. You can also use the password from this copy’s <code>.env.local</code>.</p></>;
}
export function LoginForm({local=false,configured=true,admin=false,mode='login',returnTo='/admin'}:{local?:boolean;configured?:boolean;admin?:boolean;mode?:string;returnTo?:string}){
 const [passwordVisible,setPasswordVisible]=useState(false);
 const demoOwner=local&&admin;
 const labels:Record<string,string>={login:'Sign in',register:'Create account',forgot:'Send recovery email',reset:'Update password'};
 const action=mode in labels?mode:'login';
 return <>{(configured||local)?<Form label={labels[action]} success={action==='register'?'If registration is available, check your email for a confirmation link.':action==='forgot'?'If the account exists, check your email for a recovery link.':undefined} onSubmit={async d=>{await api('/api/store/'+action,{admin,local:demoOwner,email:val(d,'email'),password:val(d,'password')});if(action==='login'||action==='reset')window.location.assign(admin?returnTo:'/account');}}>
 {action!=='reset'&&!demoOwner&&<Field label="Email address" name="email" type="email" required autoComplete="email"/>}
 {action!=='forgot'&&<div className="password-field"><Field label="Password" name="password" type={passwordVisible?'text':'password'} required autoComplete={action==='login'?'current-password':'new-password'}/><button className="text-link" type="button" aria-pressed={passwordVisible} onClick={()=>setPasswordVisible(!passwordVisible)}>{passwordVisible?'Hide password':'Show password'}</button></div>}
 </Form>:<div className="notice">Account sign-in is unavailable until Supabase Authentication is configured.</div>}{!admin&&<div className="account-links"><Link className="text-link" href="/account?mode=login">Sign in</Link><Link className="text-link" href="/account?mode=register">Create account</Link><Link className="text-link" href="/account?mode=forgot">Forgot password?</Link></div>}</>;
}
export function Logout(){const router=useRouter();return <button className="text-link" type="button" onClick={async()=>{await api('/api/store/logout',{});router.push('/');router.refresh();}}><LogOut size={16}/> Sign out</button>;}
export function QuickAdmin({action,label,confirm,id,redirectTo}:{action:string;label:string;confirm?:string;id?:string;redirectTo?:string}){
 const router=useRouter();return <Form label={label} style="button secondary" success={redirectTo?undefined:'Changes saved.'} onSubmit={async()=>{await api('/api/admin/'+action,{id});if(redirectTo)router.push(redirectTo);router.refresh();}}>{confirm&&<label className="checkbox"><input type="checkbox" required/><span>{confirm}</span></label>}</Form>;
}
function Check({name,label,checked=false}:{name:string;label:string;checked?:boolean}){
 return <label className="checkbox"><input type="checkbox" name={name} defaultChecked={checked}/><span>{label}</span></label>;
}
function DepositFields({value,optional=true}:{value?:Deposit|null;optional?:boolean}){
 return <><label className="field">Deposit type<select name="depositMode" defaultValue={value?.mode??(optional?'':'percent')}>{optional&&<option value="">Use parent default</option>}<option value="percent">Percentage</option><option value="fixed">Fixed USD amount</option></select></label><Field label="Deposit value (% or USD)" name="depositValue" type="number" min="0" step="0.01" defaultValue={value?value.mode==='fixed'?value.value/100:value.value:20}/></>;
}
function depositData(d:FormData){const mode=val(d,'depositMode');return mode?{mode,value:mode==='fixed'?cents(d,'depositValue'):Number(val(d,'depositValue'))}:undefined;}
export function ProductEditor({product:p,categories}:{product?:Product;categories:Category[]}){
 const router=useRouter(), [images,setImages]=useState<string[]>(p?.data.images??[]),[uploading,setUploading]=useState(false),[error,setError]=useState('');
 async function addImages(files:FileList|null){
  if(!files?.length)return;setUploading(true);setError('');
  try{for(const file of Array.from(files)){const d=new FormData();d.set('file',file);const r=await api<{path:string}>('/api/admin/upload',d);setImages(x=>[...x,r.path]);}}
  catch(e){setError(e instanceof Error?e.message:'Upload failed.');}finally{setUploading(false);}
 }
 return <div className="admin-two"><section className="panel"><h2>Product details</h2><Form label="Save product" success="Product saved." disabled={uploading} onSubmit={async d=>{
  const name=val(d,'name'),slug=val(d,'slug')||name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const result=await api<{id:string}>('/api/admin/product',{id:p?.id??'',slug,name,category:val(d,'category'),price:cents(d,'price'),promo:val(d,'promo')?cents(d,'promo'):null,demo:has(d,'demo'),archived:has(d,'archived'),data:{
   ...Object.fromEntries(['brand','summary','description','specs','compatibility','condition','availability','deliveryDays','warranty','tag'].map(k=>[k,val(d,k)])),images,variants:split(val(d,'variants')),deposit:depositData(d),deliveryFee:cents(d,'deliveryFee'),supplierCost:cents(d,'supplierCost'),featured:has(d,'featured'),fresh:has(d,'fresh')
  }});
  if(!p)router.replace('/admin/products/'+result.id);router.refresh();
 }}>
 <div className="fields-grid"><Field label="Product name" name="name" defaultValue={p?.name} required/><Field label="URL slug (optional)" name="slug" defaultValue={p?.slug}/><Field label="Brand" name="brand" defaultValue={p?.data.brand}/>
 <label className="field">Category<select name="category" defaultValue={p?.category} required>{categories.map(c=><option value={c.slug} key={c.slug}>{c.name}</option>)}</select></label>
 <Field label="Selling price (USD)" name="price" defaultValue={amount(p?.price)} type="number" min="0" step=".01" required/><Field label="Promotional price (USD)" name="promo" defaultValue={p?.promo!=null?amount(p.promo):undefined} type="number" min="0" step=".01"/>
 <DepositFields value={p?.data.deposit}/><Field label="Delivery fee (USD)" name="deliveryFee" type="number" min="0" step=".01" defaultValue={amount(p?.data.deliveryFee)}/><Field label="Private supplier cost (USD)" name="supplierCost" type="number" min="0" step=".01" defaultValue={amount(p?.data.supplierCost)}/>
 <Field label="Estimated time" name="deliveryDays" required defaultValue={p?.data.deliveryDays??'2–4 working days'}/><label className="field">Availability<select name="availability" defaultValue={p?.data.availability??'confirm'}>{Object.entries(availability).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <Field label="Condition" name="condition" defaultValue={p?.data.condition}/><Field label="Product label" name="tag" defaultValue={p?.data.tag}/><Field label="Short description" name="summary" defaultValue={p?.data.summary}/><Field label="Variants (comma-separated)" name="variants" defaultValue={p?.data.variants?.join(', ')}/></div>
 <Area label="Description" name="description" defaultValue={p?.data.description}/><Area label="Specifications" name="specs" defaultValue={p?.data.specs}/><Area label="Compatibility" name="compatibility" defaultValue={p?.data.compatibility}/><Area label="Warranty" name="warranty" defaultValue={p?.data.warranty}/>
 <div className="fields-grid"><Check name="featured" label="Featured product" checked={p?.data.featured}/><Check name="fresh" label="New arrival" checked={p?.data.fresh}/><Check name="demo" label="Demonstration product" checked={p?.demo}/><Check name="archived" label="Archive listing" checked={p?.archived}/></div></Form></section>
 <section className="panel"><h2><Upload size={18} className="inline mr-2"/>Product photographs</h2><div className="admin-image-grid">{images.map((path,i)=><div key={path+i}><img src={path} alt={'Product image '+(i+1)}/><button type="button" className="text-link" onClick={()=>setImages(x=>x.filter((_,j)=>j!==i))}>Remove</button></div>)}</div>
 <div className="app-form"><label className="field">Upload from gallery<input name="gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={e=>addImages(e.target.files)}/></label><label className="field">Take a photo<input type="file" accept="image/*" capture="environment" disabled={uploading} onChange={e=>addImages(e.target.files)}/></label>{uploading&&<p role="status">Uploading…</p>}{error&&<p role="alert" className="feedback error">{error}</p>}</div>
 {p&&<div className="admin-gap"><QuickAdmin action="delete-product" id={p.id} label="Delete unused product" confirm="Permanently delete this unused product?" redirectTo="/admin/products"/></div>}</section></div>;
}
const orderMoves=['sourcing','sourced','out_for_delivery','delivered','completed','supplier_unavailable','cancelled','refund_requested','refund_processing'];
const templates:Record<string,string>={
 reservation:'Thank you for reserving your gear with SHASPER. We have received your reservation.',
 deposit:'We have verified the EcoCash deposit for your reservation.',
 clarification:'We need more information to verify the EcoCash payment reference. Please reply to this message.',
 sourcing:'We are sourcing your gear and will let you know when delivery can be scheduled.',
 delivery:'Your delivery has been confirmed.',
 rescheduled:'Your delivery window has changed.',
 out:'Your order is out for delivery.',
 completed:'Your SHASPER order is complete. Thank you for shopping with us.',
 refund:'The deposit refund for your reservation has been confirmed.'
};
function WhatsApp({o,items}:{o:Order;items:string[]}){
 const [template,setTemplate]=useState('reservation');
 const number=(o.customer.whatsapp||o.customer.phone).replace(/\D/g,'').replace(/^0/,'263');
 const message=['Hello '+o.customer.name+',','',templates[template],'','Order: '+o.reference,'Products: '+items.join(', '),o.delivery?'Delivery: '+showDate(o.delivery.date)+' · '+o.delivery.start+'–'+o.delivery.end+' CAT':'','Remaining balance: '+money(orderBalance(o)),'','SHASPER — Upgrade Your World.'].filter((x,i,a)=>x||a[i-1]).join('\n');
 return <div className="app-form"><label className="field">Message template<select value={template} onChange={e=>setTemplate(e.target.value)}>{Object.keys(templates).map(k=><option value={k} key={k}>{k}</option>)}</select></label><a className="button secondary" href={'https://wa.me/'+number+'?text='+encodeURIComponent(message)} target="_blank" rel="noreferrer"><MessageCircle size={17}/> Open drafted WhatsApp message <ExternalLink size={14}/></a></div>;
}
type OrderEditorProps={order:Order;items:{name:string;quantity:number;variant:string;price:number}[];claims:{id:string;reference:string;phone:string|null;receipt:string|null;status:string}[];history:{status:State;actor:string;created_at:Date}[];refunds:{reference:string|null;amount:number;status:string}[];feeProposal?:{id:string;proposed_fee:number};directPayment?:{state:string;correlator:string;reference:string|null}|null};
export function OrderEditor({order:o,items,claims,history,refunds,feeProposal,directPayment}:OrderEditorProps){
 const router=useRouter();
 async function run(action:Record<string,unknown>){await api('/api/admin/order',{id:o.id,action});router.refresh();}
 const next=transitions[o.status],claim=claims.find(x=>x.status==='pending'),balance=orderBalance(o);
 return <div className="admin-two"><div className="order-admin-stack"><section className="panel"><h2>Reservation</h2><p>{o.customer.name} · {o.customer.phone}</p><p>{o.customer.address}, {o.customer.suburb}, {o.customer.city}</p>{o.customer.email&&<p>{o.customer.email}</p>}{o.customer.instructions&&<p>{o.customer.instructions}</p>}
 <ul className="admin-list">{items.map((i,n)=><li key={n}><span>{i.quantity} × {i.name} {i.variant&&'· '+i.variant}</span><strong>{money(i.price*i.quantity)}</strong></li>)}</ul>
 <div className="summary-lines"><div><span>Deposit / verified</span><strong>{money(o.deposit)} / {money(o.received)}</strong></div><div><span>Remaining balance</span><strong>{money(balance)}</strong></div><div><span>Delivery fee</span><strong>{money(o.delivery_fee)}</strong></div><div><span>Refund</span><strong>{o.refund_status.replaceAll('_',' ')}</strong></div></div>
 {feeProposal&&<p className="notice">Awaiting the customer’s approval of a {money(feeProposal.proposed_fee)} delivery fee. The current balance has not changed.</p>}
 <WhatsApp o={o} items={items.map(i=>i.quantity+' × '+i.name)}/></section>
 {directPayment&&<section className="panel"><h2>EcoCash phone payment</h2>
 <p>{directPayment.state==='paid'?'Confirmed by EcoCash':directPayment.state==='failed'?'Declined by EcoCash':'Waiting for EcoCash confirmation'}</p>
 <p>EcoCash lookup ID {directPayment.correlator}</p>{directPayment.reference&&<p>Payment reference {directPayment.reference}</p>}
 {directPayment.state==='pending'&&<Form label="Check EcoCash status" style="button secondary" onSubmit={async()=>{
  await api('/api/admin/ecocash-check',{id:o.id});router.refresh();
 }}>{null}</Form>}
 </section>}
 {claim&&<section className="panel"><h2><Wallet size={19} className="inline mr-2"/>Review EcoCash claim</h2><p>Reference {claim.reference}{claim.phone&&' · '+claim.phone}</p>
 {claim.receipt&&<a className="text-link" target="_blank" rel="noreferrer" href={claim.receipt}>View submitted receipt <ExternalLink size={15}/></a>}
 <Form label="Save payment decision" onSubmit={async d=>run({type:'verify',decision:val(d,'decision'),amount:cents(d,'amount'),currency:val(d,'currency'),checked:has(d,'checked')})}>
 <div className="fields-grid"><label className="field">Decision<select name="decision"><option value="confirmed">Confirm verified deposit</option><option value="rejected">Reject claim</option><option value="clarification">Request clarification</option></select></label><Field label="Amount received (USD)" name="amount" type="number" min="0" step=".01"/><Field label="Currency on actual payment" name="currency" defaultValue="USD"/></div><Check label={o.demo?'I verified this demonstration claim as part of a local test.':'I checked the actual incoming EcoCash transaction in the receiving account.'} name="checked"/></Form></section>}
 {claims.length>0&&<section className="panel"><h2>{directPayment?'Payment history':'Payment claim history'}</h2><ul className="admin-list">{claims.map(c=><li key={c.id}><span>{c.reference}</span><strong>{c.status}</strong></li>)}</ul></section>}
 <section className="panel"><h2>Private notes and costs</h2><Form label="Save notes and costs" success="Notes saved." onSubmit={async d=>run({type:'note',note:val(d,'note'),supplierCost:cents(d,'supplierCost'),processingFee:cents(d,'processingFee')})}><Area name="note" label="Internal notes" defaultValue={o.note}/><div className="fields-grid"><Field name="supplierCost" label="Actual supplier cost (USD)" type="number" min="0" step=".01" defaultValue={amount(o.supplier_cost)}/><Field name="processingFee" label="Processing fees (USD)" type="number" min="0" step=".01" defaultValue={amount(o.processing_fee)}/></div></Form></section>
 </div><div className="order-admin-stack"><section className="panel"><h2>Order progress</h2><ol className="tracking-timeline">{history.map((h,i)=><li key={i}><strong>{orderLabels[h.status]}</strong><small>{new Intl.DateTimeFormat('en-ZW',{timeZone:'Africa/Harare',dateStyle:'short',timeStyle:'short'}).format(new Date(h.created_at))} · {h.actor==='customer'?'Customer':'Owner'}</small></li>)}</ol>
 {next.some(x=>orderMoves.includes(x))&&<Form label="Update order status" onSubmit={async d=>run({type:'move',to:val(d,'to')})}><label className="field">Next step<select name="to">{next.filter(x=>orderMoves.includes(x)).map(x=><option key={x} value={x}>{orderLabels[x]}</option>)}</select></label></Form>}</section>
 {(next.includes('scheduled')||o.status==='scheduled')&&<section className="panel"><h2>{o.delivery?'Reschedule delivery':'Schedule delivery'}</h2><Form label="Save delivery schedule" onSubmit={async d=>run({type:'schedule',delivery:{...Object.fromEntries(['date','start','end','address','instructions','message'].map(k=>[k,val(d,k)])),fee:cents(d,'fee')}})}>
 <div className="fields-grid"><Field name="date" label="Delivery date (Harare)" type="date" min={harareToday()} defaultValue={o.delivery?.date} required/><Field name="start" label="Window starts" type="time" defaultValue={o.delivery?.start} required/><Field name="end" label="Window ends" type="time" defaultValue={o.delivery?.end} required/><Field name="address" label="Delivery address" defaultValue={o.delivery?.address??o.customer.address} required/><Field name="fee" label="Delivery fee (USD)" defaultValue={amount(o.delivery_fee)} type="number" min="0" step=".01" required/></div><Area name="instructions" label="Private driver instructions" defaultValue={o.delivery?.instructions}/><Area name="message" label="Message for tracking page" defaultValue={o.delivery?.message}/></Form></section>}
 {o.delivery&&<section className="panel"><h2>Delivery window</h2><p>{showDate(o.delivery.date)} · {o.delivery.start}–{o.delivery.end} CAT</p></section>}
 {['scheduled','out_for_delivery','delivered'].includes(o.status)&&balance>0&&<section className="panel"><h2>Record balance payment</h2><Form label="Record payment" onSubmit={async d=>run({type:'balance',amount:cents(d,'amount'),checked:has(d,'checked')})}><Field name="amount" label="Balance received (USD)" type="number" min="0" step=".01" defaultValue={amount(balance)} required/><Check name="checked" label="I received the stated amount."/></Form></section>}
 {o.status==='refund_processing'&&<section className="panel"><h2>Confirm deposit refund</h2><p>Refund payable {money(o.received)} USD.</p><Form label="Confirm verified refund" onSubmit={async d=>run({type:'refund',ref:val(d,'ref'),checked:has(d,'checked'),amount:cents(d,'refundedAmount'),currency:val(d,'refundedCurrency')})}><Field name="ref" label="Outgoing EcoCash transaction reference" required/><Field name="refundedAmount" label="Verified refund amount (USD)" type="number" min=".01" step=".01" required/><Field name="refundedCurrency" label="Currency shown in EcoCash" defaultValue="USD" required/><Check name="checked" label="I verified the actual outgoing refund transaction."/></Form></section>}
 {refunds.length>0&&<section className="panel"><h2>Refund history</h2><ul className="admin-list">{refunds.map((r,i)=><li key={i}><span>{r.status} {r.reference??''}</span><strong>{money(r.amount)}</strong></li>)}</ul></section>}
 </div></div>;
}
export function CategoryEditor({category:c}:{category?:Category}){
 const router=useRouter();
 return <div className="admin-form-stack"><Form label="Save category" success="Category saved." onSubmit={async d=>{await api('/api/admin/category',{slug:c?.slug??val(d,'slug'),name:val(d,'name'),position:Number(val(d,'position')),image:val(d,'image'),hidden:has(d,'hidden'),deposit:depositData(d)??null});router.refresh();}}><div className="fields-grid"><Field name="name" label="Category name" defaultValue={c?.name} required/>{!c&&<Field name="slug" label="URL slug" required/>}<Field name="position" label="Sort order" type="number" min="0" defaultValue={c?.position??0}/><label className="field">Artwork<select name="image" defaultValue={c?.image??'controller'}>{['controller','keyboard','headset','earbuds','console','rgb','mouse','speaker','power','watch','charger','phone'].map(x=><option key={x}>{x}</option>)}</select></label><DepositFields value={c?.deposit}/></div><Check name="hidden" label="Hide this category and its products" checked={c?.hidden}/></Form>{c&&<QuickAdmin action="delete-category" label="Remove empty category" id={c.slug} confirm="Remove this category if it has no products?"/>}</div>;
}
export function SettingsEditor({settings:s,coupons}:{settings:Settings;coupons:{code:string;percent:number;active:boolean}[]}){
 const router=useRouter();return <div className="admin-two"><section className="panel"><h2>Business information</h2><Form label="Save store settings" success="Settings saved." onSubmit={async d=>{await api('/api/admin/settings',{...Object.fromEntries(['support','email','whatsapp','instagram','facebook','banner','businessAddress','deliveryAreas','refundTiming','warrantyTerms'].map(k=>[k,val(d,k)])),funds:cents(d,'funds')});router.refresh();}}>
 <div className="fields-grid"><Field name="support" label="Public support phone or label" defaultValue={s.support}/><Field name="email" label="Support and privacy email" type="email" defaultValue={s.email}/><Field name="whatsapp" label="Support WhatsApp" defaultValue={s.whatsapp}/><Field name="funds" label="Available business funds (USD)" type="number" min="0" step=".01" defaultValue={amount(s.funds)}/><Field name="instagram" label="Instagram URL" defaultValue={s.instagram}/><Field name="facebook" label="Facebook URL" defaultValue={s.facebook}/></div>
 <Field name="banner" label="Announcement bar" defaultValue={s.banner}/><Area name="businessAddress" label="Public business mailing address" defaultValue={s.businessAddress}/><Area name="deliveryAreas" label="Delivery areas" defaultValue={s.deliveryAreas}/><Area name="refundTiming" label="Approved refund timings" defaultValue={s.refundTiming}/><Area name="warrantyTerms" label="Approved warranty terms" defaultValue={s.warrantyTerms}/><Link className="text-link" href="/admin/payments">Go to payment settings</Link></Form></section>
 <section className="panel"><h2>Discount codes</h2><ul className="admin-list">{coupons.map(c=><li key={c.code}><span>{c.code}</span><strong>{c.percent}% · {c.active?'Active':'Disabled'}</strong></li>)}</ul><Form label="Save coupon" success="Coupon saved." onSubmit={async d=>{await api('/api/admin/coupon',{code:val(d,'code'),percent:Number(val(d,'percent')),active:has(d,'active')});router.refresh();}}><Field name="code" label="Code" required/><Field name="percent" label="Discount percent" type="number" min="1" max="90" required/><Check name="active" label="Active" checked/></Form></section></div>;
}
export function SupplierEditor({supplier:s}:{supplier?:Supplier}){
 const router=useRouter(), data=s?.data;
 return <Form label="Save supplier" success="Supplier saved." onSubmit={async d=>{await api('/api/admin/supplier',{id:s?.id??'',...Object.fromEntries(['name','phone','whatsapp','location','website','availability','estimate','notes'].map(k=>[k,val(d,k)]))});router.refresh();}}><div className="fields-grid"><Field name="name" label="Supplier name" defaultValue={s?.name} required/><Field name="phone" label="Contact number" defaultValue={data?.phone}/><Field name="whatsapp" label="WhatsApp" defaultValue={data?.whatsapp}/><Field name="location" label="Location" defaultValue={data?.location}/><Field name="website" label="Website" defaultValue={data?.website}/><Field name="availability" label="Availability" defaultValue={data?.availability}/><Field name="estimate" label="Sourcing time" defaultValue={data?.estimate}/></div><Area name="notes" label="Private notes" defaultValue={data?.notes}/></Form>;
}
type Choice={id:string;name:string};
export function SourceEditor({products,suppliers}:{products:Choice[];suppliers:Choice[]}){
 const router=useRouter();
 if(!products.length||!suppliers.length)return <p>Add at least one product and supplier.</p>;
 return <Form label="Save sourcing cost" success="Sourcing cost saved." onSubmit={async d=>{await api('/api/admin/source',{product:val(d,'product'),supplier:val(d,'supplier'),cost:cents(d,'cost')});router.refresh();}}><label className="field">Product<select name="product">{products.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label><label className="field">Supplier<select name="supplier">{suppliers.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label><Field name="cost" label="Unit sourcing cost (USD)" type="number" min="0" step=".01" required/></Form>;
}
export function ExpenseEditor(){
 const router=useRouter();
 return <Form label="Record expense" success="Expense recorded." onSubmit={async d=>{
  await api('/api/admin/expense',{description:val(d,'description'),amount:cents(d,'amount'),kind:val(d,'kind')});
  router.refresh();
 }}>
  <Field name="description" label="Expense description" required/>
  <Field name="amount" label="Amount (USD)" type="number" min=".01" step=".01" required/>
  <label className="field">Expense category<select name="kind">
   <option value="operations">Operations</option>
   <option value="delivery">Delivery</option>
  </select></label>
 </Form>;
}
export function AccountEditors({name,addresses}:{name:string;addresses:{id:string;data:{label:string;city:string;suburb:string;address:string}}[]}){
 const router=useRouter();
 return <div className="admin-two admin-gap"><section className="panel"><h2>Profile</h2><Form label="Save name" success="Profile saved." onSubmit={async d=>{await api('/api/store/profile',{name:val(d,'name')});router.refresh();}}><Field label="Full name" name="name" defaultValue={name} required/></Form></section><section className="panel"><h2>Saved addresses</h2>
 {addresses.map(a=><div className="saved-address" key={a.id}><div><strong>{a.data.label}</strong><p>{a.data.address}, {a.data.suburb}, {a.data.city}</p></div><Form label="Remove" style="button secondary" onSubmit={async()=>{await api('/api/store/address',{remove:a.id});router.refresh();}}>{null}</Form></div>)}
 <Form label="Save address" success="Address saved." onSubmit={async d=>{await api('/api/store/address',Object.fromEntries(['label','city','suburb','address'].map(k=>[k,val(d,k)])));router.refresh();}}><div className="fields-grid"><Field label="Address label" name="label" required/><Field label="City" name="city" required/><Field label="Suburb" name="suburb" required/><Field label="Street address" name="address" required/></div></Form></section></div>;
}
