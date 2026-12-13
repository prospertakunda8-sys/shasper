import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {consumeConfirmation} from '../lib/newsletter-query.ts';
import {resendFailure} from '../lib/resend-retry.ts';
test('the database rejects expired, unverified and replayed confirmation tokens',async()=>{
 const db=new PGlite();
 try{
  for(const name of ['202612100001_initial.sql','202612100004_communications.sql']){
   await db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
  }
  await db.exec(`insert into public.newsletter_subscriptions(email,status,confirmation_hash,confirmation_expires) values
   ('expired@example.invalid','pending','expired',now()-interval '1 minute'),
   ('fresh@example.invalid','pending','fresh',now()+interval '1 minute'),
   ('legacy@example.invalid','unverified','legacy',now()+interval '1 minute')`);
  assert.equal((await db.query(consumeConfirmation,['expired'])).rows.length,0);
  assert.equal((await db.query(consumeConfirmation,['legacy'])).rows.length,0);
  assert.equal((await db.query(consumeConfirmation,['fresh'])).rows.length,1);
  assert.equal((await db.query(consumeConfirmation,['fresh'])).rows.length,0);
 }finally{await db.close();}
});
test('failed email submissions distinguish retryable responses, quota and permanent errors',()=>{
 assert.equal(resendFailure(503,'',NaN,1).permanent,false);
 assert.equal(resendFailure(422,'validation_error',NaN,1).permanent,true);
 assert.equal(resendFailure(429,'rate_limit_exceeded',30,1).delay,30);
 assert.equal(resendFailure(429,'daily_quota_exceeded',NaN,1).deferWithoutAttempt,true);
 assert.equal(resendFailure(429,'daily_quota_exceeded',NaN,2).deferWithoutAttempt,false);
});
