import assert from 'node:assert/strict';
import {test} from 'node:test';
import {customerPaymentsEnabled} from '../lib/payment-availability.ts';

test('hosted payments require both release switches and the HTTPS deployment settings',()=>{
 const store={live:true,policyApproved:true,receivingApproved:true,refundsApproved:true,phone:'+263770000000',name:'Sample merchant'};
 const approved={SHASPER_LIVE_PAYMENTS_ENABLED:'1',SECURE_COOKIES:'1',DATABASE_URL:'postgresql://localhost/test',SHASPER_ORIGIN:'https://example.invalid'};
 assert.equal(customerPaymentsEnabled(store,approved),true);
 assert.equal(customerPaymentsEnabled(store,{}),false);
 assert.equal(customerPaymentsEnabled(store,{...approved,SHASPER_LIVE_PAYMENTS_ENABLED:'0'}),false);
 assert.equal(customerPaymentsEnabled(store,{...approved,SHASPER_ORIGIN:'http://127.0.0.1:3000'}),false);
 assert.equal(customerPaymentsEnabled(store,{...approved,DATABASE_URL:''}),false);
 assert.equal(customerPaymentsEnabled({...store,live:false},approved),false);
 assert.equal(customerPaymentsEnabled({...store,policyApproved:false},approved),false);
 assert.equal(customerPaymentsEnabled({...store,receivingApproved:false},approved),false);
 assert.equal(customerPaymentsEnabled({...store,refundsApproved:false},approved),false);
 assert.equal(customerPaymentsEnabled({...store,phone:''},approved),false);
});
