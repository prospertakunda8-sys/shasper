import { NextResponse } from 'next/server';
import { safeEqual } from '@/lib/auth';
import { flushCommunications } from '@/lib/communications';
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET;
 if(!secret||secret.length<32||!safeEqual(request.headers.get('authorization')??'','Bearer '+secret))return new Response(null,{status:401});
 const result=await flushCommunications();
 return NextResponse.json({...result.telegram,email:result.email,sms:result.sms});
}
