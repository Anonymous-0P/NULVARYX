import type { NextConfig } from 'next';
import path from 'node:path';

const config: NextConfig={
    poweredByHeader:false,
    devIndicators:false,
    turbopack:{root:path.resolve(__dirname,"../..")},
    async rewrites(){
        return [{source:'/api/v1/:path*',destination:(process.env.API_INTERNAL_URL || "http://127.0.0.1:8000")+"/api/v1/:path*"}]
    }
}
export default config
