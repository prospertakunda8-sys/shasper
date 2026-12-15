import {z} from 'zod';
const host='https://developers.ecocash.co.zw/sandbox/payment/v1';
const resultSchema=z.object({
 clientCorrelator:z.string(),referenceCode:z.string().optional(),
 endUserId:z.string().optional(),ecocashReference:z.string().nullish(),
 originalEcocashReference:z.string().nullish(),transactionOperationStatus:z.string(),
 responseCode:z.string().nullish(),ecocashResponseCode:z.string().nullish()
});
type Credentials={username:string;password:string;merchantCode:string;merchantPin:string;merchantNumber:string;terminalID:string;location:string;superMerchantName:string;merchantName:string};
type Transaction={clientCorrelator:string;referenceCode:string;endUserId:string;amount:number};
type Lookup=Pick<Transaction,'clientCorrelator'|'endUserId'>;
type Refund=Transaction&{originalEcocashReference:string};
type Observation={environment:'sandbox';verified:false;status:string;responseCode?:string;ecocashReference?:string};
export interface SandboxPaymentProvider {
 initiate(transaction:Transaction):Promise<Observation>;
 lookup(transaction:Lookup):Promise<Observation>;
 refund(transaction:Refund):Promise<Observation>;
}
const id=z.string().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/);
const subscriber=z.string().regex(/^7\d{8}$/);
export class EcoCashSandbox implements SandboxPaymentProvider{
 private config:Credentials;
 private transport:typeof fetch;
 constructor(config:Credentials,transport=fetch){this.config=config;this.transport=transport;}
 private async request(method:'GET'|'POST',path:string,expected:Lookup,body?:Record<string,unknown>):Promise<Observation>{
   const authorization='Basic '+Buffer.from(this.config.username+':'+this.config.password).toString('base64');
   const response=await this.transport(host+path,{method,redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:authorization,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   if(!response.ok)throw new Error('EcoCash sandbox returned HTTP '+response.status+'.');
   const result=resultSchema.parse(await response.json());
   if(result.clientCorrelator!==expected.clientCorrelator||(result.endUserId!==undefined&&result.endUserId!==expected.endUserId))throw new Error('EcoCash sandbox returned a different transaction identifier.');
   if(body?.originalEcocashReference&&body.originalEcocashReference!==result.originalEcocashReference)throw new Error('EcoCash sandbox returned a different original reference.');
   return {
     environment:'sandbox',verified:false,status:result.transactionOperationStatus,
     responseCode:result.responseCode??result.ecocashResponseCode??undefined,
     ecocashReference:result.ecocashReference??undefined
   };
 }
 private payment({...data}:Transaction,tranType:'MER'|'REF',originalEcocashReference?:string){
   const {username,password,...merchant}=this.config;
   void username; void password;
   return {clientCorrelator:id.parse(data.clientCorrelator),referenceCode:id.parse(data.referenceCode),endUserId:subscriber.parse(data.endUserId),tranType,
     ...merchant,countryCode:'ZW',
     ...(originalEcocashReference?{originalEcocashReference}:{}),
     paymentAmount:{charginginformation:{amount:z.number().int().positive().max(100000000).parse(data.amount)/100,currency:'USD',description:'SHASPER deposit sandbox'},
       chargeMetaData:tranType==='MER'?{channel:'WEB',purchaseCategoryCode:'Online Payment',onBeHalfOf:this.config.superMerchantName}:{channel:'WEB'}}
   };
 }
 initiate(data:Transaction){return this.request('POST','/transactions/amount/',data,this.payment(data,'MER'));}
 lookup(data:Lookup){return this.request('GET','/'+subscriber.parse(data.endUserId)+'/transactions/amount/'+id.parse(data.clientCorrelator),data);}
 refund(data:Refund){
   const original=z.string().min(6).max(80).regex(/^[A-Za-z0-9.-]+$/).parse(data.originalEcocashReference);
   return this.request('POST','/transactions/refund/',data,this.payment(data,'REF',original));
 }
}
