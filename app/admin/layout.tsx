import type {ReactNode} from 'react';
import {ManifestRegister} from '@/components/admin-forms';
export const dynamic='force-dynamic';
export const metadata={title:{default:'Owner dashboard',template:'%s | SHASPER Admin'},robots:{index:false,follow:false},manifest:'/admin.webmanifest',appleWebApp:{capable:true,title:'SHASPER Admin'}};
export default function Layout({children}:{children:ReactNode}){return <><ManifestRegister/>{children}</>;}
