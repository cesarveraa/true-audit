/** Compara dos versiones de un expediente y cuenta en palabras qué cambió. Alimenta la bitácora de movimientos. */
import { etiqueta } from '@/lib/etiquetas';
import type { Caso } from '@/lib/types';

/** Texto que no depende del orden de las claves: PostgreSQL las reordena al guardar JSON. */
export function estable(valor: unknown): string {
  return JSON.stringify(valor, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a < b ? -1 : 1))
    : v) ?? 'null';
}

function diferencias<T extends { id: string }>(antes: T[], despues: T[]) {
  const previos = new Map(antes.map(x => [x.id, x]));
  const siguen = new Set(despues.map(x => x.id));
  return {
    nuevos: despues.filter(x => !previos.has(x.id)),
    editados: despues.filter(x => previos.has(x.id) && estable(previos.get(x.id)) !== estable(x)).map(x => [previos.get(x.id)!, x] as const),
    quitados: antes.filter(x => !siguen.has(x.id)),
  };
}

const PERMANENTES = [
  ['evidencias', 'evidencias'], ['hallazgos', 'hallazgos'], ['respuestasAuditado', 'respuestas'], ['timeline', 'eventos'],
] as const;

/** En una auditoría esto se descarta o se corrige, pero no desaparece. */
export function borraRegistros(antes: Caso, despues: Caso): string | null {
  for (const [parte, nombre] of PERMANENTES) {
    if (diferencias<{ id: string }>(antes[parte], despues[parte]).quitados.length) return nombre;
  }
  return null;
}

export function describirCambio(antes: Caso, despues: Caso): { resumen: string; entidad: string } | null {
  const frases: string[] = [];
  const entidades = new Set<string>();
  const decir = (entidad: string, frase: string) => { entidades.add(entidad); frases.push(frase); };

  if (antes.estado !== despues.estado) {
    decir('expediente', despues.estado === 'cerrado' ? 'Cerró el expediente' : antes.estado === 'cerrado' ? 'Reabrió el expediente' : `El expediente pasó a ${etiqueta(despues.estado).toLowerCase()}`);
  }

  const respuestas = diferencias(antes.respuestasAuditado, despues.respuestasAuditado);
  respuestas.nuevos.forEach(r => decir(r.id, `Respuesta ${r.id} a ${r.hallazgoId}: ${etiqueta(r.postura).toLowerCase()}`));
  respuestas.editados.forEach(([a, r]) => decir(r.id, a.decisionAuditor !== r.decisionAuditor
    ? `Decisión sobre ${r.id}: ${etiqueta(r.decisionAuditor).toLowerCase()}` : `Editó la respuesta ${r.id}`));
  const respondidos = new Set([...respuestas.nuevos, ...respuestas.editados.map(([, r]) => r)].map(r => r.hallazgoId));

  const hallazgos = diferencias(antes.hallazgos, despues.hallazgos);
  hallazgos.nuevos.forEach(h => decir(h.id, `Nuevo hallazgo ${h.id}: ${h.titulo}`));
  const evidencias = diferencias(antes.evidencias, despues.evidencias);
  evidencias.nuevos.forEach(e => decir(e.id, `Nueva evidencia ${e.id}: ${e.titulo}`));

  // Al vincular una evidencia con un hallazgo cambian los dos. Se cuenta una sola vez.
  const tocoOtraParte = hallazgos.nuevos.length + evidencias.nuevos.length > 0;
  const soloVinculos = <T extends object>(a: T, b: T, campo: keyof T) => estable({ ...a, [campo]: 0 }) === estable({ ...b, [campo]: 0 });
  let editados = 0;
  hallazgos.editados.forEach(([a, h]) => {
    if (respondidos.has(h.id) || (tocoOtraParte && soloVinculos(a, h, 'evidencias'))) return;
    editados++;
    decir(h.id, a.estado !== h.estado ? `${h.id} pasó a ${etiqueta(h.estado).toLowerCase()}` : `Editó el hallazgo ${h.id}`);
  });
  evidencias.editados.forEach(([a, e]) => {
    if ((tocoOtraParte || editados) && soloVinculos(a, e, 'hallazgos')) return;
    decir(e.id, a.archivoAdjunto?.referencia !== e.archivoAdjunto?.referencia && e.archivoAdjunto
      ? `Adjuntó ${e.archivoAdjunto.nombre} a ${e.id}`
      : a.estadoRevision !== e.estadoRevision ? `${e.id} pasó a ${etiqueta(e.estadoRevision).toLowerCase()}` : `Editó la evidencia ${e.id}`);
  });

  const nodos = diferencias(antes.nodosTablero, despues.nodosTablero);
  const conexiones = diferencias(antes.conexionesTablero, despues.conexionesTablero);
  const tablero = [
    [nodos.nuevos.length, 'nodo agregado', 'nodos agregados'], [nodos.quitados.length, 'nodo quitado', 'nodos quitados'],
    [nodos.editados.length, 'nodo movido', 'nodos movidos'], [conexiones.nuevos.length, 'relación nueva', 'relaciones nuevas'],
    [conexiones.editados.length, 'relación editada', 'relaciones editadas'], [conexiones.quitados.length, 'relación quitada', 'relaciones quitadas'],
  ].filter(([n]) => n).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`);
  if (tablero.length) decir('tablero', `Tablero: ${tablero.join(', ')}`);

  const eventos = diferencias(antes.timeline, despues.timeline);
  if (!frases.length) eventos.nuevos.forEach(e => decir(e.id, `Nuevo evento: ${e.titulo}`));
  eventos.editados.forEach(([, e]) => decir(e.id, `Editó el evento ${e.id}`));

  if (!frases.length) {
    if (estable(antes) === estable(despues)) return null;
    decir('expediente', 'Editó los datos del expediente');
  }
  const extra = frases.length > 4 ? ` y ${frases.length - 4} cambios más` : '';
  return { resumen: frases.slice(0, 4).join('. ') + extra, entidad: [...entidades].slice(0, 4).join(', ') };
}
