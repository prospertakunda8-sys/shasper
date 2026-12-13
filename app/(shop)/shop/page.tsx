import { CatalogPage } from '@/components/shop';
export const metadata={title:'Shop gaming and tech',alternates:{canonical:'/shop'}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){return <CatalogPage initial={await searchParams}/>;}
