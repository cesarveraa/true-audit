import { PIEZAS } from '@/lib/colores';
import { COLOR_NIVEL, type NivelMatriz } from '@/lib/risk';
import type { TipoNodo } from '@/lib/types';

export const ANCHO = 184;
export const ALTO = 84;

/** Trazos de cada tipo, en una caja de 16 por 16. */
const TRAZOS: Record<TipoNodo, string> = {
  documento: 'M4 1.5h5.5L13 5v9.5H4zM9.5 1.5V5H13M6.5 8.5h4M6.5 11h4',
  evidencia: 'M2 3h12v8H2zM5.5 14h5M8 11v3M5 7l2 2 4-4',
  entrevista: 'M2 3h12v8H8l-3.5 3v-3H2zM5 6h6M5 8.5h4',
  prueba: 'M4 2h8v12.5H4zM6 1h4v2.5H6zM6 7.5l1 1 2-2M6 11.5h4',
  hallazgo: 'M8 1.8 14.8 14H1.2zM8 6v4M8 12v.2',
  criterio: 'M8 1.5v13M4 14.5h8M2.5 4h11M2.5 4 1 9h4zM13.5 4 12 9h4z',
  respuesta: 'M6.5 3 2 7l4.5 4V8.5c4 0 6 1 7.5 4 0-5-3-7.5-7.5-7.500z',
  observacion: 'M2.5 2.500h11v7.500l-3.5 3.500h-7.500zM13.5 10H10v3.5',
};

export function Icono({ tipo, tam = 16 }: { tipo: TipoNodo; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={TRAZOS[tipo]} />
    </svg>
  );
}

function renglones(texto: string, largo: number, cuantos: number) {
  const lineas: string[] = [''];
  for (const palabra of texto.split(/\s+/)) {
    const actual = lineas[lineas.length - 1];
    if (!actual || (actual + palabra).length < largo) lineas[lineas.length - 1] = actual ? `${actual} ${palabra}` : palabra;
    else lineas.push(palabra);
  }
  const visibles = lineas.slice(0, cuantos).map(l => l.length > largo ? `${l.slice(0, largo - 1)}…` : l);
  if (lineas.length > cuantos) visibles[cuantos - 1] = `${visibles[cuantos - 1].slice(0, largo - 1)}…`;
  return visibles;
}

/** Una pieza del diagrama, dibujada como tabla: cabecera con el código y cuerpo con el título. Los colores van escritos para que el SVG se pueda exportar. */
export default function Pieza({ tipo, codigo, titulo, nivel, sustento, elegida }: {
  tipo: TipoNodo; codigo: string; titulo: string; nivel?: NivelMatriz; sustento?: number; elegida?: boolean;
}) {
  const { tinta, suave } = PIEZAS[tipo];
  return (
    <g fontFamily="Archivo, Arial, sans-serif">
      <rect width={ANCHO} height={ALTO} fill="#fff" stroke={tinta} strokeWidth={elegida ? 2.5 : 1} />
      <rect width={ANCHO} height={24} fill={tipo === 'hallazgo' ? tinta : suave} stroke={tinta} strokeWidth={elegida ? 2.5 : 1} />
      <g transform="translate(6 5)" fill="none" stroke={tipo === 'hallazgo' ? '#fff' : tinta} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round"><path d={TRAZOS[tipo]} transform="scale(.9)" /></g>
      <text x={26} y={16.5} fontSize={12} fontWeight={700} fill={tipo === 'hallazgo' ? '#fff' : tinta}>{codigo}</text>
      {nivel && (
        <g transform={`translate(${ANCHO - 58} 4)`}>
          <rect width={53} height={16} fill={COLOR_NIVEL[nivel].fondo} stroke="#fff" />
          <text x={26.5} y={11.8} fontSize={10} fontWeight={700} textAnchor="middle" fill={COLOR_NIVEL[nivel].texto}>{nivel}</text>
        </g>
      )}
      {renglones(titulo, 29, sustento === undefined ? 3 : 2).map((linea, i) => (
        <text key={i} x={9} y={41 + i * 15} fontSize={12} fill="#17212B">{linea}</text>
      ))}
      {sustento !== undefined && (
        <g transform={`translate(9 ${ALTO - 12})`}>
          <rect width={130} height={4} fill="#E3E8EC" />
          <rect width={1.3 * sustento} height={4} fill={sustento >= 80 ? '#4A7A2B' : sustento >= 50 ? '#D49A00' : '#B02A18'} />
          <text x={ANCHO - 18} y={6} fontSize={11} fontWeight={600} textAnchor="end" fill="#4A5763">{sustento}%</text>
        </g>
      )}
    </g>
  );
}
