'use client';

import { useState, type FormEvent } from 'react';
import { mensajeDe, pedir } from '@/lib/cliente/api';
import { Campo } from './Acceso';
import { useAuth } from './AuthProvider';

export default function CuentaClient() {
  const { usuario } = useAuth();
  const [claves, setClaves] = useState({ actual: '', nueva: '' });
  const [estado, setEstado] = useState<{ bien?: string; mal?: string }>({});
  const [ocupado, setOcupado] = useState(false);

  const cambiar = async (event: FormEvent) => {
    event.preventDefault();
    setOcupado(true);
    try {
      await pedir('POST', '/cuentas/clave', { cuerpo: claves });
      setClaves({ actual: '', nueva: '' });
      setEstado({ bien: 'Contraseña cambiada. Se cerraron tus otras sesiones.' });
    } catch (e) {
      setEstado({ mal: mensajeDe(e) });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <h1 className="mt-1 font-display text-2xl font-bold text-ink">{usuario?.nombre}</h1>
      <p className="mt-1 text-sm text-ink-soft">{[usuario?.correo, usuario?.organizacion].filter(Boolean).join(' / ')}</p>
      <form onSubmit={cambiar} className="audit-file-surface mt-6 space-y-3 p-5">
        <h2 className="font-display text-lg font-bold text-ink">Cambiar contraseña</h2>
        <Campo etiqueta="Contraseña actual"><input type="password" autoComplete="current-password" required value={claves.actual} onChange={e => setClaves({ ...claves, actual: e.target.value })} className="field-input" /></Campo>
        <Campo etiqueta="Contraseña nueva, 10 caracteres o más"><input type="password" autoComplete="new-password" required minLength={10} value={claves.nueva} onChange={e => setClaves({ ...claves, nueva: e.target.value })} className="field-input" /></Campo>
        {estado.mal && <p role="alert" className="text-sm text-vermilion">{estado.mal}</p>}
        {estado.bien && <p role="status" className="text-sm text-olive">{estado.bien}</p>}
        <button type="submit" disabled={ocupado} className="boton boton-lleno">{ocupado ? 'Cambiando…' : 'Cambiar contraseña'}</button>
      </form>
    </main>
  );
}
