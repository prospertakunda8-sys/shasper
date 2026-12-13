import { createHmac,timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { demoMode,query } from './db';
const env=()=>({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY});
export const authConfigured=()=>!!(env().url&&env().key);
export async function supabaseAuth(){
 const jar=await cookies(),{url,key}=env();
 if(!url||!key) throw new Error('Supabase Authentication is not configured.');
 return createServerClient(url,key,{cookies:{getAll:()=>jar.getAll(),setAll(items){try{items.forEach(({name,value,options})=>jar.set(name,value,options));}catch{/* Read-only server component */}}}});
}
export function secret(){
 const secret=process.env.SHASPER_SECRET;
 if(!secret||secret.length<32) throw new Error('Set a random SHASPER_SECRET of at least 32 characters.');
 return secret;
}
const mac=(input:string)=>createHmac('sha256',secret()).update(input).digest('base64url');
export function safeEqual(a:string,b:string){
 const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb);
}
export const makeTracking=(key:string)=>mac('tracking:'+key);
export const fingerprintReservation=(value:string)=>mac('reservation:'+value);
const ownerSession=(expiry:string)=>mac('admin:'+expiry+':'+(process.env.SHASPER_ADMIN_PASSWORD??''));
const demoCookie=()=> 'shasper_admin_'+mac('cookie:'+(process.env.SHASPER_ORIGIN??'')).slice(0,16);
export async function clearDemoSession(){if(demoMode())(await cookies()).delete(demoCookie());}
export async function identity(){
 const val=demoMode()?(await cookies()).get(demoCookie())?.value:null;
 if(demoMode()&&val){
   const [expiry,signature]=val.split('.');
   if(+expiry>Date.now()&&process.env.SHASPER_ADMIN_PASSWORD&&signature&&safeEqual(signature,ownerSession(expiry))) return {id:'local-demo-owner',email:null};
 }
 if(!authConfigured()) return null;
 const {data:{user}}=await (await supabaseAuth()).auth.getUser();
 return user?{id:user.id,email:user.email??null}:null;
}
export async function admin(){
 const user=await identity();
 if(!user) return null;
 if(user.id==='local-demo-owner'&&demoMode()) return user;
 return await hasAdminRole(user.id)?user:null;
}
export async function hasAdminRole(id:string){
 const [role]=await query<{role:string}>('select role from public.user_roles where user_id=$1',[id]);
 return Boolean(role);
}
export async function hasOwnerRole(id:string){
 if(id==='local-demo-owner'&&demoMode())return true;
 return Boolean((await query("select 1 from public.user_roles where user_id=$1 and role='owner'",[id]))[0]);
}
export async function demoLogin(password:string){
 if(!demoMode()||!process.env.SHASPER_ADMIN_PASSWORD||process.env.SHASPER_ADMIN_PASSWORD.length<12||!safeEqual(password,process.env.SHASPER_ADMIN_PASSWORD)) return false;
 await setDemoSession();return true;
}
async function setDemoSession(){
 const expiry=String(Date.now()+4*60*60*1000);
 (await cookies()).set(demoCookie(),expiry+'.'+ownerSession(expiry),{httpOnly:true,sameSite:'lax',secure:process.env.SECURE_COOKIES==='1',path:'/',maxAge:14400});
}
export async function demoLauncherLogin(ticket:string,origin:string){
 const {SHASPER_ORIGIN:expected,SHASPER_ADMIN_PASSWORD:password}=process.env;
 if(!demoMode()||!expected||origin!==expected||!/^http:\/\/127\.0\.0\.1:\d+$/.test(expected)||!password||password.length<12)return false;
 if(!/^\d{13}\.[a-f0-9]{32}\.[a-zA-Z0-9_-]{43}$/.test(ticket))return false;
 const [expiry,nonce,signature]=ticket.split('.');
 if(Number(expiry)<=Date.now()||Number(expiry)>Date.now()+5*60*1000||!safeEqual(signature,mac(`owner-launch:${expected}:${expiry}.${nonce}:${password}`)))return false;
 await query('delete from public.used_owner_launches where expires_at<=now()');
 const used=await query('insert into public.used_owner_launches(nonce,expires_at) values($1,$2) on conflict do nothing returning nonce',[nonce,new Date(Number(expiry))]);
 if(!used.length)return false;
 await setDemoSession();return true;
}
