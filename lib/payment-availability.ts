import type {PaymentMethod,Settings} from './domain';
import {liveEcoCashConfig,matchesApprovedMerchant} from './ecocash-live-config.ts';

type Env=Readonly<Record<string,string|undefined>>;
export const checkoutPaymentMethod=(env:Env=process.env):PaymentMethod=>
 env.SHASPER_PAYMENT_METHOD==='ecocash_direct'?'ecocash_direct':'manual';

export function customerPaymentsEnabled(config:Settings,env:Env=process.env,method=checkoutPaymentMethod(env)){
 if(env.SHASPER_LIVE_PAYMENTS_ENABLED!=='1'||env.SECURE_COOKIES!=='1'||!env.DATABASE_URL)return false;
 if(env.SHASPER_PAYMENT_METHOD&&!['manual','ecocash_direct'].includes(env.SHASPER_PAYMENT_METHOD))return false;
 if(!env.SHASPER_ORIGIN||!URL.canParse(env.SHASPER_ORIGIN)||new URL(env.SHASPER_ORIGIN).protocol!=='https:')return false;
 if(!config.live||!config.policyApproved||!config.receivingApproved||!config.refundsApproved||!config.phone||!config.name)return false;
 if(method==='manual')return true;
 const live=liveEcoCashConfig(env);
 return Boolean(live&&matchesApprovedMerchant(config,live));
}
