import assert from 'node:assert/strict';
import { test } from 'node:test';
import {depositFor,quoteFor,orderBalance,transitions,type Product} from '../lib/domain.ts';
const id='17c888eb-9b6e-4791-b855-dd8571bf6509';
const item:Product={id,slug:'demo',name:'Demo',category:'gear',price:5000,promo:null,demo:true,archived:false,data:{
 brand:'Demo',summary:'',description:'',specs:'',compatibility:'',condition:'',images:['/images/keyboard.webp'],variants:['Blue'],
 availability:'available',deliveryDays:'2–4 days',deliveryFee:500,warranty:''
}};
test('fixed and percentage deposits use integer cents and enforce price limits',()=>{
 assert.equal(depositFor(4999,{mode:'percent',value:20}),1000);
 assert.equal(depositFor(5000,{mode:'fixed',value:1200}),1200);
 assert.throws(()=>depositFor(500,{mode:'fixed',value:600}));
});
test('quote derives price, deposit, fees and balance from authoritative data',()=>{
 const q=quoteFor([{id,variant:'Blue',quantity:2}],[item],[],{},10);
 assert.deepEqual([q.subtotal,q.deposit,q.deliveryFee,q.balance,q.discount],[9000,1800,500,7700,1000]);
});
test('invalid variants and unavailable products are rejected',()=>{
 assert.throws(()=>quoteFor([{id,variant:'Red',quantity:1}],[item],[],{}));
 assert.throws(()=>quoteFor([{id,variant:'Blue',quantity:1}],[{...item,data:{...item.data,availability:'sold'}}],[],{}));
});
test('payment cannot jump to fulfillment and completed balances cannot re-open',()=>{
 assert.deepEqual(transitions.awaiting_deposit,['payment_review','cancelled']);
 assert.deepEqual(transitions.completed,[]);
 assert.equal(orderBalance({status:'refunded',subtotal:5000,delivery_fee:500,deposit:1000,balance_received:0}),0);
});
