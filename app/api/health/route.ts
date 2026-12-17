import {query} from '@/lib/db';

export async function GET(){
 const headers={'Cache-Control':'no-store'};
 try{
  await query('select o.payment_method, a.correlator from public.orders o left join public.ecocash_direct_attempts a on a.order_id=o.id limit 0');
  return Response.json({ok:true},{headers});
 }catch{
  return Response.json({ok:false},{status:503,headers});
 }
}
