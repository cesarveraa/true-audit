/** Cómo se leen en pantalla los valores que se guardan en el expediente. */
const ETIQUETAS: Record<string, string> = {
  'en-curso': 'En curso',
  'pendiente-respuesta': 'Pendiente de respuesta',
  'en-revision': 'En revisión',
  'acepta-parcialmente': 'Acepta en parte',
  'no-acepta': 'No acepta',
  'requiere-revision': 'Requiere revisión',
  'registro-sistema': 'Registro del sistema',
  'ficha-prueba': 'Ficha de prueba',
  'respuesta-auditado': 'Respuesta del auditado',
  'evidencia-tecnica': 'Evidencia técnica',
  critico: 'Crítico',
  critica: 'Crítica',
  debil: 'Débil',
  publica: 'Pública',
  politica: 'Política',
  fotografia: 'Fotografía',
};

export function etiqueta(valor: string | null | undefined): string {
  if (!valor) return '';
  return ETIQUETAS[valor] ?? valor.charAt(0).toUpperCase() + valor.slice(1);
}
