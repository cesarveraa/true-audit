// @vitest-environment node
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Caso, Hallazgo, MiembroCaso, Movimiento, RespuestaAuditado } from '@/lib/types';
import type { Almacen } from '@/nucleo/almacen';
import { AlmacenMemoria } from '@/nucleo/almacen-memoria';
import { atender, type Opciones } from '@/nucleo/api';
import { cargarEjemplos, CLAVE_EJEMPLO } from '@/nucleo/ejemplos';
import * as reglas from '@/nucleo/expediente';
import { AlmacenPostgres } from '@/servidor/base';

// Las mismas pruebas corren sobre los dos almacenes. PostgreSQL entra cuando se indica PRUEBA_PG.
const PG = process.env.PRUEBA_PG;
const almacenes: Array<[string, () => Promise<Almacen>]> = [['memoria', async () => new AlmacenMemoria()]];
if (PG) almacenes.push(['PostgreSQL', () => AlmacenPostgres.abrir(PG)]);

type Cuerpo = { error?: string; caso: Caso; revision: number; miembro: MiembroCaso; miembros: MiembroCaso[]; movimientos: Movimiento[]; casos: Array<{ id: string }>; archivo: { id: string; hash: string }; igual?: boolean };

describe.each(almacenes)('API sobre %s', (_, abrir) => {
  let almacen: Almacen;
  let opciones: Opciones;
  const marca = Math.random().toString(36).slice(2, 8);
  const CASO = '/casos/2026-014';

  async function pide(sesion: string | undefined, metodo: string, ruta: string, cuerpo?: unknown, datos?: Uint8Array) {
    const [camino, consulta] = ruta.split('?');
    const r = await atender(almacen, { metodo, ruta: camino, consulta: new URLSearchParams(consulta), cuerpo, datos, sesion }, opciones);
    return { ...r, cuerpo: r.cuerpo as Cuerpo };
  }
  const entra = async (correo: string, clave = CLAVE_EJEMPLO) => (await pide(undefined, 'POST', '/sesion', { correo, clave })).sesion!;
  const abre = async (sesion: string, ruta = CASO) => (await pide(sesion, 'GET', ruta)).cuerpo;
  /** Abre, cambia y guarda. */
  async function cambia(sesion: string, cambio: (c: Caso) => Caso, ruta = CASO) {
    const { caso, revision } = await abre(sesion, ruta);
    return pide(sesion, 'PUT', ruta, { caso: cambio(caso), revision });
  }
  const responde = (c: Caso, hallazgoId = 'H-001', extra: Partial<RespuestaAuditado> = {}) =>
    reglas.ponerRespuesta(c, { hallazgoId, fecha: '2026-06-01', postura: 'acepta-parcialmente', argumento: 'Hay un plan en marcha.', evidenciaPresentada: '', comentarioAuditor: '', decisionAuditor: 'pendiente', ...extra })[0];

  let lider: string, auditor: string, banco: string, lector: string;
  beforeAll(async () => {
    almacen = await abrir();
    opciones = { ejemplos: true };
    if (almacen instanceof AlmacenPostgres) await almacen.borrarCaso('2026-014'); // deja la base como nueva aunque se haya usado antes
    await cargarEjemplos(almacen, 1000);
    [lider, auditor, banco, lector] = await Promise.all(['lider', 'auditor', 'banco', 'lector'].map(q => entra(`${q}@example.com`)));
  });
  afterAll(async () => { if (almacen instanceof AlmacenPostgres) await almacen.cerrar(); });

  it('sin sesión no se ve nada, y la contraseña equivocada no entra', async () => {
    expect((await pide(undefined, 'GET', '/casos')).estado).toBe(401);
    expect((await pide('inventada', 'GET', CASO)).estado).toBe(401);
    expect((await pide(undefined, 'POST', '/sesion', { correo: 'lider@example.com', clave: 'otra' })).estado).toBe(401);
  });

  it('frena los intentos seguidos de adivinar una contraseña', async () => {
    const correo = `nadie-${marca}@example.com`;
    const estados = [];
    for (let i = 0; i < 9; i++) estados.push((await pide(undefined, 'POST', '/sesion', { correo, clave: 'x' })).estado);
    expect(estados).toEqual([...Array(8).fill(401), 429]);
  });

  it('una cuenta nueva abre su expediente y nadie más lo ve', async () => {
    const cuenta = { correo: `Ana-${marca}@Example.com`, clave: 'una clave larga', nombre: 'Ana' };
    const alta = await pide(undefined, 'POST', '/cuentas', cuenta);
    expect(alta.estado).toBe(201);
    expect(JSON.stringify(alta.cuerpo)).not.toContain('pbkdf2');
    expect((await pide(undefined, 'POST', '/cuentas', cuenta)).estado).toBe(409);
    const ana = alta.sesion!;
    expect((await abre(ana, '/casos')).casos).toEqual([]);

    const datos = { titulo: 'Accesos', banco: 'Banco Inventado', periodo: 'Q1', fechaInicio: '2026-01-05', objetivo: '', alcance: '', metodologia: '' };
    const [uno, dos] = await Promise.all([pide(ana, 'POST', '/casos', datos), pide(ana, 'POST', '/casos', datos)]);
    expect([uno.estado, dos.estado]).toEqual([201, 201]);
    expect(uno.cuerpo.caso.id).not.toBe(dos.cuerpo.caso.id);
    const ruta = `/casos/${uno.cuerpo.caso.id}`;
    expect((await abre(ana, ruta)).miembro.rol).toBe('auditor_lider');
    expect((await pide(lider, 'GET', ruta)).estado).toBe(404);
    expect((await pide(ana, 'GET', CASO)).estado).toBe(404);

    expect((await pide(ana, 'DELETE', ruta)).estado).toBe(200);
    expect((await pide(ana, 'GET', ruta)).estado).toBe(404);
    await pide(ana, 'DELETE', `/casos/${dos.cuerpo.caso.id}`);
  });

  it('cambiar la contraseña cierra las otras sesiones', async () => {
    const correo = `clave-${marca}@example.com`;
    const primera = (await pide(undefined, 'POST', '/cuentas', { correo, clave: 'clave de antes', nombre: 'Eva' })).sesion!;
    const otra = await entra(correo, 'clave de antes');
    expect((await pide(primera, 'POST', '/cuentas/clave', { actual: 'no es', nueva: 'clave de ahora' })).estado).toBe(422);
    const nueva = (await pide(primera, 'POST', '/cuentas/clave', { actual: 'clave de antes', nueva: 'clave de ahora' })).sesion!;
    expect((await pide(otra, 'GET', '/casos')).estado).toBe(401);
    expect((await pide(nueva, 'GET', '/casos')).estado).toBe(200);
    expect((await pide(undefined, 'POST', '/sesion', { correo, clave: 'clave de antes' })).estado).toBe(401);
  });

  it('con el registro cerrado nadie se crea una cuenta solo', async () => {
    opciones = { registroAbierto: false };
    expect((await pide(undefined, 'POST', '/cuentas', { correo: `x-${marca}@example.com`, clave: 'una clave larga', nombre: 'X' })).estado).toBe(403);
    opciones = { ejemplos: true };
  });

  it('si otra persona guardó antes, devuelve su versión en vez de pisarla', async () => {
    const base = await abre(auditor);
    expect((await cambia(lider, c => ({ ...c, objetivo: 'Objetivo del líder' }))).estado).toBe(200);
    const choque = await pide(auditor, 'PUT', CASO, { caso: { ...base.caso, alcance: 'Alcance del auditor' }, revision: base.revision });
    expect(choque.estado).toBe(409);
    expect(choque.cuerpo).toMatchObject({ revision: base.revision + 1, caso: { objetivo: 'Objetivo del líder' } });
  });

  it('dos guardados a la vez sobre la misma versión: entra uno solo', async () => {
    const { caso, revision } = await abre(lider);
    const r = await Promise.all([lider, auditor].map((s, i) => pide(s, 'PUT', CASO, { caso: { ...caso, alcance: `Alcance ${i} ${marca}` }, revision })));
    expect(r.map(x => x.estado).sort()).toEqual([200, 409]);
  });

  it('guardar sin cambios no sube la versión ni ensucia la bitácora', async () => {
    const { revision } = await abre(lider);
    expect((await cambia(lider, c => c)).cuerpo.revision).toBe(revision);
    expect(await abre(lider, `${CASO}?revision=${revision}`)).toMatchObject({ igual: true });
  });

  it('el auditado responde, pero no decide ni toca lo demás', async () => {
    const r = await cambia(banco, c => ({ ...responde(c, 'H-001', { decisionAuditor: 'descartar', comentarioAuditor: 'Todo bien' }), objetivo: 'Cambiado por el banco' }));
    expect(r.estado).toBe(200);
    expect(r.cuerpo.caso.objetivo).not.toBe('Cambiado por el banco');
    expect(r.cuerpo.caso.respuestasAuditado.at(-1)).toMatchObject({ hallazgoId: 'H-001', decisionAuditor: 'pendiente', comentarioAuditor: '' });

    const id = r.cuerpo.caso.respuestasAuditado.at(-1)!.id;
    expect((await cambia(banco, c => ({ ...c, respuestasAuditado: c.respuestasAuditado.map(x => x.id === id ? { ...x, decisionAuditor: 'descartar' } : x) }))).estado).toBe(403);
    expect((await cambia(banco, c => reglas.cambiarEstadoHallazgo(c, 'H-002', 'cerrado'))).estado).toBe(403);
  });

  it('el lector solo mira', async () => {
    expect((await cambia(lector, c => ({ ...c, objetivo: 'x' }))).estado).toBe(403);
    expect((await pide(lector, 'POST', `${CASO}/archivos?nombre=a.txt`, undefined, new Uint8Array([1]))).estado).toBe(403);
    for (const ruta of ['miembros', 'movimientos']) expect((await pide(lector, 'GET', `${CASO}/${ruta}`)).estado).toBe(403);
  });

  it('los registros no se borran y el riesgo lo calcula el servidor', async () => {
    const borrar = await cambia(auditor, c => ({ ...c, hallazgos: c.hallazgos.slice(1) }));
    expect(borrar).toMatchObject({ estado: 422, cuerpo: { error: expect.stringContaining('Los hallazgos no se borran') } });
    const inflar = await cambia(auditor, c => ({ ...c, hallazgos: c.hallazgos.map((h, i): Hallazgo => i ? h : { ...h, probabilidad: 1, impacto: 1, severidad: 'critico' }) }));
    expect(inflar.cuerpo.caso.hallazgos[0].severidad).toBe('bajo');
    expect((await pide(auditor, 'PUT', CASO, { caso: { hola: 1 }, revision: 1 })).estado).toBe(422);
  });

  it('un archivo se guarda con su huella y vuelve igual', async () => {
    const datos = new Uint8Array(70_000).map((_, i) => i * 7);
    const sube = await pide(auditor, 'POST', `${CASO}/archivos?${new URLSearchParams({ nombre: '../acta ñandú.pdf', tipo: 'application/pdf' })}`, undefined, datos);
    expect(sube.estado).toBe(201);
    const { id, hash } = sube.cuerpo.archivo;
    expect(hash).toBe(createHash('sha256').update(datos).digest('hex'));

    // La página dice otra huella: queda la verdadera.
    const guarda = await cambia(auditor, c => reglas.ponerEvidencia(c, {
      titulo: 'Acta', tipo: 'acta', descripcion: '', fecha: '2026-06-01', fuente: 'Secretaría', archivoAdjunto: { nombre: 'x', tipoMime: 'x', tamanoBytes: 1, hash: 'mentira', ultimaModificacion: '2026-06-01', almacenamiento: 'guardado', referencia: id },
    })[0]);
    expect(guarda.cuerpo.error).toBeUndefined();
    expect(guarda.cuerpo.caso.evidencias.at(-1)!.archivoAdjunto).toMatchObject({ hash, tamanoBytes: 70_000, nombre: '..acta ñandú.pdf' });

    const baja = await pide(lector, 'GET', `${CASO}/archivos/${id}`);
    expect(Buffer.compare(Buffer.from(baja.descarga!.datos), Buffer.from(datos))).toBe(0);
    expect((await pide(undefined, 'GET', `${CASO}/archivos/${id}`)).estado).toBe(401);
    expect((await pide(auditor, 'GET', `${CASO}/archivos/otro`)).estado).toBe(404);
    const falso = await cambia(auditor, c => ({ ...c, evidencias: c.evidencias.map(e => e.archivoAdjunto?.referencia === id ? { ...e, archivoAdjunto: { ...e.archivoAdjunto, referencia: 'no-existe' } } : e) }));
    expect(falso.estado).toBe(422);
  });

  it('el líder maneja accesos y quien pierde el suyo deja de ver', async () => {
    const ruta = `${CASO}/miembros`, correo = `socio-${marca}@example.com`;
    expect((await pide(auditor, 'GET', ruta)).estado).toBe(403);
    expect((await pide(lider, 'POST', ruta, { correo, rol: 'auditor' })).estado).toBe(404);
    const alta = await pide(lider, 'POST', ruta, { crear: true, correo, nombre: 'Socio', clave: 'temporal 2026', rol: 'auditor' });
    expect(alta.estado).toBe(201);
    const { uid } = alta.cuerpo.miembros.at(-1)!;
    expect((await pide(lider, 'POST', ruta, { correo, rol: 'lector' })).estado).toBe(409);

    const socio = await entra(correo, 'temporal 2026');
    expect((await cambia(socio, c => ({ ...c, alcance: `Alcance de socio ${marca}` }))).estado).toBe(200);
    await pide(lider, 'PATCH', `${ruta}/${uid}`, { rol: 'lector' });
    expect((await cambia(socio, c => ({ ...c, alcance: 'otro' }))).estado).toBe(403);
    await pide(lider, 'PATCH', `${ruta}/${uid}`, { activo: false });
    expect((await pide(socio, 'GET', CASO)).estado).toBe(404);

    expect((await pide(lider, 'PATCH', `${ruta}/ejemplo-lider`, { rol: 'lector' })).estado).toBe(422);
    expect((await pide(auditor, 'DELETE', CASO)).estado).toBe(403);
  });

  it('la bitácora cuenta quién hizo qué, de lo nuevo a lo viejo', async () => {
    await cambia(auditor, c => reglas.cambiarEstadoHallazgo(c, 'H-002', 'en-revision'));
    const { movimientos } = await abre(lider, `${CASO}/movimientos`);
    expect(movimientos[0]).toMatchObject({ actorNombre: 'Felipe Morales', actorRol: 'auditor', accion: 'caso.editar' });
    expect(movimientos[0].revisionDespues).toBe(movimientos[0].revisionAntes + 1);
    expect(movimientos.at(-1)).toMatchObject({ accion: 'caso.crear' });
  });

  it('cerrado queda en solo lectura hasta que el líder lo reabre', async () => {
    const poner = (estado: Caso['estado']) => (c: Caso): Caso => ({ ...c, estado, fechaCierre: estado === 'cerrado' ? '2026-07-01' : undefined });
    expect((await cambia(auditor, poner('cerrado'))).estado).toBe(403);
    expect((await cambia(lider, poner('cerrado'))).estado).toBe(200);
    expect((await cambia(lider, c => ({ ...c, objetivo: 'tarde' }))).estado).toBe(409);
    expect((await cambia(banco, c => responde(c, 'H-002'))).estado).toBe(409);
    expect((await pide(auditor, 'POST', `${CASO}/archivos?nombre=a.txt`, undefined, new Uint8Array([1]))).estado).toBe(409);
    expect((await cambia(auditor, poner('en-curso'))).estado).toBe(403);
    expect((await cambia(lider, poner('en-curso'))).estado).toBe(200);
  });

  it('un carácter nulo en un texto no rompe el guardado', async () => {
    const r = await cambia(auditor, c => ({ ...c, objetivo: `a\u0000b ${marca}` }));
    expect(r.estado).toBe(200);
    expect(r.cuerpo.caso.objetivo).toBe(`ab ${marca}`);
  });
});
