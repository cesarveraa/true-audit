'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Campo } from '@/components/auth/Acceso';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { roleLabel, ROLES } from '@/lib/auth/permissions';
import { mensajeDe, pedir } from '@/lib/cliente/api';
import type { MiembroCaso, RolUsuario } from '@/lib/types';
import MarcoAdmin, { botonFuerte, botonSuave, Encabezado, useLista } from './MarcoAdmin';

type Lista = { miembros: MiembroCaso[] };
const VACIO = { crear: true, correo: '', clave: '', nombre: '', rol: 'auditor' as RolUsuario, organizacion: '' };

export default function UsuariosClient() {
  const { caso } = useCaseData();
  const { usuario } = useAuth();
  const ruta = `/casos/${caso.id}/miembros`;
  const { datos, setDatos, error, setError, cargando, traer } = useLista<Lista>(ruta);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(VACIO);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'todos' | RolUsuario>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'activo' | 'inactivo'>('todos');

  const members = useMemo(() => datos?.miembros ?? [], [datos]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter(m =>
      (!q || [m.correo, m.nombre, m.organizacion, roleLabel(m.rol)].join(' ').toLowerCase().includes(q))
      && (roleFilter === 'todos' || m.rol === roleFilter)
      && (statusFilter === 'todos' || m.activo === (statusFilter === 'activo')));
  }, [members, query, roleFilter, statusFilter]);

  const guardar = async (accion: () => Promise<Lista>, listo: string) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try { setDatos(await accion()); setMessage(listo); return true; } catch (e) { setError(mensajeDe(e)); return false; } finally { setSaving(false); }
  };
  const agregar = async (event: FormEvent) => {
    event.preventDefault();
    if (await guardar(() => pedir('POST', ruta, { cuerpo: draft }), draft.crear ? 'Cuenta creada. Pásale su contraseña temporal; puede cambiarla en «Tu cuenta».' : 'Persona agregada al expediente.')) {
      setDraft(VACIO);
      setShowForm(false);
    }
  };
  const cambiar = (m: MiembroCaso, patch: { rol?: RolUsuario; activo?: boolean }) =>
    guardar(() => pedir('PATCH', `${ruta}/${m.uid}`, { cuerpo: patch }), `Se actualizó el acceso de ${m.nombre}.`);

  return (
    <MarcoAdmin title="Usuarios y roles" error={error} message={message}>
      <section className="audit-file-surface p-5">
        <Encabezado title="Matriz de acceso del expediente" text="Decide quién entra a este expediente y qué puede hacer. Cada cambio queda registrado en movimientos.">
          <button type="button" onClick={() => void traer()} disabled={cargando} className={botonSuave}>{cargando ? 'Actualizando…' : 'Actualizar'}</button>
          <button type="button" onClick={() => setShowForm(!showForm)} className={botonFuerte}>{showForm ? 'Cerrar formulario' : 'Nuevo usuario'}</button>
        </Encabezado>

        {showForm && (
          <form onSubmit={agregar} className="mb-4 border border-rule bg-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="label-eyebrow text-signal">Alta de usuario</div>
              <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
                {([[true, 'Crear cuenta'], [false, 'Ya tiene cuenta']] as const).map(([crear, texto]) => (
                  <button key={texto} type="button" aria-pressed={draft.crear === crear} onClick={() => setDraft({ ...draft, crear })}
                    className={`border px-3 py-2 text-xs font-semibold ${draft.crear === crear ? 'border-signal bg-signal/15 text-ink' : 'border-rule text-ink-muted hover:border-signal'}`}>
                    {texto}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <Campo etiqueta="Correo"><input type="email" required value={draft.correo} onChange={e => setDraft({ ...draft, correo: e.target.value })} className="field-input" /></Campo>
              {draft.crear && (
                <>
                  <Campo etiqueta="Nombre"><input required value={draft.nombre} onChange={e => setDraft({ ...draft, nombre: e.target.value })} className="field-input" /></Campo>
                  <Campo etiqueta="Contraseña temporal"><input type="text" required minLength={10} autoComplete="off" value={draft.clave} onChange={e => setDraft({ ...draft, clave: e.target.value })} className="field-input" placeholder="10 caracteres o más" /></Campo>
                </>
              )}
              <Campo etiqueta="Rol">
                <select value={draft.rol} onChange={e => setDraft({ ...draft, rol: e.target.value as RolUsuario })} className="field-input">
                  {ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
                </select>
              </Campo>
              <Campo etiqueta="Organización"><input value={draft.organizacion} onChange={e => setDraft({ ...draft, organizacion: e.target.value })} className="field-input" placeholder="Equipo auditor o entidad auditada" /></Campo>
            </div>
            <div className="mt-3 flex justify-end">
              <button type="submit" disabled={saving} className={botonFuerte}>{saving ? 'Guardando…' : draft.crear ? 'Crear usuario y asignar rol' : 'Agregar al expediente'}</button>
            </div>
          </form>
        )}

        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_180px_180px]">
          <Campo etiqueta="Buscar"><input value={query} onChange={e => setQuery(e.target.value)} className="field-input" placeholder="Nombre, correo u organización" /></Campo>
          <Campo etiqueta="Filtrar por rol">
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value as typeof roleFilter)} className="field-input">
              <option value="todos">Todos</option>
              {ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Estado">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)} className="field-input">
              <option value="todos">Todos</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option>
            </select>
          </Campo>
        </div>

        <div className="mb-2 label-eyebrow">{filtered.length} de {members.length} usuarios</div>
        <div className="overflow-x-auto border border-rule">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead className="bg-surface label-eyebrow">
              <tr>{['Usuario', 'Rol', 'Estado', 'Organización', 'Acciones'].map(t => <th key={t} className="border-b border-rule px-3 py-3 font-medium">{t}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map(m => (
                <tr key={m.uid} className="border-b border-rule/70 bg-surface last:border-b-0">
                  <td className="px-3 py-3">
                    <div className="max-w-64 truncate font-semibold text-ink">{m.nombre}{m.uid === usuario?.id && <span className="font-normal text-ink-muted"> (tú)</span>}</div>
                    <div className="max-w-64 truncate text-xs text-ink-muted">{m.correo}</div>
                  </td>
                  <td className="px-3 py-3">
                    <select value={m.rol} disabled={saving || m.uid === usuario?.id} onChange={e => void cambiar(m, { rol: e.target.value as RolUsuario })}
                      className="field-input min-w-36 disabled:cursor-not-allowed disabled:opacity-60" aria-label={`Rol de ${m.nombre}`}>
                      {ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex border px-2 py-1  text-xs ${m.activo ? 'border-olive/45 text-olive' : 'border-vermilion/45 text-vermilion'}`}>
                      {m.activo ? 'activo' : 'inactivo'}
                    </span>
                  </td>
                  <td className="max-w-44 truncate px-3 py-3 text-xs text-ink-muted">{m.organizacion || '-'}</td>
                  <td className="px-3 py-3">
                    {m.uid !== usuario?.id && (
                      <button type="button" disabled={saving} onClick={() => void cambiar(m, { activo: !m.activo })} className={botonSuave}>{m.activo ? 'Desactivar' : 'Reactivar'}</button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td className="px-3 py-6 text-center text-xs text-ink-muted" colSpan={5}>{datos ? 'No hay usuarios con esos filtros.' : 'Cargando…'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </MarcoAdmin>
  );
}
