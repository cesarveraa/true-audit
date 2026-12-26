import type { Caso } from '@/lib/types';

/** Los documentos que salen de un expediente. Las librerías pesan: se descargan recién al pedir un archivo. */
export const DOCUMENTOS = [
  {
    id: 'matriz', nombre: 'Matriz de hallazgos', formato: 'Excel', boton: 'Exportar matriz Excel', archivo: (c: Caso) => `matriz-cobit-${c.numero}.xlsx`,
    generar: async (c: Caso) => (await import('@/lib/exports/matriz-cobit')).renderMatrizCobitXlsx(c),
  },
  {
    id: 'informe-word', nombre: 'Informe de auditoría', formato: 'Word', boton: 'Descargar informe Word', archivo: (c: Caso) => `informe-${c.numero}.docx`,
    generar: async (c: Caso) => (await import('@/lib/exports/informe-word')).renderInformeWord(c),
  },
  {
    id: 'informe-pdf', nombre: 'Informe de auditoría', formato: 'PDF', boton: 'Descargar informe PDF', archivo: (c: Caso) => `informe-final-${c.numero}.pdf`,
    generar: async (c: Caso) => (await import('@/lib/exports/pdf-documents')).renderInformeFinalPdf(c),
  },
  {
    id: 'fichas', nombre: 'Fichas de hallazgo', formato: 'PDF', boton: 'Descargar fichas PDF', archivo: (c: Caso) => `fichas-hallazgo-${c.numero}.pdf`,
    generar: async (c: Caso) => (await import('@/lib/exports/pdf-documents')).renderFichasHallazgoPdf(c),
  },
  {
    id: 'equipo', nombre: 'Ficha del equipo auditor', formato: 'Word', boton: 'Descargar ficha del equipo', archivo: (c: Caso) => `ficha-equipo-${c.numero}.docx`,
    generar: async (c: Caso) => (await import('@/lib/exports/informe-word')).renderFichaEquipoWord(c),
  },
];
export type Documento = (typeof DOCUMENTOS)[number];

export function descargar(contenido: Blob, nombre: string) {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
