import {z} from 'zod';

export type EcoCashCredentials={
 username:string;password:string;merchantCode:string;merchantPin:string;merchantNumber:string;
 terminalID:string;location:string;superMerchantName:string;merchantName:string;
};
export type EcoCashCharge={
 clientCorrelator:string;referenceCode:string;endUserId:string;amount:number;
};
type Lookup=Pick<EcoCashCharge,'clientCorrelator'|'endUserId'>;
const id=z.string().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/);
const subscriber=z.string().regex(/^7\d{8}$/);
const reference=z.string().min(6).max(80).regex(/^[A-Za-z0-9.-]+$/);
const reportedAmount=z.object({amount:z.union([z.number(),z.string()]),currency:z.string()});
const resultSchema=z.object({
 clientCorrelator:z.string(),referenceCode:z.string().nullish(),
 endUserId:z.string().nullish(),ecocashReference:z.string().nullish(),
 originalEcocashReference:z.string().nullish(),transactionOperationStatus:z.string(),
 responseCode:z.string().nullish(),ecocashResponseCode:z.string().nullish(),
 paymentAmount:z.object({charginginformation:reportedAmount.optional(),chargingInformation:reportedAmount.optional()}).nullish()
});

export function ecoCashNumber(value:string){
 const result=subscriber.safeParse(value.trim().replace(/^(?:\+?263|0)/,''));
 return result.success?result.data:null;
}

export class EcoCashOnlinePayments {
 private base:string;
 private config:EcoCashCredentials;
 private transport:typeof fetch;
 constructor(base:string,config:EcoCashCredentials,transport=fetch){
  this.base=base;this.config=config;this.transport=transport;
 }

 private async request(method:'GET'|'POST',path:string,expected:Lookup,body?:Record<string,unknown>){
  const authorization='Basic '+Buffer.from(this.config.username+':'+this.config.password).toString('base64');
  const response=await this.transport(this.base+path,{
   method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{Authorization:authorization,'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
  });
  if(!response.ok)throw new Error('EcoCash returned HTTP '+response.status+'.');
  const result=resultSchema.safeParse(await response.json());
  if(!result.success)throw new Error('EcoCash returned an unrecognized transaction response.');
  const data=result.data;
  if(data.clientCorrelator!==expected.clientCorrelator||
     (data.endUserId!=null&&ecoCashNumber(data.endUserId)!==expected.endUserId))
   throw new Error('EcoCash returned a different transaction identifier.');
  if(body?.originalEcocashReference&&body.originalEcocashReference!==data.originalEcocashReference)
   throw new Error('EcoCash returned a different original reference.');
  return data;
 }

 private payment(charge:EcoCashCharge,description:string,tranType:'MER'|'REF',originalEcocashReference?:string){
  const {username,password,...merchant}=this.config;
  void username; void password;
  return {
   clientCorrelator:id.parse(charge.clientCorrelator),referenceCode:id.parse(charge.referenceCode),
   endUserId:subscriber.parse(charge.endUserId),tranType,...merchant,countryCode:'ZW',
   ...(originalEcocashReference?{originalEcocashReference}:{}),
   paymentAmount:{
    charginginformation:{amount:z.number().int().positive().max(100000000).parse(charge.amount)/100,currency:'USD',description},
    chargeMetaData:tranType==='MER'?{channel:'WEB',purchaseCategoryCode:'Online Payment',onBeHalfOf:merchant.superMerchantName}:{channel:'WEB'}
   }
  };
 }

 initiate(charge:EcoCashCharge,description:string){
  return this.request('POST','/transactions/amount/',charge,this.payment(charge,description,'MER'));
 }
 lookup(charge:Lookup){
  return this.request('GET','/'+subscriber.parse(charge.endUserId)+'/transactions/amount/'+id.parse(charge.clientCorrelator),charge);
 }
 refund(charge:EcoCashCharge&{originalEcocashReference:string},description:string){
  return this.request('POST','/transactions/refund/',charge,
   this.payment(charge,description,'REF',reference.parse(charge.originalEcocashReference)));
 }
}

export type EcoCashOutcome={state:'pending'|'failed'}|{state:'paid';reference:string};

export function ecoCashOutcome(result:Awaited<ReturnType<EcoCashOnlinePayments['lookup']>>,charge:EcoCashCharge):EcoCashOutcome{
 const code=result.responseCode??result.ecocashResponseCode;
 const status=result.transactionOperationStatus.trim().toLowerCase();
 const reported=result.paymentAmount?.charginginformation??result.paymentAmount?.chargingInformation;
 // A lookup can omit the amount. The authenticated response must echo all
 // three identifiers of our immutable USD charge before it can be credited.
 if(result.clientCorrelator!==charge.clientCorrelator||result.referenceCode!==charge.referenceCode||
    !result.endUserId||ecoCashNumber(result.endUserId)!==charge.endUserId||
    (reported&&(reported.currency!=='USD'||Number(reported.amount)!==charge.amount/100))){
  return {state:'pending'};
 }
 const paymentReference=reference.safeParse(result.ecocashReference);
 if(status==='charged'&&code==='00'&&paymentReference.success)return {state:'paid',reference:paymentReference.data};
 if(['failed','declined','rejected','cancelled'].includes(status)&&code&&/^\d{2,6}$/.test(code)&&Number(code)!==0&&!result.ecocashReference)
  return {state:'failed'};
 return {state:'pending'};
}
