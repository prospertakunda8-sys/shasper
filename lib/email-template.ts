export type EmailContent={
 heading:string;
 body:string;
 action?:{label:string;path:string};
 unsubscribe?:string;
};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));
export function renderEmail(content:EmailContent,base:string,business?:{email?:string;address?:string}){
 const link=(path:string)=>new URL(path,base).href;
 const action=content.action,unsubscribe=content.unsubscribe;
 const address=business?.address??'', contact=business?.email??'';
 const text=[content.heading,content.body,action&&action.label+' '+link(action.path),'SHASPER — Upgrade Your World.',address,contact,unsubscribe&&'Unsubscribe '+link(unsubscribe)].filter(Boolean).join('\n\n');
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(content.heading)}</title></head><body style="margin:0;background:#0a101c;color:#edf3ff;font-family:Arial,sans-serif">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0a101c"><tr><td align="center" style="padding:30px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#111c31;border:1px solid #283c5f;border-radius:16px">
 <tr><td style="padding:28px 26px 12px"><img src="${escape(link('/mail-brand.png'))}" alt="SHASPER" width="36" height="36" style="vertical-align:middle;margin-right:10px"><strong style="font-size:20px;color:#fff">SHASPER</strong></td></tr>
 <tr><td style="padding:10px 26px 30px"><h1 style="font-size:28px;line-height:1.2;margin:8px 0 18px;color:#fff">${escape(content.heading)}</h1>
 ${content.body.split(/\n{2,}/).map(p=>`<p style="font-size:16px;line-height:1.65;color:#d6e2f7">${escape(p).replace(/\n/g,'<br>')}</p>`).join('')}
 ${action?`<p style="margin:26px 0 0"><a href="${escape(link(action.path))}" style="display:inline-block;padding:13px 20px;background:#1765ee;color:#fff;border-radius:7px;text-decoration:none;font-weight:bold">${escape(action.label)}</a></p>`:''}</td></tr>
 <tr><td style="padding:20px 26px;border-top:1px solid #283c5f;color:#a7b9d6;font-size:13px;line-height:1.6">SHASPER · Upgrade Your World.${address?'<br>'+escape(address):''}${contact?'<br>'+escape(contact):''}${unsubscribe?`<br><a href="${escape(link(unsubscribe))}" style="color:#9dc4ff">Unsubscribe</a>`:''}</td></tr>
 </table></td></tr></table></body></html>`;
 return {html,text};
}
