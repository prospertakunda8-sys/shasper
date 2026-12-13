import { notFound } from 'next/navigation';
import { catalog } from '@/lib/store';
import { ProductPage } from '@/components/shop';
import {CustomerComments} from '@/components/customer-comments';
import {publicComments} from '@/lib/storefront-comments';
import { unitPrice,availability } from '@/lib/domain';
type Props={params:Promise<{slug:string}>};
async function getProduct(params:Props['params']){const {slug}=await params;return (await catalog()).products.find(p=>p.slug===slug);}
export async function generateMetadata({params}:Props){
 const p=await getProduct(params);
 return p?{title:p.name,description:p.data.summary,alternates:{canonical:'/product/'+p.slug},openGraph:{images:p.data.images}}:{title:'Product unavailable'};
}
export default async function Page({params}:Props){
 const p=await getProduct(params);if(!p)notFound();
 const structured=p.demo?null:{'@context':'https://schema.org','@type':'Product',name:p.name,image:p.data.images,description:p.data.summary,brand:{'@type':'Brand',name:p.data.brand},offers:{'@type':'Offer',price:unitPrice(p)/100,priceCurrency:'USD',...(p.data.availability==='stock'?{availability:'https://schema.org/InStock'}:{availability:p.data.availability==='available'?'https://schema.org/PreOrder':'https://schema.org/OutOfStock'}),description:availability[p.data.availability]}};
 return <>{structured&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/>}<ProductPage key={p.id} initial={p}/><CustomerComments product={p.id} comments={await publicComments(p.id)}/></>;
}
