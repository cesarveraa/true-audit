'use client';

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { calculateFindingSupport } from '@/lib/audit-analysis';
import { PIEZAS, RELACIONES } from '@/lib/colores';
import { getCriterioById } from '@/lib/frameworks';
import { nivelMatriz } from '@/lib/risk';
import type { Caso, NodoTablero, TipoNodo } from '@/lib/types';
import Pieza, { ALTO, ANCHO } from './Pieza';
import { trazo } from './trazo';

export type Seleccion = { tipo: 'nodo' | 'linea'; id: string } | null;
export type Herramienta = 'elegir' | 'conectar' | { crear: TipoNodo };
export interface ControlLienzo { encuadrar: () => void; enfocar: (id: string) => void; acercar: (factor: number) => void; svg: () => string; punto: (e: { clientX: number; clientY: number }) => { x: number; y: number } }

interface Props {
  caso: Caso;
  puedeEditar: boolean;
  seleccion: Seleccion;
  herramienta: Herramienta;
  onSeleccion: (s: Seleccion) => void;
  onMover: (nodos: NodoTablero[]) => void;
  onConectar: (desde: string, hacia: string) => void;
  onCrear: (tipo: TipoNodo, punto: { x: number; y: number }) => void;
  onBorrar: () => void;
  control: RefObject<ControlLienzo | null>;
  /** Dentro de una página que se desplaza: se mueven las piezas, no la vista. */
  fijo?: boolean;
}

type Gesto =
  | { que: 'mover'; id: string; x0: number; y0: number; nx: number; ny: number; movido: boolean }
  | { que: 'pasear'; x0: number; y0: number; px: number; py: number; movido: boolean }
  | { que: 'pellizcar'; distancia: number; zoom: number }
  | { que: 'conectar'; desde: string; x0: number; y0: number; movido: boolean };

const REJILLA = 10;
const limitar = (z: number) => Math.min(2.2, Math.max(0.25, z));
export const codigoDe = (n: NodoTablero) => n.tipo === 'criterio' ? n.refId.replace('-', ' ') : n.refId;

/** El nombre vigente del registro: si cambia en su ficha, cambia en el diagrama. */
export const tituloDe = (caso: Caso, { refId, titulo }: NodoTablero) =>
  (caso.hallazgos.find(h => h.id === refId) ?? caso.evidencias.find(e => e.id === refId))?.titulo ?? getCriterioById(refId)?.nombre ?? titulo;

export default function Lienzo({ caso, puedeEditar, seleccion, herramienta, onSeleccion, onMover, onConectar, onCrear, onBorrar, control, fijo }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const [vista, setVista] = useState({ x: 40, y: 30, z: 0.8 });
  const vistaRef = useRef(vista);
  const [arrastrada, setArrastrada] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cable, setCable] = useState<{ desde: string; x: number; y: number; sobre: string | null } | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [paseando, setPaseando] = useState(false);
  useEffect(() => { vistaRef.current = vista; }, [vista]);

  const nodos = useMemo(() => arrastrada ? caso.nodosTablero.map(n => n.id === arrastrada.id ? { ...n, x: arrastrada.x, y: arrastrada.y } : n) : caso.nodosTablero, [caso.nodosTablero, arrastrada]);
  const porId = useMemo(() => new Map(nodos.map(n => [n.id, n])), [nodos]);
  const hallazgos = useMemo(() => new Map(caso.hallazgos.map(h => [h.id, { nivel: nivelMatriz(h.probabilidad, h.impacto), sustento: calculateFindingSupport(caso, h).score }])), [caso]);

  const foco = useMemo(() => {
    const idNodo = seleccion?.tipo === 'nodo' ? seleccion.id : cable ? null : sobre;
    if (seleccion?.tipo === 'linea') {
      const c = caso.conexionesTablero.find(x => x.id === seleccion.id);
      return c ? { lineas: new Set([c.id]), nodos: new Set([c.desde, c.hacia]) } : null;
    }
    if (!idNodo) return null;
    const lineas = caso.conexionesTablero.filter(c => c.desde === idNodo || c.hacia === idNodo);
    return { lineas: new Set(lineas.map(c => c.id)), nodos: new Set([idNodo, ...lineas.flatMap(c => [c.desde, c.hacia])]) };
  }, [caso.conexionesTablero, seleccion, sobre, cable]);

  const encuadrar = useCallback((minimo = 0.25) => {
    const caja = svgRef.current?.getBoundingClientRect();
    const todos = caso.nodosTablero;
    if (!caja || !todos.length) return;
    const [x0, y0] = [Math.min(...todos.map(n => n.x)), Math.min(...todos.map(n => n.y))];
    const [w, h] = [Math.max(...todos.map(n => n.x)) + ANCHO - x0, Math.max(...todos.map(n => n.y)) + ALTO - y0];
    const z = Math.min(1, Math.max(minimo, Math.min((caja.width - 48) / w, (caja.height - 48) / h)));
    setVista({ z, x: Math.max(24, (caja.width - w * z) / 2) - x0 * z, y: Math.max(24, (caja.height - h * z) / 2) - y0 * z });
  }, [caso.nodosTablero]);
  const acercar = useCallback((factor: number, centro?: { x: number; y: number }) => setVista(v => {
    const caja = svgRef.current!.getBoundingClientRect();
    const c = centro ? { x: centro.x - caja.left, y: centro.y - caja.top } : { x: caja.width / 2, y: caja.height / 2 };
    const z = limitar(v.z * factor);
    return { z, x: c.x - (c.x - v.x) * (z / v.z), y: c.y - (c.y - v.y) * (z / v.z) };
  }), []);

  useImperativeHandle(control, () => ({
    encuadrar: () => encuadrar(), acercar,
    punto: e => {
      const caja = svgRef.current!.getBoundingClientRect();
      const v = vistaRef.current;
      const aRejilla = (n: number) => Math.round(n / REJILLA) * REJILLA;
      return { x: aRejilla((e.clientX - caja.left - v.x) / v.z - ANCHO / 2), y: aRejilla((e.clientY - caja.top - v.y) / v.z - ALTO / 2) };
    },
    enfocar: id => {
      const n = caso.nodosTablero.find(x => x.id === id);
      const caja = svgRef.current?.getBoundingClientRect();
      if (n && caja) setVista(v => { const z = Math.max(v.z, 0.8); return { z, x: caja.width / 2 - (n.x + ANCHO / 2) * z, y: caja.height / 2 - (n.y + ALTO / 2) * z }; });
    },
    svg: () => {
      const copia = svgRef.current!.cloneNode(true) as SVGSVGElement;
      copia.querySelectorAll('[data-fuera]').forEach(e => e.remove());
      const [x0, y0] = [Math.min(...caso.nodosTablero.map(n => n.x)) - 20, Math.min(...caso.nodosTablero.map(n => n.y)) - 20];
      const [w, h] = [Math.max(...caso.nodosTablero.map(n => n.x)) + ANCHO + 20 - x0, Math.max(...caso.nodosTablero.map(n => n.y)) + ALTO + 20 - y0];
      copia.querySelector('[data-escena]')!.setAttribute('transform', '');
      copia.querySelectorAll('[opacity]').forEach(e => e.removeAttribute('opacity'));
      for (const a of ['class', 'style', 'tabindex', 'role', 'aria-label', 'data-testid']) copia.removeAttribute(a);
      copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      copia.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`);
      copia.setAttribute('width', String(w));
      copia.setAttribute('height', String(h));
      return new XMLSerializer().serializeToString(copia);
    },
  }), [acercar, caso.nodosTablero, encuadrar]);

  // Al abrir manda que se pueda leer, aunque quede algo fuera; después la vista es de quien la mueve.
  const primera = useRef(true);
  useEffect(() => {
    if (!primera.current) return;
    primera.current = false;
    const cuadro = requestAnimationFrame(() => encuadrar(fijo ? undefined : 0.66));
    return () => { cancelAnimationFrame(cuadro); primera.current = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (fijo) return;
    const svg = svgRef.current!;
    const rueda = (e: WheelEvent) => { e.preventDefault(); acercar(Math.exp(-e.deltaY * 0.0015), { x: e.clientX, y: e.clientY }); };
    svg.addEventListener('wheel', rueda, { passive: false });
    return () => svg.removeEventListener('wheel', rueda);
  }, [acercar, fijo]);

  const aPlano = (e: { clientX: number; clientY: number }) => {
    const caja = svgRef.current!.getBoundingClientRect();
    const v = vistaRef.current;
    return { x: (e.clientX - caja.left - v.x) / v.z, y: (e.clientY - caja.top - v.y) / v.z };
  };
  const piezaEn = (p: { x: number; y: number }) => [...nodos].reverse().find(n => p.x >= n.x - 8 && p.x <= n.x + ANCHO + 8 && p.y >= n.y - 4 && p.y <= n.y + ALTO + 4)?.id ?? null;
  const creando = typeof herramienta === 'object';

  const abajo = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button > 1) return;
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svgRef.current!.setPointerCapture(e.pointerId);
    if (dedos.current.size === 2 && !fijo) {
      const [a, b] = [...dedos.current.values()];
      gesto.current = { que: 'pellizcar', distancia: Math.hypot(a.x - b.x, a.y - b.y), zoom: vistaRef.current.z };
      setArrastrada(null);
      return;
    }
    if (creando) return;
    const destino = e.target as Element;
    const puerto = destino.closest('[data-puerto]')?.getAttribute('data-puerto');
    const id = puerto ?? destino.closest('[data-nodo]')?.getAttribute('data-nodo') ?? null;
    const linea = destino.closest('[data-linea]')?.getAttribute('data-linea');
    const inicio = { x0: e.clientX, y0: e.clientY, movido: false };
    if (id && e.button === 0 && puedeEditar && (puerto || herramienta === 'conectar')) {
      if (cable && cable.desde !== id) { onConectar(cable.desde, id); setCable(null); return; }
      gesto.current = { que: 'conectar', desde: id, ...inicio };
      setCable({ desde: id, ...aPlano(e), sobre: null });
    } else if (id && e.button === 0) {
      const n = porId.get(id)!;
      onSeleccion({ tipo: 'nodo', id });
      if (puedeEditar && !n.locked) gesto.current = { que: 'mover', id, nx: n.x, ny: n.y, ...inicio };
    } else if (linea) onSeleccion({ tipo: 'linea', id: linea });
    else {
      gesto.current = { que: 'pasear', px: vistaRef.current.x, py: vistaRef.current.y, ...inicio };
      setPaseando(true);
    }
  };

  const mueve = (e: PointerEvent<SVGSVGElement>) => {
    if (dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesto.current;
    if (cable) { const p = aPlano(e); const id = piezaEn(p); setCable({ ...cable, ...p, sobre: id === cable.desde ? null : id }); }
    if (!g) return;
    if (g.que === 'pellizcar') {
      const [a, b] = [...dedos.current.values()];
      if (a && b) acercar(limitar(g.zoom * Math.hypot(a.x - b.x, a.y - b.y) / g.distancia) / vistaRef.current.z, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      return;
    }
    const [dx, dy] = [e.clientX - g.x0, e.clientY - g.y0];
    if (Math.hypot(dx, dy) > 4) g.movido = true;
    if (!g.movido) return;
    if (g.que === 'pasear' && !fijo) setVista(v => ({ ...v, x: g.px + dx, y: g.py + dy }));
    if (g.que === 'mover') {
      const z = vistaRef.current.z;
      setArrastrada({ id: g.id, x: Math.round((g.nx + dx / z) / REJILLA) * REJILLA, y: Math.round((g.ny + dy / z) / REJILLA) * REJILLA });
    }
  };

  const arriba = (e: PointerEvent<SVGSVGElement>) => {
    dedos.current.delete(e.pointerId);
    const g = gesto.current;
    gesto.current = null;
    setPaseando(false);
    if (creando) {
      const p = aPlano(e);
      onCrear(herramienta.crear, { x: Math.round((p.x - ANCHO / 2) / REJILLA) * REJILLA, y: Math.round((p.y - ALTO / 2) / REJILLA) * REJILLA });
      return;
    }
    if (g?.que === 'mover' && g.movido && arrastrada) onMover(caso.nodosTablero.map(n => n.id === arrastrada.id ? { ...n, x: arrastrada.x, y: arrastrada.y } : n));
    if (g?.que === 'conectar' && (g.movido || herramienta !== 'conectar')) {
      const id = piezaEn(aPlano(e));
      if (id && id !== g.desde) onConectar(g.desde, id);
      setCable(null);
    }
    if (g?.que === 'pasear' && !g.movido) { onSeleccion(null); setCable(null); }
    setArrastrada(null);
  };

  const mover = (id: string, dx: number, dy: number) => onMover(caso.nodosTablero.map(n => n.id === id ? { ...n, x: n.x + dx, y: n.y + dy } : n));
  const origen = cable && porId.get(cable.desde);

  return (
    <svg
      ref={svgRef} data-testid="case-board-canvas" role="application" aria-label="Diagrama del expediente"
      className={`absolute inset-0 h-full w-full select-none outline-none ${fijo ? 'touch-pan-y' : 'touch-none'}`}
      style={{ cursor: creando ? 'copy' : herramienta === 'conectar' ? 'crosshair' : paseando ? 'grabbing' : 'default' }}
      onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba}
      onPointerCancel={e => { dedos.current.delete(e.pointerId); gesto.current = null; setArrastrada(null); setCable(null); setPaseando(false); }}
      onKeyDown={e => {
        const id = seleccion?.tipo === 'nodo' ? seleccion.id : null;
        const flecha = { ArrowLeft: [-REJILLA, 0], ArrowRight: [REJILLA, 0], ArrowUp: [0, -REJILLA], ArrowDown: [0, REJILLA] }[e.key];
        if (flecha && id && puedeEditar) { e.preventDefault(); mover(id, flecha[0], flecha[1]); }
        if ((e.key === 'Delete' || e.key === 'Backspace') && seleccion && puedeEditar) { e.preventDefault(); onBorrar(); }
      }}
    >
      <defs data-fuera="">
        <pattern id="puntos" width={20 * vista.z} height={20 * vista.z} patternUnits="userSpaceOnUse" patternTransform={`translate(${vista.x} ${vista.y})`}>
          <circle cx="1" cy="1" r="1" fill="#C3CDD5" />
        </pattern>
      </defs>
      <rect data-fuera="" width="100%" height="100%" fill="url(#puntos)" />
      <g data-escena="" transform={`translate(${vista.x} ${vista.y}) scale(${vista.z})`}>
        {caso.conexionesTablero.map(c => {
          const [a, b] = [porId.get(c.desde), porId.get(c.hacia)];
          if (!a || !b) return null;
          const t = trazo(a, b);
          const { color, trazo: guiones } = RELACIONES[c.etiqueta as keyof typeof RELACIONES] ?? { color: '#5E6B77' };
          const activa = foco?.lineas.has(c.id) ?? false;
          return (
            <g key={c.id} data-linea={c.id} opacity={foco && !activa ? 0.18 : 1} className="cursor-pointer">
              <path d={t.d} fill="none" stroke="transparent" strokeWidth={16} />
              <path d={t.d} fill="none" stroke={color} strokeWidth={activa ? 2.4 : 1.2} strokeOpacity={activa ? 1 : 0.55} strokeDasharray={guiones} />
              <path d="M0 0-9-4.500v9z" fill={color} transform={`translate(${t.fin.x} ${t.fin.y}) rotate(${t.angulo})`} />
              {activa && c.etiqueta && (
                <g transform={`translate(${t.medio.x} ${t.medio.y})`}>
                  <rect x={-c.etiqueta.length * 3.2 - 6} y={-10} width={c.etiqueta.length * 6.4 + 12} height={19} fill="#fff" stroke={color} />
                  <text y={3.5} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={color} fontFamily="Archivo, Arial, sans-serif">{c.etiqueta}</text>
                </g>
              )}
            </g>
          );
        })}
        {origen && cable && <path data-fuera="" d={`M${origen.x + ANCHO / 2} ${origen.y + ALTO / 2}L${cable.x} ${cable.y}`} stroke="#00698A" strokeWidth={2} strokeDasharray="5 4" fill="none" pointerEvents="none" />}
        {nodos.map(n => {
          const elegida = seleccion?.tipo === 'nodo' && seleccion.id === n.id;
          const h = n.tipo === 'hallazgo' ? hallazgos.get(n.refId) : undefined;
          return (
            <g
              key={n.id} data-nodo={n.id} transform={`translate(${n.x} ${n.y})`} opacity={foco && !foco.nodos.has(n.id) ? 0.42 : 1}
              tabIndex={0} role="button" aria-label={`${PIEZAS[n.tipo].nombre} ${n.refId}: ${tituloDe(caso, n)}`} className="board-node touch-none outline-none"
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSeleccion({ tipo: 'nodo', id: n.id }); } }}
              onPointerEnter={() => setSobre(n.id)} onPointerLeave={() => setSobre(null)}
              style={{ cursor: herramienta === 'elegir' ? 'pointer' : undefined }}
            >
              {(elegida || cable?.sobre === n.id) && <rect data-fuera="" x={-6} y={-6} width={ANCHO + 12} height={ALTO + 12} fill="#FFE27A" />}
              <Pieza tipo={n.tipo} codigo={codigoDe(n)} titulo={tituloDe(caso, n)} nivel={h?.nivel} sustento={h?.sustento} elegida={elegida} />
              {puedeEditar && (elegida || sobre === n.id) && [0, ANCHO].map(x => (
                <g key={x} data-puerto={n.id} data-fuera="" className="cursor-crosshair">
                  <circle cx={x} cy={ALTO / 2} r={15} fill="transparent" />
                  <circle cx={x} cy={ALTO / 2} r={6} fill="#fff" stroke={PIEZAS[n.tipo].tinta} strokeWidth={2} />
                </g>
              ))}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
