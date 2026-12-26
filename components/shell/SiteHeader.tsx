'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AuditMark from './AuditMark';
import UserModeControl from '@/components/auth/UserModeControl';

export default function SiteHeader() {
  const pathname = usePathname();
  const expediente = pathname.match(/^\/casos\/([^/]+)/)?.[1];
  return (
    <header className="no-print border-b border-rule bg-surface">
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 font-display text-[17px] font-bold text-ink">
            <AuditMark />
            <span className={expediente ? 'max-sm:sr-only' : ''}>True Audit</span>
          </Link>
          {expediente && <span className="truncate border-l border-rule-strong pl-3 text-sm font-semibold tabular-nums text-ink-soft">Expediente {expediente}</span>}
        </div>
        <nav className="flex min-w-0 items-center gap-1" aria-label="Principal">
          {([['/casos', 'Expedientes'], ['/marcos', 'Marcos']] as const).map(([href, texto]) => {
            const activo = pathname.startsWith(href) && !expediente;
            return (
              <Link key={href} href={href} aria-current={activo ? 'page' : undefined}
                className={`rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-paper ${activo ? 'bg-paper text-ink' : 'text-ink-soft'} ${expediente ? 'max-md:hidden' : ''}`}>
                {texto}
              </Link>
            );
          })}
          <UserModeControl />
        </nav>
      </div>
    </header>
  );
}
