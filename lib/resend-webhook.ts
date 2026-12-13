import {createHmac,timingSafeEqual} from 'node:crypto';
export function validResendSignature(body:string,headers:Headers,secret:string,now=Date.now()){
 const id=headers.get('svix-id'),timestamp=headers.get('svix-timestamp'),signature=headers.get('svix-signature');
 if(!id||!timestamp||!signature||!secret.startsWith('whsec_')||!/^\d+$/.test(timestamp))return false;
 if(Math.abs(now/1000-Number(timestamp))>300)return false;
 const key=Buffer.from(secret.slice(6),'base64');
 if(key.length<16)return false;
 const expected=createHmac('sha256',key).update(id+'.'+timestamp+'.'+body).digest();
 return signature.split(/\s+/).some(item=>{
  if(!item.startsWith('v1,'))return false;
  const actual=Buffer.from(item.slice(3),'base64');
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
 });
}
