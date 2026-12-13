import { loadEnvFile } from 'node:process';
import { readdir,readFile } from 'node:fs/promises';
import pg from 'pg';
try{loadEnvFile('.env.local');}catch(error){if(error.code!=='ENOENT')throw error;}
if(!process.env.DATABASE_URL)throw new Error('Set DATABASE_URL for the database to migrate.');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const client=await pool.connect();
try{
 await client.query('begin');
 await client.query("select pg_advisory_xact_lock(hashtext('shasper-schema'))");
 await client.query('create table if not exists public.shasper_schema_migrations(version text primary key, applied_at timestamptz not null default now())');
 await client.query('alter table public.shasper_schema_migrations enable row level security');
 const path=new URL('../supabase/migrations/',import.meta.url);
 for(const version of (await readdir(path)).filter(name=>name.endsWith('.sql')).sort()){
  const result=await client.query('select 1 from public.shasper_schema_migrations where version=$1',[version]);
  if(result.rowCount)continue;
  await client.query(await readFile(new URL(version,path),'utf8'));
  await client.query('insert into public.shasper_schema_migrations(version) values($1)',[version]);
  console.log('Applied',version);
 }
 await client.query('commit');
}catch(error){await client.query('rollback');throw error;}finally{client.release();await pool.end();}
