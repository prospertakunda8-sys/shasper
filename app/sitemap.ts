import type { MetadataRoute } from 'next';
import {products} from '@/lib/store';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const origin=process.env.SHASPER_ORIGIN;
 if(!origin)return [];
 return ['', '/shop','/about','/contact','/how-it-works','/faq','/delivery','/refunds','/privacy','/terms','/warranty','/support',...(await products()).filter(p=>!p.demo).map(p=>'/product/'+p.slug)].map(route=>({url:new URL(route,origin).href}));
}
