import { after,NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { identity,demoLogin,demoLauncherLogin,clearDemoSession,authConfigured,supabaseAuth,hasAdminRole } from '@/lib/auth';
import { query } from '@/lib/db';
import { checkout,request,reference,secureToken,email,phone,text } from '@/lib/validation';
import { failure,HttpError,limit,sameOrigin } from '@/lib/http';
import { answerDeliveryFee,catalog,orderQuote,reserve,claimPayment,requestRefund,orderDetail,stopOrderTexts,digest } from '@/lib/store';
import { flushCommunications } from '@/lib/communications';
import {subscribe,subscriptionInput} from '@/lib/newsletter';
import { discardUnattachedReceipt,upload } from '@/lib/media';
import {commentInput,submitComment} from '@/lib/storefront-comments';
import {checkDirectCheckout,startDirectCheckout} from '@/lib/ecocash-checkout';
import {liveEcoCashConfig} from '@/lib/ecocash-live-config';
type Context={params:Promise<{action:string}>};
const ok=()=>NextResponse.json({ok:true});
const sendSoon=()=>after(async()=>{await flushCommunications();});
export async function POST(req:Request,{params}:Context){
 try{
  sameOrigin(req);
  const {action}=await params;
  await limit(req,action,action==='quote'?180:action==='ecocash-deposit'?240:action==='login'?12:action==='comment'?8:30,action==='login'||action==='comment'?300:60);
  if(action==='claim'){
    const d=await req.formData(), token=secureToken.parse(d.get('token')), ref=reference.parse(d.get('reference'));
    const sender=z.union([phone,z.literal('')]).parse(d.get('phone')??'');
    const found=await orderDetail(token,true);
    if(!found)throw new HttpError('Order unavailable.',404);
    const receipt=d.get('receipt');
    const path=receipt instanceof File&&receipt.size&&['awaiting_deposit','payment_rejected'].includes(found.order.status)?await upload(receipt,true):null;
    let attached=false;
    try{attached=await claimPayment(token,ref,sender,path);}
    finally{
      if(path&&!attached)await discardUnattachedReceipt(path).catch(()=>console.error('SHASPER receipt cleanup failed.'));
    }
    sendSoon();return ok();
  }
  const body=await req.json();
  if(action==='ecocash-deposit'){
    const input=z.discriminatedUnion('operation',[
      z.strictObject({operation:z.literal('start'),token:secureToken,phone}),
      z.strictObject({operation:z.literal('lookup'),token:secureToken})
    ]).parse(body);
    const live=liveEcoCashConfig();
    if(!live)throw new HttpError('EcoCash phone payments are temporarily unavailable.',503);
    const start=input.operation==='start';
    await limit(req,'ecocash-deposit:'+input.operation+':'+digest(input.token),start?4:20);
    const status=start?await startDirectCheckout(input.token,input.phone,live):await checkDirectCheckout(input.token,live);
    if(status==='paid')sendSoon();
    return NextResponse.json({status},{headers:{'Cache-Control':'private, no-store'}});
  }
  if(action==='comment'){
    await submitComment(commentInput.parse(body));return ok();
  }
  if(action==='quote'){
    const d=request.parse(body);return NextResponse.json(await orderQuote(d.lines,d.coupon));
  }
  if(action==='reserve'){
    const user=await identity(),result=await reserve(checkout.parse(body),user?.email?user.id:null);
    sendSoon();return NextResponse.json(result);
  }
  if(action==='stop-order-texts'){
    await stopOrderTexts(secureToken.parse(body.token));return ok();
  }
  if(action==='refund'){
    await requestRefund(secureToken.parse(body.token));sendSoon();return ok();
  }
  if(action==='newsletter'){
    const result=await subscribe(subscriptionInput.parse(body));sendSoon();return NextResponse.json(result);
  }
  if(action==='delivery-fee'){
    const input=z.object({token:secureToken,proposal:z.uuid(),accept:z.boolean()}).parse(body);
    await answerDeliveryFee(input.token,input.proposal,input.accept);sendSoon();return ok();
  }
  if(action==='logout'){
    await clearDemoSession();
    if(authConfigured())await (await supabaseAuth()).auth.signOut();
    return ok();
  }
  if(action==='local-owner'){
    if(!await demoLauncherLogin(z.string().max(100).parse(body.ticket),req.headers.get('origin')??''))throw new HttpError('This local sign-in link is invalid or expired. Open the Admin shortcut again.',401);
    return ok();
  }
  if(action==='profile'||action==='address'||action==='wishlist'){
    const user=await identity();
    if(!user?.email)throw new HttpError('Sign in to manage your account.',401);
    if(action==='profile'){
      await query('insert into public.profiles(user_id,name) values($1,$2) on conflict(user_id) do update set name=excluded.name',[user.id,text(100).parse(body.name)]);return ok();
    }
    if(action==='wishlist'){
      const data=z.object({id:z.uuid(),saved:z.boolean()}).parse(body);
      if(data.saved)await query('insert into public.wishlists(user_id,product_id) values($1,$2) on conflict do nothing',[user.id,data.id]);
      else await query('delete from public.wishlists where user_id=$1 and product_id=$2',[user.id,data.id]);
      return ok();
    }
    if(body.remove){
      await query('delete from public.customer_addresses where user_id=$1 and id=$2',[user.id,z.uuid().parse(body.remove)]);return ok();
    }
    const data=z.object({label:text(80).min(2),city:text(80).min(2),suburb:text(80).min(2),address:text(300).min(6)}).parse(body);
    await query('insert into public.customer_addresses(id,user_id,data) values($1,$2,$3)',[randomUUID(),user.id,data]);return ok();
  }
  if(action==='login'||action==='register'||action==='forgot'||action==='reset'){
    if(action==='login'&&body.local===true){
      if(await demoLogin(String(body.password??'')))return ok();
      throw new HttpError('Invalid local administrator credentials.',401);
    }
    if(!authConfigured())throw new HttpError('Customer accounts are currently unavailable.',503);
    const supabase=await supabaseAuth(),origin=process.env.SHASPER_ORIGIN??new URL(req.url).origin;
    if(action==='forgot'){
      await supabase.auth.resetPasswordForEmail(email.parse(body.email),{redirectTo:origin+'/api/auth/callback?next=reset'});return ok();
    }
    const password=z.string().min(action==='login'?1:12).max(128).parse(body.password);
    if(action==='reset'){
      const user=await identity();
      if(!user?.email)throw new HttpError('Open the password recovery link first.',401);
      const {error}=await supabase.auth.updateUser({password});
      if(error)throw new Error('Password reset failed. Request a new recovery link.');
      return ok();
    }
    const address=email.parse(body.email);
    if(action==='login'){
      const {data,error}=await supabase.auth.signInWithPassword({email:address,password});
      if(error)throw new HttpError('Email or password is incorrect, or email confirmation is pending.',401);
      if(body.admin===true&&(!data.user||!await hasAdminRole(data.user.id))){
        await supabase.auth.signOut();
        throw new HttpError('This account does not have an owner or manager role.',403);
      }
    }else{
      const {error}=await supabase.auth.signUp({email:address,password,options:{emailRedirectTo:origin+'/api/auth/callback'}});
      if(error)throw new Error('Registration could not be completed. Try again shortly.');
    }
    return ok();
  }
  throw new HttpError('Page unavailable.',404);
 }catch(error){return failure(error);}
}
export async function GET(_req:Request,{params}:Context){
 try{
   const {action}=await params;
   if(action==='catalog')return NextResponse.json(await catalog(),{headers:{'Cache-Control':'no-store'}});
   if(action!=='wishlist')throw new HttpError('Page unavailable.',404);
   const user=await identity();
   return NextResponse.json(user?.email?{signedIn:true,ids:(await query<{product_id:string}>('select product_id from public.wishlists where user_id=$1',[user.id])).map(x=>x.product_id)}:{signedIn:false,ids:[]},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return failure(error);}
}
