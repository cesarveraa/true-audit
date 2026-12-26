'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { roleLabel } from '@/lib/auth/permissions';
import { mensajeDe } from '@/lib/cliente/api';
import { useAuth } from './AuthProvider';

/** Entrar o crear una cuenta. Aparece en lugar de lo que pide sesión. */
export default function Acceso() {
  const { entrar, crearCuenta, ejemplos, registroAbierto } = useAuth();
  const [nueva, setNueva] = useState(false);
  const [datos, setDatos] = useState({ correo: '', clave: '', nombre: '', organizacion: '' });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    try { await accion(); } catch (e) { setError(mensajeDe(e)); setOcupado(false); }
  };
  const enviar = (event: FormEvent) => {
    event.preventDefault();
    void hacer(() => nueva ? crearCuenta(datos) : entrar(datos.correo, datos.clave));
  };
  const campo = (clave: keyof typeof datos) => ({
    value: datos[clave], className: 'field-input', onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [clave]: e.target.value }),
  });

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <form onSubmit={enviar} className="audit-file-surface p-5 sm:p-6">
        <h1 className="mt-1 font-display text-2xl font-bold text-ink">
          {nueva ? 'Crear tu cuenta' : 'Entrar a los expedientes'}
        </h1>
        <p className="mb-5 mt-1 text-sm leading-relaxed text-ink-soft">
          {nueva ? 'Con ella puedes abrir expedientes e invitar a tu equipo.' : 'Verás solo los expedientes en los que participas.'}
        </p>
        <div className="space-y-3">
          {nueva && <Campo etiqueta="Nombre"><input {...campo('nombre')} autoComplete="name" required /></Campo>}
          <Campo etiqueta="Correo"><input {...campo('correo')} type="email" autoComplete="email" required /></Campo>
          <Campo etiqueta={nueva ? 'Contraseña, 10 caracteres o más' : 'Contraseña'}>
            <input {...campo('clave')} type="password" autoComplete={nueva ? 'new-password' : 'current-password'} minLength={nueva ? 10 : undefined} required />
          </Campo>
          {nueva && <Campo etiqueta="Organización (opcional)"><input {...campo('organizacion')} autoComplete="organization" /></Campo>}
        </div>
        {error && <p role="alert" className="mt-3 border border-vermilion/45 bg-vermilion/10 p-3 text-sm text-vermilion">{error}</p>}
        <button type="submit" disabled={ocupado} className="boton boton-lleno mt-4 w-full">
          {ocupado ? 'Un momento…' : nueva ? 'Crear cuenta' : 'Entrar'}
        </button>
        {registroAbierto && (
          <button type="button" onClick={() => { setNueva(!nueva); setError(null); }} className="mt-3 w-full text-center text-sm text-ink-muted hover:text-ink">
            {nueva ? 'Ya tengo una cuenta' : 'Crear una cuenta'}
          </button>
        )}
      </form>
      {ejemplos.length > 0 && !nueva && (
        <div className="audit-file-surface mt-4 p-5">
          <div className="mb-3 label-eyebrow">Entrar con una cuenta de ejemplo</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {ejemplos.map(e => (
              <button key={e.correo} type="button" disabled={ocupado} onClick={() => void hacer(() => entrar(e.correo, e.clave))}
                className="border border-rule bg-surface px-3 py-2 text-left hover:border-signal disabled:opacity-50">
                <span className="block text-sm font-semibold text-ink">{roleLabel(e.rol)}</span>
                <span className="block truncate text-xs text-ink-muted">{e.nombre}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block label-field">{etiqueta}</span>
      {children}
    </label>
  );
}

/** Muestra el contenido solo con sesión. Mientras tanto: cargando, sin conexión o el acceso. */
export function ConSesion({ children }: { children: ReactNode }) {
  const { usuario, cargando, error, reintentar } = useAuth();
  if (usuario) return children;
  if (cargando) return <Espera />;
  if (error) return <Aviso titulo="No se pudo abrir" texto={error} accion={{ texto: 'Reintentar', hacer: reintentar }} />;
  return <Acceso />;
}

export function Espera({ texto = 'Abriendo' }: { texto?: string }) {
  return (
    <div className="flex min-h-64 flex-1 items-center justify-center" role="status">
      <span className="animate-pulse text-xs text-ink-muted">{texto}</span>
    </div>
  );
}

export function Aviso({ titulo, texto, accion }: { titulo: string; texto: string; accion?: { texto: string; hacer: () => void } }) {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-16">
      <div className="audit-file-surface p-6">
        <h1 className="font-display text-xl font-bold text-ink">{titulo}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{texto}</p>
        {accion && (
          <button type="button" onClick={accion.hacer} className="boton boton-lleno mt-4">
            {accion.texto}
          </button>
        )}
      </div>
    </div>
  );
}
