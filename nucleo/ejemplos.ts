/** El expediente inventado y una cuenta por rol. Se usa en la demostración y con EJEMPLOS=1. */
import { caso2026014 } from '@/lib/mock-data';
import type { RolUsuario } from '@/lib/types';
import type { Almacen } from './almacen';
import { cifrarClave } from './claves';

export const CLAVE_EJEMPLO = 'auditoria2026';

export const CUENTAS_EJEMPLO: Array<{ id: string; correo: string; nombre: string; organizacion: string; rol: RolUsuario }> = [
  { id: 'ejemplo-lider', correo: 'lider@example.com', nombre: 'Valentina Cruz', organizacion: 'Equipo auditor', rol: 'auditor_lider' },
  { id: 'ejemplo-auditor', correo: 'auditor@example.com', nombre: 'Felipe Morales', organizacion: 'Equipo auditor', rol: 'auditor' },
  { id: 'ejemplo-banco', correo: 'banco@example.com', nombre: 'Marcela Ibáñez', organizacion: 'Banco Cordillera S.A.', rol: 'auditado' },
  { id: 'ejemplo-lector', correo: 'lector@example.com', nombre: 'Andrea Riquelme', organizacion: 'Comité de auditoría', rol: 'lector' },
];

export async function cargarEjemplos(almacen: Almacen, vueltas?: number) {
  const clave = await cifrarClave(CLAVE_EJEMPLO, vueltas);
  await almacen.transaccion(async a => {
    if (!await a.crearCaso(caso2026014)) return;
    for (const { rol, ...cuenta } of CUENTAS_EJEMPLO) {
      await a.crearCuenta({ ...cuenta, clave });
      await a.guardarMiembro(caso2026014.id, { uid: cuenta.id, rol, activo: true, organizacion: cuenta.organizacion });
    }
    const lider = CUENTAS_EJEMPLO[0];
    await a.anotar(caso2026014.id, {
      id: crypto.randomUUID(), actorUid: lider.id, actorNombre: lider.nombre, actorRol: lider.rol, accion: 'caso.crear', entidad: 'expediente',
      resumen: `Abrió el expediente ${caso2026014.numero} con datos de ejemplo`, revisionAntes: 0, revisionDespues: 1, fecha: new Date().toISOString(),
    });
  });
}
