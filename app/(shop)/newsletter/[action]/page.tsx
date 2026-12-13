import {notFound} from 'next/navigation';
import {NewsletterDecision} from '@/components/newsletter';
export const metadata={title:'Newsletter preferences',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params,searchParams}:{params:Promise<{action:string}>;searchParams:Promise<{token?:string}>}){
 const {action}=await params;
 if(action!=='confirm'&&action!=='unsubscribe')notFound();
 const token=(await searchParams).token;
 return <div className="shell interior"><NewsletterDecision action={action} token={typeof token==='string'?token:''}/></div>;
}
