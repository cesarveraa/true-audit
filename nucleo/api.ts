/**
 * La API completa, sin saber dónde corre. En el servidor la llama `app/api`, con PostgreSQL;
 * en la demostración la llama la propia página, con los datos en el navegador.
 */
import { z } from 'zod';
import { canRoleEditAuditWork, canRoleRegisterResponse, ROLES } from '@/lib/auth/permissions';
import { diasDeAuditoria } from '@/lib/fechas';
import type { Caso, MiembroCaso, Movimiento, ResumenCaso, RolUsuario, UsuarioSesion } from '@/lib/types';
import type { Almacen } from './almacen';
import { borraRegistros, describirCambio, estable } from './cambios';
import { cifrarClave, claveCorrecta, clavePerdida, huella, secretoNuevo } from './claves';
import { CLAVE_EJEMPLO, CUENTAS_EJEMPLO } from './ejemplos';
import { datosCasoNuevo, esquemaCaso, idsRepetidos, recalcular } from './esquema';
import { ponerRespuesta } from './expediente';

export interface Pedido {
  metodo: string;
  /** Sin /api, por ejemplo /casos/2026-014. */
  ruta: string;
  consulta?: URLSearchParams;
  cuerpo?: unknown;
  /** El contenido de un archivo que se sube. */
  datos?: Uint8Array;
  /** La clave de sesión tal como la tiene quien pide. */
  sesion?: string;
}

export interface Respuesta {
  estado: number;
  cuerpo?: unknown;
  descarga?: { nombre: string; tipo: string; datos: Uint8Array };
  /** Una sesión nueva, o null para cerrarla. */
  sesion?: string | null;
}

export interface Opciones {
  ejemplos?: boolean;
  registroAbierto?: boolean;
  /** Año del número de expediente. La demostración lo deja fijo, porque sus páginas ya están armadas. */
  anio?: string;
  maxCasos?: number;
}

export const DIAS_SESION = 7;
export const MAX_ARCHIVO = 20 * 1024 * 1024;

class Falla extends Error {
  constructor(readonly estado: number, mensaje: string, readonly extra: object = {}) { super(mensaje); }
}

const correo = z.string().trim().toLowerCase().pipe(z.email('Ese correo no parece válido.').max(200));
const clave = z.string().min(10, 'La contraseña necesita al menos 10 caracteres.').max(200);
const nombre = z.string().trim().min(1, 'Escribe el nombre.').max(120);
const organizacion = z.string().trim().max(120).default('');
const rol = z.enum(ROLES as [RolUsuario, ...RolUsuario[]]);

function leer<T extends z.ZodType>(esquema: T, dato: unknown): z.output<T> {
  // PostgreSQL no acepta el carácter nulo dentro de un texto.
  const r = esquema.safeParse(JSON.parse(JSON.stringify(dato ?? {}), (_, v) => typeof v === 'string' ? v.replaceAll('\0', '') : v));
  if (r.success) return r.data;
  const { message, path } = r.error.issues[0];
  // Los mensajes propios ya se entienden solos; a los de la librería les falta decir dónde.
  throw new Falla(422, /^(Invalid|Too|Unrecognized|Expected)/.test(message) ? `Hay un dato que no vale en «${path.join('.') || 'el pedido'}».` : message);
}

/** Intentos fallidos por correo. Vive en memoria: alcanza para un servidor. */
const fallidos = new Map<string, { veces: number; hasta: number }>();
const MAX_FALLIDOS = 8;
const ESPERA = 10 * 60_000;

function anotarFallido(quien: string) {
  const ahora = Date.now();
  if (fallidos.size > 5000) for (const [k, f] of fallidos) if (f.hasta < ahora) fallidos.delete(k);
  const f = fallidos.get(quien);
  fallidos.set(quien, { veces: f && f.hasta > ahora ? f.veces + 1 : 1, hasta: ahora + ESPERA });
}

function resumir(caso: Caso, rolCaso: RolUsuario): ResumenCaso {
  const vigentes = caso.hallazgos.filter(h => !h.descartado);
  return {
    id: caso.id, numero: caso.numero, titulo: caso.titulo, banco: caso.banco, periodo: caso.periodo, estado: caso.estado, rol: rolCaso,
    auditores: caso.auditores.map(a => a.nombre),
    evidencias: caso.evidencias.filter(e => !e.descartada).length, hallazgos: vigentes.length,
    criticos: vigentes.filter(h => h.severidad === 'critico').length,
    respondidos: vigentes.filter(h => h.estadoRespuesta !== 'pendiente').length,
    dias: diasDeAuditoria(caso),
  };
}

export async function atender(almacen: Almacen, pedido: Pedido, opciones: Opciones = {}): Promise<Respuesta> {
  try {
    return await resolver(almacen, pedido, opciones);
  } catch (error) {
    if (error instanceof Falla) return { estado: error.estado, cuerpo: { error: error.message, ...error.extra } };
    throw error;
  }
}

async function resolver(almacen: Almacen, pedido: Pedido, opciones: Opciones): Promise<Respuesta> {
  const partes = pedido.ruta.split('/').filter(Boolean);
  const { metodo, cuerpo } = pedido;
  const es = (m: string, ...ruta: string[]) => m === metodo && ruta.length === partes.length && ruta.every((r, i) => r === '*' || r === partes[i]);
  const registroAbierto = opciones.registroAbierto !== false;
  const hashSesion = pedido.sesion ? await huella(pedido.sesion) : '';
  const usuario = hashSesion ? await almacen.sesion(hashSesion) : null;

  const abrirSesion = async (uid: string) => {
    const secreto = secretoNuevo();
    await almacen.transaccion(async a => a.crearSesion(await huella(secreto), uid, new Date(Date.now() + DIAS_SESION * 86_400_000)));
    return secreto;
  };

  // ---------- Cuentas ----------
  if (es('GET', 'sesion')) {
    return {
      estado: 200, cuerpo: {
        usuario, registroAbierto,
        ejemplos: opciones.ejemplos ? CUENTAS_EJEMPLO.map(c => ({ correo: c.correo, nombre: c.nombre, rol: c.rol, clave: CLAVE_EJEMPLO })) : [],
      },
    };
  }
  if (es('POST', 'sesion')) {
    const d = leer(z.object({ correo: z.string().trim().toLowerCase().max(200), clave: z.string().max(200) }), cuerpo);
    const f = fallidos.get(d.correo);
    if (f && f.veces >= MAX_FALLIDOS && f.hasta > Date.now()) throw new Falla(429, 'Demasiados intentos. Prueba de nuevo en diez minutos.');
    const cuenta = await almacen.cuentaPorCorreo(d.correo);
    if (!await claveCorrecta(d.clave, cuenta?.clave ?? clavePerdida) || !cuenta) {
      anotarFallido(d.correo);
      throw new Falla(401, 'El correo o la contraseña no coinciden.');
    }
    fallidos.delete(d.correo);
    const secreto = await abrirSesion(cuenta.id);
    return { estado: 200, sesion: secreto, cuerpo: { usuario: publica(cuenta) } };
  }
  if (es('DELETE', 'sesion')) {
    if (hashSesion) await almacen.transaccion(a => a.borrarSesion(hashSesion));
    return { estado: 200, cuerpo: {}, sesion: null };
  }
  if (es('POST', 'cuentas')) {
    if (!registroAbierto) throw new Falla(403, 'El registro está cerrado. Pide una cuenta a quien lidera la auditoría.');
    const d = leer(z.object({ correo, clave, nombre, organizacion }), cuerpo);
    const nueva = { id: crypto.randomUUID(), correo: d.correo, nombre: d.nombre, organizacion: d.organizacion, clave: await cifrarClave(d.clave) };
    if (!await almacen.transaccion(a => a.crearCuenta(nueva))) throw new Falla(409, 'Ese correo ya tiene una cuenta.');
    return { estado: 201, sesion: await abrirSesion(nueva.id), cuerpo: { usuario: publica(nueva) } };
  }

  if (!usuario) throw new Falla(401, 'Inicia sesión para continuar.');

  if (es('POST', 'cuentas', 'clave')) {
    const d = leer(z.object({ actual: z.string().max(200), nueva: clave }), cuerpo);
    const cuenta = (await almacen.cuenta(usuario.id))!;
    if (!await claveCorrecta(d.actual, cuenta.clave)) throw new Falla(422, 'La contraseña actual no es esa.');
    const cifrada = await cifrarClave(d.nueva);
    // Cierra las demás sesiones: si alguien más tenía la contraseña, se queda afuera.
    await almacen.transaccion(async a => { await a.cambiarClave(usuario.id, cifrada); await a.borrarSesionesDe(usuario.id); });
    return { estado: 200, cuerpo: {}, sesion: await abrirSesion(usuario.id) };
  }

  // ---------- Expedientes ----------
  if (es('GET', 'casos')) {
    const casos = await almacen.casosDe(usuario.id);
    return { estado: 200, cuerpo: { casos: casos.map(c => resumir(c.caso, c.rol)) } };
  }
  if (es('POST', 'casos')) {
    const d = leer(datosCasoNuevo, cuerpo);
    const anio = opciones.anio ?? String(new Date().getFullYear());
    const caso = await almacen.transaccion(async a => {
      for (let intento = 0; intento < 20; intento++) {
        const numeros = await a.numeros();
        if (opciones.maxCasos && numeros.length >= opciones.maxCasos) {
          throw new Falla(409, 'La demostración llega hasta aquí. Restaura los datos de ejemplo para seguir probando.');
        }
        const ultimo = Math.max(0, ...numeros.filter(n => n.startsWith(`${anio}-`)).map(n => Number(n.slice(5))));
        const id = `${anio}-${String(ultimo + 1).padStart(3, '0')}`;
        const nuevo: Caso = {
          ...d, id, numero: id, estado: 'en-curso',
          auditores: [{ id: usuario.id, nombre: usuario.nombre, rol: 'Auditor líder', email: usuario.correo }],
          evidencias: [], hallazgos: [], respuestasAuditado: [], timeline: [], nodosTablero: [], conexionesTablero: [],
        };
        if (!await a.crearCaso(nuevo)) continue; // otra persona tomó ese número recién
        await a.guardarMiembro(id, { uid: usuario.id, rol: 'auditor_lider', activo: true, organizacion: usuario.organizacion });
        await a.anotar(id, movimiento(usuario, 'auditor_lider', 'caso.crear', 'expediente', `Abrió el expediente ${id}`, 0, 1));
        return nuevo;
      }
      throw new Falla(503, 'No se pudo asignar un número. Prueba otra vez.');
    });
    return { estado: 201, cuerpo: { caso } };
  }

  if (partes[0] !== 'casos' || partes.length < 2) throw new Falla(404, 'Eso no existe.');
  const casoId = partes[1];
  const acceso = async (a: Almacen) => {
    const m = await a.miembro(casoId, usuario.id);
    // A quien no participa se le responde igual que si el expediente no existiera.
    if (!m?.activo) throw new Falla(404, 'Ese expediente no existe o no tienes acceso.');
    return m;
  };
  const { rol: miRol, organizacion: miOrganizacion } = await acceso(almacen);
  const yo: MiembroCaso = { uid: usuario.id, correo: usuario.correo, nombre: usuario.nombre, organizacion: miOrganizacion, rol: miRol, activo: true };
  const soloLider = (r: RolUsuario) => { if (r !== 'auditor_lider') throw new Falla(403, 'Eso solo lo puede hacer quien lidera la auditoría.'); };

  if (es('GET', 'casos', '*')) {
    const guardado = (await almacen.caso(casoId))!;
    if (pedido.consulta?.get('revision') === String(guardado.revision)) return { estado: 200, cuerpo: { igual: true, miembro: yo } };
    return { estado: 200, cuerpo: { ...guardado, miembro: yo } };
  }
  if (es('PUT', 'casos', '*')) {
    const d = leer(z.object({ caso: esquemaCaso, revision: z.number().int() }), cuerpo);
    const guardado = await almacen.transaccion(async a => {
      const actual = await a.caso(casoId, true);
      const { rol: rolAhora } = await acceso(a);
      if (!actual) throw new Falla(404, 'Ese expediente ya no existe.');
      if (!canRoleRegisterResponse(rolAhora)) throw new Falla(403, 'Tu rol solo permite leer.');
      if (actual.revision !== d.revision) throw new Falla(409, 'Alguien guardó otra versión.', actual);
      const nuevo = canRoleEditAuditWork(rolAhora)
        ? await cambioDelEquipo(a, actual.caso, d.caso as Caso, rolAhora)
        : cambioDelAuditado(actual.caso, d.caso as Caso);
      const cambio = describirCambio(actual.caso, nuevo);
      if (!cambio) return actual;
      const revision = actual.revision + 1;
      await a.guardarCaso(nuevo, revision);
      await a.anotar(casoId, movimiento(usuario, rolAhora, 'caso.editar', cambio.entidad, cambio.resumen, actual.revision, revision));
      return { caso: nuevo, revision };
    });
    return { estado: 200, cuerpo: guardado };
  }
  if (es('DELETE', 'casos', '*')) {
    await almacen.transaccion(async a => { soloLider((await acceso(a)).rol); await a.borrarCaso(casoId); });
    return { estado: 200, cuerpo: {} };
  }

  // ---------- Archivos de evidencia ----------
  if (es('POST', 'casos', '*', 'archivos')) {
    const datos = pedido.datos;
    if (!datos?.length) throw new Falla(422, 'El archivo está vacío.');
    if (datos.length > MAX_ARCHIVO) throw new Falla(413, 'El archivo pesa más de 20 MB.');
    const nombreArchivo = (pedido.consulta?.get('nombre') ?? '').replace(/[\p{Cc}/\\]/gu, '').trim().slice(0, 200) || 'archivo';
    const tipo = pedido.consulta?.get('tipo') ?? '';
    const archivo = {
      id: crypto.randomUUID(), casoId, nombre: nombreArchivo, tipo: /^[\w.+-]+\/[\w.+-]+$/.test(tipo) ? tipo.slice(0, 120) : 'application/octet-stream',
      tamano: datos.length, hash: await huella(datos), subidoPor: usuario.nombre, fecha: new Date().toISOString(),
    };
    await almacen.transaccion(async a => {
      const actual = await a.caso(casoId, true);
      if (!canRoleEditAuditWork((await acceso(a)).rol)) throw new Falla(403, 'Solo el equipo auditor adjunta archivos.');
      if (actual!.caso.estado === 'cerrado') throw new Falla(409, 'El expediente está cerrado.');
      await a.guardarArchivo(archivo, datos);
    });
    return { estado: 201, cuerpo: { archivo } };
  }
  if (es('GET', 'casos', '*', 'archivos', '*')) {
    const archivo = await almacen.archivo(casoId, partes[3]);
    const datos = archivo && await almacen.datosArchivo(casoId, partes[3]);
    if (!archivo || !datos) throw new Falla(404, 'Ese archivo no existe.');
    if (await huella(datos) !== archivo.hash) throw new Falla(500, 'El archivo guardado no coincide con su huella: pudo dañarse o alterarse.');
    return { estado: 200, descarga: { nombre: archivo.nombre, tipo: archivo.tipo, datos } };
  }

  // ---------- Usuarios del expediente y movimientos ----------
  if (es('GET', 'casos', '*', 'miembros')) { soloLider(miRol); return { estado: 200, cuerpo: { miembros: await almacen.miembros(casoId) } }; }
  if (es('GET', 'casos', '*', 'movimientos')) { soloLider(miRol); return { estado: 200, cuerpo: { movimientos: await almacen.movimientos(casoId) } }; }
  if (es('POST', 'casos', '*', 'miembros')) {
    soloLider(miRol);
    const d = leer(z.object({ correo, rol, organizacion, crear: z.boolean().default(false), nombre: z.string().trim().max(120).default(''), clave: z.string().max(200).default('') }), cuerpo);
    const nueva = d.crear
      ? { id: crypto.randomUUID(), correo: d.correo, nombre: leer(nombre, d.nombre), organizacion: d.organizacion, clave: await cifrarClave(leer(clave, d.clave)) }
      : null;
    await almacen.transaccion(async a => {
      const actual = (await a.caso(casoId, true))!;
      soloLider((await acceso(a)).rol);
      if (nueva && !await a.crearCuenta(nueva)) throw new Falla(409, 'Ese correo ya tiene cuenta. Agrégalo como existente.');
      const cuenta = nueva ?? await a.cuentaPorCorreo(d.correo);
      if (!cuenta) throw new Falla(404, 'Nadie tiene una cuenta con ese correo. Puedes crearla aquí mismo.');
      if (await a.miembro(casoId, cuenta.id)) throw new Falla(409, 'Esa persona ya está en el expediente.');
      await a.guardarMiembro(casoId, { uid: cuenta.id, rol: d.rol, activo: true, organizacion: d.organizacion || cuenta.organizacion });
      await a.anotar(casoId, movimiento(usuario, 'auditor_lider', nueva ? 'usuario.crear' : 'miembro.agregar', cuenta.correo,
        `${nueva ? 'Creó la cuenta de' : 'Agregó a'} ${cuenta.nombre} como ${NOMBRE_ROL[d.rol]}`, actual.revision, actual.revision));
    });
    return { estado: 201, cuerpo: { miembros: await almacen.miembros(casoId) } };
  }
  if (es('PATCH', 'casos', '*', 'miembros', '*')) {
    soloLider(miRol);
    const d = leer(z.object({ rol: rol.optional(), activo: z.boolean().optional() }), cuerpo);
    // Así siempre queda al menos una persona que puede administrar el expediente.
    if (partes[3] === usuario.id) throw new Falla(422, 'No puedes cambiar tu propio acceso. Pídeselo a otro auditor líder.');
    await almacen.transaccion(async a => {
      const actual = (await a.caso(casoId, true))!;
      soloLider((await acceso(a)).rol);
      const m = await a.miembro(casoId, partes[3]);
      if (!m) throw new Falla(404, 'Esa persona no está en el expediente.');
      const cuenta = (await a.cuenta(m.uid))!;
      const frases = [
        d.rol && d.rol !== m.rol && `${cuenta.nombre} pasó de ${NOMBRE_ROL[m.rol]} a ${NOMBRE_ROL[d.rol]}`,
        d.activo !== undefined && d.activo !== m.activo && `${d.activo ? 'Devolvió' : 'Quitó'} el acceso a ${cuenta.nombre}`,
      ].filter(Boolean);
      if (!frases.length) return;
      await a.guardarMiembro(casoId, { ...m, rol: d.rol ?? m.rol, activo: d.activo ?? m.activo });
      await a.anotar(casoId, movimiento(usuario, 'auditor_lider', 'miembro.editar', cuenta.correo, frases.join('. '), actual.revision, actual.revision));
    });
    return { estado: 200, cuerpo: { miembros: await almacen.miembros(casoId) } };
  }

  throw new Falla(404, 'Eso no existe.');
}

const NOMBRE_ROL: Record<RolUsuario, string> = { auditor_lider: 'auditor líder', auditor: 'auditor', auditado: 'auditado', lector: 'lector' };

const publica = (c: UsuarioSesion): UsuarioSesion => ({ id: c.id, nombre: c.nombre, correo: c.correo, organizacion: c.organizacion });

function movimiento(quien: UsuarioSesion, actorRol: RolUsuario, accion: string, entidad: string, resumen: string, antes: number, despues: number): Movimiento {
  return {
    id: crypto.randomUUID(), actorUid: quien.id, actorNombre: quien.nombre, actorRol, accion, entidad, resumen,
    revisionAntes: antes, revisionDespues: despues, fecha: new Date().toISOString(),
  };
}

/** Auditores: pueden editar todo, pero no borrar registros ni tocar un expediente cerrado. */
async function cambioDelEquipo(a: Almacen, antes: Caso, recibido: Caso, rolCaso: RolUsuario): Promise<Caso> {
  const despues = recalcular({ ...recibido, id: antes.id, numero: antes.numero });
  if (antes.estado !== despues.estado && (antes.estado === 'cerrado' || despues.estado === 'cerrado') && rolCaso !== 'auditor_lider') {
    throw new Falla(403, 'Cerrar o reabrir un expediente le toca a quien lidera la auditoría.');
  }
  if (antes.estado === 'cerrado' && estable({ ...antes, estado: 0, fechaCierre: 0 }) !== estable({ ...despues, estado: 0, fechaCierre: 0 })) {
    throw new Falla(409, 'El expediente está cerrado. Hay que reabrirlo para cambiarlo.');
  }
  const borrados = borraRegistros(antes, despues);
  if (borrados) throw new Falla(422, `Las ${borrados} no se borran: se descartan, para que quede el rastro.`.replace('Las hallazgos', 'Los hallazgos').replace('Las eventos', 'Los eventos'));
  const repetidos = idsRepetidos(despues);
  if (repetidos) throw new Falla(422, `Hay códigos repetidos en ${repetidos}.`);

  // El tamaño y la huella de un archivo salen de lo guardado, no de lo que diga la página.
  const evidencias = [];
  for (const e of despues.evidencias) {
    const adjunto = e.archivoAdjunto;
    if (adjunto?.almacenamiento !== 'guardado') { evidencias.push(e); continue; }
    const archivo = await a.archivo(antes.id, adjunto.referencia ?? '');
    if (!archivo) throw new Falla(422, `El archivo de ${e.id} no está en el servidor. Vuelve a adjuntarlo.`);
    evidencias.push({
      ...e, nombreArchivo: archivo.nombre, hashDocumento: archivo.hash,
      archivoAdjunto: { ...adjunto, nombre: archivo.nombre, tipoMime: archivo.tipo, tamanoBytes: archivo.tamano, hash: archivo.hash },
    });
  }
  return { ...despues, evidencias };
}

/** Auditado: de todo lo que mande, solo cuentan sus respuestas nuevas. Lo demás se queda como estaba. */
function cambioDelAuditado(antes: Caso, recibido: Caso): Caso {
  if (antes.estado === 'cerrado') throw new Falla(409, 'El expediente está cerrado y ya no recibe respuestas.');
  const conocidas = new Set(antes.respuestasAuditado.map(r => r.id));
  const nuevas = recibido.respuestasAuditado.filter(r => !conocidas.has(r.id));
  if (!nuevas.length) throw new Falla(403, 'Tu rol solo permite responder hallazgos.');
  return nuevas.reduce((caso, r) => {
    const hallazgo = caso.hallazgos.find(h => h.id === r.hallazgoId);
    if (!hallazgo || hallazgo.descartado) throw new Falla(422, 'Ese hallazgo ya no está en revisión.');
    if (hallazgo.estado === 'cerrado') throw new Falla(409, 'Ese hallazgo ya está cerrado.');
    return ponerRespuesta(caso, {
      hallazgoId: r.hallazgoId, fecha: r.fecha, postura: r.postura, argumento: r.argumento, evidenciaPresentada: r.evidenciaPresentada,
      comentarioAuditor: '', decisionAuditor: 'pendiente',
    })[0];
  }, antes);
}
