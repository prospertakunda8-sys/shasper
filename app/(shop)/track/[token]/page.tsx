import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Truck,PackageCheck,Headphones } from 'lucide-react';
import { orderDetail } from '@/lib/store';
import { secureToken } from '@/lib/validation';
import { money,orderLabels,orderBalance,showDate,transitions } from '@/lib/domain';
import { TrackCopy } from '@/components/shop';
import { DeliveryFeeDecision,RefundRequest,StopOrderTexts } from '@/components/order-actions';
import { TrackingTimeline } from '@/components/payment-ui';
export const metadata={title:'Your order tracking',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{token:string}>}){
 const {token}=await params;if(!secureToken.safeParse(token).success)notFound();
 const detail=await orderDetail(token,true);if(!detail)notFound();
 const {order,items,history,feeProposal}=detail;
 const upcoming=order.delivery&&!['cancelled','refund_requested','refund_processing','refunded','supplier_unavailable'].includes(order.status)?order.delivery:null;
 const current=orderLabels[order.status];
 return <div className="shell interior"><div className="interior-heading"><div className="eyebrow"><PackageCheck size={17}/> {order.reference}</div><h1>Track your order</h1><p>Updated as your reservation moves through SHASPER.</p></div>
 <div className="tracking-grid"><section className="panel tracking-banner"><div className="eyebrow"><Truck size={18}/> ORDER STATUS</div><h2>{current}</h2>
 <p>{upcoming?<>{showDate(upcoming.date)} · {upcoming.start}–{upcoming.end} CAT</>:<>Estimated delivery · {[...new Set(items.map(i=>i.delivery_days))].join(' / ')}</>}</p>
 {upcoming?.message&&<p>{upcoming.message}</p>}
 <TrackingTimeline entries={history.map(v=>({label:orderLabels[v.status],time:new Intl.DateTimeFormat('en-ZW',{timeZone:'Africa/Harare',dateStyle:'medium',timeStyle:'short'}).format(v.created_at)}))}/>
 <div className="tracking-actions"><TrackCopy path={'/track/'+token}/><Link className="button secondary" href="/support"><Headphones size={17}/> Support</Link></div></section>
 <section className="panel summary"><h2>Order summary</h2><ul className="quote-items">{items.map((i,index)=><li key={index}>{i.quantity} × {i.name}<small>{i.variant}</small></li>)}</ul>
 <div className="summary-lines"><div><span>Deposit toward product price</span><strong>{money(order.deposit)}</strong></div><div><span>Deposit status</span><strong>{order.payment_status.replaceAll('_',' ')}</strong></div><div><span>Remaining balance</span><strong>{money(orderBalance(order))}</strong></div>{order.refunded>0&&<div><span>Refunded</span><strong>{money(order.refunded)}</strong></div>}</div>
 {feeProposal&&<section className="notice"><h3>Review the delivery fee change</h3><p>SHASPER proposed changing the fee from {money(order.delivery_fee)} to {money(feeProposal.proposed_fee)}. Your current balance stays the same until you approve.</p><DeliveryFeeDecision token={token} proposal={feeProposal.id}/></section>}
 {order.customer.updates==='sms'&&(order.sms_opt_out_at?<p>Text updates are off for this order. You can still track it here.</p>:<StopOrderTexts token={token}/>)}
 {['awaiting_deposit','payment_rejected','payment_review'].includes(order.status)&&<Link className="button primary" href={'/pay/'+token}>View payment instructions</Link>}
 {!order.balance_received&&(transitions[order.status].includes('refund_requested')||transitions[order.status].includes('cancelled'))&&<div className="tracking-actions"><RefundRequest token={token} refund={order.received>0}/></div>}</section></div></div>;
}
