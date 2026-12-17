import {EcoCashOnlinePayments,type EcoCashCharge,type EcoCashCredentials} from './ecocash-online.ts';

type Lookup=Pick<EcoCashCharge,'clientCorrelator'|'endUserId'>;
type Refund=EcoCashCharge&{originalEcocashReference:string};
type Observation={environment:'sandbox';verified:false;status:string;responseCode?:string;ecocashReference?:string};
export interface SandboxPaymentProvider {
 initiate(transaction:EcoCashCharge):Promise<Observation>;
 lookup(transaction:Lookup):Promise<Observation>;
 refund(transaction:Refund):Promise<Observation>;
}

export class EcoCashSandbox implements SandboxPaymentProvider {
 private api:EcoCashOnlinePayments;
 constructor(config:EcoCashCredentials,transport=fetch){
  this.api=new EcoCashOnlinePayments('https://developers.ecocash.co.zw/sandbox/payment/v1',config,transport);
 }
 private observe(result:Awaited<ReturnType<EcoCashOnlinePayments['lookup']>>):Observation {
  return {
   environment:'sandbox',verified:false,status:result.transactionOperationStatus,
   responseCode:result.responseCode??result.ecocashResponseCode??undefined,
   ecocashReference:result.ecocashReference??undefined
  };
 }
 async initiate(charge:EcoCashCharge){return this.observe(await this.api.initiate(charge,'SHASPER deposit sandbox'));}
 async lookup(charge:Lookup){return this.observe(await this.api.lookup(charge));}
 async refund(charge:Refund){return this.observe(await this.api.refund(charge,'SHASPER deposit sandbox'));}
}
