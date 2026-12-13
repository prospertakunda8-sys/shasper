import Link from 'next/link';
import {identity,makeTracking,authConfigured} from '@/lib/auth';
import {query} from '@/lib/db';
import {orderLabels,type State} from '@/lib/domain';
import {LoginForm,Logout,AccountEditors} from '@/components/admin-forms';
export const metadata={title:'Customer account',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{mode?:string;feedback?:string}>}){
 const {mode,feedback}=await searchParams, user=await identity();
 if(!user?.email||mode==='reset')return <div className="shell interior"><section className="panel narrow"><h1>{mode==='reset'?'Reset password':'Your account'}</h1><p>Sign in to manage your profile and view reservations placed while signed in.</p>{feedback==='invalid'&&<p role="alert" className="feedback error">This sign-in link has expired or already been used.</p>}<div className="admin-gap"><LoginForm configured={authConfigured()} mode={mode}/></div></section></div>;
 const [[profile],addresses,orders]=await Promise.all([
  query<{name:string}>('select name from public.profiles where user_id=$1',[user.id]),
  query<{id:string;data:{label:string;city:string;suburb:string;address:string}}>('select * from public.customer_addresses where user_id=$1',[user.id]),
  query<{reference:string;submission_key:string;status:State}>('select reference,submission_key,status from public.orders where customer_id=$1 order by created_at desc',[user.id])
 ]);
 return <div className="shell interior"><div className="interior-heading"><h1>Your account</h1><p>{user.email}</p><div className="account-links"><Logout/><Link className="text-link" href="/wishlist">Wishlist</Link></div></div><div className="panel"><h2>Order history</h2>{orders.length?<ul className="admin-list">{orders.map(o=><li key={o.reference}><Link className="text-link" href={'/track/'+makeTracking(o.submission_key)}>{o.reference}</Link><span>{orderLabels[o.status]}</span></li>)}</ul>:<p>No reservations linked to your account.</p>}</div><AccountEditors name={profile?.name??''} addresses={addresses}/></div>;
}
