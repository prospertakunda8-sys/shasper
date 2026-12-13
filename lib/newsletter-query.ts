export const consumeConfirmation=`update public.newsletter_subscriptions set status='confirmed',
 confirmed_at=now(),unsubscribed_at=null,confirmation_hash=null,confirmation_expires=null
 where status='pending' and confirmation_hash=$1 and confirmation_expires>now() returning email,subscriber_id`;
