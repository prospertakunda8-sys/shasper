import {flushNotifications} from './notifications';
import {flushEmail} from './email';
import {flushOrderSms} from './order-sms';
export async function flushCommunications(){
 const [telegram,email,sms]=await Promise.allSettled([flushNotifications(),flushEmail(),flushOrderSms()]);
 if(telegram.status==='rejected')console.error('SHASPER Telegram worker unavailable.');
 if(email.status==='rejected')console.error('SHASPER email worker unavailable.');
 if(sms.status==='rejected')console.error('SHASPER customer SMS worker unavailable.');
 return {telegram:telegram.status==='fulfilled'?telegram.value:{error:'Worker unavailable'},email:email.status==='fulfilled'?email.value:{error:'Worker unavailable'},sms:sms.status==='fulfilled'?sms.value:{error:'Worker unavailable'}};
}
