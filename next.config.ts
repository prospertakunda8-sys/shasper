import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  ...(process.env.SHASPER_V3_BUILD==='1'?{distDir:'.next-v3'}:process.env.SHASPER_STAGED_BUILD==='1'?{distDir:'.next-candidate'}:{}),
  serverExternalPackages: ['@electric-sql/pglite','pg'],
  async headers() {
    return [{source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'same-origin'},
      {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
      {key:'Content-Security-Policy',value:"object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"}
    ]},{source:'/:path(admin|account|track|pay|api|newsletter)/:rest*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Robots-Tag',value:'noindex, nofollow'}]}];
  }
};
export default config;
