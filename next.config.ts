import type { NextConfig } from 'next';

// Se publica como archivos estáticos: no necesita servidor.
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: process.env.BASE_PATH ?? '',
  images: { unoptimized: true },
  // El Excel se arma en el navegador: basta con esa versión de la librería.
  turbopack: { resolveAlias: { exceljs: 'exceljs/dist/exceljs.min.js' } },
};

export default nextConfig;
