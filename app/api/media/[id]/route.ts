import {z} from 'zod';
import {admin} from '@/lib/auth';
import {getMedia} from '@/lib/media';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const id=z.uuid().safeParse((await params).id);
 if(!id.success)return new Response(null,{status:404});
 const file=await getMedia(id.data,false)??((await admin())?await getMedia(id.data,true):null);
 if(!file)return new Response(null,{status:404});
 return new Response(file.data,{headers:{'Content-Type':file.mime,'Cache-Control':file.private?'private, no-store':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
}
