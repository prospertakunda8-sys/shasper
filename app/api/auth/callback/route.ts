import { NextResponse } from 'next/server';
import { supabaseAuth } from '@/lib/auth';
export async function GET(request:Request){
 const url=new URL(request.url),origin=process.env.SHASPER_ORIGIN??url.origin;
 const code=url.searchParams.get('code');
 if(code){
   const {error}=await (await supabaseAuth()).auth.exchangeCodeForSession(code);
   if(!error)return NextResponse.redirect(new URL(url.searchParams.get('next')==='reset'?'/account?mode=reset':'/account',origin));
 }
 return NextResponse.redirect(new URL('/account?mode=login&feedback=invalid',origin));
}
