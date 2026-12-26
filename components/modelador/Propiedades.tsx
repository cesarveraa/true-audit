'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { calculateFindingSupport } from '@/lib/audit-analysis';
import { PIEZAS, RELACIONES } from '@/lib/colores';
import { etiqueta } from '@/lib/etiquetas';
import { getCriterioById } from '@/lib/frameworks';
import { calculateRiskScore, COLOR_NIVEL, nivelMatriz } from '@/lib/risk';
import type { Caso, ConexionTablero, EstadoConexionTablero, EstadoRevisionEvidencia, Evidencia, Hallazgo, NodoTablero, TipoRelacion } from '@/lib/types';
import { codigoDe, tituloDe, type Seleccion } from './Lienzo';
import { Texto } from './Matriz';
import { Icono } from './Pieza';

interface Acciones {
  puedeEditar: boolean;
  onSeleccion: (s: Seleccion) => void;
  onHallazgo: (id: string, cambio: Partial<Hallazgo>) => void;
  onEvidencia: (id: string, cambio: Partial<Evidencia>) => void;
  onNodo: (id: string, cambio: Partial<NodoTablero>) => void;
  onLinea: (id: string, cambio: Partial<ConexionTablero>) => void;
  onBorrar: () => void;
}

const CAJA = 'rounded-md border border-rule-strong px-2 py-1.5 text-sm';

export function Campo({ nombre, children }: { nombre: string; children: ReactNode }) {
  return <div><div className="mb-1 text-[13px] font-semibold text-ink-soft">{nombre}</div>{children}</div>;
}

/** Los 25 cruces de probabilidad e impacto. Tocar uno cambia las dos notas a la vez. */
export function MapaRiesgo({ p, i, puedeEditar, onCambiar }: { p: number; i: number; puedeEditar: boolean; onCambiar: (p: number, i: number) => void }) {
  return (
    <div className="grid grid-cols-[1.4rem_repeat(5,1fr)] gap-px text-center text-xs font-semibold" role="group" aria-label="Probabilidad por impacto">
      {[5, 4, 3, 2, 1].map(fila => [
        <span key={`p${fila}`} className="self-center text-ink-muted">{fila}</span>,
        ...[1, 2, 3, 4, 5].map(col => {
          const { fondo, texto } = COLOR_NIVEL[nivelMatriz(fila, col)];
          const actual = fila === p && col === i;
          return (
            <button key={col} type="button" disabled={!puedeEditar} aria-pressed={actual} aria-label={`Probabilidad ${fila}, impacto ${col}: ${nivelMatriz(fila, col)}`} onClick={() => onCambiar(fila, col)}
              className={`h-7 border ${actual ? 'z-10 border-ink outline outline-2 outline-ink' : 'border-transparent opacity-45 hover:opacity-100 disabled:hover:opacity-45'}`}
              style={{ background: fondo === '#FFFFFF' ? '#E8ECEF' : fondo, color: texto }}>{actual ? fila * col : ''}</button>
          );
        }),
      ])}
      <span />{[1, 2, 3, 4, 5].map(n => <span key={n} className="text-ink-muted">{n}</span>)}
      <span className="col-span-6 mt-1 text-left font-normal text-ink-muted">Probabilidad hacia arriba, impacto hacia la derecha.</span>
    </div>
  );
}

export default function Propiedades({ caso, seleccion, nueva, ...acciones }: Acciones & { caso: Caso; seleccion: NonNullable<Seleccion>; nueva: boolean }) {
  if (seleccion.tipo === 'linea') {
    const linea = caso.conexionesTablero.find(c => c.id === seleccion.id);
    return linea ? <Linea key={linea.id} caso={caso} linea={linea} {...acciones} /> : null;
  }
  const nodo = caso.nodosTablero.find(n => n.id === seleccion.id);
  if (!nodo) return null;
  const hallazgo = caso.hallazgos.find(h => h.id === nodo.refId);
  const evidencia = caso.evidencias.find(e => e.id === nodo.refId);
  const criterio = getCriterioById(nodo.refId);
  const respuesta = caso.respuestasAuditado.find(r => r.id === nodo.refId);
  const { puedeEditar, onBorrar } = acciones;
  const registro = hallazgo || evidencia || respuesta;

  return (
    <div key={nodo.id} className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center" style={{ background: PIEZAS[nodo.tipo].suave, color: PIEZAS[nodo.tipo].tinta }}><Icono tipo={nodo.tipo} /></span>
        <h2 className="text-sm"><b>{codigoDe(nodo)}</b> <span className="text-ink-soft">{PIEZAS[nodo.tipo].nombre}</span></h2>
      </header>

      {hallazgo ? <DelHallazgo caso={caso} h={hallazgo} nueva={nueva} {...acciones} />
        : evidencia ? <DeLaEvidencia e={evidencia} nueva={nueva} {...acciones} />
          : criterio ? <><p className="font-semibold">{criterio.nombre}</p><p className="text-sm leading-relaxed text-ink-soft">{criterio.descripcion}</p></>
            : respuesta ? <><p className="text-sm font-semibold">{etiqueta(respuesta.postura)}</p><p className="text-sm leading-relaxed text-ink-soft">{respuesta.argumento}</p></>
              : <Campo nombre="Texto"><Texto valor={nodo.titulo} etiqueta="Título de la pieza" enfocar={nueva} puedeEditar={puedeEditar} className={CAJA} onGuardar={v => acciones.onNodo(nodo.id, { titulo: v.trim() || 'Sin título' })} /></Campo>}

      <Vinculos caso={caso} nodo={nodo} onSeleccion={acciones.onSeleccion} />

      <div className="flex flex-wrap gap-2 border-t border-rule pt-4">
        {(hallazgo || respuesta) && <Link className="boton" href={`/casos/${caso.id}/hallazgos/ficha?id=${hallazgo?.id ?? respuesta!.hallazgoId}`}>Abrir ficha</Link>}
        {puedeEditar && !nodo.locked && <button type="button" className="boton" onClick={onBorrar} title={registro ? 'El registro sigue en el expediente' : undefined}>Quitar del diagrama</button>}
      </div>
    </div>
  );
}

function DelHallazgo({ caso, h, nueva, puedeEditar, onHallazgo }: Acciones & { caso: Caso; h: Hallazgo; nueva: boolean }) {
  const sustento = calculateFindingSupport(caso, h);
  const nivel = nivelMatriz(h.probabilidad, h.impacto);
  const campo = (clave: 'condicion' | 'causa' | 'efecto' | 'conclusion' | 'recomendacion', nombre: string, vacio: string) => (
    <Campo nombre={nombre}><Texto valor={h[clave]} etiqueta={nombre} vacio={vacio} puedeEditar={puedeEditar} className={CAJA} filas={2} onGuardar={v => onHallazgo(h.id, { [clave]: v })} /></Campo>
  );
  return (
    <>
      <Campo nombre="Título"><Texto valor={h.titulo} etiqueta="Título de la pieza" enfocar={nueva} puedeEditar={puedeEditar} className={`${CAJA} font-semibold`} onGuardar={v => { if (v.trim()) onHallazgo(h.id, { titulo: v }); }} /></Campo>
      <Campo nombre="Riesgo">
        <div className="mb-2 inline-block border border-ink px-2 py-0.5 text-sm font-bold" style={{ background: COLOR_NIVEL[nivel].fondo, color: COLOR_NIVEL[nivel].texto }}>{nivel}, {calculateRiskScore(h.probabilidad, h.impacto)}</div>
        <MapaRiesgo p={h.probabilidad} i={h.impacto} puedeEditar={puedeEditar} onCambiar={(probabilidad, impacto) => onHallazgo(h.id, { probabilidad, impacto })} />
      </Campo>
      <Campo nombre={`Sustento: ${sustento.score}%`}>
        {sustento.missingItems.length
          ? <ul className="space-y-1 text-[13px] text-ink-soft">{sustento.missingItems.map(m => <li key={m.id} className="flex gap-2"><span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-vermilion" />Falta: {m.label.toLowerCase()}</li>)}</ul>
          : <p className="text-[13px] text-olive">Tiene todo lo que pide la revisión.</p>}
      </Campo>
      {campo('condicion', 'Condición', 'Qué se encontró')}
      {campo('causa', 'Causa', 'Por qué ocurre')}
      {campo('efecto', 'Efecto', 'Qué puede provocar')}
      {campo('conclusion', 'Conclusión', 'Qué concluye el equipo')}
      {campo('recomendacion', 'Recomendación', 'Qué debería hacer el auditado')}
    </>
  );
}

function DeLaEvidencia({ e, nueva, puedeEditar, onEvidencia }: Acciones & { e: Evidencia; nueva: boolean }) {
  return (
    <>
      <Campo nombre="Título"><Texto valor={e.titulo} etiqueta="Título de la pieza" enfocar={nueva} puedeEditar={puedeEditar} className={`${CAJA} font-semibold`} onGuardar={v => { if (v.trim()) onEvidencia(e.id, { titulo: v }); }} /></Campo>
      <Campo nombre="Descripción"><Texto valor={e.descripcion} etiqueta="Descripción" vacio="Qué contiene y qué demuestra" puedeEditar={puedeEditar} className={CAJA} filas={2} onGuardar={v => onEvidencia(e.id, { descripcion: v })} /></Campo>
      <Campo nombre="Fuente"><Texto valor={e.fuente} etiqueta="Fuente" vacio="De dónde salió" puedeEditar={puedeEditar} className={CAJA} onGuardar={v => onEvidencia(e.id, { fuente: v })} /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo nombre="Fecha"><input type="date" aria-label="Fecha" className="field-input" disabled={!puedeEditar} value={e.fecha.slice(0, 10)} onChange={x => { if (x.target.value) onEvidencia(e.id, { fecha: x.target.value }); }} /></Campo>
        <Campo nombre="Revisión">
          <select aria-label="Estado de revisión" className="field-input" disabled={!puedeEditar} value={e.estadoRevision ?? 'pendiente'} onChange={x => onEvidencia(e.id, { estadoRevision: x.target.value as EstadoRevisionEvidencia })}>
            {['pendiente', 'revisado', 'observado'].map(v => <option key={v} value={v}>{etiqueta(v)}</option>)}
            {e.estadoRevision === 'descartada' && <option value="descartada">Descartada</option>}
          </select>
        </Campo>
      </div>
      {e.archivoAdjunto && <p className="text-[13px] text-ink-soft">Archivo: {e.archivoAdjunto.nombre}</p>}
    </>
  );
}

function Vinculos({ caso, nodo, onSeleccion }: { caso: Caso; nodo: NodoTablero; onSeleccion: Acciones['onSeleccion'] }) {
  const lineas = caso.conexionesTablero.filter(c => c.desde === nodo.id || c.hacia === nodo.id);
  return (
    <Campo nombre={`Vínculos (${lineas.length})`}>
      {!lineas.length && <p className="text-[13px] text-ink-muted">Sin vínculos. Arrastra desde el círculo del borde hasta otra pieza.</p>}
      <ul>
        {lineas.map(c => {
          const otro = caso.nodosTablero.find(n => n.id === (c.desde === nodo.id ? c.hacia : c.desde));
          return otro && (
            <li key={c.id}>
              <button type="button" onClick={() => onSeleccion({ tipo: 'linea', id: c.id })} className="flex w-full gap-2 px-1 py-1 text-left text-[13px] hover:bg-paper">
                <span className="shrink-0 font-semibold" style={{ color: PIEZAS[otro.tipo].tinta }}>{codigoDe(otro)}</span>
                <span className="min-w-0 flex-1 truncate text-ink-soft">{tituloDe(caso, otro)}</span>
                {!c.justificacion?.trim() && <span title="Sin justificación" aria-label="Sin justificación" className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-vermilion" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Campo>
  );
}

const ACCION: Record<EstadoConexionTablero, 'validada' | 'requiere-revision' | 'justificada'> = { validada: 'validada', 'requiere-revision': 'requiere-revision', borrador: 'justificada' };

function Linea({ caso, linea, puedeEditar, onLinea, onBorrar, onSeleccion }: Acciones & { caso: Caso; linea: ConexionTablero }) {
  const [texto, setTexto] = useState(linea.justificacion ?? '');
  const [estado, setEstado] = useState<EstadoConexionTablero>(linea.estado ?? 'borrador');
  const [desde, hacia] = [linea.desde, linea.hacia].map(id => caso.nodosTablero.find(n => n.id === id));
  const relacion = linea.etiqueta as TipoRelacion;
  const guardar = () => {
    const ahora = new Date().toISOString();
    const detalle = texto.trim();
    onLinea(linea.id, {
      justificacion: detalle, estado, updatedAt: ahora,
      reasoningLog: [...(linea.reasoningLog ?? []), {
        id: `${linea.id}-LOG-${String((linea.reasoningLog?.length ?? 0) + 1).padStart(3, '0')}`, fecha: ahora,
        accion: estado === 'borrador' && !detalle ? 'actualizada' : ACCION[estado], detalle: detalle || 'Relación actualizada sin justificación escrita.',
      }],
    });
  };
  const extremo = (n?: NodoTablero) => n && (
    <button type="button" onClick={() => onSeleccion({ tipo: 'nodo', id: n.id })} className="flex w-full gap-2 border border-rule px-2 py-1.5 text-left text-[13px] hover:border-rule-strong">
      <span className="shrink-0 font-semibold" style={{ color: PIEZAS[n.tipo].tinta }}>{codigoDe(n)}</span><span className="truncate text-ink-soft">{tituloDe(caso, n)}</span>
    </button>
  );
  const sinCambios = texto.trim() === (linea.justificacion ?? '') && estado === (linea.estado ?? 'borrador');
  return (
    <div className="space-y-4 p-4">
      <h2 className="text-sm font-bold">Vínculo {linea.id}</h2>
      <div className="space-y-1.5">
        {extremo(desde)}
        <select aria-label="Tipo de relación" disabled={!puedeEditar} value={relacion} className="field-input font-semibold" style={{ color: RELACIONES[relacion]?.color }} onChange={e => onLinea(linea.id, { etiqueta: e.target.value, updatedAt: new Date().toISOString() })}>
          {!RELACIONES[relacion] && <option value={relacion}>{relacion}</option>}
          {Object.keys(RELACIONES).map(r => <option key={r}>{r}</option>)}
        </select>
        {extremo(hacia)}
        {RELACIONES[relacion] && <p className="text-[13px] text-ink-muted">{RELACIONES[relacion].lectura}</p>}
      </div>
      <Campo nombre="Justificación">
        <textarea value={texto} disabled={!puedeEditar} onChange={e => setTexto(e.target.value)} rows={4} className="field-input" aria-label="Justificación de relación" placeholder="Por qué esta relación sostiene el razonamiento" />
      </Campo>
      <div className="flex gap-2">
        <select value={estado} disabled={!puedeEditar} onChange={e => setEstado(e.target.value as EstadoConexionTablero)} className="field-input" aria-label="Estado de relación">
          <option value="borrador">Borrador</option><option value="validada">Validada</option><option value="requiere-revision">Requiere revisión</option>
        </select>
        {puedeEditar && <button type="button" className="boton boton-lleno" onClick={guardar} disabled={sinCambios}>Guardar</button>}
      </div>
      {!!linea.reasoningLog?.length && (
        <Campo nombre="Bitácora de razonamiento">
          <ol className="space-y-2 border-l-2 border-rule pl-3">
            {[...linea.reasoningLog].reverse().map(r => (
              <li key={r.id} className="text-[13px]"><span className="text-ink-muted">{etiqueta(r.accion)}, {r.fecha.slice(0, 16).replace('T', ' ')}</span><p className="text-ink">{r.detalle}</p></li>
            ))}
          </ol>
        </Campo>
      )}
      {puedeEditar && <button type="button" className="boton" onClick={onBorrar}>Quitar vínculo</button>}
    </div>
  );
}
