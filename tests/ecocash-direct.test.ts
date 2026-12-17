import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {EcoCashOnlinePayments,ecoCashOutcome} from '../lib/ecocash-online.ts';
import {liveEcoCashConfig} from '../lib/ecocash-live-config.ts';
import {customerPaymentsEnabled} from '../lib/payment-availability.ts';
import {startDirectCheckout,checkDirectCheckout,directEcoCashStatus} from '../lib/ecocash-checkout.ts';
import {query} from '../lib/db.ts';
import {claimPayment,digest,requestRefund} from '../lib/store.ts';

const env={
 SHASPER_LIVE_PAYMENTS_ENABLED:'1',SHASPER_PAYMENT_METHOD:'ecocash_direct',SHASPER_DEMO:'0',
 SHASPER_ORIGIN:'https://shop.example',DATABASE_URL:'postgresql://placeholder.example/db',SECURE_COOKIES:'1',
 ECOCASH_LIVE_BASE_URL:'https://provider.example/payment/v1',
 ECOCASH_LIVE_USERNAME:'merchant-user',ECOCASH_LIVE_PASSWORD:'merchant-test-password',
 ECOCASH_LIVE_MERCHANT_CODE:'TEST42',ECOCASH_LIVE_MERCHANT_PIN:'9999',ECOCASH_LIVE_MERCHANT_NUMBER:'777000000',
 ECOCASH_LIVE_TERMINAL_ID:'TERM1',ECOCASH_LIVE_LOCATION:'Harare',
 ECOCASH_LIVE_SUPER_MERCHANT_NAME:'Example Bank',ECOCASH_LIVE_MERCHANT_NAME:'Sample Merchant'
};

const settings={phone:'+263777000000',name:'Sample Merchant',merchantCode:'TEST42',live:true,policyApproved:true,receivingApproved:true,refundsApproved:true};

test('direct EcoCash requires production configuration and a matching approved merchant',()=>{
 assert.equal(customerPaymentsEnabled(settings,env),true);
 for(const override of [
  {ECOCASH_LIVE_BASE_URL:'https://developers.ecocash.co.zw/sandbox/payment/v1'},
  {ECOCASH_LIVE_BASE_URL:'https://localhost/payment/v1'},
  {ECOCASH_LIVE_PASSWORD:''},{SHASPER_LIVE_PAYMENTS_ENABLED:'0'},
  {SHASPER_DEMO:'1'},{SHASPER_PAYMENT_METHOD:'unknown'},{ECOCASH_LIVE_MERCHANT_NUMBER:'777000001'}
 ]){
  assert.equal(customerPaymentsEnabled(settings,{...env,...override}),false,JSON.stringify(override));
 }
 assert.equal(customerPaymentsEnabled({...settings,merchantCode:'WRONG'},env),false);
});

test('authenticated lookup needs a matching charge, final status, and reference',async()=>{
 const config=liveEcoCashConfig(env)!;
 const charge={clientCorrelator:'1234567890987',referenceCode:'SHP_1234567890987',endUserId:'771000000',amount:1987};
 const matching={clientCorrelator:charge.clientCorrelator,referenceCode:charge.referenceCode,endUserId:'263771000000',
   transactionOperationStatus:'Charged',responseCode:'00',ecocashReference:'PAY.123456'};
 const fixtures=[
  {patch:{},state:'paid'},
  {patch:{transactionOperationStatus:'PENDING_SUBSCRIBER_VALIDATION',responseCode:'PAUSED'},state:'pending'},
  {patch:{referenceCode:'OTHER'},state:'pending'},
  {patch:{endUserId:null},state:'pending'},
  {patch:{ecocashReference:null},state:'pending'},
  {patch:{paymentAmount:{charginginformation:{amount:19.88,currency:'USD'}}},state:'pending'},
  {patch:{paymentAmount:{charginginformation:{amount:19.87,currency:'ZWG'}}},state:'pending'},
  {patch:{transactionOperationStatus:'Declined',responseCode:'51',ecocashReference:null},state:'failed'},
  {patch:{transactionOperationStatus:'Failed',responseCode:'PAUSED',ecocashReference:null},state:'pending'}
 ];
 for(const {patch,state} of fixtures){
  const provider=new EcoCashOnlinePayments(config.base,config.credentials,async(url,init)=>{
   assert.equal(url,'https://provider.example/payment/v1/771000000/transactions/amount/1234567890987');
   assert.equal(init?.redirect,'error');
   assert.equal(init?.method,'GET');
   return Response.json({...matching,...patch});
  });
  assert.equal(ecoCashOutcome(await provider.lookup(charge),charge).state,state,JSON.stringify(patch));
 }
});

test('phone prompt timeout and repeated checks preserve exactly one deposit and notification',async()=>{
 const base=resolve(tmpdir());
 const directory=await mkdtemp(join(base,'shasper-ecocash-'));
 process.env.SHASPER_DATA_DIR=directory;
 process.env.SHASPER_DEMO='1';
 process.env.SHASPER_SEED='0';
 process.env.SHASPER_SECRET='test-key-for-local-ecocash-integration-fixture';
 delete process.env.DATABASE_URL;
 const runtime=globalThis as typeof globalThis&{shasperDb?:Promise<{db:{close():Promise<void>}}>};
 async function closeDatabase(){
  if(runtime.shasperDb)await (await runtime.shasperDb).db.close();
  delete runtime.shasperDb;
 }
 try{
  await query('update public.store_settings set data=data||$1::jsonb where id',[JSON.stringify(settings)]);
  const orderId=randomUUID(),token=randomUUID(),unpaidId=randomUUID(),unpaidToken=randomUUID(),demoToken=randomUUID();
  const customer=JSON.stringify({name:'Test Customer',phone:'0771000000',email:'buyer@example.com',updates:'email',city:'Harare'});
  async function insertOrder(id:string,key:string,number:number,demo=false){
   await query("insert into public.orders(id,reference,token_hash,submission_key,customer,subtotal,delivery_fee,deposit,demo,payment_method,receiving_account) values($1,$2,$3,$4,$5,12995,350,2599,$6,'ecocash_direct',$7)",
     [id,'SHP-TEST-'+number,digest(key),randomUUID(),customer,demo,JSON.stringify(settings)]);
  }
  await insertOrder(orderId,token,1);
  await insertOrder(unpaidId,unpaidToken,2);
  await insertOrder(randomUUID(),demoToken,3,true);
  const live=liveEcoCashConfig(env)!;
  const sent:string[]=[];
  let status='PENDING_SUBSCRIBER_VALIDATION';
  const provider=new EcoCashOnlinePayments(live.base,live.credentials,async(url,init)=>{
   assert.equal((init?.headers as Record<string,string>).Authorization,'Basic '+Buffer.from('merchant-user:merchant-test-password').toString('base64'));
   if(init?.method==='POST'){
    const body=JSON.parse(String(init.body));
    assert.equal(body.endUserId,'771000000');
    assert.equal(body.paymentAmount.charginginformation.amount,25.99);
    assert.equal(body.paymentAmount.charginginformation.currency,'USD');
    assert.equal(body.merchantPin,'9999');
    assert.ok(!('pin' in body)&&!('customerPin' in body));
    sent.push(body.clientCorrelator);
    throw new Error('Simulated timeout after receiving the charge request');
   }
   const correlator=String(url).split('/').at(-1);
   return Response.json({clientCorrelator:correlator,referenceCode:'SHP_'+correlator,endUserId:'771000000',
    transactionOperationStatus:status,responseCode:status==='Charged'?'00':status==='Declined'?'51':'PAUSED',
    ecocashReference:status==='Charged'?'PAY.123456':null});
  });
  const options={env,provider};
  await assert.rejects(startDirectCheckout(unpaidToken,'0771000000',live,{env:{...env,SHASPER_LIVE_PAYMENTS_ENABLED:'0'},provider}),/unavailable/);
  await assert.rejects(startDirectCheckout(demoToken,'0771000000',live,options),/does not use/);
  const simultaneous=await Promise.all([startDirectCheckout(token,'0771000000',live,options),startDirectCheckout(token,'0771000000',live,options)]);
  assert.deepEqual(simultaneous,['pending','pending']);
  assert.equal(sent.length,1);
  await closeDatabase();
  assert.equal((await directEcoCashStatus(orderId))?.correlator,sent[0]);
  await assert.rejects(claimPayment(token,'OTHER.123','',null),/phone payment/);
  await assert.rejects(requestRefund(token),/before cancelling/);
  const allowLookup=(id:string)=>query("update public.ecocash_direct_attempts set next_lookup_at=now() where order_id=$1",[id]);
  await allowLookup(orderId);
  assert.equal(await checkDirectCheckout(token,live,options),'pending');
  assert.equal((await query('select id from public.payments')).length,0);
  status='Charged';
  await allowLookup(orderId);
  await Promise.all([checkDirectCheckout(token,live,options),checkDirectCheckout(token,live,options)]);
  assert.equal(await checkDirectCheckout(token,live,options),'paid');
  assert.equal(await startDirectCheckout(token,'0771000000',live,options),'paid');
  assert.equal(sent.length,1);
  assert.deepEqual(await query('select status,received from public.orders where id=$1',[orderId]),[{status:'deposit_confirmed',received:2599}]);
  assert.deepEqual(await query('select amount,tx_reference from public.payments where order_id=$1',[orderId]),[{amount:2599,tx_reference:'PAY.123456'}]);
  assert.deepEqual(await query('select amount,kind from public.financial_ledger where order_id=$1',[orderId]),[{amount:2599,kind:'deposit_liability'}]);
  assert.equal((await query("select id from public.notification_logs where event='Deposit verified' and order_id=$1",[orderId])).length,1);
  assert.equal((await query("select id from public.email_outbox where kind='order'")).length,1);
  status='Declined';
  await startDirectCheckout(unpaidToken,'0771000000',live,options);
  await allowLookup(unpaidId);
  assert.equal(await checkDirectCheckout(unpaidToken,live,options),'failed');
  assert.equal(await startDirectCheckout(unpaidToken,'0771000000',live,options),'pending');
  assert.equal(new Set(sent).size,3);
 }finally{
  await closeDatabase();
  if(dirname(resolve(directory))===base)await rm(directory,{recursive:true,force:true});
 }
});
