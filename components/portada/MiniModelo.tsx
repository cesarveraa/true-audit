'use client';

import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Lienzo, { type ControlLienzo, type Seleccion } from '@/components/modelador/Lienzo';
import Matriz from '@/components/modelador/Matriz';
import { MapaRiesgo } from '@/components/modelador/Propiedades';
import { calculateFindingSupport } from '@/lib/audit-analysis';
import { relacionPorDefecto } from '@/lib/colores';
import { caso2026014 } from '@/lib/mock-data';
import type { Caso } from '@/lib/types';
import * as reglas from '@/nucleo/expediente';

type Lugar = Record<string, [x: number, y: number]>;
const ANCHO: Lugar = { 'EVD-002': [0, 0], 'EVD-014': [0, 190], 'H-002': [290, 95], 'COBIT-PO2': [580, 0], 'RGSI-S6': [580, 190] };
const EN_CELULAR: Lugar = { 'EVD-002': [0, 0], 'EVD-014': [210, 0], 'H-002': [105, 140], 'COBIT-PO2': [0, 280], 'RGSI-S6': [210, 280] };

/** Un pedazo del expediente de ejemplo, con los vínculos a medio hacer. */
function inicio(lugar: Lugar): Caso {
  const h = caso2026014.hallazgos.find(x => x.id === 'H-002')!;
  return {
    ...caso2026014,
    hallazgos: [{ ...h, evidencias: ['EVD-002'], criterios: [], criterio: '', procesoCobit: undefined, componenteCoso: undefined, seccionRgsi: undefined, probabilidad: 2, impacto: 3 }],
    evidencias: caso2026014.evidencias.filter(e => e.id in lugar).map(e => ({ ...e, hallazgos: e.id === 'EVD-002' ? ['H-002'] : [] })),
    nodosTablero: Object.entries(lugar).map(([ref, [x, y]]) => {
      const n = caso2026014.nodosTablero.find(k => k.refId === ref);
      return { ...(n ?? { tipo: 'criterio' as const, titulo: ref }), id: `M-${ref}`, refId: ref, x, y };
    }),
    conexionesTablero: [{ id: 'C-001', desde: 'M-EVD-002', hacia: 'M-H-002', etiqueta: 'respalda' }],
  };
}

const CHICA = '(max-width: 639px)';
function alCambiar(avisar: () => void) {
  const consulta = window.matchMedia(CHICA);
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
}

export default function MiniModelo() {
  const chica = useSyncExternalStore(alCambiar, () => window.matchMedia(CHICA).matches, () => false);
  return <Modelo key={String(chica)} lugar={chica ? EN_CELULAR : ANCHO} />;
}

function Modelo({ lugar }: { lugar: Lugar }) {
  const [caso, setCaso] = useState(() => inicio(lugar));
  const [seleccion, setSeleccion] = useState<Seleccion>(null);
  const [tocado, setTocado] = useState(false);
  const control = useRef<ControlLienzo>(null);
  const h = caso.hallazgos[0];
  const sustento = useMemo(() => calculateFindingSupport(caso, h).score, [caso, h]);
  const cambiar = (cambio: (c: Caso) => Caso) => { setCaso(cambio); setTocado(true); };
  const conectar = (desde: string, hacia: string) => cambiar(c => {
    const [a, b] = [desde, hacia].map(id => c.nodosTablero.find(n => n.id === id)!);
    const ya = c.conexionesTablero.some(x => [x.desde, x.hacia].includes(desde) && [x.desde, x.hacia].includes(hacia));
    return ya ? c : reglas.ponerConexion(c, desde, hacia, relacionPorDefecto(a.tipo, b.tipo), 'auditor')[0];
  });
  const editar = (id: string, cambio: Partial<typeof h>) => cambiar(c => reglas.ponerHallazgo(c, { ...c.hallazgos.find(x => x.id === id)!, ...cambio })[0]);

  const pasos: Array<[string, boolean, () => void]> = [
    ['Une la ficha EVD-014 con el hallazgo', h.evidencias.includes('EVD-014'), () => conectar('M-EVD-014', 'M-H-002')],
    ['Une el hallazgo con el criterio COBIT PO2', h.criterios.includes('COBIT-PO2'), () => conectar('M-H-002', 'M-COBIT-PO2')],
    ['Sube el riesgo a 4 por 5', h.probabilidad === 4 && h.impacto === 5, () => editar('H-002', { probabilidad: 4, impacto: 5 })],
  ];

  return (
    <div className="border border-ink bg-surface">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="relative h-[340px] overflow-hidden bg-surface-2 lg:h-auto">
          <Lienzo caso={caso} puedeEditar fijo seleccion={seleccion} herramienta="elegir" control={control} onSeleccion={setSeleccion}
            onMover={nodos => cambiar(c => reglas.moverNodos(c, nodos))} onConectar={conectar} onCrear={() => {}}
            onBorrar={() => { if (seleccion?.tipo === 'linea') { cambiar(c => reglas.quitarConexion(c, seleccion.id)); setSeleccion(null); } }} />
        </div>
        <div className="space-y-4 border-t border-rule-strong p-4 lg:border-l lg:border-t-0">
          <div>
            <h2 className="mb-1.5 text-sm font-bold">Pruébalo aquí</h2>
            <ul className="space-y-1 text-sm">
              {pasos.map(([texto, hecho, hacer]) => (
                <li key={texto}>
                  <button type="button" onClick={hacer} disabled={hecho} className="flex w-full items-start gap-2 py-0.5 text-left enabled:hover:text-signal disabled:cursor-default disabled:text-ink-muted">
                    <span aria-hidden="true" className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-ink ${hecho ? 'bg-cyan-sheet' : 'bg-white'}`}>
                      {hecho && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 5l2.5 2.5 4.5-5.5" fill="none" stroke="#000" strokeWidth="1.8" /></svg>}
                    </span>
                    {texto}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] text-ink-muted">Arrastra desde el círculo de una pieza hasta otra, o toca el paso.</p>
          </div>
          <MapaRiesgo p={h.probabilidad} i={h.impacto} puedeEditar onCambiar={(probabilidad, impacto) => editar('H-002', { probabilidad, impacto })} />
          <div className="flex items-center justify-between text-sm">
            <span>Sustento del hallazgo: <b className="tabular-nums">{sustento}%</b></span>
            {tocado && <button type="button" className="font-semibold text-signal underline" onClick={() => { setCaso(inicio(lugar)); setTocado(false); setSeleccion(null); }}>Reiniciar</button>}
          </div>
        </div>
      </div>
      <div className="overflow-x-auto border-t border-ink" tabIndex={0} role="region" aria-label="Matriz de hallazgos del ejemplo">
        <Matriz caso={caso} puedeEditar onEditar={editar} angosta />
      </div>
    </div>
  );
}
