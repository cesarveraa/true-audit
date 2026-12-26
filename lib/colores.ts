import type { TipoNodo, TipoRelacion } from './types';

/** Colores de cada pieza: los mismos tonos del tablero original, llevados a fondo claro. `tinta` se lee sobre `suave`. */
export const PIEZAS: Record<TipoNodo, { nombre: string; plural: string; tinta: string; suave: string }> = {
  documento: { nombre: 'Documento', plural: 'Documentos', tinta: '#285E8C', suave: '#DCE9F4' },
  evidencia: { nombre: 'Evidencia técnica', plural: 'Evidencias técnicas', tinta: '#0B6A85', suave: '#D6EEF5' },
  entrevista: { nombre: 'Entrevista', plural: 'Entrevistas', tinta: '#5D449A', suave: '#E7E0F4' },
  prueba: { nombre: 'Ficha de prueba', plural: 'Fichas de prueba', tinta: '#22705A', suave: '#D9EFE7' },
  hallazgo: { nombre: 'Hallazgo', plural: 'Hallazgos', tinta: '#B02A18', suave: '#F9DDD6' },
  criterio: { nombre: 'Criterio', plural: 'Criterios', tinta: '#7A5A10', suave: '#F6E8C3' },
  respuesta: { nombre: 'Respuesta', plural: 'Respuestas', tinta: '#2B6B45', suave: '#DCEEDF' },
  observacion: { nombre: 'Nota', plural: 'Notas', tinta: '#6B5A00', suave: '#FFF3B0' },
};

export const RELACIONES: Record<TipoRelacion, { color: string; trazo?: string; lectura: string }> = {
  respalda: { color: '#285E8C', lectura: 'La evidencia sostiene el hallazgo.' },
  origina: { color: '#22705A', trazo: '4 4', lectura: 'La prueba u observación es el punto de partida del hallazgo.' },
  incumple: { color: '#B02A18', lectura: 'La condición encontrada no cumple el criterio.' },
  'relacionado con': { color: '#7A5A10', trazo: '9 4', lectura: 'Las dos piezas se contrastan entre sí.' },
  responde: { color: '#2B6B45', trazo: '2 4', lectura: 'El auditado fija su posición sobre el hallazgo.' },
  contradice: { color: '#B02A18', trazo: '8 3 2 3', lectura: 'La pieza entra en tensión con lo documentado.' },
  mitiga: { color: '#4A7A2B', lectura: 'La acción reduce parte del riesgo.' },
  'requiere seguimiento': { color: '#8A6100', trazo: '5 5', lectura: 'Hay que verificarlo antes de cerrar.' },
};

/** La relación que normalmente une a dos piezas, para no tener que elegirla cada vez. */
export function relacionPorDefecto(desde: TipoNodo, hacia: TipoNodo): TipoRelacion {
  if (desde === 'respuesta' || hacia === 'respuesta') return 'responde';
  if (desde === 'criterio' || hacia === 'criterio') return 'incumple';
  if (desde === 'observacion') return 'origina';
  return hacia === 'hallazgo' ? 'respalda' : 'relacionado con';
}
