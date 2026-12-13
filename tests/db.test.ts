import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
const id='6fb5172e-7790-40ab-9cb4-17e3834327e2';
const key='d548af96-ee6b-427e-ad9a-2734f2907987';
test('PostgreSQL migration enables private tables and preserves monetary checks and atomic rollback',async()=>{
 const db=new PGlite();
 try {
   await db.exec(await readFile(new URL('../supabase/migrations/202612100001_initial.sql',import.meta.url),'utf8'));
   await db.exec(await readFile(new URL('../supabase/migrations/202612100002_finance.sql',import.meta.url),'utf8'));
   const flags=await db.query<{relname:string;relrowsecurity:boolean}>("select relname,relrowsecurity from pg_class where relname in ('orders','payment_claims','refunds','financial_ledger')");
   assert.equal(flags.rows.length,4);
   assert.ok(flags.rows.every(row=>row.relrowsecurity));
   const args=[id,'SHP-TEST-000001','opaque-hash',key,JSON.stringify({name:'Database Test'})];
   const insert='insert into public.orders(id,reference,token_hash,submission_key,customer,subtotal,delivery_fee,deposit) values($1,$2,$3,$4,$5,5000,500,$6)';
   await assert.rejects(db.query(insert,[...args,5001]),/check constraint/);
   await assert.rejects(db.transaction(async tx=>{
     await tx.query(insert,[...args,1000]);
     await tx.query('update public.orders set received=1100 where id=$1',[id]);
   }),/check constraint/);
   assert.equal((await db.query('select id from public.orders')).rows.length,0);
   await db.query(insert,[...args,1000]);
   await assert.rejects(db.query(insert,['a2549188-34ca-4944-b446-a53f99e8d059','SHP-TEST-000002','other-hash',key,args[4],1000]),/unique constraint/);
   await db.query("update public.orders set status='payment_review' where id=$1",[id]);
   await db.query('insert into public.payment_claims(id,order_id,reference) values($1,$2,$3)',[key,id,'DB.TEST.01']);
   const verify=[id,'a2549188-34ca-4944-b446-a53f99e8d059','4927e6ae-a89e-4abd-99ad-088b52007c24','DB.TEST.01',1000,'USD'];
   const sql='select public.record_verified_deposit($1,$2,$3,$4,$5,$6)';
   await assert.rejects(db.query(sql,[...verify.slice(0,4),999,'USD']),/does not match/);
   await db.query(sql,verify);
   await assert.rejects(db.query(sql,verify),/does not match/);
   assert.deepEqual((await db.query('select kind,amount from public.financial_ledger')).rows,[{kind:'deposit_liability',amount:1000}]);
 }finally{await db.close();}
});
