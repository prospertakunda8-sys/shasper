import {randomUUID} from 'node:crypto';
import {after,NextResponse} from 'next/server';
import {z} from 'zod';
import {admin,hasOwnerRole} from '@/lib/auth';
import {query,transact} from '@/lib/db';
import {audit,manageOrder,saveProduct,products,categories,settings} from '@/lib/store';
import {orders,financials} from '@/lib/admin-data';
import {upload} from '@/lib/media';
import {flushCommunications} from '@/lib/communications';
import {campaignDraft,ownerUnsubscribe,saveCampaign,sendCampaign,sendCampaignTest} from '@/lib/newsletter';
import {homeForm} from '@/lib/home-content';
import {moderateComment,moderationInput} from '@/lib/storefront-comments';
import {failure,HttpError,limit,sameOrigin} from '@/lib/http';
import {cents,delivery,deposit,email,phone,product,reference,secureToken,slug,text,url} from '@/lib/validation';
import {runSandboxCheckout,sandboxCheckoutConfig} from '@/lib/ecocash-checkout-sandbox';
import {checkDirectOrderAsAdmin} from '@/lib/ecocash-checkout';
import {liveEcoCashConfig} from '@/lib/ecocash-live-config';
import {DEFAULT_DEPOSIT,depositFor,harareToday,orderLabels,orderBalance,unitPrice,type Category,type Settings} from '@/lib/domain';
type Context={params:Promise<{action:string}>};
const actionSchema=z.discriminatedUnion('type',[
 z.object({type:z.literal('verify'),decision:z.enum(['confirmed','rejected','clarification']),amount:cents,currency:text(3),checked:z.boolean()}),
 z.object({type:z.literal('move'),to:z.enum(Object.keys(orderLabels) as [keyof typeof orderLabels])}),
 z.object({type:z.literal('schedule'),delivery}),
 z.object({type:z.literal('balance'),amount:cents,checked:z.boolean()}),
 z.object({type:z.literal('refund'),ref:reference,checked:z.boolean(),amount:cents,currency:text(3)}),
 z.object({type:z.literal('note'),note:text(4000),supplierCost:cents,processingFee:cents})
]);
const ok=()=>NextResponse.json({ok:true});
const csvLine=(cells:unknown[])=>cells.map(cell=>{let value=String(cell??'');if(/^[\s]*[=+\-@\t\r]/.test(value))value="'"+value;return '"'+value.replaceAll('"','""')+'"';}).join(',');
export async function GET(_req:Request,{params}:Context){
 try{
  if(!(await admin()))throw new HttpError('Administrator sign-in required.',401);
  const action=(await params).action;
  let lines:unknown[][];
  if(action==='orders.csv'){
    lines=[['Reference','Status','Customer','City','Order USD','Deposit received USD','Balance USD','Created','Demo'],...(await orders()).map(o=>[o.reference,orderLabels[o.status],o.customer.name,o.customer.city,(o.subtotal+o.delivery_fee)/100,o.received/100,orderBalance(o)/100,o.created_at.toISOString(),o.demo])];
  }else if(action==='finance.csv'){
    const f=await financials();lines=[['Metric','USD'],...Object.entries(f).filter(([,v])=>typeof v==='number').map(([k,v])=>[k,(v as number)/100])];
  }else if(action==='newsletter.csv'){
    const contacts=await query<{email:string;status:string;consent_at:Date|null;consent_version:string;source:string;confirmed_at:Date|null;unsubscribed_at:Date|null}>('select email,status,consent_at,consent_version,source,confirmed_at,unsubscribed_at from public.newsletter_subscriptions order by created_at');
    lines=[['Email','Status','Consent at','Consent version','Source','Confirmed at','Unsubscribed at'],...contacts.map(n=>[n.email,n.status,n.consent_at?.toISOString(),n.consent_version,n.source,n.confirmed_at?.toISOString(),n.unsubscribed_at?.toISOString()])];
  }else throw new HttpError('Page unavailable.',404);
  return new Response(lines.map(csvLine).join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="shasper-'+action+'"','Cache-Control':'private,no-store'}});
 }catch(error){return failure(error);}
}
export async function POST(req:Request,{params}:Context){
 try{
  sameOrigin(req);
  const user=await admin();if(!user)throw new HttpError('Administrator sign-in required.',401);
  const actor=user.id,{action}=await params;
  await limit(req,'admin:'+actor,240);
  if(action==='upload'){
    const d=await req.formData(),file=d.get('file');
    if(!(file instanceof File))throw new Error('Choose an image.');
    return NextResponse.json({path:await upload(file,false)});
  }
  const body=await req.json();
  if(action==='ecocash-check'){
    const live=liveEcoCashConfig();
    if(!live)throw new HttpError('EcoCash status checks are temporarily unavailable.',503);
    const status=await checkDirectOrderAsAdmin(z.uuid().parse(body.id),live);
    if(status==='paid')after(async()=>{await flushCommunications();});
    return NextResponse.json({status},{headers:{'Cache-Control':'private, no-store'}});
  }
  if(action==='ecocash-sandbox-checkout'){
    const config=sandboxCheckoutConfig();
    if(!config)throw new HttpError('EcoCash checkout testing is unavailable.',404);
    if(actor!=='local-demo-owner')throw new HttpError('The demonstration owner must sign in.',403);
    const {token,operation}=z.object({token:secureToken,operation:z.enum(['start','lookup'])}).parse(body);
    await limit(req,'ecocash-sandbox-checkout',12);
    return NextResponse.json(await runSandboxCheckout(token,operation,config),{headers:{'Cache-Control':'private, no-store'}});
  }
  if(action==='storefront'){
    if(!await hasOwnerRole(actor))throw new HttpError('Only the owner can publish storefront content.',403);
    const {announcement,home}=homeForm.parse(body);
    const ids=[...new Set(home.slides.filter(slide=>slide.image.startsWith('/api/media/')).map(slide=>slide.image.split('/').pop()!))];
    await transact(async db=>{
      if(ids.length){
        const images=await query('select id from public.uploads where id=any($1::uuid[]) and not private',[ids],db);
        if(images.length!==ids.length)throw new Error('Choose a public picture uploaded for the storefront.');
      }
      await query('update public.store_settings set data=data||$1::jsonb where id=true',[JSON.stringify({banner:announcement||null,home})],db);
      await audit(db,actor,'storefront-published');
    });
    return ok();
  }
  if(action==='comment'){
    await moderateComment(moderationInput.parse(body),actor);return ok();
  }
  if(action==='newsletter-draft'){
    return NextResponse.json({id:await saveCampaign(campaignDraft.parse(body),actor)});
  }
  if(action==='newsletter-test'){
    const input=z.object({id:z.uuid(),recipient:text(254)}).parse(body);
    const result=await sendCampaignTest(input.id,user,input.recipient);
    after(async()=>{await flushCommunications();});
    return NextResponse.json(result);
  }
  if(action==='newsletter-send'){
    if(!await hasOwnerRole(actor))throw new HttpError('Only the store owner can approve a marketing send.',403);
    const input=z.object({id:z.uuid(),approved:z.literal(true),sendAt:z.iso.datetime().optional()}).parse(body);
    const result=await sendCampaign(input.id,actor,input.sendAt);
    after(async()=>{await flushCommunications();});
    return NextResponse.json(result);
  }
  if(action==='newsletter-withdraw'){
    await ownerUnsubscribe(z.uuid().parse(body.id),actor);return ok();
  }
  if(action==='order'){
    const data=z.object({id:z.uuid(),action:actionSchema}).parse(body);
    await manageOrder(data.id,data.action,actor);
    after(async()=>{await flushCommunications();});
    return ok();
  }
  if(action==='product'){
    const data=product.parse(body);
    return NextResponse.json({id:await saveProduct(data,actor)});
  }
  if(action==='delete-product'||action==='archive-demo'){
    await transact(async db=>{
      if(action==='archive-demo')await query('update public.products set archived=true where demo',[],db);
      else{
        const id=z.uuid().parse(body.id);
        const result=await query('delete from public.products p where p.id=$1 and not exists(select 1 from public.order_items i where i.product_id=p.id) returning p.id',[id],db);
        if(!result.length)throw new Error('Products on orders can be archived.');
      }
      await audit(db,actor,action,typeof body.id==='string'?body.id:null);
    });
    return ok();
  }
  if(action==='category'){
    const c=z.object({slug,name:text(100).min(2),image:slug,position:z.coerce.number().int().min(0).max(9999),hidden:z.boolean(),deposit:deposit.nullable()}).parse(body);
    await transact(async db=>{
      const config=await settings(db);
      for(const p of (await products({all:true,db})).filter(p=>p.category===c.slug&&!p.archived)){
        depositFor(unitPrice(p),p.data.deposit??c.deposit??config.deposit??DEFAULT_DEPOSIT);
      }
      await query('insert into public.categories(slug,name,position,image,hidden,deposit) values($1,$2,$3,$4,$5,$6) on conflict(slug) do update set name=excluded.name,position=excluded.position,image=excluded.image,hidden=excluded.hidden,deposit=excluded.deposit',[c.slug,c.name,c.position,c.image,c.hidden,c.deposit],db);
      await audit(db,actor,action,c.slug);
    });return ok();
  }
  if(action==='delete-category'){
    const id=slug.parse(body.id);
    await transact(async db=>{await query('delete from public.categories where slug=$1',[id],db);await audit(db,actor,action,id);});return ok();
  }
  if(action==='payment-settings'){
    if(!await hasOwnerRole(actor))throw new HttpError('Only the store owner can change the receiving account or approve live payments.',403);
    const s=z.object({name:text(100),phone:z.union([phone,z.literal('')]),instructions:text(1000),merchantCode:text(45),deposit,
      live:z.boolean(),policyApproved:z.boolean(),receivingApproved:z.boolean(),refundsApproved:z.boolean()}).parse(body);
    const changed=await transact(async db=>{
      const [current]=await query<{data:Settings}>('select data from public.store_settings where id for update',[],db);
      const changed=s.name!==(current.data.name??'')||s.phone!==(current.data.phone??'')||s.merchantCode!==(current.data.merchantCode??'')||s.instructions!==(current.data.instructions??'');
      const cat=await categories(db);
      for(const p of (await products({all:true,db})).filter(p=>!p.archived)){
        depositFor(unitPrice(p),p.data.deposit??cat.find((c:Category)=>c.slug===p.category)?.deposit??s.deposit);
      }
      if(!changed&&s.live&&(!s.name||!s.phone||!s.receivingApproved||!s.refundsApproved||!s.policyApproved)){
        throw new Error('Save the receiving account and approve the payment, refund and policy checks first.');
      }
      const approvedOn=s.policyApproved?(current.data.policyApproved&&current.data.policyApprovedOn?current.data.policyApprovedOn:harareToday()):null;
      const updated=changed?{...s,policyApprovedOn:approvedOn,receivingApproved:false,refundsApproved:false,live:false}:{...s,policyApprovedOn:approvedOn};
      await query('update public.store_settings set data=data||$1::jsonb where id',[updated],db);
      await audit(db,actor,action);
      return changed;
    });return NextResponse.json({changed});
  }
  if(action==='settings'){
    const s=z.object({support:text(100),email:z.union([email,z.literal('')]),whatsapp:z.union([phone,z.literal('')]),instagram:url,facebook:url,banner:text(150),funds:cents,
      businessAddress:text(400),deliveryAreas:text(500),refundTiming:text(300),warrantyTerms:text(600)}).parse(body);
    await transact(async db=>{
      const [current]=await query<{data:Settings}>('select data from public.store_settings where id for update',[],db);
      const policyChanged=(['businessAddress','deliveryAreas','refundTiming','warrantyTerms'] as const).some(field=>s[field]!== (current.data[field]??''));
      await query('update public.store_settings set data=data||$1::jsonb where id',[policyChanged?{...s,policyApproved:false,live:false}:s],db);
      await audit(db,actor,action);
    });return ok();
  }
  if(action==='coupon'){
    const c=z.object({code:text(30).min(3).regex(/^[A-Za-z0-9-]+$/),percent:z.coerce.number().int().min(1).max(90),active:z.boolean()}).parse(body);
    await transact(async db=>{
      await query('insert into public.coupons values($1,$2,$3) on conflict(code) do update set percent=excluded.percent,active=excluded.active',[c.code.toUpperCase(),c.percent,c.active],db);await audit(db,actor,action,c.code);
    });return ok();
  }
  if(action==='supplier'){
    const s=z.object({id:z.union([z.uuid(),z.literal('')]),name:text(120).min(2),phone:text(50),whatsapp:text(50),location:text(180),website:url,availability:text(180),estimate:text(80),notes:text(1600)}).parse(body);
    const {id,name,...data}=s,record=id||randomUUID();
    await transact(async db=>{
      await query('insert into public.suppliers values($1,$2,$3) on conflict(id) do update set name=excluded.name,data=excluded.data',[record,name,data],db);await audit(db,actor,action,record);
    });return ok();
  }
  if(action==='source'){
    const link=z.object({product:z.uuid(),supplier:z.uuid(),cost:cents}).parse(body);
    await transact(async db=>{
      await query('insert into public.product_suppliers values($1,$2,$3) on conflict(product_id,supplier_id) do update set cost=excluded.cost',[link.product,link.supplier,link.cost],db);await audit(db,actor,action,link.product);
    });return ok();
  }
  if(action==='expense'){
    const e=z.object({description:text(200).min(3),amount:cents.positive(),kind:z.enum(['operations','delivery'])}).parse(body),id=randomUUID();
    await transact(async db=>{
      await query('insert into public.expenses(id,description,amount,kind) values($1,$2,$3,$4)',[id,e.description,e.amount,e.kind],db);
      await query('insert into public.financial_ledger(id,kind,amount) values($1,$2,$3)',[randomUUID(),e.kind==='operations'?'operating_expense':'delivery_expense',e.amount],db);
      await audit(db,actor,action,id);
    });return ok();
  }
  throw new HttpError('Page unavailable.',404);
 }catch(error){return failure(error);}
}
