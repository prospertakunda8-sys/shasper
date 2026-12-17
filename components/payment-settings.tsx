'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Wallet,ShieldCheck} from 'lucide-react';
import type {Settings} from '@/lib/domain';
import {Area,Field,Form,api,val} from './forms';

export function PaymentSettings({configuration:s,live,local,direct,merchantReady}:{
 configuration:Settings;live:boolean;local:boolean;direct:boolean;merchantReady:boolean;
}){
 const router=useRouter();
 const [message,setMessage]=useState('');
 return <div className="admin-two payment-settings"><section className="panel"><h2><Wallet className="inline mr-2" size={19}/> {direct?'Direct EcoCash USD':'Manual EcoCash USD'}</h2>
 <div className={'notice'+(live?' green':'')}>{live?'USD reservations are open.':local?'Demo mode. No real funds should be sent.':'Live payments are disabled.'}</div>
 {direct&&<p>{merchantReady?'The hosted EcoCash merchant matches this receiving account.':'Direct payments need approved EcoCash production credentials that match the receiving number and merchant code below.'}</p>}
 <Form label="Save payment settings" onSubmit={async d=>{
  setMessage('');
  const mode=val(d,'depositMode');
  const response=await api<{changed:boolean}>('/api/admin/payment-settings',{
   name:val(d,'name'),phone:val(d,'phone'),instructions:val(d,'instructions'),merchantCode:val(d,'merchantCode'),
   deposit:{mode,value:mode==='fixed'?Math.round(Number(val(d,'depositValue'))*100):Number(val(d,'depositValue'))},
   policyApproved:d.get('policyApproved')==='on',receivingApproved:d.get('receivingApproved')==='on',
   refundsApproved:d.get('refundsApproved')==='on',live:d.get('live')==='on'
  });
  setMessage(response.changed?'Recipient updated. Review the account and refund procedures before reopening checkout.':'Payment settings saved.');
  router.refresh();
 }}>
  <div className="fields-grid">
   <Field name="name" label="Registered account name" defaultValue={s.name} hint="Enter the name EcoCash displays when you receive a transfer."/>
   <Field name="phone" label="Authorized receiving number" defaultValue={s.phone} type="tel" hint="Use your Zimbabwean mobile number, such as +263 7…"/>
   <Field name="merchantCode" label={direct?'EcoCash merchant code':'Merchant code (optional)'} defaultValue={s.merchantCode} hint="Add the public merchant identifier assigned by EcoCash."/>
   <div className="field"><span>Accepted currency</span><strong>USD</strong></div>
  </div>
  <Area name="instructions" label="Additional customer instructions" defaultValue={s.instructions}/>
  <div className="fields-grid"><label className="field">Default deposit calculation<select name="depositMode" defaultValue={s.deposit?.mode??'percent'}><option value="percent">Percentage of product price</option><option value="fixed">Fixed USD amount</option></select></label>
  <Field name="depositValue" label="Default deposit value" type="number" min="0" step=".01" defaultValue={s.deposit?.mode==='fixed'?s.deposit.value/100:s.deposit?.value??20}/></div>
  <label className="checkbox"><input type="checkbox" name="policyApproved" defaultChecked={s.policyApproved}/> I approve the published reservation, privacy and refund terms.</label>
  <label className="checkbox"><input type="checkbox" name="receivingApproved" defaultChecked={s.receivingApproved}/> I verified that this EcoCash account is authorized to receive USD business payments.</label>
  <label className="checkbox"><input type="checkbox" name="refundsApproved" defaultChecked={s.refundsApproved}/> I verified the payment and refund procedures.</label>
  <label className="checkbox"><input type="checkbox" name="live" defaultChecked={s.live}/> Open customer reservations after the hosted release switch is enabled.</label>
 </Form>{message&&<p className="feedback" role="status">{message}</p>}</section>
 <aside className="panel payment-settings-guide"><h2><ShieldCheck className="inline mr-2" size={18}/> Before opening checkout</h2><ol>
  <li>Confirm the receiving arrangement with EcoCash and save the exact registered name and number.</li>
  <li>{direct?'Complete EcoCash certification and verify the approved phone-prompt payment against your merchant account.':'Make an authorized test transfer and reconcile its amount, currency and reference against your account.'}</li>
  <li>Verify an outgoing refund, approve the published policies and confirm the checks above.</li>
  <li>When you are ready to launch, enable the hosted release switch and then open reservations here.</li>
 </ol><p>{direct?'Direct payments use EcoCash status checks. Record an outgoing refund after verifying it in EcoCash.':'Manual payments use your receiving account and owner verification.'} Customers enter their PIN only inside EcoCash.</p>
 <Link className="text-link" href="/admin/products">Manage product-specific deposits</Link><Link className="text-link" href="/refunds">Review the refund policy</Link></aside></div>;
}
