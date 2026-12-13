export function resendFailure(status:number,name:string,retryAfter:number,attempts:number){
 const quota=status===429&&/daily|monthly|quota/i.test(name);
 return {
  deferWithoutAttempt:quota&&attempts===1,
  delay:quota?3600:Number.isFinite(retryAfter)&&retryAfter>0?Math.min(43200,Math.max(5,retryAfter)):undefined,
  permanent:status>=400&&status<500&&![408,409,429].includes(status)
 };
}
