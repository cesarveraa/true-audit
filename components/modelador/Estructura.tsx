'use client';

import { useMemo, useState } from 'react';
import { PIEZAS } from '@/lib/colores';
import { marcosMeta, getCriteriosByMarco } from '@/lib/frameworks';
import type { Caso, TipoNodo } from '@/lib/types';
import { codigoDe, tituloDe, type Herramienta, type Seleccion } from './Lienzo';
import { Icono } from './Pieza';

const PALETA: TipoNodo[] = ['documento', 'evidencia', 'entrevista', 'prueba', 'hallazgo', 'criterio', 'observacion'];
const ORDEN: TipoNodo[] = ['hallazgo', 'documento', 'evidencia', 'entrevista', 'prueba', 'criterio', 'respuesta', 'observacion'];

/** Lo que se está por poner: un tipo nuevo, o un registro que ya existe (refId). */
export interface Porponer { tipo: TipoNodo; refId?: string; titulo?: string }

export default function Estructura({ caso, puedeEditar, seleccion, herramienta, onHerramienta, onPoner, onElegir }: {
  caso: Caso; puedeEditar: boolean; seleccion: Seleccion; herramienta: Herramienta;
  onHerramienta: (h: Herramienta) => void; onPoner: (p: Porponer) => void; onElegir: (id: string) => void;
}) {
  const [busca, setBusca] = useState('');
  const [eligeCriterio, setEligeCriterio] = useState(false);
  const enDiagrama = useMemo(() => new Set(caso.nodosTablero.map(n => n.refId)), [caso.nodosTablero]);
  const texto = busca.trim().toLowerCase();
  const coincide = (...partes: string[]) => !texto || partes.join(' ').toLowerCase().includes(texto);
  const fuera: Array<Porponer & { refId: string; titulo: string }> = [
    ...caso.hallazgos.filter(h => !h.descartado).map(h => ({ tipo: 'hallazgo' as const, refId: h.id, titulo: h.titulo })),
    ...caso.evidencias.filter(e => !e.descartada).map(e => ({ tipo: 'documento' as const, refId: e.id, titulo: e.titulo })),
  ].filter(p => !enDiagrama.has(p.refId) && coincide(p.refId, p.titulo));

  return (
    <div className="flex h-full flex-col overflow-hidden bg-surface">
      {puedeEditar && (
        <section className="border-b border-rule p-3" aria-label="Agregar piezas">
          <h2 className="mb-2 text-[13px] font-semibold text-ink-soft">Agregar al diagrama</h2>
          <div className="grid grid-cols-2 gap-1">
            {PALETA.map(tipo => {
              const activa = typeof herramienta === 'object' && herramienta.crear === tipo;
              const nombre = tipo === 'evidencia' ? 'Técnica' : tipo === 'prueba' ? 'Prueba' : PIEZAS[tipo].nombre;
              return (
                <button key={tipo} type="button" title={`${PIEZAS[tipo].nombre}: arrástrala al lienzo, o tócala y luego toca el lienzo`} aria-label={`Agregar ${PIEZAS[tipo].nombre.toLowerCase()}`}
                  aria-pressed={activa} draggable={tipo !== 'criterio'}
                  onDragStart={e => { e.dataTransfer.setData('text/pieza', tipo); e.dataTransfer.effectAllowed = 'copy'; }}
                  onClick={e => {
                    if (tipo === 'criterio') { setEligeCriterio(!eligeCriterio); return; }
                    // Con teclado no hay dónde tocar: la pieza entra al centro.
                    if (e.detail === 0) onPoner({ tipo });
                    else onHerramienta(activa ? 'elegir' : { crear: tipo });
                  }}
                  className={`flex min-w-0 items-center gap-1.5 rounded-md border px-1.5 py-1.5 text-left text-[13px] font-medium ${activa || (tipo === 'criterio' && eligeCriterio) ? 'border-ink bg-highlight' : 'border-rule bg-surface hover:border-rule-strong hover:bg-paper'}`}>
                  <span style={{ color: PIEZAS[tipo].tinta }}><Icono tipo={tipo} /></span>{nombre}
                </button>
              );
            })}
          </div>
          {eligeCriterio && (
            <select autoFocus aria-label="Criterio para agregar" className="field-input mt-2" value="" onChange={e => { onPoner({ tipo: 'criterio', refId: e.target.value }); setEligeCriterio(false); }}>
              <option value="" disabled>Elige el criterio…</option>
              {marcosMeta.map(m => (
                <optgroup key={m.id} label={m.version}>
                  {getCriteriosByMarco(m.id).map(c => <option key={c.id} value={c.id} disabled={enDiagrama.has(c.id)}>{c.codigo} {c.nombre}</option>)}
                </optgroup>
              ))}
            </select>
          )}
        </section>
      )}
      <div className="p-3 pb-1">
        <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar en el modelo" aria-label="Buscar en el modelo" className="field-input" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {ORDEN.map(tipo => {
          const piezas = caso.nodosTablero.filter(n => n.tipo === tipo && coincide(n.refId, tituloDe(caso, n))).sort((a, b) => a.refId.localeCompare(b.refId));
          if (!piezas.length) return null;
          return (
            <details key={tipo} open className="group">
              <summary className="flex list-none items-center gap-2 px-3 py-1.5 text-[13px] font-semibold hover:bg-paper [&::-webkit-details-marker]:hidden">
                <svg width="8" height="8" viewBox="0 0 8 8" className="transition-transform group-open:rotate-90" aria-hidden="true"><path d="M2 0l5 4-5 4z" fill="currentColor" /></svg>
                <span style={{ color: PIEZAS[tipo].tinta }}><Icono tipo={tipo} /></span>
                {PIEZAS[tipo].plural}<span className="ml-auto font-normal tabular-nums text-ink-muted">{piezas.length}</span>
              </summary>
              {piezas.map(n => (
                <button key={n.id} type="button" onClick={() => onElegir(n.id)} title={tituloDe(caso, n)}
                  className={`flex w-full gap-2 py-1 pl-8 pr-3 text-left text-[13px] ${seleccion?.tipo === 'nodo' && seleccion.id === n.id ? 'bg-highlight' : 'hover:bg-paper'}`}>
                  <span className="shrink-0 font-semibold tabular-nums">{codigoDe(n)}</span><span className="truncate text-ink-soft">{tituloDe(caso, n)}</span>
                </button>
              ))}
            </details>
          );
        })}
        {fuera.length > 0 && (
          <section className="mt-3 border-t border-rule pt-2">
            <h2 className="px-3 pb-1 text-[13px] font-semibold text-ink-soft">En el expediente, fuera del diagrama</h2>
            {fuera.map(p => (
              <div key={p.refId} className="flex items-center gap-2 py-1 pl-3 pr-2 text-[13px]">
                <span className="shrink-0 font-semibold tabular-nums">{p.refId}</span><span className="min-w-0 flex-1 truncate text-ink-soft" title={p.titulo}>{p.titulo}</span>
                {puedeEditar && <button type="button" onClick={() => onPoner(p)} aria-label={`Poner ${p.refId} en el diagrama`} className="rounded-md px-1.5 py-0.5 font-semibold text-signal hover:bg-paper">Poner</button>}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
