/** En la demostración no hay servidor: la API corre en la propia página. */
export const ES_DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '';
export const MAX_ARCHIVO_MB = 20;

/** Los expedientes que se pueden crear en la demostración. Sus páginas se arman al compilar. */
export const ANIO_DEMO = '2026';
export const CASOS_DEMO = Array.from({ length: 6 }, (_, i) => `${ANIO_DEMO}-${String(14 + i).padStart(3, '0')}`);
