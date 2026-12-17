import { NextResponse } from 'next/server';
import { safeEqual } from '@/lib/auth';
import { flushCommunications } from '@/lib/communications';
import { reconcileDueDirectPayments } from '@/lib/ecocash-checkout';
import { liveEcoCashConfig } from '@/lib/ecocash-live-config';
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET;
 if(!secret||secret.length<32||!safeEqual(request.headers.get('authorization')??'','Bearer '+secret))return new Response(null,{status:401});
 const live=liveEcoCashConfig();
 const payments=live?await reconcileDueDirectPayments(live).catch(()=>{
   console.error('SHASPER could not run scheduled EcoCash checks.');
   return {unavailable:true};
 }):null;
 const result=await flushCommunications();
 return NextResponse.json({...result.telegram,email:result.email,sms:result.sms,payments});
}
