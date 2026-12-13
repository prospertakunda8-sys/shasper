import {validResendSignature} from '@/lib/resend-webhook';
import {recordEmailEvent} from '@/lib/email';
import {boundedText,failure} from '@/lib/http';
import {z} from 'zod';
const event=z.object({type:z.string(),created_at:z.iso.datetime({offset:true}),data:z.object({email_id:z.string().min(1).max(120)})});
export async function POST(request:Request){
 const secret=process.env.RESEND_WEBHOOK_SECRET;
 if(!secret)return new Response(null,{status:503});
 let payload:string;
 try{payload=await boundedText(request,262144);}catch(error){return failure(error);}
 if(payload.length>262144||!validResendSignature(payload,request.headers,secret))return new Response(null,{status:401});
 let body;
 try{body=JSON.parse(payload);}catch{return new Response(null,{status:400});}
 const parsed=event.safeParse(body);
 if(!parsed.success)return new Response(null,{status:400});
 await recordEmailEvent({id:request.headers.get('svix-id')!,provider:parsed.data.data.email_id,type:parsed.data.type,occurred:new Date(parsed.data.created_at)});
 return Response.json({ok:true});
}
