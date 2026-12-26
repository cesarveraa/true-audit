'use client';

import { useState } from 'react';
import { descargar, type Documento } from '@/lib/cliente/documentos';
import type { Caso } from '@/lib/types';

export function useDocumentos(caso: Caso) {
  const [generando, setGenerando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const generar = async (documento: Documento) => {
    setGenerando(documento.id);
    setError(null);
    try {
      descargar(await documento.generar(caso), documento.archivo(caso));
    } catch {
      setError('No se pudo generar el archivo. Prueba otra vez.');
    } finally {
      setGenerando(null);
    }
  };
  return { generando, error, generar };
}
