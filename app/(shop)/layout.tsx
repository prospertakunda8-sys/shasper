import { catalog } from '@/lib/store';
import { authConfigured } from '@/lib/auth';
import { ShopShell } from '@/components/shop';
import type { ReactNode } from 'react';
export const dynamic='force-dynamic';
export default async function Layout({children}:{children:ReactNode}){
 return <ShopShell catalog={await catalog()} accounts={authConfigured()}>{children}</ShopShell>;
}
