import { describe, expect, it } from 'vitest';
import { canRoleEditAuditWork, canRoleManageMembers, canRoleRegisterResponse, ROLES } from '@/lib/auth/permissions';

describe('permisos por rol', () => {
  it('cada rol puede lo suyo', () => {
    const tabla = Object.fromEntries(ROLES.map(r => [r, [canRoleEditAuditWork(r), canRoleRegisterResponse(r), canRoleManageMembers(r)]]));
    expect(tabla).toEqual({
      auditor_lider: [true, true, true],
      auditor: [true, true, false],
      auditado: [false, true, false],
      lector: [false, false, false],
    });
  });

  it('sin rol no se puede nada', () => {
    expect([canRoleEditAuditWork(null), canRoleRegisterResponse(null), canRoleManageMembers(null)]).toEqual([false, false, false]);
  });
});
