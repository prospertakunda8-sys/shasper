'use client';

import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Smartphone} from 'lucide-react';
import {money} from '@/lib/domain';
import type {DirectEcoCashStatus} from '@/lib/ecocash-checkout';
import {api,Field,Form,val} from './forms';
import {PaymentNotice} from './payment-ui';

const endpoint='/api/store/ecocash-deposit';

export function EcoCashPhonePayment({token,amount,phone,initial,canStart}:{
 token:string;amount:number;phone:string;initial:DirectEcoCashStatus;canStart:boolean;
}){
 const router=useRouter();
 const [status,setStatus]=useState(initial);
 useEffect(()=>{
  if(status!=='pending')return;
  let active=true;
  let attempts=0;
  let timer:ReturnType<typeof setTimeout>;
  async function check(){
   try{
    const result=await api<{status:DirectEcoCashStatus}>(endpoint,{token,operation:'lookup'});
    if(!active)return;
    setStatus(current=>current==='pending'?result.status:current);
    if(result.status==='paid'||result.status==='failed')router.refresh();
    if(result.status!=='pending')return;
   }catch{
    // Keep the order pending if the connection drops. The same attempt can be checked again.
   }
   if(active&&++attempts<10)timer=setTimeout(check,8000);
  }
  timer=setTimeout(check,8000);
  return ()=>{active=false;clearTimeout(timer);};
 },[status,token,router]);

 async function update(operation:'start'|'lookup',number?:string){
  const result=await api<{status:DirectEcoCashStatus}>(endpoint,{token,operation, ...(number?{phone:number}:{})});
  setStatus(current=>current==='paid'?'paid':result.status);
  if(result.status==='paid'||result.status==='failed')router.refresh();
 }

 if(status==='paid')return <PaymentNotice confirmed><strong>EcoCash confirmed your deposit.</strong><p>View your tracking page for sourcing and delivery updates.</p></PaymentNotice>;
 if(status==='pending')return <>
  <PaymentNotice><strong role="status">Waiting for EcoCash confirmation</strong><p>Check the phone for an EcoCash prompt. Confirm the amount there and enter your PIN on your phone. If you already approved it, check the status below before paying again.</p></PaymentNotice>
  <Form label="Check payment status" style="button secondary" onSubmit={()=>update('lookup')}>{null}</Form>
 </>;
 return <>
  {status==='failed'&&<PaymentNotice><strong>EcoCash declined this payment.</strong><p>You can request a new prompt once you are ready.</p></PaymentNotice>}
  {canStart?<Form label={'Send EcoCash prompt for '+money(amount)} onSubmit={data=>update('start',val(data,'ecocash-phone'))}>
   <p><Smartphone className="inline mr-2" size={18}/> Take the payment phone with you. EcoCash will ask you to check the amount and enter your PIN on that phone.</p>
   <Field name="ecocash-phone" label="EcoCash mobile number" defaultValue={phone} type="tel" autoComplete="tel" required hint="Use the Zimbabwean number registered to your EcoCash USD wallet."/>
  </Form>:<PaymentNotice>New EcoCash prompts are paused. Contact SHASPER for help with this reservation.</PaymentNotice>}
 </>;
}
