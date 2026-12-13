import { Home } from '@/components/shop';
import {publicComments} from '@/lib/storefront-comments';
export default async function Page(){return <Home comments={await publicComments(null)}/>;}
