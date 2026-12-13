import { z } from 'zod';
import { availability,harareToday } from './domain';
export const text=(n:number)=>z.string().trim().max(n);
export const phone=z.string().trim().regex(/^(?:\+263|263|0)7[0-9]{8}$/,'Use a Zimbabwean mobile number.');
export const url=text(500).refine(s=>!s||/^https:\/\/[a-z0-9]/i.test(s),'Use an HTTPS link.');
export const email=z.email();
export const cents=z.coerce.number().int().min(0).max(100000000);
export const deposit=z.object({mode:z.enum(['percent','fixed']),value:cents}).refine(x=>x.mode==='fixed'||x.value<=100,'Percentage must be between 0 and 100.');
export const customer=z.object({name:text(100).min(2),phone,whatsapp:z.union([phone,z.literal('')]),city:text(80).min(2),suburb:text(80).min(2),address:text(300).min(6),email:z.union([email,z.literal('')]),instructions:text(500),updates:z.enum(['email','sms','tracking']).optional()})
 .refine(value=>value.updates!=='email'||Boolean(value.email),{message:'Enter an email address for order updates, or choose a different option.',path:['email']});
export const cart=z.array(z.object({id:z.uuid(),quantity:z.number().int().min(1).max(20),variant:text(70)})).min(1).max(35)
  .refine(lines=>new Set(lines.map(line=>line.id+'|'+line.variant)).size===lines.length,'Duplicate cart lines.');
export const request=z.object({lines:cart,coupon:text(30).optional()});
export const checkout=request.extend({customer,submission:z.uuid(),terms:z.literal(true)});
export const reference=text(40).min(6).regex(/^[a-zA-Z0-9.-]+$/,'Use the letters and numbers from the EcoCash transaction reference.').transform(x=>x.toUpperCase());
export const secureToken=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const slug=text(90).min(2).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const delivery=z.object({
 date:z.iso.date().refine(x=>x>=harareToday(),'Select today or a later date in Harare.'),start:z.iso.time({precision:-1}),end:z.iso.time({precision:-1}),
 address:text(300).min(6),instructions:text(500),message:text(350),fee:cents.optional()
}).refine(x=>x.end>x.start,'End time must be after start time.')
  .refine(x=>Date.parse(x.date+'T'+x.end+':00+02:00')>Date.now(),'Choose a delivery window that is still ahead.');
export const product=z.object({
 id:z.union([z.uuid(),z.literal('')]),slug,name:text(110).min(2),category:slug,price:cents,promo:cents.nullable(),demo:z.boolean(),archived:z.boolean(),
 data:z.object({brand:text(90),summary:text(180),description:text(5000),specs:text(2000),compatibility:text(500),condition:text(120),
 images:z.array(z.string().regex(/^\/api\/media\/[0-9a-f-]{36}$|^\/images\/[a-z0-9-]+\.webp$/)).max(12).min(1,'Add at least one product image.'),
 variants:z.array(text(70).min(1)).max(16).refine(x=>x.length===new Set(x).size,'Variant names must be unique.'),
 availability:z.enum(Object.keys(availability) as [keyof typeof availability]),deliveryDays:text(70).min(2),deliveryFee:cents,warranty:text(1000),
 deposit:deposit.optional(),tag:text(36).optional(),featured:z.boolean(),fresh:z.boolean(),supplierCost:cents
 })
}).refine(x=>x.promo===null||x.promo<=x.price,'Promotional price must be lower than the standard price.');
export type Checkout=z.infer<typeof checkout>;
