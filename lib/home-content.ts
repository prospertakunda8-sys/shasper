import {z} from 'zod';

export const bannerImages=['/images/hero.webp','/collection-1.webp','/collection-2.webp'] as const;
export const bannerLinks={'/shop':'All products','/shop?group=gaming':'Gaming','/shop?group=audio':'Audio','/shop?group=trending':'Trending','/shop?sort=newest':'New arrivals','/shop?sort=deals':'Deals','/how-it-works':'How reservations work','/about':'About SHASPER','/support':'Customer support'} as const;

const short=z.string().trim().min(1).max(72);
const paragraph=z.string().trim().min(1).max(360);
const slide=z.object({first:short,second:short,accent:short,tag:short,description:paragraph,
 image:z.union([z.enum(bannerImages),z.string().regex(/^\/api\/media\/[a-f0-9-]{36}$/i)]),href:z.enum(Object.keys(bannerLinks) as [keyof typeof bannerLinks]),link:short});
const titleCopy=z.object({title:short,copy:paragraph});
export const homeForm=z.object({announcement:z.string().trim().max(160),home:z.object({
 slides:z.array(slide).min(1).max(3),sections:z.object({categories:short,trending:short,newest:short,deals:short,recommended:short,process:short,faq:short,support:short,comments:short,newsletter:short}),
 perks:z.tuple([titleCopy,titleCopy,titleCopy,titleCopy]),steps:z.tuple([titleCopy,titleCopy,titleCopy]),faq:z.tuple([titleCopy,titleCopy]),
 supportCopy:paragraph,newsletterCopy:paragraph
})});
export type HomeContent=z.infer<typeof homeForm>['home'];

export const defaultHome:HomeContent={
 slides:[
  {first:'Upgrade',second:'Your',accent:'World.',tag:'Gaming & tech gadgets',description:'Gear worth getting excited about. Reserve your next upgrade with EcoCash and pay the balance on delivery.',image:bannerImages[0],href:'/shop',link:'Shop now'},
  {first:'Level up',second:'your',accent:'setup.',tag:'Gaming desk essentials',description:'Build a setup that feels like yours, from tactile keyboards to precision mice and immersive headsets.',image:bannerImages[1],href:'/shop?group=gaming',link:'Shop gaming'},
  {first:'Hear the',second:'whole',accent:'game.',tag:'Audio & everyday tech',description:'Find headphones and earbuds for your next match, commute or late-night session.',image:bannerImages[2],href:'/shop?group=audio',link:'Shop audio'}
 ],
 sections:{categories:'Shop by category',trending:'Trending gadgets',newest:'New arrivals',deals:'Featured deals',recommended:'Recommended gear',process:'How to order',faq:'Frequently asked questions',support:'Need a hand?',comments:'Customer comments',newsletter:'Stay ahead of the game.'},
 perks:[{title:'Deposit toward your order',copy:'Pay the balance on delivery'},{title:'Pay with EcoCash',copy:'Simple USD reservation'},{title:'Delivery across Zimbabwe',copy:'Track every step'},{title:'Dedicated support',copy:'Here when you need us'}],
 steps:[{title:'Add to cart and check out',copy:'Pick your product, enter your delivery details and choose how to get updates.'},{title:'Pay the EcoCash USD deposit',copy:'Use the account and amount shown after checkout. Submit your EcoCash reference so SHASPER can check the transfer.'},{title:'Track and pay the balance',copy:'Save your private order link. It shows payment review and delivery. Pay the remaining balance when your order arrives.'}],
 faq:[{title:'How does the deposit work?',copy:'Your deposit pays part of the product price. Your order page shows the balance and delivery fee due when your order arrives.'},{title:'How will I know when my order will arrive?',copy:'Use your private tracking link to see sourcing progress and the delivery window once it is confirmed.'}],
 supportCopy:'Get help with an EcoCash payment, a delivery or a product reservation.',newsletterCopy:'Get new gadget drops, gaming accessories, and exclusive offers in your inbox.'
};

export function homeForReservationTerms(home?:HomeContent):HomeContent{
 if(!home)return defaultHome;
 const perks:HomeContent['perks']=[...home.perks];
 const faq:HomeContent['faq']=[...home.faq];
 for(const [index, perk] of perks.entries()){
  if(perk.title==='Refundable deposits'){
   perks[index]={title:defaultHome.perks[0].title,copy:perk.copy==='Reserve with confidence'?defaultHome.perks[0].copy:perk.copy};
  }
 }
 for(const [index, question] of faq.entries()){
  if(question.title==='How do refundable deposits work?'){
   faq[index]={title:defaultHome.faq[0].title,copy:question.copy==='Your deposit reserves the product and counts toward the order total once verified. The order page shows your remaining balance.'?defaultHome.faq[0].copy:question.copy};
  }
 }
 return {...home,perks,faq};
}
