/** Forma y límites de un expediente. Lo que llega de afuera se revisa aquí antes de guardarse. */
import { z } from 'zod';
import type { Caso } from '@/lib/types';
import { calculateRiskLevel, calculateSeveridad } from '@/lib/risk';

const id = z.string().regex(/^[\w-]{1,40}$/);
const linea = z.string().max(300);
const texto = z.string().max(8000);
const ids = z.array(id).max(300);
const fecha = z.string().regex(/^\d{4}-\d\d-\d\d(T\d\d:\d\d.*)?$/).max(40);
const lista = <T extends z.ZodType>(item: T) => z.array(item).max(1000);

const archivo = z.object({
  nombre: linea, tipoMime: linea, tamanoBytes: z.number().int().min(0), ultimaModificacion: z.string().max(40),
  almacenamiento: z.enum(['metadata-only', 'guardado']), hash: linea.optional(), referencia: linea.optional(),
});

const evidencia = z.object({
  id,
  tipo: z.enum(['documento', 'acta', 'politica', 'procedimiento', 'inventario', 'entrevista', 'checklist', 'captura', 'fotografia',
    'registro-sistema', 'ficha-prueba', 'respuesta-auditado', 'evidencia-tecnica', 'prueba', 'contrato']),
  titulo: linea.min(1), descripcion: texto, fecha, fuente: linea, formato: linea.optional(),
  paginas: z.number().int().min(0).max(100_000).optional(),
  estadoRevision: z.enum(['pendiente', 'revisado', 'observado', 'descartada']).optional(),
  criterios: ids.optional(), hallazgos: ids.optional(), nombreArchivo: linea.optional(), archivoAdjunto: archivo.optional(),
  confidencialidad: z.enum(['publica', 'interna', 'confidencial', 'restringida']).optional(),
  ubicacionReferencia: linea.optional(), hashDocumento: linea.optional(), descartada: z.boolean().optional(), enTablero: z.boolean().optional(),
});

const nota = z.number().int().min(1).max(5);
const hallazgo = z.object({
  id, numero: linea, titulo: linea.min(1), severidad: z.enum(['critico', 'medio', 'bajo']), nivelRiesgo: z.enum(['alto', 'medio', 'bajo']),
  condicion: texto, criterio: texto, causa: texto, efecto: texto, conclusion: texto, probabilidad: nota, impacto: nota,
  recomendacion: texto, respuestaBanco: texto.nullable(),
  estadoRespuesta: z.enum(['pendiente', 'recibida', 'aceptada', 'parcial', 'rechazada']),
  criterios: ids, evidencias: ids, respuestasAuditado: ids.optional(),
  procesoCobit: linea.optional(), componenteCoso: linea.optional(), seccionRgsi: linea.optional(),
  estado: z.enum(['abierto', 'en-revision', 'pendiente-respuesta', 'respondido', 'cerrado', 'descartado']),
  fechaEmision: fecha, descartado: z.boolean().optional(),
});

const respuesta = z.object({
  id, hallazgoId: id, fecha, postura: z.enum(['acepta', 'acepta-parcialmente', 'no-acepta']), argumento: texto.min(1),
  evidenciaPresentada: texto.optional(), comentarioAuditor: texto, decisionAuditor: z.enum(['mantener', 'ajustar', 'descartar', 'pendiente']),
});

const evento = z.object({
  id,
  tipo: z.enum(['solicitud-info', 'recepcion-evidencia', 'registro-evidencia', 'entrevista', 'prueba-aplicada', 'observacion-identificada',
    'hallazgo-emitido', 'respuesta-banco', 'revision-auditor', 'cierre']),
  fecha, titulo: linea, descripcion: texto,
  evidenciasVinculadas: ids.optional(), hallazgosVinculados: ids.optional(), respuestasVinculadas: ids.optional(),
});

const nodo = z.object({
  id, tipo: z.enum(['documento', 'evidencia', 'entrevista', 'prueba', 'hallazgo', 'criterio', 'respuesta', 'observacion']),
  titulo: linea, subtitulo: linea.optional(), refId: linea, x: z.number(), y: z.number(),
  severidad: z.enum(['critico', 'medio', 'bajo']).optional(),
  shape: z.enum(['documento', 'rectangulo', 'rombo', 'nota', 'cilindro', 'badge']).optional(), locked: z.boolean().optional(),
});

const conexion = z.object({
  id, desde: id, hacia: id, etiqueta: linea.optional(), estilo: z.enum(['curva', 'recta', 'ortogonal']).optional(), flecha: z.boolean().optional(),
  justificacion: texto.optional(), estado: z.enum(['borrador', 'validada', 'requiere-revision']).optional(),
  createdAt: linea.optional(), updatedAt: linea.optional(), createdBy: linea.optional(),
  reasoningLog: z.array(z.object({
    id: linea, fecha: linea, accion: z.enum(['creada', 'justificada', 'actualizada', 'validada', 'requiere-revision']),
    detalle: texto, usuarioRol: linea.optional(),
  })).max(500).optional(),
});

const estadoCaso = z.enum(['en-curso', 'cerrado', 'pendiente-respuesta']);
const obligatorio = (que: string) => z.string().trim().min(1, `Escribe ${que}.`);

export const datosCasoNuevo = z.object({
  titulo: obligatorio('el título').max(200), banco: obligatorio('la entidad auditada').max(200), periodo: obligatorio('el periodo').max(120),
  fechaInicio: z.string().regex(/^\d{4}-\d\d-\d\d$/, 'Elige la fecha de inicio.'),
  objetivo: texto.default(''), alcance: texto.default(''), metodologia: texto.default(''),
});

export const esquemaCaso = z.object({
  id, numero: linea, titulo: linea.min(1), banco: linea.min(1), periodo: linea, fechaInicio: fecha, fechaCierre: fecha.optional(), estado: estadoCaso,
  auditores: z.array(z.object({ id: linea, nombre: linea, rol: linea, email: linea })).max(100),
  objetivo: texto, alcance: texto, metodologia: texto,
  evidencias: lista(evidencia), hallazgos: lista(hallazgo), respuestasAuditado: lista(respuesta), timeline: lista(evento),
  nodosTablero: lista(nodo), conexionesTablero: lista(conexion),
});

/** El riesgo se calcula siempre desde probabilidad e impacto, diga lo que diga quien lo envió. */
export function recalcular(caso: Caso): Caso {
  const nodos = new Set(caso.nodosTablero.map(n => n.id));
  return {
    ...caso,
    hallazgos: caso.hallazgos.map(h => ({
      ...h, nivelRiesgo: calculateRiskLevel(h.probabilidad, h.impacto), severidad: calculateSeveridad(h.probabilidad, h.impacto),
    })),
    conexionesTablero: caso.conexionesTablero.filter(c => nodos.has(c.desde) && nodos.has(c.hacia)),
  };
}

/** Lista con ids repetidos, o null si está todo bien. */
export function idsRepetidos(caso: Caso): string | null {
  for (const parte of ['evidencias', 'hallazgos', 'respuestasAuditado', 'timeline', 'nodosTablero', 'conexionesTablero'] as const) {
    if (new Set(caso[parte].map(x => x.id)).size !== caso[parte].length) return parte;
  }
  return null;
}
