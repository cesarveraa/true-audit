import type { NextConfig } from 'next';

// La misma web se compila de dos maneras: con servidor (por defecto) o como demostración en archivos estáticos.
const demo = process.env.NEXT_PUBLIC_DEMO === '1';

const nextConfig: NextConfig = {
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_BASE ?? '',
  images: { unoptimized: true },
  agentRules: false,
  // El Excel se arma en el navegador: basta con esa versión de la librería.
  turbopack: { resolveAlias: { exceljs: 'exceljs/dist/exceljs.min.js' } },
  ...(demo
    ? { output: 'export', pageExtensions: ['tsx', 'ts'] }
    : {
        output: 'standalone',
        pageExtensions: ['tsx', 'ts', 'servidor.ts'],
        poweredByHeader: false,
        headers: async () => [{
          source: '/((?!api/).*)', // la API pone las suyas
          headers: [
            { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
            { key: 'Referrer-Policy', value: 'same-origin' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
          ],
        }],
      }),
};

export default nextConfig;
