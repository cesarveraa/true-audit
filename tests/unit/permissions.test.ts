import { describe, expect, it } from 'vitest';
import { canRoleEditAuditWork, canRoleRegisterResponse } from '@/lib/auth/permissions';

describe('permisos por rol', () => {
  it('solo el equipo auditor edita el expediente', () => {
    expect(canRoleEditAuditWork('auditor')).toBe(true);
    expect(canRoleEditAuditWork('auditado')).toBe(false);
    expect(canRoleEditAuditWork('demo')).toBe(false);
  });

  it('el auditado responde y el modo de solo lectura no', () => {
    expect(canRoleRegisterResponse('auditado')).toBe(true);
    expect(canRoleRegisterResponse('demo')).toBe(false);
  });
});
