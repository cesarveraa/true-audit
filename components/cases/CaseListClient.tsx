'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/shell/SiteHeader';
import StatusPill from '@/components/data/StatusPill';
import { Aviso, ConSesion, Espera } from '@/components/auth/Acceso';
import { useAuth } from '@/components/auth/AuthProvider';
import { roleLabel } from '@/lib/auth/permissions';
import { ErrorApi, mensajeDe, pedir } from '@/lib/cliente/api';
import type { ResumenCaso } from '@/lib/types';
import NuevoCaso from './NuevoCaso';

export default function CaseListClient() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <ConSesion><Listado /></ConSesion>
    </div>
  );
}

function Listado() {
  const { usuario, olvidarSesion } = useAuth();
  const [casosList, setCasos] = useState<ResumenCaso[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    pedir<{ casos: ResumenCaso[] }>('GET', '/casos').then(
      r => { if (vigente) { setCasos(r.casos); setError(null); } },
      e => { if (!vigente) return; if (e instanceof ErrorApi && e.estado === 401) olvidarSesion(); else setError(mensajeDe(e)); },
    );
    return () => { vigente = false; };
  }, [olvidarSesion, usuario?.id, intento]);

  if (error) return <Aviso titulo="No se pudieron cargar los expedientes" texto={error} accion={{ texto: 'Reintentar', hacer: () => setIntento(n => n + 1) }} />;
  if (!casosList) return <Espera />;

  return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <h1
              className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl"
            >
              Expedientes de auditoría
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
              Casos de auditoría de sistemas organizados como expedientes: evidencias, hallazgos, criterios y respuestas conectadas.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div
              className="border border-rule bg-paper-warm px-3 py-2 text-xs text-ink-muted"
            >
              {casosList.length} expediente{casosList.length !== 1 ? 's' : ''}
            </div>
            {!creando && (
              <button type="button" onClick={() => setCreando(true)} className="boton boton-lleno">
                Nuevo expediente
              </button>
            )}
          </div>
        </div>

        {creando && <NuevoCaso onCancelar={() => setCreando(false)} />}
        {casosList.length === 0 && !creando && (
          <div className="border border-dashed border-rule p-8 text-center text-sm leading-relaxed text-ink-muted">
            Todavía no participas en ningún expediente. Abre uno, o pide a quien lidera la auditoría que te agregue con {usuario?.correo}.
          </div>
        )}

        <div className="space-y-4">
          {casosList.map((caso) => {
            return (
              <Link
                key={caso.id}
                href={`/casos/${caso.id}`}
                className="audit-file-surface group block overflow-hidden hover:border-signal/55"
              >
                <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-6 lg:gap-8">
                  <div className="w-full shrink-0 sm:w-40">
                    <div
                      className="mb-1 label-eyebrow"
                    >
                      Expediente
                    </div>
                    <div
                      className="font-display text-2xl font-bold text-signal transition-colors group-hover:text-ink"
                    >
                      {caso.numero}
                    </div>
                  </div>

                  <div className="hidden h-16 w-px shrink-0 bg-rule sm:block" />

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-start gap-3">
                      <h2
                        className="font-display text-xl font-bold leading-tight text-ink transition-colors group-hover:text-signal"
                      >
                        {caso.titulo}
                      </h2>
                      <StatusPill status={caso.estado} size="sm" className="mt-0.5 shrink-0" />
                    </div>
                    <div className="mb-3 text-sm text-ink-soft">{caso.banco} / {caso.periodo}</div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="border border-signal/40 px-2 py-1 text-xs text-signal">{roleLabel(caso.rol)}</span>
                      {caso.auditores.map(nombre => (
                        <span key={nombre} className="border border-rule bg-surface px-2 py-1 text-xs text-ink-muted">
                          {nombre}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid w-full shrink-0 grid-cols-3 gap-3 text-left sm:w-auto sm:gap-4 sm:text-right">
                    <KpiMini value={caso.evidencias} label="Evidencias" />
                    <KpiMini value={caso.hallazgos} label="Hallazgos" />
                    <KpiMini value={caso.criticos} label="Riesgo alto" accent={caso.criticos > 0} />
                    <KpiMini value={caso.dias} label="Días" />
                    <KpiMini value={caso.hallazgos - caso.respondidos} label="Sin resp." accent={caso.hallazgos > caso.respondidos} />
                    <div className="flex items-center text-ink-muted transition-transform group-hover:translate-x-1 group-hover:text-signal sm:justify-end" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>
                </div>

                <div className="border-t border-rule bg-surface">
                  <div className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                    <span
                      className="shrink-0 label-eyebrow"
                    >
                      Respuestas recibidas
                    </span>
                    <div className="h-1 min-w-24 flex-1 overflow-hidden bg-rule-light">
                      <div
                        className="h-full bg-olive transition-all"
                        style={{ width: `${(caso.respondidos / Math.max(1, caso.hallazgos)) * 100}%` }}
                      />
                    </div>
                    <span
                      className="shrink-0 text-xs text-ink-muted"
                    >
                      {caso.respondidos}/{caso.hallazgos}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
  );
}

function KpiMini({ value, label, accent = false }: { value: number; label: string; accent?: boolean }) {
  return (
    <div>
      <div
        className={`font-display text-xl font-bold leading-none ${accent ? 'text-vermilion' : 'text-ink'}`}
      >
        {value}
      </div>
      <div className="mt-1 data-label">
        {label}
      </div>
    </div>
  );
}
