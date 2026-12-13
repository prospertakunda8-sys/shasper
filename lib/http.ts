import {NextResponse} from 'next/server';
import {z} from 'zod';
import {digest} from './store';
import {demoMode,query} from './db';
export class HttpError extends Error{constructor(message:string,public status:number){super(message);}}
export function failure(e:unknown){
 if(e instanceof z.ZodError)return NextResponse.json({error:e.issues[0]?.message??'Invalid input.'},{status:400});
 if(e instanceof HttpError)return NextResponse.json({error:e.message},{status:e.status});
 if(e instanceof Error&&'code' in e){
   const code=e.code;
   if(code==='23505')return NextResponse.json({error:'A matching record already exists.'},{status:409});
   if(code==='23503')return NextResponse.json({error:'That record is still linked to another record.'},{status:409});
   console.error('SHASPER database error',code);
   return NextResponse.json({error:'The database is temporarily unavailable.'},{status:503});
 }
 if(e instanceof SyntaxError)return NextResponse.json({error:'Malformed request.'},{status:400});
 return NextResponse.json({error:e instanceof Error?e.message:'The request could not be completed.'},{status:400});
}
export function sameOrigin(request:Request){
 const seen=request.headers.get('origin');
 const incoming=new URL(request.url), expected=new URL(process.env.SHASPER_ORIGIN??request.url);
 const origin=seen&&URL.canParse(seen)?new URL(seen):null;
 const loopback=(url:URL)=>url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 const localAlias=demoMode()&&origin&&loopback(origin)&&loopback(incoming)&&loopback(expected)&&origin.port===incoming.port&&incoming.port===expected.port;
 if(!origin||(origin.origin!==expected.origin&&!localAlias))throw new HttpError('Request origin rejected.',403);
 const length=Number(request.headers.get('content-length')??0);
 if(length>6*1024*1024)throw new HttpError('Request is too large.',413);
}
export async function limit(request:Request,scope:string,count:number,ttl=60){
 const client=process.env.TRUST_PROXY==='1'?(request.headers.get('x-real-ip')??request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'unknown'):'local';
 const [row]=await query<{hits:number}>("insert into public.rate_limits(key,hits,expires) values($1,1,now()+$2*interval '1 second') on conflict(key) do update set hits=case when rate_limits.expires<=now() then 1 else rate_limits.hits+1 end, expires=case when rate_limits.expires<=now() then excluded.expires else rate_limits.expires end returning hits",[digest(scope+':'+client),ttl]);
 if(row.hits>count)throw new HttpError('Too many requests. Please wait and try again.',429);
}
export async function boundedText(request:Request,maxBytes:number){
 if(Number(request.headers.get('content-length')??0)>maxBytes)throw new HttpError('Request is too large.',413);
 if(!request.body)return '';
 const reader=request.body.getReader(), decoder=new TextDecoder();
 let size=0, result='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)return result+decoder.decode();
   size+=value.byteLength;
   if(size>maxBytes){await reader.cancel();throw new HttpError('Request is too large.',413);}
   result+=decoder.decode(value,{stream:true});
  }
 }finally{reader.releaseLock();}
}
