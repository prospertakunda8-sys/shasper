import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Wallet,PackageCheck} from 'lucide-react';
import {orderDetail,settings} from '@/lib/store';
import {customerPaymentsEnabled} from '@/lib/payment-availability';
import {secureToken} from '@/lib/validation';
import {money,orderLabels,orderBalance} from '@/lib/domain';
import {TrackCopy} from '@/components/shop';
import {ClaimForm} from '@/components/order-actions';
import {CheckoutProgress,CopyDetail,PaymentNotice} from '@/components/payment-ui';
import {identity} from '@/lib/auth';
import {sandboxCheckoutConfig,sandboxCheckoutStatus} from '@/lib/ecocash-checkout-sandbox';
import {EcoCashCheckoutTest} from '@/components/ecocash-checkout-test';
import {EcoCashPhonePayment} from '@/components/ecocash-phone-payment';
import {directEcoCashStatus} from '@/lib/ecocash-checkout';

export const metadata={title:'Pay your EcoCash deposit',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 if(!secureToken.safeParse(token).success)notFound();
 const [detail,config]=await Promise.all([orderDetail(token,true),settings()]);
 if(!detail)notFound();
 const {order,items}=detail;
 const open=['awaiting_deposit','payment_rejected'].includes(order.status);
 const pending=order.status==='payment_review';
 const verified=order.received>0&&order.refunded===0;
 const direct=order.payment_method==='ecocash_direct';
 const paymentAvailable=!order.demo&&customerPaymentsEnabled(config,process.env,direct?'ecocash_direct':'manual');
 const recipient=order.receiving_account??config;
 const total=order.subtotal+order.delivery_fee;
 const canTest=order.demo&&order.deposit>0&&sandboxCheckoutConfig()&&(await identity())?.id==='local-demo-owner';
 const sandboxAttempt=canTest?await sandboxCheckoutStatus(order.id):null;
 const directStatus=direct&&(open||pending)?await directEcoCashStatus(order.id):null;
 return <div className="shell interior payment-page">
  <CheckoutProgress stage={open?2:3}/>
  <div className="interior-heading">
   <div className="eyebrow"><PackageCheck size={17}/> {order.reference}</div>
   <h1>{open?'Pay your EcoCash deposit':pending?(direct?'Checking your EcoCash payment':'Payment details received'):verified?'Deposit verified':'Your reservation is saved'}</h1>
   {open&&<p>Your EcoCash deposit goes toward the product price. After we verify it, we source the product and confirm delivery. You pay the rest of the product price and the quoted delivery fee when your order arrives.</p>}
  </div>
  <div className="tracking-grid payment-grid">
   <section className="panel payment-main">
    <h2>{open?<><Wallet size={21} className="inline mr-2"/>{direct?'Pay with EcoCash':'Manual EcoCash payment'}</>:orderLabels[order.status]}</h2>
    {order.demo&&<PaymentNotice><strong>Demonstration order</strong><p>Send no money. Use a sample transaction reference to try the approval process.</p></PaymentNotice>}
    {!direct&&open&&(paymentAvailable||order.demo)&&<ol className="payment-instructions">
     <li>Open EcoCash and choose the USD wallet.</li>
     <li>{order.demo?'In live checkout, check the registered account name and send the exact deposit shown to the receiving number.':'Send the exact deposit below to the receiving number. Check the registered account name before you confirm in EcoCash.'}</li>
     <li>{order.demo?'Try the form with a sample transaction reference. In live checkout, use the reference from your EcoCash confirmation message.':'Copy the transaction reference from your EcoCash confirmation message and submit it below.'}</li>
    </ol>}
    {!direct&&open&&!order.demo&&!paymentAvailable&&<PaymentNotice>New deposits are paused. If you already paid, you can still send us your transaction reference for review.</PaymentNotice>}
    {!direct&&open&&<>
     <div className="payment-details">
       <CopyDetail label="Payment amount" value={money(order.deposit)+' USD'} copyValue={(order.deposit/100).toFixed(2)}/>
       {paymentAvailable&&<><CopyDetail label="Receiving number" value={recipient.phone??''}/><div className="copy-detail"><div><span>Registered account name</span><strong>{recipient.name}</strong></div></div></>}
       <CopyDetail label="Order reference" value={order.reference}/>
     </div>
     {paymentAvailable&&recipient.instructions&&<p>{recipient.instructions}</p>}
     <p>SHASPER checks the actual EcoCash transfer before confirming your deposit. Keep your EcoCash PIN inside EcoCash.</p>
     {order.payment_status==='clarification'&&<p className="notice">The owner asked for clarification. You can resubmit the same reference with more details.</p>}
     <ClaimForm token={token}/>
    </>}
    {!direct&&pending&&<PaymentNotice><strong>Awaiting verification</strong><p>SHASPER has your EcoCash reference and will check the incoming USD transfer. Check your tracking page for <strong>Deposit confirmed</strong>. If you already paid, keep your EcoCash receipt and avoid sending the deposit again.</p></PaymentNotice>}
    {direct&&(open||pending)&&<EcoCashPhonePayment token={token} amount={order.deposit} phone={order.customer.phone}
      initial={directStatus?.state??'ready'} canStart={open&&paymentAvailable}/>}
    {verified&&<PaymentNotice confirmed><strong>Verified deposit · {money(order.received)}</strong><p>See the latest sourcing and delivery status on your order page.</p></PaymentNotice>}
    {canTest&&(open||sandboxAttempt)&&<EcoCashCheckoutTest token={token} amount={order.deposit} initial={sandboxAttempt}/>}
   </section>
   <aside className="panel summary"><h2>Order breakdown</h2>
    <ul className="quote-items">{items.map((item,i)=><li key={i}>{item.quantity} × {item.name}<small>{item.delivery_days}</small></li>)}</ul>
    <div className="summary-lines"><div><span>Product price</span><strong>{money(order.subtotal)}</strong></div><div><span>Delivery fee</span><strong>{money(order.delivery_fee)}</strong></div><div><span>Total order cost</span><strong>{money(total)}</strong></div><div className="summary-total"><span>Deposit toward product price</span><strong>{money(order.deposit)}</strong></div><div><span>Balance on delivery</span><strong>{money(orderBalance(order))}</strong></div></div>
    <Link href={'/track/'+token} className="button primary">View order tracking</Link>
    <div className="tracking-actions"><TrackCopy path={'/track/'+token}/><Link className="text-link" href="/refunds">Refund policy</Link></div>
   </aside>
  </div>
 </div>;
}
