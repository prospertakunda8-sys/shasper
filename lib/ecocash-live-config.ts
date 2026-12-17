import {ecoCashNumber,type EcoCashCredentials} from './ecocash-online.ts';
import type {Settings} from './domain';

type Env=Readonly<Record<string,string|undefined>>;
export type LiveEcoCashConfig={base:string;credentials:EcoCashCredentials};

export function liveEcoCashConfig(env:Env=process.env):LiveEcoCashConfig|null{
 const {
  ECOCASH_LIVE_BASE_URL:base,ECOCASH_LIVE_USERNAME:username,ECOCASH_LIVE_PASSWORD:password,
  ECOCASH_LIVE_MERCHANT_CODE:merchantCode,ECOCASH_LIVE_MERCHANT_PIN:merchantPin,
  ECOCASH_LIVE_MERCHANT_NUMBER:merchantNumber,ECOCASH_LIVE_TERMINAL_ID:terminalID,
  ECOCASH_LIVE_LOCATION:location,ECOCASH_LIVE_SUPER_MERCHANT_NAME:superMerchantName,
  ECOCASH_LIVE_MERCHANT_NAME:merchantName
 }=env;
 if(!env.DATABASE_URL||env.SHASPER_DEMO==='1'||!base||!username||!password||!merchantCode||!merchantPin||
    !merchantNumber||!terminalID||!location||!superMerchantName||!merchantName||!ecoCashNumber(merchantNumber))return null;
 const endpoint=URL.canParse(base)?new URL(base):null;
 if(!endpoint||endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
    /(?:sandbox|localhost|^127\.)/i.test(endpoint.hostname+endpoint.pathname)||
    !endpoint.pathname.replace(/\/+$/,'').endsWith('/payment/v1'))return null;
 return {
  base:endpoint.href.replace(/\/+$/,''),
  credentials:{username,password,merchantCode,merchantPin,merchantNumber,terminalID,location,superMerchantName,merchantName}
 };
}

export function matchesApprovedMerchant(settings:Settings,live:LiveEcoCashConfig){
 return Boolean(settings.phone&&settings.merchantCode===live.credentials.merchantCode&&
  ecoCashNumber(settings.phone)===ecoCashNumber(live.credentials.merchantNumber));
}
