'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { canRoleEditAuditWork, canRoleRegisterResponse } from '@/lib/auth/permissions';
import type { RolUsuario, UsuarioSesion } from '@/lib/types';

const SESSION_KEY = 'true-audit:session-role';

const demoUsers: Record<RolUsuario, UsuarioSesion> = {
  auditor: { nombre: 'Equipo auditor', rol: 'auditor' },
  auditado: { nombre: 'Banco auditado', rol: 'auditado' },
  demo: { nombre: 'Modo exposición', rol: 'demo' },
};

interface AuthContextValue {
  usuario: UsuarioSesion;
  rol: RolUsuario;
  setRol: (rol: RolUsuario) => void;
  canEditAuditWork: boolean;
  canRegisterResponse: boolean;
  canReviewResponse: boolean;
  isReadOnlyDemo: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Los roles son simulados: sirven para mostrar qué ve y qué puede hacer cada parte. */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [rol, setRolState] = useState<RolUsuario>('auditor');

  useEffect(() => {
    queueMicrotask(() => {
      const saved = window.localStorage.getItem(SESSION_KEY);
      if (saved && saved in demoUsers) setRolState(saved as RolUsuario);
    });
  }, []);

  const setRol = useCallback((nextRol: RolUsuario) => {
    setRolState(nextRol);
    window.localStorage.setItem(SESSION_KEY, nextRol);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    usuario: demoUsers[rol],
    rol,
    setRol,
    canEditAuditWork: canRoleEditAuditWork(rol),
    canRegisterResponse: canRoleRegisterResponse(rol),
    canReviewResponse: canRoleEditAuditWork(rol),
    isReadOnlyDemo: rol === 'demo',
  }), [rol, setRol]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
