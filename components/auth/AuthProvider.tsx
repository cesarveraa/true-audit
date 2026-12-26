'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { canRoleEditAuditWork, canRoleManageMembers, canRoleRegisterResponse } from '@/lib/auth/permissions';
import { mensajeDe, pedir } from '@/lib/cliente/api';
import { ES_DEMO } from '@/lib/cliente/modo';
import type { MiembroCaso, RolUsuario, UsuarioSesion } from '@/lib/types';

export interface CuentaEjemplo { correo: string; nombre: string; rol: RolUsuario; clave: string }
interface DatosCuenta { correo: string; clave: string; nombre: string; organizacion: string }

interface AuthContextValue {
  usuario: UsuarioSesion | null;
  cargando: boolean;
  /** No se pudo ni preguntar quién es: el servidor no responde. */
  error: string | null;
  reintentar: () => void;
  ejemplos: CuentaEjemplo[];
  registroAbierto: boolean;
  entrar: (correo: string, clave: string) => Promise<void>;
  crearCuenta: (datos: DatosCuenta) => Promise<void>;
  salir: () => Promise<void>;
  /** La sesión venció o la cerraron en otra pestaña. */
  olvidarSesion: () => void;
  /** Lo que haya que terminar de guardar antes de cambiar de cuenta. */
  antesDeSalirRef: RefObject<(() => Promise<void>) | null>;
  /** Lo que la persona puede hacer depende del expediente abierto. */
  setCaseMembership: (miembro: MiembroCaso | null, cerrado?: boolean) => void;
  rol: RolUsuario | null;
  canEditAuditWork: boolean;
  canRegisterResponse: boolean;
  canReviewResponse: boolean;
  canManageMembers: boolean;
  /** Por qué no puede editar, o null si puede hacer algo. */
  soloLectura: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [ejemplos, setEjemplos] = useState<CuentaEjemplo[]>([]);
  const [registroAbierto, setRegistroAbierto] = useState(true);
  const [membresia, setMembresia] = useState<{ miembro: MiembroCaso; cerrado: boolean } | null>(null);

  const antesDeSalirRef = useRef<(() => Promise<void>) | null>(null);

  const entrar = useCallback(async (correo: string, clave: string) => {
    await antesDeSalirRef.current?.();
    const r = await pedir<{ usuario: UsuarioSesion }>('POST', '/sesion', { cuerpo: { correo, clave } });
    setMembresia(null);
    setUsuario(r.usuario);
  }, []);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await pedir<{ usuario: UsuarioSesion | null; ejemplos: CuentaEjemplo[]; registroAbierto: boolean }>('GET', '/sesion');
        if (!vigente) return;
        setEjemplos(r.ejemplos);
        setRegistroAbierto(r.registroAbierto);
        // La demostración abre directamente como quien lidera la auditoría.
        if (r.usuario) setUsuario(r.usuario);
        else if (ES_DEMO) await entrar(r.ejemplos[0].correo, r.ejemplos[0].clave);
        if (vigente) setError(null);
      } catch (e) {
        if (vigente) setError(mensajeDe(e));
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => { vigente = false; };
  }, [entrar, intento]);

  const crearCuenta = useCallback(async (datos: DatosCuenta) => {
    const r = await pedir<{ usuario: UsuarioSesion }>('POST', '/cuentas', { cuerpo: datos });
    setMembresia(null);
    setUsuario(r.usuario);
  }, []);

  const olvidarSesion = useCallback(() => { setUsuario(null); setMembresia(null); }, []);
  const salir = useCallback(async () => { await antesDeSalirRef.current?.(); await pedir('DELETE', '/sesion'); olvidarSesion(); }, [olvidarSesion]);
  const reintentar = useCallback(() => { setCargando(true); setIntento(n => n + 1); }, []);

  const setCaseMembership = useCallback((miembro: MiembroCaso | null, cerrado = false) => {
    setMembresia(antes => {
      if (!miembro) return null;
      return antes && antes.cerrado === cerrado && antes.miembro.uid === miembro.uid && antes.miembro.rol === miembro.rol ? antes : { miembro, cerrado };
    });
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const rol = membresia?.miembro.rol ?? null;
    const abierto = !membresia?.cerrado;
    return {
      usuario, cargando, error, reintentar, ejemplos, registroAbierto, entrar, crearCuenta, salir, olvidarSesion, antesDeSalirRef, setCaseMembership, rol,
      canEditAuditWork: abierto && canRoleEditAuditWork(rol),
      canRegisterResponse: abierto && canRoleRegisterResponse(rol),
      canReviewResponse: abierto && canRoleEditAuditWork(rol),
      canManageMembers: canRoleManageMembers(rol),
      soloLectura: !abierto ? 'El expediente está cerrado: se muestra en solo lectura.' : rol === 'lector' ? 'Tu rol es lector: el expediente se muestra en solo lectura.' : null,
    };
  }, [usuario, cargando, error, reintentar, ejemplos, registroAbierto, entrar, crearCuenta, salir, olvidarSesion, setCaseMembership, membresia]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
