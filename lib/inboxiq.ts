type InboxCredentials={user:string;password:string;key:string};
export type TextJob={id:string;destination:string;message:string};

export async function sendInboxText(config:InboxCredentials,job:TextJob,request:typeof fetch=fetch){
 try{
  const response=await request('https://api.inboxiq.co.zw/api/v1/send-sms',{
   method:'POST',headers:{Authorization:'Basic '+Buffer.from(`${config.user}:${config.password}`).toString('base64'),key:config.key,'Content-Type':'application/json'},
   body:JSON.stringify({destination:job.destination,messageText:job.message}),signal:AbortSignal.timeout(6000)
  });
  if(!response.ok)return {status:response.status>=500?'review':'failed',error:'SMS provider returned HTTP '+response.status,reference:null};
  const data=await response.json() as {smsReference?:string;deliveryStatus?:string};
  if(typeof data.smsReference!=='string'||!data.smsReference)return {status:'review',error:'Acceptance could not be verified',reference:null};
  const accepted=['QUEUED_FOR_SENDING','SENT_AND_PENDING_DELIVERY','DELIVERED'].includes(data.deliveryStatus??'');
  const failed=['FAILED_TO_SEND','SENT_AND_DELIVERY_FAILED'].includes(data.deliveryStatus??'');
  return {status:accepted?'accepted':failed?'failed':'review',error:accepted?null:'Check delivery in InboxIQ',reference:data.smsReference};
 }catch{return {status:'review',error:'Response unavailable. Check InboxIQ before resending.',reference:null};}
}
