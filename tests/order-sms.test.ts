import assert from 'node:assert/strict';
import test from 'node:test';
import {sendInboxText} from '../lib/inboxiq.ts';

test('InboxIQ transport separates provider acceptance from ambiguous and rejected sends',async()=>{
 const config={base:'https://shasper.example',user:'test',password:'dummy',key:'fake-key'};
 const job={id:'test',destination:'263771234567',message:'SHASPER test'};
 const accepted=await sendInboxText(config,job,async (url,init)=>{
  assert.equal(url,'https://api.inboxiq.co.zw/api/v1/send-sms');
  assert.equal(new Headers(init?.headers).get('key'),config.key);
  assert.deepEqual(JSON.parse(init?.body as string),{destination:job.destination,messageText:job.message});
  return Response.json({smsReference:'fake-reference',deliveryStatus:'QUEUED_FOR_SENDING'});
 });
 assert.deepEqual(accepted,{status:'accepted',error:null,reference:'fake-reference'});
 assert.equal((await sendInboxText(config,job,async()=>new Response('',{status:400}))).status,'failed');
 assert.equal((await sendInboxText(config,job,async()=>new Response('',{status:503}))).status,'review');
});
