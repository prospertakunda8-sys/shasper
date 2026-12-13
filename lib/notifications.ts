import {query,transact} from './db';
const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat}=process.env;
export async function flushNotifications(){
 if(!token||!chat||!/^\d+:[A-Za-z0-9_-]+$/.test(token)) return {configured:false,processed:0};
 const batch=await transact(db=>query<{id:string;payload:string;attempts:number}>(
   "with due as (select id from public.notification_logs where status in ('pending','failed','sending') and due_at<=now() and attempts<8 order by due_at limit 12 for update skip locked) update public.notification_logs n set status='sending',attempts=attempts+1,due_at=now()+interval '10 minutes' from due where n.id=due.id returning n.id,n.payload,n.attempts",[],db));
 for(const item of batch){
   let ok=false;
   try{
     const resp=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text:item.payload.slice(0,3900),link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(7000)});
     ok=resp.ok&&(await resp.json()).ok===true;
   }catch{/* An unacknowledged message remains retryable. */}
   if(ok)await query("update public.notification_logs set status='sent',error=null where id=$1",[item.id]);
   else await query("update public.notification_logs set status=case when attempts>=8 then 'exhausted' else 'failed' end,error='Telegram did not acknowledge the message',due_at=now()+$2*interval '1 second' where id=$1",[item.id,Math.min(21600,30*2**item.attempts)]);
 }
 return {configured:true,processed:batch.length};
}
