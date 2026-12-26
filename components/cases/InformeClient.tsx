'use client';

import { useCaseData } from '@/components/data/CaseDataProvider';
import { useDocumentos } from '@/components/data/useDocumentos';
import ReportSheet from '@/components/print/ReportSheet';
import { DOCUMENTOS } from '@/lib/cliente/documentos';

export default function InformeClient() {
  const { caso: expediente } = useCaseData();
  // Lo descartado queda en el expediente, pero no va al informe.
  const caso = { ...expediente, hallazgos: expediente.hallazgos.filter(h => !h.descartado) };
  const { generando, error, generar } = useDocumentos(caso);

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8 print:max-w-none print:p-0">
      <div className="no-print mb-6">
        <h1 className="font-display text-2xl font-bold">Informe final</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">Se arma con lo que hay en el expediente. Los archivos salen siempre con la versión actual.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {DOCUMENTOS.map(d => (
            <button key={d.id} type="button" className="boton" disabled={generando !== null} onClick={() => void generar(d)}>{generando === d.id ? 'Generando…' : d.boton}</button>
          ))}
          <button type="button" className="boton" onClick={() => window.print()}>Imprimir / Guardar PDF</button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-vermilion">{error}</p>}
      </div>
      <ReportSheet caso={caso} />
    </div>
  );
}
