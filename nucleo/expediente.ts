/** Cambios sobre un expediente. Son funciones puras: las usan la pantalla y el servidor. */
import type {
  Caso, ConexionTablero, Evidencia, Hallazgo, NodoTablero, RespuestaAuditado, TipoRelacion,
} from '@/lib/types';
import { getCriterioById } from '@/lib/frameworks';
import { calculateRiskLevel, calculateSeveridad } from '@/lib/risk';

export type EvidenceInput = Omit<Evidencia, 'id'> & { id?: string };
export type FindingInput = Omit<Hallazgo, 'id' | 'severidad' | 'nivelRiesgo'> & { id?: string };
export type ResponseInput = Omit<RespuestaAuditado, 'id'> & { id?: string };
export type BoardNodeInput = Omit<NodoTablero, 'id'> & { id?: string };
export type BoardConnectionInput = Omit<ConexionTablero, 'id'> & { id?: string };

export function nextNumericId(prefix: string, items: Array<{ id: string }>) {
  const max = items.reduce((current, { id }) => {
    const match = id.match(new RegExp(`^${prefix}-(\\d+)$`));
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

function evidenceNodeType(evidencia: Evidencia): NodoTablero['tipo'] {
  if (evidencia.tipo === 'entrevista') return 'entrevista';
  if (['ficha-prueba', 'prueba', 'checklist'].includes(evidencia.tipo)) return 'prueba';
  if (['registro-sistema', 'captura', 'fotografia', 'evidencia-tecnica'].includes(evidencia.tipo)) return 'evidencia';
  return 'documento';
}

function nodeShapeForType(tipo: NodoTablero['tipo']): NodoTablero['shape'] {
  if (tipo === 'documento') return 'documento';
  if (tipo === 'hallazgo') return 'rombo';
  if (tipo === 'criterio') return 'badge';
  if (tipo === 'respuesta' || tipo === 'observacion') return 'nota';
  if (tipo === 'prueba') return 'cilindro';
  return 'rectangulo';
}

/** Reemplaza el que tiene el mismo id o lo agrega al final. */
function poner<T extends { id: string }>(lista: T[], item: T): T[] {
  return lista.some(x => x.id === item.id) ? lista.map(x => x.id === item.id ? item : x) : [...lista, item];
}

function conEvento(caso: Caso, evento: Omit<Caso['timeline'][number], 'id'>): Caso {
  return { ...caso, timeline: [...caso.timeline, { id: nextNumericId('EVT', caso.timeline), ...evento }] };
}

/** Agrega o quita un id de la lista de vínculos. */
function vincular(ids: string[] | undefined, id: string, vinculado: boolean) {
  const set = new Set(ids ?? []);
  if (vinculado) set.add(id);
  else set.delete(id);
  return [...set];
}

/** Debajo de lo que ya hay en esa columna, para que un nodo nuevo no tape a otro. */
function alturaLibre(caso: Caso, x: number) {
  const ocupadas = caso.nodosTablero.filter(n => Math.abs(n.x - x) < 200).map(n => n.y);
  return ocupadas.length ? Math.max(...ocupadas) + 160 : 100;
}

/** El diagrama muestra el título y el riesgo vigentes del registro. */
function conTitulo(caso: Caso, refId: string, titulo: string, severidad?: NodoTablero['severidad']): Caso {
  return { ...caso, nodosTablero: caso.nodosTablero.map(n => n.refId === refId ? { ...n, titulo: titulo.slice(0, 120), ...(severidad && { severidad }) } : n) };
}

export function ponerEvidencia(caso: Caso, input: EvidenceInput, alTablero = false): [Caso, Evidencia] {
  const id = input.id ?? nextNumericId('EVD', caso.evidencias);
  const evidencia: Evidencia = {
    ...input, id,
    estadoRevision: input.estadoRevision ?? 'pendiente',
    criterios: input.criterios ?? [],
    hallazgos: input.hallazgos ?? [],
    descartada: input.estadoRevision === 'descartada',
  };
  let next: Caso = {
    ...caso,
    evidencias: poner(caso.evidencias, evidencia),
    hallazgos: caso.hallazgos.map(h => ({
      ...h, evidencias: vincular(h.evidencias, id, !evidencia.descartada && evidencia.hallazgos!.includes(h.id)),
    })),
  };
  if (alTablero && !next.nodosTablero.some(n => n.refId === id)) {
    next.nodosTablero = [...next.nodosTablero, {
      id: `N-${id}`, tipo: evidenceNodeType(evidencia), titulo: evidencia.titulo, subtitulo: id, refId: id,
      x: 80, y: alturaLibre(next, 80),
    }];
  }
  if (!caso.evidencias.some(e => e.id === id)) {
    next = conEvento(next, {
      tipo: 'registro-evidencia', fecha: evidencia.fecha, titulo: `Registro de evidencia ${id}`,
      descripcion: evidencia.titulo, evidenciasVinculadas: [id], hallazgosVinculados: evidencia.hallazgos,
    });
  }
  return [alinearLineas(caso, conTitulo(next, id, evidencia.titulo)), evidencia];
}

export function cambiarEstadoEvidencia(caso: Caso, id: string, estadoRevision: NonNullable<Evidencia['estadoRevision']>): Caso {
  const descartada = estadoRevision === 'descartada';
  return {
    ...caso,
    evidencias: caso.evidencias.map(e => e.id === id ? { ...e, estadoRevision, descartada } : e),
    hallazgos: descartada
      ? caso.hallazgos.map(h => ({ ...h, evidencias: h.evidencias.filter(e => e !== id) }))
      : caso.hallazgos,
  };
}

export function ponerHallazgo(caso: Caso, input: FindingInput, alTablero = false): [Caso, Hallazgo] {
  const id = input.id ?? nextNumericId('H', caso.hallazgos);
  // Dos personas pueden haber abierto el formulario a la vez y tener el mismo número.
  const numeroUsado = caso.hallazgos.some(h => h.id !== id && h.numero === input.numero);
  const hallazgo: Hallazgo = {
    ...input, id,
    numero: numeroUsado || !input.numero ? id : input.numero,
    nivelRiesgo: calculateRiskLevel(input.probabilidad, input.impacto),
    severidad: calculateSeveridad(input.probabilidad, input.impacto),
    evidencias: input.evidencias ?? [],
    criterios: input.criterios ?? [],
    respuestasAuditado: input.respuestasAuditado ?? [],
  };
  let next: Caso = {
    ...caso,
    hallazgos: poner(caso.hallazgos, hallazgo),
    evidencias: caso.evidencias.map(e => ({ ...e, hallazgos: vincular(e.hallazgos, id, hallazgo.evidencias.includes(e.id)) })),
  };
  if (alTablero && !next.nodosTablero.some(n => n.refId === id)) {
    next.nodosTablero = [...next.nodosTablero, {
      id: `N-${id}`, tipo: 'hallazgo', titulo: hallazgo.titulo,
      subtitulo: `Riesgo ${hallazgo.nivelRiesgo}`, refId: id, x: 620, y: alturaLibre(next, 620), severidad: hallazgo.severidad,
    }];
  }
  if (!caso.hallazgos.some(h => h.id === id)) {
    next = conEvento(next, {
      tipo: 'hallazgo-emitido', fecha: hallazgo.fechaEmision, titulo: `Nuevo hallazgo ${hallazgo.numero}`,
      descripcion: hallazgo.titulo, evidenciasVinculadas: hallazgo.evidencias, hallazgosVinculados: [id],
    });
  }
  return [alinearLineas(caso, conTitulo(next, id, hallazgo.titulo, hallazgo.severidad)), hallazgo];
}

export function cambiarEstadoHallazgo(caso: Caso, id: string, estado: Hallazgo['estado']): Caso {
  return {
    ...caso,
    hallazgos: caso.hallazgos.map(h => h.id === id ? { ...h, estado, descartado: estado === 'descartado' } : h),
  };
}

const RESPUESTA_POR_POSTURA: Record<RespuestaAuditado['postura'], Hallazgo['estadoRespuesta']> = {
  acepta: 'aceptada', 'acepta-parcialmente': 'parcial', 'no-acepta': 'rechazada',
};

export function ponerRespuesta(caso: Caso, input: ResponseInput): [Caso, RespuestaAuditado] {
  const id = input.id ?? nextNumericId('RSP', caso.respuestasAuditado);
  const respuesta: RespuestaAuditado = { ...input, id };
  const descarta = respuesta.decisionAuditor === 'descartar';
  let next: Caso = {
    ...caso,
    respuestasAuditado: poner(caso.respuestasAuditado, respuesta),
    hallazgos: caso.hallazgos.map(h => h.id !== respuesta.hallazgoId ? h : {
      ...h,
      respuestaBanco: respuesta.argumento,
      estadoRespuesta: RESPUESTA_POR_POSTURA[respuesta.postura],
      estado: descarta ? 'descartado' : 'respondido',
      descartado: descarta,
      respuestasAuditado: vincular(h.respuestasAuditado, id, true),
    }),
  };
  if (!caso.respuestasAuditado.some(r => r.id === id)) {
    next = conEvento(next, {
      tipo: 'respuesta-banco', fecha: respuesta.fecha, titulo: `Respuesta del auditado ${id}`,
      descripcion: respuesta.argumento, hallazgosVinculados: [respuesta.hallazgoId], respuestasVinculadas: [id],
    });
  }
  return [next, respuesta];
}

/** Solo cambia posiciones: si otra persona agregó o quitó nodos mientras tanto, eso se respeta. */
export function moverNodos(caso: Caso, nodos: NodoTablero[]): Caso {
  const lugar = new Map(nodos.map(n => [n.id, n]));
  return {
    ...caso,
    nodosTablero: caso.nodosTablero.map(n => {
      const nuevo = lugar.get(n.id);
      return nuevo ? { ...n, x: nuevo.x, y: nuevo.y } : n;
    }),
  };
}

export function ponerNodo(caso: Caso, input: BoardNodeInput): [Caso, NodoTablero] {
  const id = input.id ?? nextNumericId('NOD', caso.nodosTablero);
  const nodo: NodoTablero = { ...input, id, refId: input.refId || id, shape: input.shape ?? nodeShapeForType(input.tipo) };
  return [{ ...caso, nodosTablero: poner(caso.nodosTablero, nodo) }, nodo];
}

export function quitarNodo(caso: Caso, id: string): Caso {
  if (caso.nodosTablero.find(n => n.id === id)?.locked) return caso;
  return {
    ...caso,
    nodosTablero: caso.nodosTablero.filter(n => n.id !== id),
    conexionesTablero: caso.conexionesTablero.filter(c => c.desde !== id && c.hacia !== id),
  };
}

export function ponerConexion(
  caso: Caso, desde: string, hacia: string, etiqueta: TipoRelacion, rol: string, opciones: Partial<BoardConnectionInput> = {},
): [Caso, ConexionTablero] {
  const id = opciones.id ?? nextNumericId('C', caso.conexionesTablero);
  const ahora = new Date().toISOString();
  const motivo = opciones.justificacion?.trim();
  const conexion: ConexionTablero = {
    estilo: 'curva', flecha: true, estado: motivo ? 'validada' : 'borrador', createdAt: ahora, updatedAt: ahora, createdBy: rol,
    reasoningLog: [{
      id: `${id}-LOG-001`, fecha: ahora, accion: motivo ? 'justificada' : 'creada',
      detalle: motivo || `Relación ${etiqueta} creada en el tablero.`, usuarioRol: rol,
    }],
    ...opciones, id, desde, hacia, etiqueta,
  };
  return [vincularPar({ ...caso, conexionesTablero: poner(caso.conexionesTablero, conexion) }, desde, hacia, true), conexion];
}

/** Quitar una línea también quita el vínculo, salvo que otra línea todavía una a los dos. */
export function quitarConexion(caso: Caso, id: string): Caso {
  const conexion = caso.conexionesTablero.find(c => c.id === id);
  if (!conexion) return caso;
  const next = { ...caso, conexionesTablero: caso.conexionesTablero.filter(c => c.id !== id) };
  const sigueUnido = next.conexionesTablero.some(c => une(c, conexion.desde, conexion.hacia));
  return sigueUnido ? next : vincularPar(next, conexion.desde, conexion.hacia, false);
}

const une = (c: ConexionTablero, a: string, b: string) => (c.desde === a && c.hacia === b) || (c.desde === b && c.hacia === a);

/** Lo que significa una línea en el expediente: qué evidencia o criterio sustenta a qué hallazgo. */
function vincularPar(caso: Caso, desde: string, hacia: string, vinculado: boolean): Caso {
  const nodos = [desde, hacia].map(id => caso.nodosTablero.find(n => n.id === id));
  const nodoHallazgo = nodos.find(n => n?.tipo === 'hallazgo');
  const otro = nodos.find(n => n && n.tipo !== 'hallazgo');
  const hallazgo = caso.hallazgos.find(h => h.id === nodoHallazgo?.refId);
  if (!hallazgo || !otro) return caso;
  if (otro.tipo === 'criterio') {
    if (!getCriterioById(otro.refId)) return caso;
    return { ...caso, hallazgos: caso.hallazgos.map(h => h.id === hallazgo.id ? { ...h, criterios: vincular(h.criterios, otro.refId, vinculado) } : h) };
  }
  if (!caso.evidencias.some(e => e.id === otro.refId)) return caso;
  return {
    ...caso,
    hallazgos: caso.hallazgos.map(h => h.id === hallazgo.id ? { ...h, evidencias: vincular(h.evidencias, otro.refId, vinculado) } : h),
    evidencias: caso.evidencias.map(e => e.id === otro.refId ? { ...e, hallazgos: vincular(e.hallazgos, hallazgo.id, vinculado) } : e),
  };
}

/** Los vínculos hechos en una ficha aparecen como líneas en el diagrama, y los que se quitan desaparecen. */
function alinearLineas(antes: Caso, despues: Caso): Caso {
  const pares = (caso: Caso) => new Set(caso.hallazgos.flatMap(h => [...h.evidencias, ...h.criterios].map(ref => `${ref}|${h.id}`)));
  const [previos, actuales] = [pares(antes), pares(despues)];
  const nodoDe = new Map(despues.nodosTablero.map(n => [n.refId, n]));
  let conexiones = despues.conexionesTablero;
  const cadaPar = (par: string, hacer: (otro: NodoTablero, hallazgo: NodoTablero) => void) => {
    const [otro, hallazgo] = par.split('|').map(ref => nodoDe.get(ref));
    if (otro && hallazgo) hacer(otro, hallazgo);
  };
  for (const par of previos) if (!actuales.has(par)) cadaPar(par, (o, h) => { conexiones = conexiones.filter(c => !une(c, o.id, h.id)); });
  for (const par of actuales) {
    if (previos.has(par)) continue;
    cadaPar(par, (o, h) => {
      if (conexiones.some(c => une(c, o.id, h.id))) return;
      const criterio = o.tipo === 'criterio';
      const ahora = new Date().toISOString();
      conexiones = [...conexiones, {
        id: nextNumericId('C', conexiones), desde: criterio ? h.id : o.id, hacia: criterio ? o.id : h.id, etiqueta: criterio ? 'incumple' : 'respalda',
        estilo: 'curva', flecha: true, estado: 'borrador', createdAt: ahora, updatedAt: ahora,
      }];
    });
  }
  return conexiones === despues.conexionesTablero ? despues : { ...despues, conexionesTablero: conexiones };
}

const TIPO_EVIDENCIA: Partial<Record<NodoTablero['tipo'], Evidencia['tipo']>> = {
  documento: 'documento', evidencia: 'evidencia-tecnica', entrevista: 'entrevista', prueba: 'ficha-prueba',
};

/**
 * Poner una pieza en el diagrama crea el registro en el expediente, no solo un dibujo.
 * Los criterios ya existen en su marco: se indica cuál con `refId`. Las notas son solo notas.
 */
export function crearPieza(caso: Caso, input: { tipo: NodoTablero['tipo']; titulo: string; x: number; y: number; refId?: string }): [Caso, NodoTablero] {
  const { x, y, refId } = input;
  const titulo = input.titulo.trim() || 'Sin título';
  const hoy = new Date().toISOString().slice(0, 10);
  if (refId) {
    const existente = caso.nodosTablero.find(n => n.refId === refId);
    if (existente) return [caso, existente];
    return ponerRegistro(caso, { ...input, titulo, refId });
  }
  const tipoEvidencia = TIPO_EVIDENCIA[input.tipo];
  if (tipoEvidencia) {
    const [next, e] = ponerEvidencia(caso, { tipo: tipoEvidencia, titulo, descripcion: '', fecha: hoy, fuente: '', enTablero: true });
    return ponerNodo(next, { tipo: input.tipo, titulo, subtitulo: e.id, refId: e.id, x, y });
  }
  if (input.tipo === 'hallazgo') {
    const [next, h] = ponerHallazgo(caso, {
      numero: '', titulo, condicion: '', criterio: '', causa: '', efecto: '', conclusion: '', probabilidad: 3, impacto: 3, recomendacion: '',
      respuestaBanco: null, estadoRespuesta: 'pendiente', criterios: [], evidencias: [], estado: 'abierto', fechaEmision: hoy,
    });
    return ponerNodo(next, { tipo: 'hallazgo', titulo, subtitulo: h.numero, refId: h.id, x, y, severidad: h.severidad });
  }
  return ponerNodo(caso, { tipo: input.tipo, titulo, refId: '', x, y });
}

/** Lleva al diagrama algo que ya está en el expediente, con las líneas de los vínculos que ya tenía. */
function ponerRegistro(caso: Caso, { tipo, titulo, refId, x, y }: { tipo: NodoTablero['tipo']; titulo: string; refId: string; x: number; y: number }): [Caso, NodoTablero] {
  const evidencia = caso.evidencias.find(e => e.id === refId);
  const hallazgo = caso.hallazgos.find(h => h.id === refId);
  const criterio = getCriterioById(refId);
  const [next, nodo] = ponerNodo(caso, {
    refId, x, y,
    ...(evidencia ? { tipo: evidenceNodeType(evidencia), titulo: evidencia.titulo, subtitulo: refId }
      : hallazgo ? { tipo: 'hallazgo', titulo: hallazgo.titulo, subtitulo: hallazgo.numero, severidad: hallazgo.severidad }
        : criterio ? { tipo: 'criterio', titulo: `${criterio.marco} ${criterio.codigo}`, subtitulo: criterio.nombre }
          : { tipo, titulo }),
  });
  const sinSusVinculos: Caso = {
    ...next,
    hallazgos: next.hallazgos.filter(h => h.id !== refId).map(h => ({ ...h, evidencias: h.evidencias.filter(e => e !== refId), criterios: h.criterios.filter(c => c !== refId) })),
  };
  return [alinearLineas(sinSusVinculos, next), nodo];
}

/** Acomoda el diagrama en columnas: soportes, hallazgos, criterios y respuestas. Cada pieza queda a la altura de lo que toca. */
export function ordenarDiagrama(caso: Caso): Caso {
  const columna = (n: NodoTablero) => n.tipo === 'hallazgo' ? 1 : n.tipo === 'criterio' ? 2 : n.tipo === 'respuesta' ? 3 : 0;
  const vecinos = new Map<string, string[]>();
  for (const c of caso.conexionesTablero) {
    vecinos.set(c.desde, [...(vecinos.get(c.desde) ?? []), c.hacia]);
    vecinos.set(c.hacia, [...(vecinos.get(c.hacia) ?? []), c.desde]);
  }
  const lugar = new Map<string, { x: number; y: number }>();
  const hallazgos = caso.nodosTablero.filter(n => columna(n) === 1).sort((a, b) => a.refId.localeCompare(b.refId));
  const alto = Math.max(1, hallazgos.length) * 150;
  hallazgos.forEach((n, i) => lugar.set(n.id, { x: 640, y: 60 + i * 150 }));
  for (const [col, x, ancho] of [[0, 40, 2], [2, 960, 1], [3, 1240, 1]] as const) {
    const altura = (n: NodoTablero) => {
      const ys = (vecinos.get(n.id) ?? []).flatMap(id => lugar.get(id)?.y ?? []);
      return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : Infinity;
    };
    const grupo = caso.nodosTablero.filter(n => columna(n) === col).map(n => ({ n, y: altura(n) })).sort((a, b) => a.y - b.y || a.n.refId.localeCompare(b.n.refId));
    const filas = Math.ceil(grupo.length / ancho);
    const paso = Math.max(110, Math.min(170, alto / Math.max(1, filas)));
    const inicio = 60 + Math.max(0, (alto - filas * paso) / 2);
    grupo.forEach(({ n }, i) => lugar.set(n.id, { x: x + (i % ancho) * 260, y: Math.round(inicio + Math.floor(i / ancho) * paso) }));
  }
  return { ...caso, nodosTablero: caso.nodosTablero.map(n => ({ ...n, ...lugar.get(n.id) })) };
}
