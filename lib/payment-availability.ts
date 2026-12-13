import type {Settings} from './domain';

export function customerPaymentsEnabled(config:Settings,env:Readonly<Record<string,string|undefined>>=process.env){
 if(env.SHASPER_LIVE_PAYMENTS_ENABLED!=='1'||env.SECURE_COOKIES!=='1'||!env.DATABASE_URL)return false;
 if(!env.SHASPER_ORIGIN||!URL.canParse(env.SHASPER_ORIGIN)||new URL(env.SHASPER_ORIGIN).protocol!=='https:')return false;
 return Boolean(config.live&&config.policyApproved&&config.receivingApproved&&config.refundsApproved&&config.phone&&config.name);
}
