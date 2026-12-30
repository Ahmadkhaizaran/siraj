import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites(){return [{source:'/qfont/v2/:file',destination:'https://static-cdn.tarteel.ai/qul/fonts/quran_fonts/v2/woff2/:file'},{source:'/qfont/v4/:file',destination:'https://static-cdn.tarteel.ai/qul/fonts/quran_fonts/v4-tajweed/woff2/:file'}]},
  async headers(){return [{source:'/qfont/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},{source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'SAMEORIGIN'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(self)'}]}]},
  webpack(config,{webpack}) {
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^cloudflare:workers$/,new URL('./lib/cloudflare-unavailable.ts',import.meta.url).pathname));
    return config;
  },
};

export default nextConfig;
