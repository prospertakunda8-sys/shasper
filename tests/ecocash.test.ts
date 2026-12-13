import assert from 'node:assert/strict';
import {test} from 'node:test';
import {EcoCashSandbox} from '../lib/ecocash-sandbox.ts';
const creds={username:'test',password:'simulation',merchantCode:'test',merchantPin:'0000',merchantNumber:'773000000',terminalID:'TEST',location:'Harare',superMerchantName:'test',merchantName:'test'};
const request={clientCorrelator:'test_001',referenceCode:'SHP-2026-000001',endUserId:'773000000',amount:1299};
test('official sandbox transport builds USD merchant charge and never verifies a payment from its outcome',async()=>{
 const transport:typeof fetch=async(input,init)=>{
   assert.equal(input,'https://developers.ecocash.co.zw/sandbox/payment/v1/transactions/amount/');
   assert.equal(init?.method,'POST');
   const body=JSON.parse(String(init?.body));
   assert.equal(body.paymentAmount.charginginformation.amount,12.99);
   assert.equal(body.paymentAmount.charginginformation.currency,'USD');
   assert.equal(body.tranType,'MER');
   return Response.json({clientCorrelator:request.clientCorrelator,endUserId:request.endUserId,transactionOperationStatus:'Charged',responseCode:'00'});
 };
 const observed=await new EcoCashSandbox(creds,transport).initiate(request);
 assert.equal(observed.verified,false);
});
test('sandbox lookup rejects a mismatched correlator',async()=>{
 const transport:typeof fetch=async()=>Response.json({clientCorrelator:'different',transactionOperationStatus:'Charged',responseCode:'00'});
 await assert.rejects(new EcoCashSandbox(creds,transport).lookup(request),/different transaction identifier/);
});
