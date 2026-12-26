'use client';

import { useMemo, useState } from 'react';
import { Campo } from '@/components/auth/Acceso';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { roleLabel } from '@/lib/auth/permissions';
import type { Movimiento } from '@/lib/types';
import MarcoAdmin, { botonSuave, Encabezado, fechaHora, useLista } from './MarcoAdmin';

const ACCIONES: Record<string, string> = {
  'caso.crear': 'Expediente abierto', 'caso.editar': 'Expediente actualizado',
  'usuario.crear': 'Usuario creado', 'miembro.agregar': 'Miembro agregado', 'miembro.editar': 'Acceso cambiado',
};

export default function MovimientosClient() {
  const { caso } = useCaseData();
  const { datos, error, cargando, traer } = useLista<{ movimientos: Movimiento[] }>(`/casos/${caso.id}/movimientos`);
  const [actor, setActor] = useState('todos');
  const [accion, setAccion] = useState('todos');
  const [query, setQuery] = useState('');

  const movimientos = useMemo(() => datos?.movimientos ?? [], [datos]);
  // Vienen del más nuevo al más viejo, así que el primero de cada persona es su último movimiento.
  const personas = useMemo(() => {
    const mapa = new Map<string, { nombre: string; veces: number; ultimo: string }>();
    for (const m of movimientos) {
      const p = mapa.get(m.actorUid);
      if (p) p.veces++;
      else mapa.set(m.actorUid, { nombre: m.actorNombre, veces: 1, ultimo: m.fecha });
    }
    return [...mapa.entries()].map(([uid, p]) => ({ uid, ...p }));
  }, [movimientos]);
  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return movimientos.filter(m =>
      (!q || [m.resumen, m.entidad, m.actorNombre].join(' ').toLowerCase().includes(q))
      && (actor === 'todos' || m.actorUid === actor) && (accion === 'todos' || m.accion === accion));
  }, [movimientos, query, actor, accion]);

  return (
    <MarcoAdmin title="Movimientos del expediente" error={error}>
      <section className="audit-file-surface p-5">
        <Encabezado title="Registro de movimientos por usuario" text="Quién cambió el expediente, cuándo lo hizo y qué tocó. Lo escribe el servidor y nadie lo puede editar desde aquí.">
          <button type="button" onClick={() => void traer()} disabled={cargando} className={botonSuave}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
        </Encabezado>

        <div className="mb-4 grid gap-3 md:grid-cols-3">
          {personas.slice(0, 3).map(p => (
            <div key={p.uid} className="border border-rule bg-surface p-3">
              <div className="truncate text-sm font-semibold text-ink">{p.nombre}</div>
              <div className="mt-1 label-eyebrow text-signal">{p.veces} {p.veces === 1 ? 'movimiento' : 'movimientos'}</div>
              <div className="mt-1 text-xs text-ink-muted">{fechaHora(p.ultimo)}</div>
            </div>
          ))}
        </div>

        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_220px_220px]">
          <Campo etiqueta="Buscar"><input value={query} onChange={e => setQuery(e.target.value)} className="field-input" placeholder="Código, resumen o persona" /></Campo>
          <Campo etiqueta="Usuario">
            <select value={actor} onChange={e => setActor(e.target.value)} className="field-input">
              <option value="todos">Todos</option>
              {personas.map(p => <option key={p.uid} value={p.uid}>{p.nombre}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Acción">
            <select value={accion} onChange={e => setAccion(e.target.value)} className="field-input">
              <option value="todos">Todas</option>
              {[...new Set(movimientos.map(m => m.accion))].map(a => <option key={a} value={a}>{ACCIONES[a] ?? a}</option>)}
            </select>
          </Campo>
        </div>

        <div className="overflow-x-auto border border-rule">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead className="bg-surface label-eyebrow">
              <tr>{['Fecha', 'Usuario', 'Acción', 'Resumen', 'Versión'].map(t => <th key={t} className="border-b border-rule px-3 py-3 font-medium">{t}</th>)}</tr>
            </thead>
            <tbody>
              {filtrados.map(m => (
                <tr key={m.id} className="border-b border-rule/70 bg-surface last:border-b-0">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-muted">{fechaHora(m.fecha)}</td>
                  <td className="px-3 py-3">
                    <div className="max-w-48 truncate font-semibold text-ink">{m.actorNombre}</div>
                    <div className="text-xs text-ink-muted">{roleLabel(m.actorRol)}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-signal">{ACCIONES[m.accion] ?? m.accion}</td>
                  <td className="min-w-72 px-3 py-3 leading-relaxed text-ink">{m.resumen}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-muted">
                    {m.revisionAntes === m.revisionDespues ? m.revisionDespues : `${m.revisionAntes} a ${m.revisionDespues}`}
                  </td>
                </tr>
              ))}
              {filtrados.length === 0 && (
                <tr><td className="px-3 py-6 text-center text-xs text-ink-muted" colSpan={5}>{datos ? 'No hay movimientos con esos filtros.' : 'Cargando…'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </MarcoAdmin>
  );
}
