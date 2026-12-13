'use client';
import { useState,type FormEvent,type ReactNode } from 'react';
export async function api<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch(path,{method:body===undefined?'GET':'POST',cache:'no-store',...(body instanceof FormData?{body}:body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error??'Something went wrong. Please try again.');
 if(body!==undefined&&typeof BroadcastChannel!=='undefined'&&
    /^\/api\/admin\/(product|delete-product|archive-demo|category|delete-category|settings|storefront|comment)$/.test(path)){
   const channel=new BroadcastChannel('shasper-catalog');
   channel.postMessage('updated');
   channel.close();
 }
 return result as T;
}
export function Form({children,onSubmit,label,success,style='button primary',disabled=false}:{children:ReactNode;onSubmit:(data:FormData)=>Promise<unknown>;label:string;success?:string;style?:string;disabled?:boolean}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||disabled)return;
  const data=new FormData(e.currentTarget);setBusy(true);setMessage('');setError(false);
  try{await onSubmit(data);setMessage(success??'');}catch(e){setError(true);setMessage(e instanceof Error?e.message:'Please try again.');}finally{setBusy(false);}
 }
 return <form className="app-form" onSubmit={submit}>{children}{message&&<p role={error?'alert':'status'} className={error?'feedback error':'feedback'}>{message}</p>}<button className={style} disabled={busy||disabled}>{busy?'Please wait…':label}</button></form>;
}
export const val=(d:FormData,name:string)=>String(d.get(name)??'');
export const cents=(d:FormData,name:string)=>Math.round(Number(val(d,name))*100);
export function Field({label,name,defaultValue,placeholder,type='text',required=false,min,max,step,autoComplete,hint}:{label:string;name:string;defaultValue?:string|number;placeholder?:string;type?:string;required?:boolean;min?:string;max?:string;step?:string;autoComplete?:string;hint?:string}){
 return <div className="field"><label htmlFor={hint?name+'-described':undefined}><span>{label}</span><input id={hint?name+'-described':undefined} aria-describedby={hint?name+'-hint':undefined} name={name} defaultValue={defaultValue} placeholder={placeholder} type={type} required={required} min={min} max={max} step={step} autoComplete={autoComplete}/></label>{hint&&<small id={name+'-hint'} className="field-hint">{hint}</small>}</div>;
}
export function Area({name,label,defaultValue,hint,required=false}:{name:string;label:string;defaultValue?:string;hint?:string;required?:boolean}){return <div className="field"><label><span>{label}</span><textarea name={name} defaultValue={defaultValue} rows={3} required={required} aria-describedby={hint?name+'-hint':undefined}/></label>{hint&&<small className="field-hint" id={name+'-hint'}>{hint}</small>}</div>;}
