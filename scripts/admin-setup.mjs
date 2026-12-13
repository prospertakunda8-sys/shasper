import { loadEnvFile, argv } from 'node:process';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
try{loadEnvFile('.env.local');}catch(error){if(error.code!=='ENOENT')throw error;}
const [, , id]=argv;
const {SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,DATABASE_URL}=process.env;
if(!id||!SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY||!DATABASE_URL)throw new Error('Provide an existing, verified Supabase Auth user UUID and server credentials.');
const client=createClient(SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await client.auth.admin.getUserById(id);
if(error||!data.user?.email_confirmed_at)throw new Error('Create and verify the owner in Supabase Auth before granting access.');
const pool=new pg.Pool({connectionString:DATABASE_URL});
try{await pool.query("insert into public.user_roles values($1,'owner') on conflict(user_id) do update set role='owner'",[id]);console.log('Owner role assigned to the verified Supabase user.');}finally{await pool.end();}
