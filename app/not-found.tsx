import Link from 'next/link';
import { Brand } from '@/components/shop';
export default function NotFound(){return <div className="shell interior"><div className="panel narrow empty"><Brand/><h1>Page unavailable</h1><p>This page or private order link could not be found.</p><Link className="button primary" href="/">Back to SHASPER</Link></div></div>;}
