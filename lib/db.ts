import { PGlite } from '@electric-sql/pglite';
import { Pool } from 'pg';
import { readFile,mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { seeds } from './seed';

export type Database={query<T>(sql:string,args?:unknown[]):Promise<{rows:T[]}>};
type Connection={db:Database; transaction<T>(fn:(db:Database)=>Promise<T>):Promise<T>};
const globalDb=globalThis as typeof globalThis & {shasperDb?:Promise<Connection>};
export const demoMode=()=>!process.env.DATABASE_URL&&process.env.SHASPER_DEMO==='1';
async function open():Promise<Connection>{
  if(process.env.DATABASE_URL){
    const pool=new Pool({connectionString:process.env.DATABASE_URL,max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
    return {db:pool,async transaction(fn){
      const client=await pool.connect();
      try {await client.query('begin'); const result=await fn(client); await client.query('commit');return result;}
      catch(error){await client.query('rollback');throw error;}finally{client.release();}
    }};
  }
  if(!demoMode()) throw new Error('Configure DATABASE_URL or explicitly enable local SHASPER_DEMO.');
  const directory=path.resolve(/*turbopackIgnore: true*/ process.env.SHASPER_DATA_DIR??'.data/store');
  await mkdir(directory,{recursive:true});
  const db=new PGlite(directory);
  const migrations=['202612100001_initial.sql','202612100002_finance.sql','202612100003_payment_guardrails.sql','202612100004_communications.sql','202612120005_owner_controls.sql','202612130006_order_texts.sql','202612160007_ecocash_sandbox_checkout.sql','202612170008_ecocash_direct_checkout.sql'];
  for(const migration of migrations){
    await db.exec(await readFile(path.join(process.cwd(),'supabase','migrations',migration),'utf8'));
  }
  if(process.env.SHASPER_SEED!=='0') await db.transaction(async tx=>{
    const result=await tx.query("select data->>'seeded' as seeded from public.store_settings where id for update");
    if((result.rows[0] as {seeded?:string}).seeded) return;
    for(const category of seeds){
      await tx.query('insert into public.categories(slug,name,position,image) values($1,$2,$3,$4) on conflict do nothing',[category.slug,category.name,category.position,category.image]);
      for(const product of category.products){
        await tx.query('insert into public.products(id,slug,name,category,price,promo,demo,data) values($1,$2,$3,$4,$5,$6,true,$7) on conflict do nothing',
          [randomUUID(),product.slug,product.name,category.slug,product.price,product.promo,JSON.stringify(product.data)]);
      }
    }
    await tx.query("update public.store_settings set data=data||'{\"seeded\":true}' where id");
  });
  return {db,transaction:fn=>db.transaction(fn)};
}
const connection=()=>globalDb.shasperDb??=(open().catch(error=>{delete globalDb.shasperDb;throw error;}));
export async function query<T>(sql:string,args?:unknown[],db?:Database){return (await (db??(await connection()).db).query<T>(sql,args)).rows;}
export async function transact<T>(fn:(db:Database)=>Promise<T>){return (await connection()).transaction(fn);}
