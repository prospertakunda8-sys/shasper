import { CheckoutPage } from '@/components/shop';
import { identity } from '@/lib/auth';
import { demoMode } from '@/lib/db';
import { settings } from '@/lib/store';
import { checkoutPaymentMethod,customerPaymentsEnabled } from '@/lib/payment-availability';
import { mailConfig } from '@/lib/email';
import { smsConfig } from '@/lib/order-sms';
export const metadata={title:'Reserve your order',robots:{index:false}};
export default async function Page(){
 const [user,configuration]=await Promise.all([identity(),settings()]);
 const demo=demoMode();
 return <CheckoutPage email={user?.email??''} reservationsOpen={demo||customerPaymentsEnabled(configuration)} directEcoCash={!demo&&checkoutPaymentMethod()==='ecocash_direct'} updates={{email:demo||Boolean(mailConfig()),sms:demo||Boolean(smsConfig()),demo}}/>;
}
