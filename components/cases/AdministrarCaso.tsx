'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { mensajeDe, pedir } from '@/lib/cliente/api';
import { nextNumericId } from '@/nucleo/expediente';

/** Cerrar, reabrir o eliminar. Solo para quien lidera la auditoría. */
export default function AdministrarCaso() {
  const { caso, updateCaso } = useCaseData();
  const { canManageMembers } = useAuth();
  const router = useRouter();
  const [numero, setNumero] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!canManageMembers) return null;

  const cerrado = caso.estado === 'cerrado';
  const cerrar = () => updateCaso(c => {
    const hoy = new Date().toISOString().slice(0, 10);
    return {
      ...c, estado: 'cerrado', fechaCierre: hoy,
      timeline: [...c.timeline, { id: nextNumericId('EVT', c.timeline), tipo: 'cierre', fecha: hoy, titulo: 'Cierre del expediente', descripcion: 'Desde aquí el expediente queda en solo lectura.' }],
    };
  });
  const eliminar = async () => {
    try { await pedir('DELETE', `/casos/${caso.id}`); router.push('/casos'); } catch (e) { setError(mensajeDe(e)); }
  };

  return (
    <section className="audit-file-surface p-5">
      <div className="mb-3 label-eyebrow">Administrar expediente</div>
      <p className="mb-3 text-sm leading-relaxed text-ink-muted">
        {cerrado ? 'Está cerrado: nadie puede cambiarlo hasta que lo reabras.' : 'Al cerrarlo queda en solo lectura para todos. Puedes reabrirlo después.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={cerrado ? () => updateCaso(c => ({ ...c, estado: 'en-curso', fechaCierre: undefined })) : cerrar}
          className="boton">
          {cerrado ? 'Reabrir expediente' : 'Cerrar expediente'}
        </button>
        <button type="button" onClick={() => setNumero(numero === null ? '' : null)} className="border border-vermilion/45 px-3 py-2 text-sm text-vermilion hover:border-vermilion">
          {numero === null ? 'Eliminar' : 'No eliminar'}
        </button>
      </div>
      {numero !== null && (
        <div className="mt-4 border-t border-rule pt-4">
          <label className="block text-sm leading-relaxed text-ink-soft">
            Se borran también sus archivos y su bitácora, y no se puede deshacer. Escribe <strong className="text-ink">{caso.numero}</strong> para confirmar.
            <input value={numero} onChange={e => setNumero(e.target.value)} className="field-input mt-2" autoComplete="off" />
          </label>
          <button type="button" disabled={numero.trim() !== caso.numero} onClick={() => void eliminar()}
            className="boton mt-3">
            Eliminar para siempre
          </button>
          {error && <p role="alert" className="mt-2 text-sm text-vermilion">{error}</p>}
        </div>
      )}
    </section>
  );
}
