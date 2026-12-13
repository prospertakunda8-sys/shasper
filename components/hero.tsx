'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {ArrowRight,ChevronLeft,ChevronRight,Gamepad2,Pause,Play} from 'lucide-react';
import {bannerImages,type HomeContent} from '@/lib/home-content';

export function CollectionHero({collections}:{collections:HomeContent['slides']}){
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[inside,setInside]=useState(false),[focused,setFocused]=useState(false);
 const reduced=useReducedMotion();
 const count=collections.length,current=index%count;
 useEffect(()=>{
  if(count<2||paused||reduced||inside||focused)return;
  const timer=setTimeout(()=>setIndex(i=>(i+1)%count),8500);
  return()=>clearTimeout(timer);
 },[index,count,paused,reduced,inside,focused]);
 const slide=collections[current];
 const go=(offset:number)=>setIndex(i=>(i+offset+count)%count);
 return <section className="hero premium-hero" aria-roledescription="carousel" aria-label="SHASPER collections" onMouseEnter={()=>setInside(true)} onMouseLeave={()=>setInside(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}>
  <AnimatePresence initial={false}>
   <motion.div key={slide.image} className="hero-scene" initial={reduced?false:{opacity:0,scale:1.018}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:reduced?0:0.65}}>
    <Image src={slide.image} alt="" fill sizes="100vw" priority={current===0} unoptimized={slide.image.startsWith('/api/media/')} className="hero-image"/>
   </motion.div>
  </AnimatePresence>
  <div className="hero-shade"/>
  <AnimatePresence initial={false} mode="wait">
   <motion.div key={slide.tag} className="hero-content" initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={reduced?undefined:{opacity:0,y:-6}} transition={{duration:reduced?0:0.25}}>
    <p className="eyebrow"><Gamepad2 size={15}/> {slide.tag}</p>
    <h1>{slide.first}<br/>{slide.second} <em>{slide.accent}</em></h1>
    <p>{slide.description}</p>
    <div className="hero-actions"><Link href={slide.href} className="button primary">{slide.link} <ArrowRight size={17}/></Link><Link href="/how-it-works" className="button secondary">How it works</Link></div>
   </motion.div>
  </AnimatePresence>
  <div className="hero-meta">{bannerImages.some(image=>slide.image===image)&&<small>Concept campaign imagery</small>}{count>1&&<div className="hero-controls">
   <button type="button" className="icon-btn" aria-label="Previous collection" onClick={()=>go(-1)}><ChevronLeft size={19}/></button>
   {collections.map((entry,i)=><button key={i} type="button" className={'hero-dot'+(i===current?' active':'')} aria-label={'Show '+entry.tag} aria-pressed={i===current} onClick={()=>setIndex(i)}><span/></button>)}
   <button type="button" className="icon-btn" aria-label="Next collection" onClick={()=>go(1)}><ChevronRight size={19}/></button>
   {!reduced&&<button type="button" className="icon-btn" aria-label={paused?'Play collections':'Pause collections'} onClick={()=>setPaused(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
  </div>}</div>
 </section>;
}
