'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { detectTraceabilityGaps, type TraceabilityGap } from '@/lib/audit-analysis';
import { descargar } from '@/lib/cliente/documentos';
import { PIEZAS, relacionPorDefecto } from '@/lib/colores';
import type { TipoNodo } from '@/lib/types';
import Estructura, { type Porponer } from './Estructura';
import Lienzo, { type ControlLienzo, type Herramienta, type Seleccion } from './Lienzo';
import Matriz from './Matriz';
import Problemas from './Problemas';
import Propiedades from './Propiedades';

const nombreNuevo = (tipo: TipoNodo) => `${PIEZAS[tipo].nombre} sin título`;

export default function Modelador() {
  const datos = useCaseData();
  const { caso } = datos;
  const { canEditAuditWork: puedeEditar } = useAuth();
  const [seleccion, setSeleccion] = useState<Seleccion>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [herramienta, setHerramienta] = useState<Herramienta>('elegir');
  const [matriz, setMatriz] = useState(true);
  const [panel, setPanel] = useState<'piezas' | 'problemas' | null>(null); // en pantallas chicas los paneles se abren encima
  const control = useRef<ControlLienzo>(null);
  const zona = useRef<HTMLDivElement>(null);
  const problemas = useMemo(() => detectTraceabilityGaps(caso), [caso]);

  // Si otra persona quitó lo que estaba elegido, no queda un panel vacío.
  const vigente = seleccion && (seleccion.tipo === 'nodo' ? caso.nodosTablero : caso.conexionesTablero).some(x => x.id === seleccion.id) ? seleccion : null;
  const nodo = vigente?.tipo === 'nodo' ? caso.nodosTablero.find(n => n.id === vigente.id) : undefined;

  const elegir = useCallback((s: Seleccion) => { setSeleccion(s); setNueva(null); setPanel(null); }, []);
  const irA = useCallback((id: string) => { elegir({ tipo: 'nodo', id }); control.current?.enfocar(id); }, [elegir]);
  const poner = (p: Porponer, punto?: { x: number; y: number }) => {
    const caja = zona.current!.getBoundingClientRect();
    const donde = punto ?? control.current!.punto({ clientX: caja.left + caja.width / 2, clientY: caja.top + caja.height / 2 });
    // Si el lugar ya está ocupado, un paso más abajo.
    while (caso.nodosTablero.some(n => Math.abs(n.x - donde.x) < 60 && Math.abs(n.y - donde.y) < 50)) donde.y += 100;
    const pieza = datos.crearPieza({ tipo: p.tipo, titulo: p.titulo ?? nombreNuevo(p.tipo), refId: p.refId, ...donde });
    setHerramienta('elegir');
    elegir({ tipo: 'nodo', id: pieza.id });
    if (!p.refId) setNueva(pieza.id);
  };
  const conectar = (desde: string, hacia: string) => {
    const [a, b] = [desde, hacia].map(id => caso.nodosTablero.find(n => n.id === id)!);
    const ya = caso.conexionesTablero.find(c => (c.desde === desde && c.hacia === hacia) || (c.desde === hacia && c.hacia === desde));
    setHerramienta('elegir');
    elegir({ tipo: 'linea', id: ya?.id ?? datos.addBoardConnection(desde, hacia, relacionPorDefecto(a.tipo, b.tipo)).id });
  };
  const borrar = () => {
    if (!vigente) return;
    if (vigente.tipo === 'nodo') datos.deleteBoardNode(vigente.id);
    else datos.deleteBoardConnection(vigente.id);
    elegir(null);
  };
  const irAlProblema = (p: TraceabilityGap) => {
    if (p.conexionId) { elegir({ tipo: 'linea', id: p.conexionId }); return; }
    const pieza = caso.nodosTablero.find(n => n.id === p.entidadId || [p.hallazgoId, p.evidenciaId, p.criterioId].includes(n.refId));
    if (pieza) irA(pieza.id);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setHerramienta('elegir'); setPanel(null); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const criticos = problemas.filter(p => p.severidad === 'critica').length;
  const ayuda = typeof herramienta === 'object' ? `Toca el lienzo para poner: ${PIEZAS[herramienta.crear].nombre.toLowerCase()}` : herramienta === 'conectar' ? 'Toca una pieza y después la otra, o arrastra de una a otra' : null;
  const titulo = vigente ? 'Propiedades' : 'Problemas';

  return (
    <div className="grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] md:grid-cols-[244px_minmax(0,1fr)] lg:grid-cols-[244px_minmax(0,1fr)_312px]">
      <div className={`z-30 min-h-0 border-r border-rule-strong ${panel === 'piezas' ? 'absolute inset-y-0 left-0 w-72 shadow-xl' : 'max-md:hidden'} md:static md:w-auto md:shadow-none`}>
        <Estructura caso={caso} puedeEditar={puedeEditar} seleccion={vigente} herramienta={herramienta}
          onHerramienta={h => { setHerramienta(h); setPanel(null); }} onPoner={p => poner(p)} onElegir={irA} />
      </div>

      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-rule bg-surface-2 px-2 py-1 [scrollbar-width:none]" role="toolbar" aria-label="Herramientas del diagrama">
          <Boton className="md:hidden" activo={panel === 'piezas'} onClick={() => setPanel(panel === 'piezas' ? null : 'piezas')}>Piezas</Boton>
          {puedeEditar && <>
            <Boton activo={herramienta === 'elegir'} onClick={() => setHerramienta('elegir')}>Elegir</Boton>
            <Boton activo={herramienta === 'conectar'} onClick={() => setHerramienta('conectar')}>Conectar</Boton>
            <Boton onClick={() => { elegir(null); datos.ordenarDiagrama(); requestAnimationFrame(() => requestAnimationFrame(() => control.current?.encuadrar())); }}>Ordenar</Boton>
            <Separador />
          </>}
          <Boton etiqueta="Alejar" onClick={() => control.current?.acercar(1 / 1.25)}>−</Boton>
          <Boton etiqueta="Acercar" onClick={() => control.current?.acercar(1.25)}>+</Boton>
          <Boton onClick={() => control.current?.encuadrar()}>Ver todo</Boton>
          <Separador />
          <Boton onClick={() => descargar(new Blob([control.current!.svg()], { type: 'image/svg+xml' }), `modelo-${caso.numero}.svg`)}>Exportar SVG</Boton>
          <Boton className="ml-auto lg:hidden" activo={panel === 'problemas'} onClick={() => { setSeleccion(null); setPanel(panel === 'problemas' ? null : 'problemas'); }}>{`Problemas (${problemas.length})`}</Boton>
          <Boton className="max-md:hidden lg:ml-auto" activo={matriz} onClick={() => setMatriz(!matriz)}>Matriz</Boton>
        </div>
        <div ref={zona} className="relative min-h-0 flex-1 overflow-hidden bg-surface-2"
          onDragOver={e => { if (e.dataTransfer.types.includes('text/pieza')) e.preventDefault(); }}
          onDrop={e => { const tipo = e.dataTransfer.getData('text/pieza') as TipoNodo; if (tipo in PIEZAS && puedeEditar) { e.preventDefault(); poner({ tipo }, control.current!.punto(e)); } }}>
          <Lienzo caso={caso} puedeEditar={puedeEditar} seleccion={vigente} herramienta={herramienta} control={control}
            onSeleccion={elegir} onMover={datos.updateBoardNodes} onConectar={conectar} onCrear={(tipo, punto) => poner({ tipo }, punto)} onBorrar={borrar} />
          {ayuda && <p role="status" className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap border border-ink bg-highlight px-3 py-1 text-[13px] font-medium max-sm:whitespace-normal max-sm:text-center">{ayuda}</p>}
          {!caso.nodosTablero.length && !ayuda && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <p className="max-w-sm text-center text-sm text-ink-soft">{puedeEditar ? 'El modelo está vacío. Arrastra aquí un documento y un hallazgo, y únelos.' : 'El modelo está vacío.'}</p>
            </div>
          )}
        </div>
      </div>

      <aside aria-label={titulo} className={`z-30 min-h-0 flex-col border-rule-strong bg-surface lg:static lg:flex lg:max-h-none lg:w-auto lg:border-l lg:shadow-none
        ${vigente || panel === 'problemas' ? 'flex max-lg:absolute max-lg:shadow-xl max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[55%] max-md:border-t md:max-lg:inset-y-0 md:max-lg:right-0 md:max-lg:w-80 md:max-lg:border-l' : 'hidden'}`}>
        <div className="flex shrink-0 border-b border-rule text-[13px]">
          <Pestana activa={!!vigente} disabled={!vigente}>Propiedades</Pestana>
          <Pestana activa={!vigente} onClick={() => { setSeleccion(null); setPanel('problemas'); }}>Problemas <span className={`ml-1 px-1.5 tabular-nums ${criticos ? 'bg-vermilion text-white' : 'bg-rule-light'}`}>{problemas.length}</span></Pestana>
          <button type="button" aria-label="Cerrar panel" className="ml-auto px-3 text-lg leading-none lg:hidden" onClick={() => elegir(null)}>×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {vigente
            ? <Propiedades caso={caso} seleccion={vigente} nueva={nueva === vigente.id} puedeEditar={puedeEditar} onSeleccion={elegir} onBorrar={borrar}
              onHallazgo={datos.editarHallazgo} onEvidencia={datos.editarEvidencia} onNodo={datos.updateBoardNode} onLinea={datos.updateBoardConnection} />
            : <Problemas problemas={problemas} onIr={irAlProblema} />}
        </div>
      </aside>

      {matriz && (
        <section aria-label="Matriz en vivo" className="col-span-full h-[clamp(150px,27vh,300px)] overflow-auto border-t-2 border-rule-strong bg-white max-md:hidden">
          <Matriz caso={caso} puedeEditar={puedeEditar} onEditar={datos.editarHallazgo} elegido={nodo?.tipo === 'hallazgo' ? nodo.refId : null}
            onElegir={ref => { const n = caso.nodosTablero.find(x => x.refId === ref); if (n && n.id !== nodo?.id) elegir({ tipo: 'nodo', id: n.id }); }} />
        </section>
      )}
    </div>
  );
}

const Separador = () => <span className="mx-1 h-5 w-px shrink-0 bg-rule-strong" aria-hidden="true" />;

function Boton({ activo, etiqueta, className = '', onClick, children }: { activo?: boolean; etiqueta?: string; className?: string; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activo} aria-label={etiqueta} title={etiqueta}
      className={`h-8 shrink-0 rounded-md px-2.5 text-[13px] font-medium ${activo ? 'bg-ink text-white' : 'text-ink hover:bg-rule-light'} ${className}`}>{children}</button>
  );
}

function Pestana({ activa, disabled, onClick, children }: { activa: boolean; disabled?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-pressed={activa}
      className={`border-b-2 px-3 py-2 font-semibold disabled:font-medium disabled:text-ink-muted ${activa ? 'border-cyan-sheet text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}>{children}</button>
  );
}
