'use client';

import { useState } from 'react';
import type { Caso } from '@/lib/types';

type ExportKind = 'informe-final' | 'fichas-hallazgo' | 'matriz-cobit';

const exportsConfig: Array<{
  kind: ExportKind;
  label: string;
  filename: (caso: Caso) => string;
  tone: string;
}> = [
  {
    kind: 'informe-final',
    label: 'Descargar informe PDF',
    filename: caso => `informe-final-${caso.numero}.pdf`,
    tone: 'border-signal/45 bg-signal/10 text-signal hover:border-signal',
  },
  {
    kind: 'fichas-hallazgo',
    label: 'Descargar fichas PDF',
    filename: caso => `fichas-hallazgo-${caso.numero}.pdf`,
    tone: 'border-node-response/60 bg-node-response/20 text-ink hover:border-node-response',
  },
  {
    kind: 'matriz-cobit',
    label: 'Exportar matriz Excel',
    filename: caso => `matriz-cobit-${caso.numero}.xlsx`,
    tone: 'border-node-doc/55 bg-node-doc/15 text-ink hover:border-node-doc',
  },
];

// Las librerías de PDF y Excel pesan: se descargan recién al pedir un archivo.
async function generar(kind: ExportKind, caso: Caso): Promise<Blob> {
  if (kind === 'matriz-cobit') {
    const { renderMatrizCobitXlsx } = await import('@/lib/exports/matriz-cobit');
    return renderMatrizCobitXlsx(caso);
  }
  const { renderFichasHallazgoPdf, renderInformeFinalPdf } = await import('@/lib/exports/pdf-documents');
  return kind === 'informe-final' ? renderInformeFinalPdf(caso) : renderFichasHallazgoPdf(caso);
}

export default function ExportFindingsButton({ caso }: { caso: Caso }) {
  const [loading, setLoading] = useState<ExportKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const downloadExport = async (kind: ExportKind, filename: string) => {
    setLoading(kind);
    setError(null);
    try {
      const blob = await generar(kind, caso);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setError('No se pudo generar el archivo. Prueba otra vez.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <>
      {exportsConfig.map(config => (
        <button
          key={config.kind}
          type="button"
          onClick={() => downloadExport(config.kind, config.filename(caso))}
          disabled={loading !== null}
          className={`border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-55 ${config.tone}`}
        >
          {loading === config.kind ? 'Generando...' : config.label}
        </button>
      ))}
      {error && <p role="alert" className="w-full text-sm text-vermilion">{error}</p>}
    </>
  );
}
