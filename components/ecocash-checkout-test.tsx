'use client';

import {useState} from 'react';
import {money} from '@/lib/domain';
import type {SandboxCheckoutStatus} from '@/lib/ecocash-checkout-sandbox';
import {api,Form} from './forms';

export function EcoCashCheckoutTest({token,amount,initial}:{token:string;amount:number;initial:SandboxCheckoutStatus|null}){
 const [attempt,setAttempt]=useState(initial);
 async function run(operation:'start'|'lookup'){
  const next=await api<SandboxCheckoutStatus>('/api/admin/ecocash-sandbox-checkout',{token,operation});
  setAttempt(next);
 }
 return <section className="notice" aria-label="EcoCash phone-prompt test">
  <h3>EcoCash phone-prompt test</h3>
  <p>Send a sandbox prompt for the {money(amount)} USD deposit to your verified test number. Enter the PIN only in the EcoCash prompt.</p>
  {attempt?<>
   <dl>
    <dt>EcoCash sandbox status</dt><dd role="status">{attempt.status??'Request recorded. Check the status with EcoCash.'}</dd>
    <dt>Test identifier</dt><dd>{attempt.correlator}</dd>
    {attempt.response_code&&<><dt>Response code</dt><dd>{attempt.response_code}</dd></>}
    {attempt.ecocash_reference&&<><dt>EcoCash sandbox reference</dt><dd>{attempt.ecocash_reference}</dd></>}
   </dl>
   <Form label="Check EcoCash status" onSubmit={()=>run('lookup')}>{null}</Form>
  </>:<Form label="Send sandbox phone prompt" onSubmit={()=>run('start')}>{null}</Form>}
 </section>;
}
