import {after} from 'next/server';
import {z} from 'zod';
import {confirmNewsletter,subscribe,subscriptionInput,unsubscribeNewsletter} from '@/lib/newsletter';
import {flushEmail} from '@/lib/email';
import {boundedText,failure,HttpError,limit,sameOrigin} from '@/lib/http';
export async function POST(req:Request,{params}:{params:Promise<{action:string}>}){
 try{
  const {action}=await params;
  if(action==='unsubscribe'&&req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')){
   const marker=new URLSearchParams(await boundedText(req,2048)).get('List-Unsubscribe');
   if(marker!=='One-Click')throw new HttpError('Invalid unsubscribe request.',400);
   const removed=await unsubscribeNewsletter(new URL(req.url).searchParams.get('token'));
   return new Response(null,{status:removed?200:404});
  }
  sameOrigin(req);
  await limit(req,'newsletter:'+action,action==='subscribe'?15:40,300);
  if(action==='subscribe'){
    const response=await subscribe(subscriptionInput.parse(await req.json()));
    after(async()=>{await flushEmail().catch(()=>console.error('SHASPER email worker unavailable.'));});
    return Response.json(response);
  }
  const {token}=z.object({token:z.string().max(100)}).parse(await req.json());
  if(action==='confirm'){
    if(!await confirmNewsletter(token))throw new HttpError('This confirmation link expired or has already been used. You can subscribe again from the storefront.',400);
    after(async()=>{await flushEmail().catch(()=>console.error('SHASPER email worker unavailable.'));});
    return Response.json({ok:true});
  }
  if(action==='unsubscribe'){
    if(!await unsubscribeNewsletter(token))throw new HttpError('This unsubscribe link is unavailable.',404);
    return Response.json({ok:true});
  }
  throw new HttpError('Page unavailable.',404);
 }catch(error){return failure(error);}
}
