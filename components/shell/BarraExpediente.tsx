'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { useDocumentos } from '@/components/data/useDocumentos';
import { DOCUMENTOS } from '@/lib/cliente/documentos';

const PANTALLAS: Array<[ruta: string, nombre: string, soloLider?: true]> = [
  ['', 'Resumen'], ['/tablero', 'Modelo'], ['/matriz', 'Matriz'], ['/hallazgos', 'Hallazgos'], ['/evidencias', 'Evidencias'], ['/kanban', 'Kanban'],
  ['/timeline', 'Línea de tiempo'], ['/aseguramiento', 'Revisión'], ['/marcos', 'Criterios'], ['/informe', 'Informe'],
  ['/usuarios', 'Usuarios', true], ['/movimientos', 'Movimientos', true],
];
const GUARDADO = {
  guardado: ['Guardado', 'bg-olive'], guardando: ['Guardando…', 'bg-highlight'], 'sin-conexion': ['Sin conexión', 'bg-vermilion'],
} as const;

export default function BarraExpediente() {
  const pathname = usePathname().replace(/\/$/, '');
  const { caso, revision, estadoGuardado } = useCaseData();
  const { canManageMembers } = useAuth();
  const base = `/casos/${caso.id}`;
  const activa = useRef<HTMLAnchorElement>(null);
  useEffect(() => { activa.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname]);
  const [texto, color] = GUARDADO[estadoGuardado];

  return (
    <div className="no-print flex flex-wrap-reverse items-stretch justify-between border-b border-rule-strong bg-surface px-1 sm:px-3">
      <nav className="flex min-w-0 max-w-full overflow-x-auto [scrollbar-width:none]" aria-label="Pantallas del expediente">
        {PANTALLAS.filter(([, , soloLider]) => canManageMembers || !soloLider).map(([ruta, nombre]) => {
          const actual = ruta ? pathname.startsWith(base + ruta) : pathname === base;
          return (
            <Link key={ruta} ref={actual ? activa : undefined} href={base + ruta} aria-current={actual ? 'page' : undefined}
              className={`flex shrink-0 items-center whitespace-nowrap border-b-[3px] px-2.5 pb-2 pt-[11px] text-sm ${actual ? 'border-cyan-sheet font-semibold text-ink' : 'border-transparent font-medium text-ink-soft hover:border-rule-strong hover:text-ink'}`}>
              {nombre}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-1 items-center justify-end gap-3 px-2 py-1.5">
        <span className="flex items-center gap-2 whitespace-nowrap text-[13px] text-ink-soft" role="status" data-testid="guardado" title={`Versión ${revision}`}>
          <span className={`h-2 w-2 rounded-full ${color}`} />{texto}
        </span>
        <MenuDocumentos />
      </div>
    </div>
  );
}

function MenuDocumentos() {
  const { caso } = useCaseData();
  const { generando, error, generar } = useDocumentos(caso);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cerrar = (e: Event) => {
      if (!menu.current?.open) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', cerrar);
    document.addEventListener('keydown', cerrar);
    return () => { document.removeEventListener('pointerdown', cerrar); document.removeEventListener('keydown', cerrar); };
  }, []);
  return (
    <details ref={menu} className="relative">
      <summary className="boton boton-lleno min-h-8 list-none py-1 [&::-webkit-details-marker]:hidden">Generar</summary>
      <div className="absolute right-0 top-full z-50 mt-1 w-72 border border-rule-strong bg-surface py-1 shadow-lg">
        {DOCUMENTOS.map(d => (
          <button key={d.id} type="button" disabled={generando !== null} onClick={() => void generar(d)}
            className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-sm text-ink hover:bg-paper disabled:opacity-60">
            {d.nombre}<span className="text-[13px] text-ink-muted">{generando === d.id ? 'Generando…' : d.formato}</span>
          </button>
        ))}
        {error && <p role="alert" className="px-3 py-2 text-sm text-vermilion">{error}</p>}
      </div>
    </details>
  );
}
