import type { RolUsuario } from '@/lib/types';

export const ROLES: RolUsuario[] = ['auditor_lider', 'auditor', 'auditado', 'lector'];

export function canRoleEditAuditWork(rol: RolUsuario | null | undefined) {
  return rol === 'auditor_lider' || rol === 'auditor';
}

export function canRoleRegisterResponse(rol: RolUsuario | null | undefined) {
  return canRoleEditAuditWork(rol) || rol === 'auditado';
}

export function canRoleManageMembers(rol: RolUsuario | null | undefined) {
  return rol === 'auditor_lider';
}

const ETIQUETAS_ROL: Record<RolUsuario, string> = {
  auditor_lider: 'Auditor líder',
  auditor: 'Auditor',
  auditado: 'Auditado',
  lector: 'Lector',
};

export function roleLabel(rol: string | null | undefined) {
  return ETIQUETAS_ROL[rol as RolUsuario] ?? 'Sin rol';
}
