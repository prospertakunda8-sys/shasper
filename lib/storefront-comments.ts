import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {query,transact} from './db';
import {audit} from './store';

export const commentStatus=z.enum(['pending','published','hidden']);
export const commentInput=z.object({product:z.uuid().nullable(),author:z.string().trim().min(2).max(50),body:z.string().trim().min(4).max(800)});
export const moderationInput=z.object({id:z.uuid(),status:commentStatus,reply:z.string().trim().max(800)});
export type PublicComment={id:string;author:string;body:string;owner_reply:string};
export type Comment=PublicComment&{product:string|null;slug:string|null;status:z.infer<typeof commentStatus>};

export function publicComments(product:string|null){
 return query<PublicComment>(`select id,author,body,owner_reply from public.storefront_comments
  where status='published' and product_id is not distinct from $1::uuid order by created_at desc,id limit 12`,[product]);
}
export function moderationComments(status:Comment['status']){
 return query<Comment>(`select c.id,c.author,c.body,c.owner_reply,c.status,p.name product,p.slug
  from public.storefront_comments c left join public.products p on p.id=c.product_id
  where c.status=$1 order by c.created_at desc,c.id limit 100`,[status]);
}
export async function submitComment(input:z.infer<typeof commentInput>){
 const inserted=await query(`insert into public.storefront_comments(id,product_id,author,body)
  select $1,$2,$3,$4 where $2::uuid is null or exists(select from public.products p join public.categories c on c.slug=p.category
  where p.id=$2::uuid and not p.archived and not c.hidden) returning id`,[randomUUID(),input.product,input.author,input.body]);
 if(!inserted.length)throw new Error('This product is unavailable.');
}
export async function moderateComment(input:z.infer<typeof moderationInput>,actor:string){
 await transact(async db=>{
  const changed=await query('update public.storefront_comments set status=$2,owner_reply=$3 where id=$1 returning id',[input.id,input.status,input.reply],db);
  if(!changed.length)throw new Error('Comment unavailable.');
  await audit(db,actor,'comment-'+input.status,input.id);
 });
}
