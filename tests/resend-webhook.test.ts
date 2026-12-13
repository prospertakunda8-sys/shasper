import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validResendSignature} from '../lib/resend-webhook.ts';
import {renderEmail} from '../lib/email-template.ts';

test('verifies the raw Resend body and its timestamp against the signed event',()=>{
 const bytes=Buffer.from('test-only-32-byte-signing-material');
 const secret='whsec_'+bytes.toString('base64');
 const now=1_800_000_000_000, seconds=String(now/1000), body='{"type":"email.delivered"}';
 const valid=createHmac('sha256',bytes).update('msg_test.'+seconds+'.'+body).digest('base64');
 const headers=new Headers({'svix-id':'msg_test','svix-timestamp':seconds,'svix-signature':'v1,invalid v1,'+valid});
 assert.equal(validResendSignature(body,headers,secret,now),true);
 assert.equal(validResendSignature(body+' ',headers,secret,now),false);
 assert.equal(validResendSignature(body,headers,secret,now+301_000),false);
});
test('escapes owner-entered email content and includes a plain-text unsubscribe link',()=>{
 const result=renderEmail({heading:'Hello <script>',body:'An update',unsubscribe:'/newsletter/unsubscribe?token=example'},'https://example.invalid',{email:'support@example.invalid'});
 assert.match(result.html,/Hello &lt;script&gt;/);
 assert.doesNotMatch(result.html,/<script>/);
 assert.match(result.text,/Unsubscribe https:\/\/example\.invalid\/newsletter\/unsubscribe/);
});
