import { ALTO, ANCHO } from './Pieza';

type Punto = { x: number; y: number };

/** Une dos piezas por los lados que se miran, como las referencias de un diagrama de datos. */
export function trazo(a: Punto, b: Punto): { d: string; medio: Punto; fin: Punto; angulo: number } {
  const encimadas = Math.abs(a.x - b.x) < ANCHO + 24;
  if (encimadas) {
    const baja = b.y > a.y;
    const [x1, y1, x2, y2] = [a.x + ANCHO / 2, baja ? a.y + ALTO : a.y, b.x + ANCHO / 2, baja ? b.y : b.y + ALTO];
    const tira = Math.max(24, Math.abs(y2 - y1) / 2) * (baja ? 1 : -1);
    return { d: `M${x1} ${y1}C${x1} ${y1 + tira} ${x2} ${y2 - tira} ${x2} ${y2}`, medio: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, fin: { x: x2, y: y2 }, angulo: baja ? 90 : -90 };
  }
  const derecha = b.x > a.x;
  const [x1, y1, x2, y2] = [derecha ? a.x + ANCHO : a.x, a.y + ALTO / 2, derecha ? b.x : b.x + ANCHO, b.y + ALTO / 2];
  const tira = Math.min(160, Math.max(30, Math.abs(x2 - x1) / 2)) * (derecha ? 1 : -1);
  return { d: `M${x1} ${y1}C${x1 + tira} ${y1} ${x2 - tira} ${y2} ${x2} ${y2}`, medio: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, fin: { x: x2, y: y2 }, angulo: derecha ? 0 : 180 };
}
