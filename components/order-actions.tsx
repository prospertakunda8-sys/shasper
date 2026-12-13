'use client';
import {useRouter} from 'next/navigation';
import {api,Form,Field} from './forms';
export function ClaimForm({token}:{token:string}){
 const router=useRouter();
 return <Form label="Submit payment reference" onSubmit={async d=>{d.set('token',token);await api('/api/store/claim',d);router.refresh();}}>
 <Field label="EcoCash transaction reference" name="reference" required placeholder="Enter the reference from EcoCash" hint="Find the transaction reference in the EcoCash confirmation SMS or transaction history."/>
 <Field label="Sender’s phone number (optional)" name="phone" type="tel" hint="Enter the number used to make the transfer if it differs from your order contact."/>
 <div className="field"><label>Receipt screenshot (optional)<input type="file" name="receipt" accept="image/jpeg,image/png,image/webp"/></label><small className="field-hint">Upload a JPEG, PNG or WebP under 5 MB. A receipt helps us locate the transfer.</small></div>
 </Form>;
}
export function DeliveryFeeDecision({token,proposal}:{token:string;proposal:string}){
 const router=useRouter();
 return <div className="tracking-actions">
  <Form label="Approve new delivery fee" onSubmit={async()=>{await api('/api/store/delivery-fee',{token,proposal,accept:true});router.refresh();}}>{null}</Form>
  <Form label="Decline change" style="button secondary" onSubmit={async()=>{await api('/api/store/delivery-fee',{token,proposal,accept:false});router.refresh();}}>{null}</Form>
 </div>;
}
export function RefundRequest({token,refund}:{token:string;refund:boolean}){
 const router=useRouter();
 return <Form style="button secondary" label={refund?'Request deposit refund':'Cancel reservation'} onSubmit={async()=>{await api('/api/store/refund',{token});router.refresh();}}><label className="checkbox"><input type="checkbox" required/><span>{refund?'I confirm that I want to request a cancellation and refund.':'I confirm that I want to cancel this reservation.'}</span></label></Form>;
}
export function StopOrderTexts({token}:{token:string}){
 const router=useRouter();
 return <Form label="Stop text updates for this order" style="button secondary" onSubmit={async()=>{
  await api('/api/store/stop-order-texts',{token});router.refresh();
 }}>{null}</Form>;
}
