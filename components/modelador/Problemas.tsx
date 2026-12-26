import type { TraceabilityGap, TraceabilityGapSeverity } from '@/lib/audit-analysis';

const GRUPOS: Array<[TraceabilityGapSeverity, string, string]> = [
  ['critica', 'Hay que resolver', '#B02A18'], ['advertencia', 'Conviene revisar', '#D49A00'], ['informativa', 'Para tener en cuenta', '#8896A3'],
];

/** Lo que le falta al modelo para sostenerse. Se recalcula con cada cambio. */
export default function Problemas({ problemas, onIr }: { problemas: TraceabilityGap[]; onIr?: (p: TraceabilityGap) => void }) {
  if (!problemas.length) return <p className="p-4 text-sm text-olive">El modelo no tiene problemas pendientes.</p>;
  return (
    <div className="pb-4">
      {GRUPOS.map(([severidad, nombre, color]) => {
        const grupo = problemas.filter(p => p.severidad === severidad);
        if (!grupo.length) return null;
        return (
          <details key={severidad} open={severidad !== 'informativa'}>
            <summary className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold hover:bg-paper">
              <span className="h-2.5 w-2.5 shrink-0" style={{ background: color }} />{nombre}<span className="ml-auto font-normal tabular-nums text-ink-muted">{grupo.length}</span>
            </summary>
            <ul>
              {grupo.map(p => {
                const cuerpo = <><span className="block text-ink">{p.mensaje}</span><span className="block text-ink-muted">{p.accionSugerida}</span></>;
                return (
                  <li key={p.id} className="border-t border-rule-light">
                    {onIr ? <button type="button" onClick={() => onIr(p)} className="block w-full px-4 py-2 text-left text-[13px] leading-snug hover:bg-paper">{cuerpo}</button> : <div className="px-4 py-2 text-[13px] leading-snug">{cuerpo}</div>}
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
