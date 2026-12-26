'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Campo } from '@/components/auth/Acceso';
import { mensajeDe, pedir } from '@/lib/cliente/api';
import type { Caso } from '@/lib/types';

export default function NuevoCaso({ onCancelar }: { onCancelar: () => void }) {
  const router = useRouter();
  const [datos, setDatos] = useState({ titulo: '', banco: '', periodo: '', fechaInicio: new Date().toISOString().slice(0, 10), objetivo: '', alcance: '', metodologia: '' });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const campo = (clave: keyof typeof datos) => ({
    value: datos[clave], onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [clave]: e.target.value }), className: 'field-input',
  });

  const crear = async (event: FormEvent) => {
    event.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      const { caso } = await pedir<{ caso: Caso }>('POST', '/casos', { cuerpo: datos });
      router.push(`/casos/${caso.id}`);
    } catch (e) {
      setError(mensajeDe(e));
      setOcupado(false);
    }
  };

  return (
    <form onSubmit={crear} className="audit-file-surface mb-6 p-5 sm:p-6">
      <div className="label-eyebrow text-signal">Nuevo expediente</div>
      <p className="mb-4 mt-1 text-sm text-ink-soft">El número se asigna solo. Quedas como auditor líder y después puedes invitar a tu equipo.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Título de la auditoría"><input {...campo('titulo')} required maxLength={200} placeholder="Auditoría de accesos y contraseñas" /></Campo>
        <Campo etiqueta="Entidad auditada"><input {...campo('banco')} required maxLength={200} /></Campo>
        <Campo etiqueta="Periodo"><input {...campo('periodo')} required maxLength={120} placeholder="Q1 2027" /></Campo>
        <Campo etiqueta="Fecha de inicio"><input {...campo('fechaInicio')} type="date" required /></Campo>
        <Campo etiqueta="Objetivo"><textarea {...campo('objetivo')} rows={3} maxLength={8000} /></Campo>
        <Campo etiqueta="Alcance"><textarea {...campo('alcance')} rows={3} maxLength={8000} /></Campo>
      </div>
      <div className="mt-3"><Campo etiqueta="Metodología"><textarea {...campo('metodologia')} rows={3} maxLength={8000} /></Campo></div>
      {error && <p role="alert" className="mt-3 border border-vermilion/45 bg-vermilion/10 p-3 text-sm text-vermilion">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancelar} className="border border-rule px-4 py-2 text-sm text-ink-muted hover:text-ink">Cancelar</button>
        <button type="submit" disabled={ocupado} className="boton boton-lleno">
          {ocupado ? 'Abriendo…' : 'Abrir expediente'}
        </button>
      </div>
    </form>
  );
}
