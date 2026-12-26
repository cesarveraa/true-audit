import type { Caso } from '@/lib/types';

const DIA = 1000 * 60 * 60 * 24;

/** Fecha (AAAA-MM-DD) del último evento de la línea de tiempo. */
export function ultimoMovimiento(caso: Caso): string {
  return [caso.fechaInicio, ...caso.timeline.map(evento => evento.fecha.slice(0, 10))].sort().at(-1)!;
}

/** Días entre el inicio del caso y su último movimiento registrado. */
export function diasDeAuditoria(caso: Caso): number {
  return Math.round((Date.parse(ultimoMovimiento(caso)) - Date.parse(caso.fechaInicio)) / DIA);
}
