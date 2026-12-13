import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots{
 const origin=process.env.SHASPER_ORIGIN;
 return origin?{rules:{userAgent:'*',disallow:['/admin','/api','/track/','/pay/','/account','/checkout']},sitemap:new URL('/sitemap.xml',origin).href}:{rules:{userAgent:'*',disallow:'/'}};
}
