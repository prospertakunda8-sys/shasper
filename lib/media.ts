import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import {query} from './db';
function bucket(){
 const {SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key}=process.env;
 return url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).storage.from('shasper-media'):null;
}
export async function upload(file:File,privateMedia:boolean){
 if(!file.size||file.size>5*1024*1024)throw new Error('Choose a JPEG, PNG or WebP image under 5 MB.');
 const input=Buffer.from(await file.arrayBuffer());
 const mime='image/webp';
 let data:Buffer;
 try{
   const decoder=sharp(input,{limitInputPixels:16000000,failOn:'error'});
   const metadata=await decoder.metadata();
   const supported:Record<string,string>={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
   if(!metadata.format||supported[metadata.format]!==file.type||(metadata.pages??1)>1)throw new Error('Unsupported image.');
   data=await decoder.rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer();
 }catch{throw new Error('Choose a valid, single-frame JPEG, PNG or WebP image under 16 megapixels.');}
 const id=randomUUID(),storage=bucket();
 if(storage){
   const result=await storage.upload(id,data,{contentType:mime,upsert:false,cacheControl:'0'});
   if(result.error)throw new Error('Image storage is unavailable.');
 }
 try{await query('insert into public.uploads(id,mime,data,filename,private) values($1,$2,$3,$4,$5)',[id,mime,storage?null:data,storage?id:null,privateMedia]);}
 catch(e){if(storage)await storage.remove([id]);throw e;}
 return '/api/media/'+id;
}
export async function getMedia(id:string,authorized:boolean){
 const [file]=await query<{mime:string;data:Uint8Array|null;filename:string|null;private:boolean}>('select mime,data,filename,private from public.uploads where id=$1 and (not private or $2)',[id,authorized]);
 if(!file)return null;
 if(file.data)return {mime:file.mime,data:new Uint8Array(file.data),private:file.private};
 const storage=bucket();
 if(!file.filename||!storage)return null;
 const result=await storage.download(file.filename);
 if(result.error)return null;
 return {mime:file.mime,data:new Uint8Array(await result.data.arrayBuffer()),private:file.private};
}
export async function discardUnattachedReceipt(receipt:string){
 const id=receipt.split('/').at(-1);
 const [file]=await query<{filename:string|null}>(
   'delete from public.uploads where id=$1 and private and not exists(select 1 from public.payment_claims where receipt=$2) returning filename',
   [id,receipt]);
 const storage=bucket();
 if(file?.filename&&storage){
   const result=await storage.remove([file.filename]);
   if(result.error)console.error('SHASPER could not remove an unused private image.');
 }
}
