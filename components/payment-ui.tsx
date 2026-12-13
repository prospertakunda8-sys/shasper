'use client';
import {useState} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {Check,Copy,ShieldCheck} from 'lucide-react';

export function CheckoutProgress({stage}:{stage:1|2|3}){
 const labels=['Delivery details','Pay your deposit','Order confirmation'];
 return <ol className="checkout-progress" aria-label="Checkout progress">{labels.map((label,index)=>{
  const number=index+1;
  return <li key={label} aria-current={stage===number?'step':undefined} className={stage===number?'current':stage>number?'complete':''}>
   <span className="step-marker">{stage>number?<Check aria-hidden size={15}/>:number}</span><span>{label}</span>
  </li>;
 })}</ol>;
}
export function CopyDetail({label,value,copyValue}:{label:string;value:string;copyValue?:string}){
 const [message,setMessage]=useState('');
 async function copy(){
  try{await navigator.clipboard.writeText(copyValue??value);setMessage(label+' copied.');}
  catch{setMessage('Select the value and copy it manually.');}
 }
 return <div className="copy-detail"><div><span>{label}</span><strong>{value}</strong></div><button className="button secondary" type="button" aria-label={'Copy '+label.toLowerCase()} onClick={copy}><Copy size={16} aria-hidden/> Copy</button>
 {message&&<small role="status">{message}</small>}</div>;
}
export function PaymentNotice({children,confirmed=false}:{children:React.ReactNode;confirmed?:boolean}){
 const reduced=useReducedMotion();
 return <motion.div initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:0.25}} className={'payment-notice'+(confirmed?' payment-confirmed':'')}><ShieldCheck size={21} aria-hidden/><div>{children}</div></motion.div>;
}
export function TrackingTimeline({entries}:{entries:{label:string;time:string}[]}){
 const reduced=useReducedMotion();
 return <ol className="tracking-timeline">{entries.map((entry,index)=><motion.li key={index} initial={reduced?false:{opacity:.3,x:-5}} animate={{opacity:1,x:0}} transition={{duration:.23,delay:reduced?0:Math.min(index,6)*.045}}><strong>{entry.label}</strong><small>{entry.time}</small></motion.li>)}</ol>;
}
