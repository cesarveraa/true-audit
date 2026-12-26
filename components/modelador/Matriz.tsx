'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { findingCriteriaText, hallazgosVigentes, NOTA_FORMATO } from '@/lib/exports/report-data';
import { calculateRiskScore, COLOR_NIVEL, nivelMatriz } from '@/lib/risk';
import type { Caso, Hallazgo } from '@/lib/types';

/** Texto que se escribe en su lugar. Se guarda al salir o al hacer una pausa, para no llenar la bitácora con cada tecla. */
export function Texto({ valor, etiqueta, puedeEditar, onGuardar, className = '', filas = 1, vacio, enfocar }: {
  valor: string; etiqueta: string; puedeEditar: boolean; onGuardar: (valor: string) => void; className?: string; filas?: number; vacio?: string; enfocar?: boolean;
}) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [borrador, setBorrador] = useState<string | null>(null);
  const actual = borrador ?? valor;
  const ajustar = () => { const c = campo.current; if (c) { c.style.height = '0'; c.style.height = `${c.scrollHeight}px`; } };
  useEffect(ajustar, [actual]);
  useEffect(() => { if (enfocar) { campo.current?.focus(); campo.current?.select(); } }, [enfocar]);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const guardar = (texto: string) => { clearTimeout(reloj.current); if (texto !== valor) onGuardar(texto); };
  return (
    <textarea
      ref={campo} value={actual} rows={filas} readOnly={!puedeEditar} aria-label={etiqueta} placeholder={puedeEditar ? vacio : undefined} spellCheck
      onChange={e => { const texto = e.target.value; setBorrador(texto); clearTimeout(reloj.current); reloj.current = setTimeout(() => guardar(texto), 700); }}
      onBlur={() => { if (borrador !== null) { guardar(borrador); setBorrador(null); } }}
      className={`block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-ink-muted ${puedeEditar ? 'hover:bg-highlight/30 focus:bg-highlight/50' : ''} ${className}`}
    />
  );
}

export function Nota15({ valor, etiqueta, puedeEditar, onCambiar, className = '' }: { valor: number; etiqueta: string; puedeEditar: boolean; onCambiar: (n: number) => void; className?: string }) {
  if (!puedeEditar) return <span className={className}>{valor}</span>;
  return (
    <select value={valor} aria-label={etiqueta} onChange={e => onCambiar(Number(e.target.value))} className={`cursor-pointer bg-transparent text-center font-bold outline-offset-2 hover:bg-highlight/40 ${className}`}>
      {[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}
    </select>
  );
}

/** Anchos en píxeles: los de trabajo y los que entran en la portada. */
const ANGOSTA = [36, 236, 164, 208, 142, 44, 44, 66, 78, 132];
const COLUMNAS: Array<[string, number]> = [
  ['No.', 40], ['HALLAZGO', 320], ['CRITERIO', 200], ['CAUSA / EFECTO', 240], ['CONCLUSIÓN', 210], ['P', 42], ['I', 42],
  ['RIESGO', 66], ['NIVEL RIESGO', 84], ['RECOMENDACIÓN', 240],
];

/** La matriz de hallazgos con el formato de la materia: es la misma que sale en Excel, y se escribe encima. */
export default function Matriz({ caso, puedeEditar, onEditar, elegido, onElegir, encabezado = false, angosta = false }: {
  caso: Caso; puedeEditar: boolean; onEditar: (id: string, cambio: Partial<Hallazgo>) => void; elegido?: string | null; onElegir?: (id: string) => void; encabezado?: boolean; angosta?: boolean;
}) {
  const hallazgos = hallazgosVigentes(caso);
  const anchos = angosta ? ANGOSTA : COLUMNAS.map(([, ancho]) => ancho);
  const fila = useRef<HTMLTableRowElement>(null);
  useEffect(() => { fila.current?.scrollIntoView({ block: 'nearest' }); }, [elegido]);
  const td = (hijos: ReactNode, clase = '') => <td className={`border border-black px-1.5 py-1.5 align-middle ${clase}`}>{hijos}</td>;
  return (
    <div className="matriz bg-white text-[13px] leading-snug text-black" style={{ width: anchos.reduce((a, b) => a + b) }}>
      {encabezado && (
        <div className="grid grid-cols-[150px_1fr_130px_1fr] gap-x-3 gap-y-2 px-1 pb-4 pt-1">
          <b>GRUPO No:</b><span>Equipo de {caso.auditores[0]?.nombre}</span><b>Grupo auditado</b><span>{caso.banco}</span>
          <b>Nombres y Apellidos:</b><span className="col-span-3">{caso.auditores.map(a => a.nombre).join(', ')}</span>
          <b>Alcance:</b><span className="col-span-3 max-w-4xl">{caso.alcance}</span>
          <div className="col-span-4 mt-2 text-center">
            <b>EVALUACIÓN DE RIESGOS - MATRIZ DE HALLAZGOS DE AUDITORÍA INFORMÁTICA</b>
            <div className="mt-1 text-xs italic">{NOTA_FORMATO}</div>
          </div>
        </div>
      )}
      <table className="w-full table-fixed border-collapse">
        <colgroup>{anchos.map((ancho, i) => <col key={i} style={{ width: ancho }} />)}</colgroup>
        <thead className="sticky top-0 z-10">
          <tr>{COLUMNAS.map(([nombre]) => <th key={nombre} className="border border-black bg-cyan-sheet px-1 py-1.5 text-center font-bold shadow-[0_1px_0_#000]">{nombre}</th>)}</tr>
        </thead>
        <tbody>
          {hallazgos.map((h, i) => {
            const nivel = nivelMatriz(h.probabilidad, h.impacto);
            const campo = (clave: 'titulo' | 'condicion' | 'criterio' | 'causa' | 'efecto' | 'conclusion' | 'recomendacion', nombre: string, clase = '') => (
              <Texto valor={h[clave]} etiqueta={`${nombre} de ${h.numero}`} vacio={`Escribe: ${nombre.toLowerCase()}`} puedeEditar={puedeEditar} className={clase}
                onGuardar={v => { if (clave !== 'titulo' || v.trim()) onEditar(h.id, { [clave]: v }); }} />
            );
            return (
              <tr key={h.id} ref={elegido === h.id ? fila : undefined} data-hallazgo={h.id} onFocusCapture={() => onElegir?.(h.id)} onClick={() => onElegir?.(h.id)}>
                {td(i + 1, `text-center font-bold ${elegido === h.id ? 'bg-highlight' : ''}`)}
                {td(<>{campo('titulo', 'Título', 'font-bold')}{campo('condicion', 'Condición')}</>)}
                {td(<><div className="font-bold">{findingCriteriaText({ ...h, criterio: '' })}</div>{campo('criterio', 'Criterio')}</>)}
                {td(<><b>Causa:</b>{campo('causa', 'Causa')}<b className="mt-1 block">Efecto:</b>{campo('efecto', 'Efecto')}</>)}
                {td(campo('conclusion', 'Conclusión'))}
                {td(<Nota15 valor={h.probabilidad} etiqueta={`Probabilidad de ${h.numero}`} puedeEditar={puedeEditar} onCambiar={n => onEditar(h.id, { probabilidad: n })} />, 'text-center font-bold')}
                {td(<Nota15 valor={h.impacto} etiqueta={`Impacto de ${h.numero}`} puedeEditar={puedeEditar} onCambiar={n => onEditar(h.id, { impacto: n })} />, 'text-center font-bold')}
                {td(calculateRiskScore(h.probabilidad, h.impacto), 'text-center font-bold')}
                <td className="border border-black text-center font-bold transition-colors" style={{ background: COLOR_NIVEL[nivel].fondo, color: COLOR_NIVEL[nivel].texto }}>{nivel}</td>
                {td(campo('recomendacion', 'Recomendación'))}
              </tr>
            );
          })}
          {!hallazgos.length && <tr><td colSpan={10} className="border border-black py-6 pl-6">Todavía no hay hallazgos. Agrega uno en el diagrama y aparecerá aquí.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
