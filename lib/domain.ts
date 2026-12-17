export const availability = {available:'Available to order',stock:'In stock',confirm:'Supplier confirmation required',unavailable:'Temporarily unavailable',sold:'Sold out'} as const;
export type Availability = keyof typeof availability;
export type Deposit = { mode:'fixed'|'percent'; value:number };
export type Category = {slug:string;name:string;position:number;hidden:boolean;image:string;deposit:Deposit|null};
export type Product = {id:string;slug:string;name:string;category:string;price:number;promo:number|null;demo:boolean;archived:boolean;data:ProductData};
export type ProductData = {brand:string;summary:string;description:string;specs:string;compatibility:string;condition:string;images:string[];variants:string[];availability:Availability;deliveryDays:string;deliveryFee:number;warranty:string;deposit?:Deposit;tag?:string;featured?:boolean;fresh?:boolean;supplierCost?:number;};
export type Settings = {name?:string;phone?:string;instructions?:string;merchantCode?:string;support?:string;email?:string;whatsapp?:string;instagram?:string;facebook?:string;banner?:string;home?:import('./home-content').HomeContent;live?:boolean;policyApproved?:boolean;policyApprovedOn?:string;receivingApproved?:boolean;refundsApproved?:boolean;funds?:number;deposit?:Deposit;businessAddress?:string;deliveryAreas?:string;refundTiming?:string;warrantyTerms?:string};
export type CartLine={id:string;quantity:number;variant:string};
export type PricedLine = {id:string;name:string;slug:string;image:string;quantity:number;variant:string;price:number;deposit:number;deliveryFee:number;deliveryDays:string;demo:boolean};
export type Quote = {lines:PricedLine[];subtotal:number;deposit:number;deliveryFee:number;total:number;balance:number;discount:number};
export type OrderUpdateChannel='email'|'sms'|'tracking';
export type Customer={name:string;phone:string;whatsapp:string;city:string;suburb:string;address:string;email:string;instructions:string;updates?:OrderUpdateChannel};
export type Delivery={date:string;start:string;end:string;address:string;instructions:string;message:string;fee?:number};
export type PaymentMethod='manual'|'ecocash_direct';
export type ReceivingAccount={phone?:string;name?:string;instructions?:string;merchantCode?:string};
export type Order={id:string;reference:string;customer:Customer;status:State;payment_status:string;sourcing_status:string;delivery_status:string;refund_status:string;subtotal:number;deposit:number;delivery_fee:number;received:number;balance_received:number;refunded:number;supplier_cost:number;processing_fee:number;note:string;delivery:Delivery|null;demo:boolean;created_at:Date;completed_at:Date|null;sms_opt_out_at?:Date|null;payment_method?:PaymentMethod};
export const orderLabels = {
 awaiting_deposit:'Awaiting deposit',payment_review:'Awaiting payment verification',payment_rejected:'Payment rejected',
 deposit_confirmed:'Deposit confirmed',sourcing:'Sourcing product',sourced:'Product sourced',scheduled:'Delivery scheduled',
 out_for_delivery:'Out for delivery',delivered:'Delivered',completed:'Completed',supplier_unavailable:'Supplier unavailable',
 cancelled:'Cancelled',refund_requested:'Refund requested',refund_processing:'Refund processing',refunded:'Refunded'
} as const;
export type State=keyof typeof orderLabels;
export const transitions: Record<State,State[]> = {
 awaiting_deposit:['payment_review','cancelled'],payment_review:['deposit_confirmed','payment_rejected'],payment_rejected:['payment_review','cancelled'],
 deposit_confirmed:['sourcing','supplier_unavailable','refund_requested'],sourcing:['sourced','supplier_unavailable','refund_requested'],
 sourced:['scheduled','supplier_unavailable','refund_requested'],scheduled:['out_for_delivery','refund_requested','supplier_unavailable'],
 out_for_delivery:['delivered','scheduled'],delivered:['completed'],completed:[],supplier_unavailable:['refund_requested'],
 cancelled:[],refund_requested:['refund_processing'],refund_processing:['refunded'],refunded:[]
};
export const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export const unitPrice=(p:Product)=>p.promo??p.price;
export function depositFor(price:number, rule:Deposit):number {
  const amount=rule.mode==='percent'?Math.round(price*rule.value/100):rule.value;
  if (!Number.isSafeInteger(amount)||amount<0||amount>price) throw new Error('Deposit configuration exceeds the product price.');
  return amount;
}
export const DEFAULT_DEPOSIT:Deposit={mode:'percent',value:20};
export function quoteFor(lines:CartLine[], products:Product[],categories:Category[],settings:Settings,coupon=0):Quote{
  const priced=lines.map(line=>{
    const p=products.find(p=>p.id===line.id);
    if(!p||p.archived||!['available','stock','confirm'].includes(p.data.availability)) throw new Error('A product is currently unavailable.');
    const variants=p.data.variants;
    if(variants.length?!variants.includes(line.variant):!!line.variant) throw new Error('Choose a valid variant.');
    const original=unitPrice(p), price=Math.round(original*(100-coupon)/100);
    const rule=p.data.deposit??categories.find(c=>c.slug===p.category)?.deposit??settings.deposit??DEFAULT_DEPOSIT;
    const deposit=rule.mode==='percent'?depositFor(price,rule):Math.min(price,depositFor(original,rule));
    return {...line,name:p.name,slug:p.slug,image:p.data.images[0],price,deposit,demo:p.demo,deliveryFee:p.data.deliveryFee,deliveryDays:p.data.deliveryDays};
  });
  const subtotal=priced.reduce((s,p)=>s+p.price*p.quantity,0);
  const deposit=priced.reduce((s,p)=>s+p.deposit*p.quantity,0);
  const deliveryFee=Math.max(0,...priced.map(p=>p.deliveryFee));
  return {lines:priced,subtotal,deposit,deliveryFee,total:subtotal+deliveryFee,balance:subtotal+deliveryFee-deposit,
    discount:priced.reduce((s,p)=>s+(unitPrice(products.find(x=>x.id===p.id)!)-p.price)*p.quantity,0)};
}
export const harareToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const showDate=(value:string)=>new Intl.DateTimeFormat('en-ZW',{timeZone:'Africa/Harare',dateStyle:'long'}).format(new Date(value+'T12:00:00+02:00'));
export const orderBalance=(order:Pick<Order,'subtotal'|'delivery_fee'|'deposit'|'balance_received'|'status'>)=>['cancelled','refunded'].includes(order.status)?0:order.subtotal+order.delivery_fee-order.deposit-order.balance_received;
