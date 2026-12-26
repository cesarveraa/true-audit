import type { RolUsuario } from '@/lib/types';

export function canRoleEditAuditWork(rol: RolUsuario) {
  return rol === 'auditor';
}

export function canRoleRegisterResponse(rol: RolUsuario) {
  return rol === 'auditor' || rol === 'auditado';
}
