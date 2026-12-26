'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { mensajeDe, pedir } from '@/lib/cliente/api';

/** Trae una lista del expediente y la vuelve a pedir cuando hace falta. */
export function useLista<T>(ruta: string) {
  const { canManageMembers } = useAuth();
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const traer = useCallback(async () => {
    setCargando(true);
    try { setDatos(await pedir<T>('GET', ruta)); setError(null); } catch (e) { setError(mensajeDe(e)); } finally { setCargando(false); }
  }, [ruta]);
  useEffect(() => { if (canManageMembers) queueMicrotask(() => void traer()); }, [canManageMembers, traer]);
  return { datos, setDatos, error, setError, cargando, traer };
}

export default function MarcoAdmin({ title, error, message, children }: { title: string; error: string | null; message?: string | null; children: ReactNode }) {
  const { caso } = useCaseData();
  const { canManageMembers } = useAuth();
  return (
    <div className="w-full max-w-none p-4 sm:p-6 xl:p-8">
      <section className="audit-file-surface mb-6 p-6">
        <h1 className="mt-2 font-display text-2xl font-bold text-ink">{title}</h1>
        <div className="mt-2 text-sm text-ink-muted">Expediente {caso.numero} / {caso.banco}</div>
      </section>
      {message && <div role="status" className="mb-4 border border-olive/45 bg-olive/10 p-3 text-sm text-olive">{message}</div>}
      {error && <div role="alert" className="mb-4 border border-vermilion/45 bg-vermilion/10 p-3 text-sm text-vermilion">{error}</div>}
      {canManageMembers ? children : (
        <div className="audit-file-surface p-5">
          <div className="label-eyebrow text-signal">Acceso restringido</div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">Solo quien lidera la auditoría puede ver esta sección.</p>
        </div>
      )}
    </div>
  );
}

export function Encabezado({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="mt-1 font-display text-xl font-bold text-ink">{title}</h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">{text}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const botonSuave = 'boton';
export const botonFuerte = 'boton boton-lleno';

export function fechaHora(valor?: string) {
  return valor ? new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(valor)) : 'sin fecha';
}
