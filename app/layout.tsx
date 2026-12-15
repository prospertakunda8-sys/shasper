import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './admin.css';
import './v3.css';
export const metadata:Metadata={title:{default:'SHASPER — Upgrade Your World',template:'%s | SHASPER'},description:'Explore gaming gear, audio and everyday technology. Pay an EcoCash deposit toward the product price and settle the balance on delivery.',icons:{icon:'/brand.svg'},openGraph:{type:'website',siteName:'SHASPER',images:['/images/hero.webp']},metadataBase:new URL(process.env.SHASPER_ORIGIN??'http://127.0.0.1:3000')};
export default function Root({children}:{children:ReactNode}){return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;}
