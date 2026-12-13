import { PackageCheck } from 'lucide-react';
import { TrackLookup } from '@/components/shop';
export const metadata={title:'Track your reservation'};
export default function Page(){return <div className="shell interior"><section className="narrow panel tracking-banner"><div className="eyebrow"><PackageCheck size={18}/> ORDER TRACKING</div><h1>Track your order</h1><p>Open the private tracking link saved when you reserved. It shows payment verification, sourcing and delivery progress.</p><TrackLookup/></section></div>;}
