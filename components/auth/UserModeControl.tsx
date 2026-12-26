'use client';

import Link from 'next/link';
import { roleLabel } from '@/lib/auth/permissions';
import { ES_DEMO } from '@/lib/cliente/modo';
import { useAuth } from './AuthProvider';

export default function UserModeControl() {
  const { usuario, cargando, ejemplos, entrar, salir, rol } = useAuth();
  if (cargando) return <div className="h-9 w-36" aria-hidden="true" />;
  if (!usuario) return <Link href="/casos" className="boton">Iniciar sesión</Link>;

  const ejemplo = ejemplos.find(e => e.correo === usuario.correo);
  return (
    <div className="flex min-w-0 items-center gap-2 border-l border-rule pl-3">
      <Link href="/cuenta" className="max-w-40 truncate text-sm font-medium text-ink hover:text-signal max-sm:hidden" title={rol ? `${usuario.nombre}, ${roleLabel(rol)}` : 'Tu cuenta'}>{usuario.nombre}</Link>
      {ES_DEMO ? (
        <select
          value={ejemplo?.correo ?? ''}
          onChange={event => {
            const cuenta = ejemplos.find(e => e.correo === event.target.value);
            if (cuenta) void entrar(cuenta.correo, cuenta.clave);
          }}
          className="h-9 rounded-md border border-rule-strong bg-surface px-2 text-sm text-ink"
          aria-label="Seleccionar rol de sesión"
          title="Mira el expediente como cada persona del equipo"
        >
          {!ejemplo && <option value="">Tu cuenta</option>}
          {ejemplos.map(e => <option key={e.correo} value={e.correo}>{roleLabel(e.rol)}</option>)}
        </select>
      ) : (
        <button type="button" onClick={() => void salir()} className="boton">Salir</button>
      )}
    </div>
  );
}
