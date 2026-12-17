'use client';

import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import { createContext,useContext,useEffect,useRef,useState,type ReactNode,type FormEvent } from 'react';
import { AnimatePresence,motion,useReducedMotion } from 'motion/react';
import { ArrowRight,ArrowUpRight,Headphones,Search,UserRound,Heart,ShoppingBag,Menu,X,Truck,ShieldCheck,Wallet,ChevronLeft,ChevronRight,PackageCheck,Clock3,MapPin,Instagram,Facebook,Mail,SlidersHorizontal,Share2,Plus,Minus,Trash2,ZoomIn,Check,MessageCircle } from 'lucide-react';
import { availability,depositFor,DEFAULT_DEPOSIT,money,unitPrice, type Category,type Product,type Settings,type CartLine,type Quote,type OrderUpdateChannel } from '@/lib/domain';
import { api,Form,Field,Area,val } from './forms';
import {CollectionHero} from './hero';
import {NewsletterSignup} from './newsletter';
import {CheckoutProgress} from './payment-ui';
import {CustomerComments} from './customer-comments';
import {homeForReservationTerms} from '@/lib/home-content';
import type {PublicComment} from '@/lib/storefront-comments';

type Catalog={products:Product[];categories:Category[];settings:Settings};
type Shop=Catalog&{lines:CartLine[];wishes:string[];recent:string[];coupon:string;setCoupon:(x:string)=>void;wish:(id:string)=>void;add:(id:string,variant:string,quantity:number,open?:boolean)=>void;quantity:(id:string,variant:string,n:number)=>void;view:(id:string)=>void;ready:boolean;openCart:()=>void};
const Context=createContext<Shop|null>(null);
const useShop=()=>{const s=useContext(Context);if(!s)throw new Error('Missing storefront');return s;};
const read=<T,>(key:string,fallback:T):T=>{try{return JSON.parse(localStorage.getItem(key)??'null')??fallback;}catch{return fallback;}};
export function Brand(){return <Link href="/" className="brand"><img src="/brand.svg" alt="" width="36" height="36"/><span><strong>SHASPER</strong>{' '}<small>UPGRADE YOUR WORLD</small></span></Link>;}
export function ShopShell({children,catalog,accounts}:{children:ReactNode;catalog:Catalog;accounts:boolean}){
 const [lines,setLines]=useState<CartLine[]>([]),[wishes,setWishes]=useState<string[]>([]),[recent,setRecent]=useState<string[]>([]),[coupon,setCoupon]=useState(''),[ready,setReady]=useState(false),[drawer,setDrawer]=useState(false);
 const [accountWishes,setAccountWishes]=useState<string[]|null>(null);
 const [refreshedCatalog,setRefreshedCatalog]=useState<Catalog|null>(null);
 const pathname=usePathname();
 const reduce=useReducedMotion();
 useEffect(()=>{const id=requestAnimationFrame(()=>{setLines(read('shasper-cart',[]));setWishes(read('shasper-wishes',[]));setRecent(read('shasper-recent',[]));setCoupon(read('shasper-coupon',''));setReady(true);});return()=>cancelAnimationFrame(id);},[]);
 useEffect(()=>{if(ready){for(const [k,v] of Object.entries({cart:lines,wishes,recent,coupon}))localStorage.setItem('shasper-'+k,JSON.stringify(v));}},[ready,lines,wishes,recent,coupon]);
 useEffect(()=>{
  if(!ready||!pathname.startsWith('/pay/'))return;
  const token=sessionStorage.getItem('shasper-reservation-completed');
  if(pathname!=='/pay/'+token)return;
  const frame=requestAnimationFrame(()=>{
   setLines([]);setCoupon('');sessionStorage.removeItem('shasper-reservation-completed');
  });
  return()=>cancelAnimationFrame(frame);
 },[ready,pathname]);
 useEffect(()=>{
  let request:AbortController|undefined;
  async function refreshCatalog(){
   request?.abort();
   const current=new AbortController();
   request=current;
   try{
    const response=await fetch('/api/store/catalog',{cache:'no-store',signal:current.signal});
    if(response.ok){
     const next:Catalog=await response.json();
     if(!current.signal.aborted)setRefreshedCatalog(next);
    }
   }catch{/* Keep the last usable catalogue if the connection is interrupted. */}
  }
  const channel=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel('shasper-catalog');
  if(channel)channel.onmessage=refreshCatalog;
  window.addEventListener('focus',refreshCatalog);
  void refreshCatalog();
  return()=>{
   request?.abort();
   channel?.close();
   window.removeEventListener('focus',refreshCatalog);
  };
 },[pathname]);
 useEffect(()=>{if(!ready)return;const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')setDrawer(false);};document.addEventListener('keydown',handle);return()=>document.removeEventListener('keydown',handle);},[ready]);
 useEffect(()=>{
  if(!accounts)return;
  let active=true;
  api<{signedIn:boolean;ids:string[]}>('/api/store/wishlist').then(
   account=>{if(active)setAccountWishes(account.signedIn?account.ids:null);},
   ()=>{if(active)setAccountWishes(null);}
  );
  return()=>{active=false;};
 },[accounts,pathname]);
 function quantity(id:string,variant:string,n:number){setLines(old=>old.map(x=>x.id===id&&x.variant===variant?{...x,quantity:Math.min(20,n)}:x).filter(x=>x.quantity>0));}
 function add(id:string,variant:string,quantity:number,open=true){setLines(old=>old.some(x=>x.id===id&&x.variant===variant)?old.map(x=>x.id===id&&x.variant===variant?{...x,quantity:Math.min(20,x.quantity+quantity)}:x):[...old,{id,variant,quantity}]);if(open)setDrawer(true);}
 function wish(id:string){
  if(!accountWishes){setWishes(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);return;}
  const saved=!accountWishes.includes(id);
  const pending=saved?[...accountWishes,id]:accountWishes.filter(value=>value!==id);
  setAccountWishes(pending);
  api('/api/store/wishlist',{id,saved}).catch(()=>setAccountWishes(current=>current===pending?accountWishes:current));
 }
 function view(id:string){setRecent(old=>old[0]===id?old:[id,...old.filter(x=>x!==id)].slice(0,8));}
 return <Context.Provider value={{...(refreshedCatalog??catalog),lines,wishes:accountWishes??wishes,recent,coupon,setCoupon,wish,add,quantity,view,ready,openCart:()=>setDrawer(true)}}>
  <a href="#main" className="skip-link">Skip to content</a><Header/><main id="main" tabIndex={-1}>{children}</main><Footer/>
  {(refreshedCatalog??catalog).settings.whatsapp&&<a className="whatsapp-float" aria-label="Contact SHASPER on WhatsApp" href={'https://wa.me/'+(refreshedCatalog??catalog).settings.whatsapp!.replace(/\D/g,'').replace(/^0/,'263')+'?text='+encodeURIComponent('Hello SHASPER, I would like help with a product or reservation.')} target="_blank" rel="noreferrer"><MessageCircle size={21}/><span>WhatsApp support</span></a>}
  <AnimatePresence>{drawer&&<motion.div className="drawer-overlay" initial={{opacity:reduce?1:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setDrawer(false)}><motion.aside role="dialog" aria-modal="true" aria-label="Shopping cart" initial={{x:reduce?0:'100%'}} animate={{x:0}} exit={{x:'100%'}} transition={{type:'tween',duration:reduce?0:0.22}} className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><h2>Your cart</h2><button className="icon-btn" aria-label="Close cart" onClick={()=>setDrawer(false)} autoFocus><X size={21}/></button></div><CartContent drawer onNavigate={()=>setDrawer(false)}/></motion.aside></motion.div>}</AnimatePresence>
 </Context.Provider>;
}
const nav=[['Home','/'],['Gaming','/shop?group=gaming'],['Audio','/shop?group=audio'],['Consoles','/shop?category=playstation'],['Accessories','/shop?group=accessories'],['LED & RGB','/shop?group=lighting'],['Trending','/shop?group=trending']];
function Header(){
 const {products,lines,wishes,openCart,settings}=useShop(), router=useRouter();
 const pathname=usePathname();
 const [search,setSearch]=useState(''),[focused,setFocused]=useState(false),[menu,setMenu]=useState(false);
 const suggestions=search.trim()?products.filter(p=>(p.name+' '+p.data.brand+' '+p.data.summary).toLowerCase().includes(search.toLowerCase())).slice(0,5):[];
 function run(e:FormEvent){e.preventDefault();router.push('/shop'+(search.trim()?'?q='+encodeURIComponent(search.trim()):''));setFocused(false);setMenu(false);}
 const count=lines.reduce((sum,x)=>sum+x.quantity,0);
 return <header><div className="announcement"><div className="shell announce-inner"><span><span className="status-dot"/> {settings.banner||'Reserve with EcoCash · Pay the balance on delivery'}</span><span className="announce-region"><MapPin size={13}/> Zimbabwe <b>USD</b></span></div></div>
 <div className="identity-row shell"><button className="icon-btn menu-trigger" aria-label={menu?'Close navigation':'Open navigation'} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button><Brand/>
 <form className="search" role="search" onSubmit={run}><Search size={17}/><input aria-label="Search products" value={search} placeholder="Search gadgets, gaming gear and more…" onFocus={()=>setFocused(true)} onBlur={e=>{if(!e.currentTarget.form?.contains(e.relatedTarget))setFocused(false);}} onKeyDown={e=>{if(e.key==='Escape')setFocused(false);}} onChange={e=>setSearch(e.target.value)}/><button type="submit" aria-label="Submit search"><ArrowRight size={16}/></button>
 {focused&&suggestions.length>0&&<div className="suggestions">{suggestions.map(p=><Link key={p.id} href={'/product/'+p.slug} onClick={()=>setFocused(false)}><img src={p.data.images[0]} alt=""/><span>{p.name}</span><strong>{money(unitPrice(p))}</strong></Link>)}</div>}</form>
 <div className="header-links"><Link href="/account" className="icon-btn" aria-label="Customer account"><UserRound size={21}/></Link><Link href="/wishlist" className="icon-btn header-wish" aria-label={'Wishlist, '+wishes.length+' items'}><Heart size={21}/></Link><button type="button" className="icon-btn cart-icon" onClick={openCart} aria-label={'Shopping cart, '+count+' items'}><ShoppingBag size={21}/>{count>0&&<b>{count}</b>}</button></div></div>
 <div className={'nav-row '+(menu?'nav-open':'')}><nav className="shell" aria-label="Store navigation">{nav.map(([name,href])=><Link key={name} href={href} className={href==='/'&&pathname==='/'?'nav-home':''} onClick={()=>setMenu(false)}>{name}</Link>)}<Link href="/wishlist" className="mobile-wish" onClick={()=>setMenu(false)}>Wishlist</Link><Link href="/track" className="track-link" onClick={()=>setMenu(false)}><PackageCheck size={17}/> Track order</Link></nav></div></header>;
}
const perkIcons=[ShieldCheck,Wallet,Truck,Headphones];
const stepIcons=[ShoppingBag,Wallet,Truck];
const highlighted=[['controllers','Controllers','controller'],['keyboards','Keyboards','keyboard'],['headsets','Headsets','headset'],['earbuds','Earbuds','earbuds'],['playstation','Consoles','console'],['led','LED & RGB','rgb']];
export function Home({comments}:{comments:PublicComment[]}){
 const {products,categories,settings}=useShop();
 const content=homeForReservationTerms(settings.home);
 const bySlug=(slugs:string[])=>slugs.flatMap(s=>products.filter(p=>p.slug===s));
 const featured=bySlug(['apex-wireless-controller','flux-75-mechanical-keyboard','pulse-gaming-headset','echo-wireless-earbuds']);
 const remaining=products.filter(p=>p.data.featured&&!featured.includes(p));
 const trending=[...featured,...remaining].slice(0,4);
 return <><div className="shell hero-wrap"><CollectionHero collections={content.slides}/>
 <div className="perks">{content.perks.map(({title,copy},i)=>{const Icon=perkIcons[i];return <div className="perk" key={i}><span className="perk-icon"><Icon size={20}/></span><div><strong>{title}</strong><small>{copy}</small></div></div>;})}</div></div>
 <section className="shell section"><SectionHead title={content.sections.categories} href="/shop" link="View all categories"/><div className="category-grid">{highlighted.filter(([slug])=>categories.some(c=>c.slug===slug)).map(([slug,label,image])=><Link className="category-tile" href={'/shop?category='+slug} key={slug}><img src={'/images/'+image+'.webp'} alt="" loading="lazy"/><strong>{label}</strong><ChevronRight size={15}/></Link>)}</div></section>
 <section className="shell section"><SectionHead title={content.sections.trending} href="/shop?group=trending" link="Explore trending"/><ProductGrid products={trending}/></section>
 <section className="shell process section" id="how-it-works"><div><div className="eyebrow">THE SHASPER RESERVATION</div><h2>{content.sections.process}</h2><Link className="text-link" href="/how-it-works">How reservations work <ArrowUpRight size={15}/></Link></div><div className="steps">{content.steps.map(({title,copy},i)=>{const Icon=stepIcons[i];return <div key={i}><Icon size={22}/><strong>{title}</strong><small>{copy}</small></div>;})}</div></section>
 <section className="shell section"><SectionHead title={content.sections.newest} href="/shop?sort=newest" link="Shop new arrivals"/><ProductGrid products={products.filter(p=>p.data.fresh).slice(0,4)}/></section>
 <section className="shell section"><SectionHead title={content.sections.deals} href="/shop?sort=deals" link="Shop deals"/><ProductGrid products={products.filter(p=>p.promo!==null).slice(0,4)}/></section>
 <section className="shell section"><SectionHead title={content.sections.recommended} href="/shop" link="Browse all gear"/><ProductGrid products={products.filter(p=>p.data.featured&&!trending.includes(p)).slice(0,4)}/></section>
 <section className="shell section bottom-info"><div><h2>{content.sections.faq}</h2>{content.faq.map(({title,copy},i)=><details key={i}><summary>{title}</summary><p>{copy}</p></details>)}<Link className="text-link" href="/faq">More answers <ArrowUpRight size={15}/></Link></div><div><h2>{content.sections.support}</h2><p>{content.supportCopy}</p><Link href="/support" className="button secondary"><MessageCircle size={17}/> Customer support</Link><div className="support-links"><Link href="/payment">Payment information</Link><Link href="/delivery">Delivery information</Link><Link href="/refunds">Refund policy</Link></div></div></section>
 <CustomerComments comments={comments} title={content.sections.comments}/><NewsletterSignup title={content.sections.newsletter} copy={content.newsletterCopy}/></>;
}
function Footer(){
 const {settings}=useShop();
 return <footer className="footer"><div className="shell footer-grid"><div><Brand/><p>Gaming essentials and everyday tech, sourced for customers in Zimbabwe.</p><div className="social">{settings.instagram&&<a href={settings.instagram} aria-label="Instagram"><Instagram size={18}/></a>}{settings.facebook&&<a href={settings.facebook} aria-label="Facebook"><Facebook size={18}/></a>}{settings.email&&<a href={'mailto:'+settings.email} aria-label="Email"><Mail size={18}/></a>}</div></div>
 <div><strong>Shop</strong><Link href="/shop">All products</Link><Link href="/shop?group=gaming">Gaming</Link><Link href="/shop?group=audio">Audio</Link><Link href="/about">About SHASPER</Link></div><div><strong>Help</strong><Link href="/track">Track an order</Link><Link href="/delivery">Delivery information</Link><Link href="/refunds">Refunds &amp; cancellations</Link><Link href="/support">Customer support</Link></div>
 <div className="newsletter"><strong>Stay in the loop</strong><Link className="text-link" href="/#newsletter-title"><Mail size={16}/> SHASPER newsletter</Link></div></div>
 <div className="shell footer-base"><span>© {new Date().getFullYear()} SHASPER</span><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/warranty">Warranty</Link></div><span>Zimbabwe · USD</span></div></footer>;
}
function SectionHead({title,href,link}:{title:string;href?:string;link?:string}){return <div className="section-head"><h2>{title}</h2>{href&&<Link className="text-link" href={href}>{link} <ArrowUpRight size={14}/></Link>}</div>;}
function ProductGrid({products}:{products:Product[]}){return <div className="product-grid">{products.map(p=><ProductCard key={p.id} p={p}/>)}</div>;}
function displayDeposit(p:Product,categories:Category[],settings:Settings){
 try{return depositFor(unitPrice(p),p.data.deposit??categories.find(c=>c.slug===p.category)?.deposit??settings.deposit??DEFAULT_DEPOSIT);}catch{return null;}
}
function ProductCard({p}:{p:Product}){
 const {wish,wishes,categories,settings}=useShop(), deposit=displayDeposit(p,categories,settings);
 const href='/product/'+p.slug, disabled=['unavailable','sold'].includes(p.data.availability);
 const tag=p.demo&&/bestseller|popular|deal/i.test(p.data.tag??'')?'Demo listing':p.data.tag;
 return <article className="product-card"><div className="card-photo"><Link href={href} tabIndex={-1} aria-hidden="true"><img src={p.data.images[0]} alt="" loading="lazy"/></Link>{tag&&<span className={'product-tag '+(p.promo!==null&&!p.demo?'deal':'')}>{tag}</span>}<button className={'wish-icon '+(wishes.includes(p.id)?'selected':'')} aria-pressed={wishes.includes(p.id)} aria-label={'Save '+p.name} onClick={()=>wish(p.id)}><Heart size={18} fill={wishes.includes(p.id)?'currentColor':'none'}/></button></div>
 <div className="card-body"><small className={'product-status '+(disabled?'muted':'')}><span/>{availability[p.data.availability]}{p.demo&&' · Demo'}</small><h3><Link href={href}>{p.name}</Link></h3><p>{p.data.summary}</p>
 <div className="card-price"><strong>{money(unitPrice(p))}</strong>{p.promo!==null&&<del>{money(p.price)}</del>}</div><div className="card-deposit">{deposit!==null?money(deposit)+' deposit today':'Deposit unavailable'}</div>
 <div className="card-delivery"><Clock3 size={14}/>{p.data.deliveryDays}</div><Link className="button card-button" href={href}>{disabled?'View product':'Reserve now'} <ArrowRight size={15}/></Link></div></article>;
}
const groups:Record<string,string[]>={gaming:['controllers','playstation','xbox','keyboards','mice','kits','headsets'],audio:['headsets','headphones','earbuds','speakers'],accessories:['charging','power','phone','computer','watches'],lighting:['led','rgb']};
export function CatalogPage({initial}:{initial:Record<string,string|undefined>}){
 const key=JSON.stringify(initial);
 return <CatalogFilters key={key} initial={initial}/>;
}
function CatalogFilters({initial}:{initial:Record<string,string|undefined>}){
 const {products,categories}=useShop();
 const [q,setQ]=useState(initial.q??''),[category,setCategory]=useState(initial.category??''),[brand,setBrand]=useState(''),[stock,setStock]=useState(''),[sort,setSort]=useState(initial.sort??''),[max,setMax]=useState(''),[page,setPage]=useState(1),[filters,setFilters]=useState(false),[group,setGroup]=useState(initial.group??'');
 const list=products.filter(p=>(!group||(group==='trending'?p.data.featured:groups[group]?.includes(p.category)))&&(!category||category===p.category)&&(!brand||brand===p.data.brand)&&(!stock||stock===p.data.availability)&&(!max||unitPrice(p)<=Number(max)*100)&&(!q||[p.name,p.data.brand,p.data.summary].join(' ').toLowerCase().includes(q.toLowerCase()))&&(sort!=='deals'||p.promo!==null));
 if(sort==='low')list.sort((a,b)=>unitPrice(a)-unitPrice(b));
 if(sort==='high')list.sort((a,b)=>unitPrice(b)-unitPrice(a));
 if(sort==='newest')list.sort((a,b)=>Number(!!b.data.fresh)-Number(!!a.data.fresh));
 if(sort==='deals')list.sort((a,b)=>(b.price-unitPrice(b))-(a.price-unitPrice(a)));
 const pages=Math.max(1,Math.ceil(list.length/12)),selectedPage=Math.min(page,pages);
 const categoryName=categories.find(c=>c.slug===category)?.name;
 return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link><ChevronRight size={13}/> Shop</div><div className="interior-heading"><div className="eyebrow">SHOP SHASPER</div><h1>{categoryName??(group==='trending'?'Trending gadgets':'Gaming & tech gear')}</h1><p>See how much you pay upfront and what is due on delivery.</p></div>
 <div className="catalog-layout"><button className="button secondary filter-toggle" onClick={()=>setFilters(!filters)}><SlidersHorizontal size={17}/> Filters</button>
 <aside className={'filter-panel panel '+(filters?'filters-open':'')}><h2><SlidersHorizontal size={17}/> Filters</h2><label className="field">Search<input value={q} onChange={e=>{setQ(e.target.value);setPage(1);}} placeholder="Search products"/></label>
 <label className="field">Category<select value={category} onChange={e=>{setCategory(e.target.value);setGroup('');setPage(1);}}><option value="">All categories</option>{categories.map(c=><option value={c.slug} key={c.slug}>{c.name}</option>)}</select></label>
 <label className="field">Brand<select value={brand} onChange={e=>{setBrand(e.target.value);setPage(1);}}><option value="">All brands</option>{[...new Set(products.map(p=>p.data.brand))].filter(Boolean).sort().map(b=><option key={b}>{b}</option>)}</select></label>
 <label className="field">Availability<select value={stock} onChange={e=>{setStock(e.target.value);setPage(1);}}><option value="">All availability</option>{Object.entries(availability).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <label className="field">Maximum price (USD)<input type="number" min="0" value={max} placeholder="Any price" onChange={e=>{setMax(e.target.value);setPage(1);}}/></label><button className="button secondary" onClick={()=>{setQ('');setCategory('');setBrand('');setStock('');setSort('');setMax('');setGroup('');setPage(1);}}>Clear filters</button></aside>
 <section><div className="catalog-bar"><span>{list.length} {list.length===1?'product':'products'}</span><label>Sort by <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="">Featured</option><option value="newest">New arrivals</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="deals">Deals</option></select></label></div>
 {list.length?<ProductGrid products={list.slice((selectedPage-1)*12,selectedPage*12)}/>:<div className="panel empty"><Search/><h2>No matching products</h2><p>Try another search or clear the filters.</p></div>}
 {pages>1&&<div className="pagination"><button className="icon-btn" aria-label="Previous page" disabled={selectedPage<=1} onClick={()=>{setPage(selectedPage-1);window.scrollTo(0,0);}}><ChevronLeft/></button><span>Page {selectedPage} of {pages}</span><button className="icon-btn" aria-label="Next page" disabled={selectedPage>=pages} onClick={()=>{setPage(selectedPage+1);window.scrollTo(0,0);}}><ChevronRight/></button></div>}</section></div></div>;
}
export function ProductPage({initial}:{initial:Product}){
 const {products,categories,settings,add,wishes,wish,recent,view}=useShop(), router=useRouter();
 const p=products.find(p=>p.id===initial.id)??initial;
 const [variant,setVariant]=useState(p.data.variants[0]??''),[n,setN]=useState(1),[image,setImage]=useState(0),[zoom,setZoom]=useState(false),[shared,setShared]=useState(false);
 const activeImage=Math.min(image,p.data.images.length-1),count=p.data.images.length;
 const gesture=useRef<{x:number;y:number}|null>(null),swiped=useRef(false);
 const changeImage=(offset:number)=>setImage((activeImage+offset+count)%count);
 const swipe={
  onPointerDown:(e:React.PointerEvent<HTMLElement>)=>{swiped.current=false;if(e.pointerType==='touch')gesture.current={x:e.clientX,y:e.clientY};},
  onPointerUp:(e:React.PointerEvent<HTMLElement>)=>{
   const start=gesture.current;gesture.current=null;
   if(!start||count<2)return;
   const dx=e.clientX-start.x,dy=e.clientY-start.y;
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3){swiped.current=true;changeImage(dx<0?1:-1);}
  },
  onPointerCancel:()=>{gesture.current=null;}
 };
 useEffect(()=>{const id=requestAnimationFrame(()=>view(p.id));return()=>cancelAnimationFrame(id);});
 const price=unitPrice(p),dep=displayDeposit(p,categories,settings),disabled=['unavailable','sold'].includes(p.data.availability)||dep===null;
 const related=products.filter(x=>x.id!==p.id&&x.category===p.category).concat(products.filter(x=>x.category!==p.category&&x.data.featured)).slice(0,4);
 const previous=recent.flatMap(id=>products.filter(x=>x.id===id&&id!==p.id)).slice(0,4);
 async function share(){try{if(navigator.share){await navigator.share({title:p.name,url:location.href});}else{await navigator.clipboard.writeText(location.href);setShared(true);}}catch{/* Share may be dismissed. */}}
 return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link><ChevronRight size={13}/><Link href="/shop">Shop</Link><ChevronRight size={13}/>{p.name}</div><div className="product-detail">
 <div><button className="detail-gallery" aria-label="Zoom product image" {...swipe} onClick={()=>{if(!swiped.current)setZoom(true);swiped.current=false;}}><img src={p.data.images[activeImage]} alt={p.name}/><span><ZoomIn size={20}/></span></button>{count>1&&<div className="thumbnails">{p.data.images.map((path,i)=><button key={path+i} aria-label={'View product image '+(i+1)} aria-pressed={i===activeImage} onClick={()=>setImage(i)}><img src={path} loading="lazy" alt=""/></button>)}</div>}</div>
 <div className="detail-info"><div className="eyebrow">{p.data.brand}{p.demo&&' · DEMONSTRATION PRODUCT'}</div><h1>{p.name}</h1><div className="product-status"><span/>{availability[p.data.availability]}</div><p>{p.data.description||p.data.summary}</p>
 <div className="detail-price">{money(price)} {p.promo!==null&&<del>{money(p.price)}</del>}</div><div className="pricing-box panel"><div><span>Deposit toward product price</span><strong className="green">{dep===null?'Unavailable':money(dep*n)}</strong></div><div><span>Remaining product balance</span><strong>{dep===null?'—':money((price-dep)*n)}</strong></div><div><span>Delivery fee</span><strong>{money(p.data.deliveryFee)}</strong></div><div><span>Estimated delivery</span><strong>{p.data.deliveryDays}</strong></div></div>
 <div className="detail-select">{p.data.variants.length>0&&<label className="field">Variant<select value={variant} onChange={e=>setVariant(e.target.value)}>{p.data.variants.map(v=><option key={v}>{v}</option>)}</select></label>}<label className="field">Quantity<Quantity n={n} set={setN}/></label></div>
 <div className="reserve-buttons"><button className="button primary" disabled={disabled} onClick={()=>{add(p.id,variant,n,false);router.push('/checkout');}}><Wallet size={18}/> Reserve with EcoCash{dep!==null&&<span className="reserve-deposit">{money(dep*n)} today</span>}</button><button className="button secondary" disabled={disabled} onClick={()=>add(p.id,variant,n)}><ShoppingBag size={17}/> Add to cart</button></div>
 <div className="detail-actions"><button className="text-link" aria-pressed={wishes.includes(p.id)} onClick={()=>wish(p.id)}><Heart size={17} fill={wishes.includes(p.id)?'currentColor':'none'}/> {wishes.includes(p.id)?'Saved to wishlist':'Add to wishlist'}</button><button className="text-link" onClick={share}><Share2 size={17}/> {shared?'Link copied':'Share'}</button><Link href="/support" className="text-link"><Headphones size={17}/> Support</Link></div>
 <div className="accordions"><details open><summary>Specifications &amp; compatibility</summary><p>{p.data.specs||'Ask SHASPER for specifications.'}</p><p>{p.data.compatibility}</p><p>{p.data.condition}</p></details><details><summary>Warranty &amp; refunds</summary><p>{p.data.warranty}</p><Link className="text-link" href="/refunds">Refund terms</Link></details></div></div></div>
 {zoom&&<div className="zoom-overlay" role="dialog" aria-modal="true" aria-label="Product image" onClick={()=>setZoom(false)} onKeyDown={e=>{if(e.key==='Escape')setZoom(false);if(e.key==='ArrowLeft')changeImage(-1);if(e.key==='ArrowRight')changeImage(1);}}><button aria-label="Close zoom" className="icon-btn" onClick={()=>setZoom(false)} autoFocus><X/></button><img {...swipe} src={p.data.images[activeImage]} alt={p.name} onClick={e=>e.stopPropagation()}/>{count>1&&<div className="zoom-nav" onClick={e=>e.stopPropagation()}><button className="icon-btn" type="button" aria-label="Previous product image" onClick={()=>changeImage(-1)}><ChevronLeft/></button><span>{activeImage+1} / {count}</span><button className="icon-btn" type="button" aria-label="Next product image" onClick={()=>changeImage(1)}><ChevronRight/></button></div>}</div>}
 <section className="section"><SectionHead title="Related products"/><ProductGrid products={related}/></section>{previous.length>0&&<section className="section"><SectionHead title="Recently viewed"/><ProductGrid products={previous}/></section>}</div>;
}
function Quantity({n,set}:{n:number;set:(n:number)=>void}){return <span className="quantity"><button type="button" aria-label="Decrease quantity" disabled={n<=1} onClick={()=>set(n-1)}><Minus size={15}/></button><span>{n}</span><button type="button" aria-label="Increase quantity" disabled={n>=20} onClick={()=>set(n+1)}><Plus size={15}/></button></span>;}
function useQuote(){
 const {lines,coupon,ready}=useShop();
 const [value,setValue]=useState<{key:string;quote?:Quote;error?:string}>({key:''});
 const key=JSON.stringify({lines,coupon});
 useEffect(()=>{if(!ready||!lines.length)return;let active=true;api<Quote>('/api/store/quote',JSON.parse(key)).then(quote=>{if(active)setValue({key,quote});},e=>{if(active)setValue({key,error:e.message});});return()=>{active=false;};},[key,lines.length,ready]);
 return {quote:value.key===key?value.quote:undefined,error:value.key===key?value.error:undefined};
}
function Summary({quote}:{quote:Quote}){
 return <div className="summary-lines"><div><span>Product total</span><strong>{money(quote.subtotal)}</strong></div>{quote.discount>0&&<div><span>Coupon savings</span><strong>{money(quote.discount)}</strong></div>}<div><span>Delivery fee</span><strong>{money(quote.deliveryFee)}</strong></div><div><span>Full order value</span><strong>{money(quote.total)}</strong></div><div className="summary-total"><span>Deposit toward product price</span><strong>{money(quote.deposit)}</strong></div><div><span>Balance on delivery</span><strong>{money(quote.balance)}</strong></div></div>;
}
function CartContent({drawer,onNavigate}:{drawer?:boolean;onNavigate?:()=>void}){
 const {lines,products,quantity,ready,coupon,setCoupon}=useShop(),{quote,error}=useQuote();
 if(!ready)return <div className="panel empty"><p>Loading your cart…</p></div>;
 if(!lines.length)return <div className="panel empty"><ShoppingBag size={30}/><h2>Your cart is empty</h2><Link href="/shop" onClick={onNavigate} className="button primary">Browse products</Link></div>;
 return <div className={'cart-layout '+(drawer?'drawer-content':'')}><div className="cart-items panel">{lines.map(l=>{const p=products.find(p=>p.id===l.id);return <article className="cart-item" key={l.id+l.variant}>{p&&<img src={p.data.images[0]} alt=""/>}<div>{p?<Link href={'/product/'+p.slug} onClick={onNavigate}>{p.name}</Link>:<strong>Unavailable product</strong>}<small>{l.variant||'Standard'}</small>{p&&<strong>{money(unitPrice(p))}</strong>}</div><Quantity n={l.quantity} set={n=>quantity(l.id,l.variant,n)}/><button className="icon-btn" aria-label={'Remove '+(p?.name??'product')} onClick={()=>quantity(l.id,l.variant,0)}><Trash2 size={17}/></button></article>;})}</div>
 <div className="panel summary"><h2>Reservation summary</h2>{error?<p className="feedback error" role="alert">{error}</p>:quote?<Summary quote={quote}/>:<p>Calculating order totals…</p>}
 {!drawer&&<Form label="Apply code" style="button secondary" onSubmit={async d=>{setCoupon(val(d,'coupon'));}}><Field label="Discount code" name="coupon" defaultValue={coupon}/></Form>}
 {quote&&<Link className="button primary" href="/checkout" onClick={onNavigate}>Continue to checkout <ArrowRight size={17}/></Link>}{drawer&&<Link className="text-link" href="/cart" onClick={onNavigate}>View full cart</Link>}</div></div>;
}
export function CartPage(){return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link><ChevronRight size={13}/> Cart</div><div className="interior-heading"><h1>Shopping cart</h1></div><CartContent/></div>;}
export function WishlistPage(){
 const {products,wishes}=useShop();
 const saved=products.filter(p=>wishes.includes(p.id));
 return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link><ChevronRight size={13}/> Wishlist</div><div className="interior-heading"><h1>Wishlist</h1></div>{saved.length?<ProductGrid products={saved}/>:<div className="panel empty"><Heart size={28}/><h2>No saved products yet</h2><Link className="button primary" href="/shop">Browse products</Link></div>}</div>;
}
async function checkoutSubmission(details:unknown){
 const data=new TextEncoder().encode(JSON.stringify(details));
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
 const prefix=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('')+':';
 const stored=sessionStorage.getItem('shasper-submission');
 if(stored?.startsWith(prefix))return stored.slice(prefix.length);
 const submission=crypto.randomUUID();
 sessionStorage.setItem('shasper-submission',prefix+submission);
 return submission;
}
export function CheckoutPage({email,reservationsOpen,directEcoCash,updates}:{email:string;reservationsOpen:boolean;directEcoCash:boolean;updates:{email:boolean;sms:boolean;demo:boolean}}){
 const {lines,coupon,ready}=useShop(),{quote,error}=useQuote(),router=useRouter();
 const [channel,setChannel]=useState<OrderUpdateChannel>(email&&updates.email?'email':'tracking');
 if(!ready)return <div className="shell interior">Loading your reservation…</div>;
 if(!lines.length)return <div className="shell interior"><div className="panel empty"><ShoppingBag/><h1>Your cart is empty</h1><Link href="/shop" className="button primary">Browse gear</Link></div></div>;
 return <div className="shell interior"><div className="breadcrumb"><Link href="/">Home</Link><ChevronRight size={13}/><Link href="/cart">Cart</Link><ChevronRight size={13}/> Checkout</div><CheckoutProgress stage={1}/><div className="interior-heading"><div className="eyebrow">ECOCASH RESERVATION</div><h1>Reserve your order</h1><p>Enter your delivery details and choose how to get updates. Your deposit counts toward the product price. Pay the balance and the quoted delivery fee when the order arrives. {directEcoCash?'After checkout, request an EcoCash prompt and approve the deposit on your phone.':'After checkout, follow the EcoCash instructions and submit your payment reference.'} <Link className="text-link" href="/how-it-works">How to order</Link></p></div><div className="cart-layout"><section className="panel checkout-form"><h2>Contact and delivery</h2>
 {!reservationsOpen&&<p className="notice">Online reservations are paused. <Link className="text-link" href="/support">Contact SHASPER</Link></p>}
 <Form label="Create reservation" disabled={!reservationsOpen} onSubmit={async d=>{
  if(!quote)throw new Error(error??'Order totals are still loading.');
  const customer={...Object.fromEntries(['name','phone','whatsapp','city','suburb','address','email','instructions'].map(k=>[k,val(d,k).trim()])),updates:channel};
  const details={lines,coupon:coupon.trim().toUpperCase(),customer,terms:d.get('terms')==='on'};
  const submission=await checkoutSubmission(details);
  const result=await api<{token:string}>('/api/store/reserve',{...details,submission});
  sessionStorage.setItem('shasper-reservation-completed',result.token);
  sessionStorage.removeItem('shasper-submission');
  router.push('/pay/'+result.token);
 }}>
 <div className="fields-grid"><Field label="Full name" name="name" required autoComplete="name" hint="Name of the person receiving the order."/><Field label="Mobile phone" name="phone" required type="tel" placeholder="+263 7…" autoComplete="tel" hint="We use this to coordinate delivery and send texts if you choose SMS."/><Field label="WhatsApp (optional)" name="whatsapp" type="tel" hint="Enter a number for coordinating delivery on WhatsApp, if you use it."/><Field label="City" name="city" required autoComplete="address-level2" hint="The city or town for this delivery."/><Field label="Suburb" name="suburb" required hint="The local area or neighbourhood."/><Field label="Street and delivery address" name="address" required autoComplete="street-address" hint="Include the street, building number and unit if applicable."/><Area label="Delivery instructions (optional)" name="instructions" hint="Add a landmark, gate access or other helpful detail."/></div>
 <fieldset className="order-update-options"><legend>How would you like order updates?</legend>
  <label className="checkbox"><input type="radio" name="updates" value="tracking" checked={channel==='tracking'} onChange={()=>setChannel('tracking')}/> Private tracking link only</label>
  {updates.email&&<label className="checkbox"><input type="radio" name="updates" value="email" checked={channel==='email'} onChange={()=>setChannel('email')}/> Email updates</label>}
  {updates.sms&&<label className="checkbox"><input type="radio" name="updates" value="sms" checked={channel==='sms'} onChange={()=>setChannel('sms')}/> Text message (SMS) updates</label>}
  {channel==='email'&&<Field label="Order email address" name="email" type="email" defaultValue={email} autoComplete="email" required hint="We’ll send your reservation and payment updates here."/>}
  {channel==='sms'&&<p className="field-hint">You agree to receive texts about this order at the mobile number above. You can stop them from the private tracking page.</p>}
  <p className="field-hint">{updates.demo?'Demo updates appear in the admin preview.':'Save the private link shown after checkout so you can track the order any time.'}</p>
 </fieldset>
 <label className="checkbox"><input type="checkbox" name="terms" required/><span>I agree to the <Link className="text-link" href="/terms">reservation terms</Link> and acknowledge the <Link className="text-link" href="/refunds">refund policy</Link>.</span></label></Form></section>
 <aside className="panel summary"><h2>Order summary</h2>{error?<p className="feedback error">{error}</p>:quote?<><ul className="quote-items">{quote.lines.map(l=><li key={l.id+l.variant}>{l.quantity} × {l.name}<small>{l.variant&&l.variant+' · '}{l.deliveryDays}</small></li>)}</ul><Summary quote={quote}/></>:<p>Calculating order totals…</p>}<div className="notice"><ShieldCheck size={19}/> Your deposit is reviewed after you submit your EcoCash reference.</div></aside></div></div>;
}
export function TrackLookup(){const router=useRouter();return <Form label="Find my order" onSubmit={async d=>{const input=val(d,'link');const token=input.split(/[/?#]/).filter(Boolean).pop()??'';if(!/^[a-zA-Z0-9_-]{43}$/.test(token))throw new Error('Paste the private tracking link from your reservation.');router.push('/track/'+token);}}><Field label="Private order tracking link" name="link" placeholder="Paste your tracking link" required/></Form>;}
export function TrackCopy({path}:{path:string}){const [copied,set]=useState(false);return <button className="button secondary" type="button" onClick={async()=>{await navigator.clipboard.writeText(new URL(path,location.origin).href);set(true);}}>{copied?<Check size={17}/>:<Share2 size={17}/>} {copied?'Link copied':'Copy tracking link'}</button>;}
