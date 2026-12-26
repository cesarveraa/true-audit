import type { NivelRiesgo, Severidad } from './types';

export function calculateRiskScore(probabilidad: number, impacto: number): number {
  const p = Math.min(Math.max(Number(probabilidad) || 1, 1), 5);
  const i = Math.min(Math.max(Number(impacto) || 1, 1), 5);
  return p * i;
}

export function calculateRiskLevel(probabilidad: number, impacto: number): NivelRiesgo {
  const score = calculateRiskScore(probabilidad, impacto);
  if (score >= 15) return 'alto';
  if (score >= 7) return 'medio';
  return 'bajo';
}

export function riskLevelToSeveridad(level: NivelRiesgo): Severidad {
  if (level === 'alto') return 'critico';
  if (level === 'medio') return 'medio';
  return 'bajo';
}

export function calculateSeveridad(probabilidad: number, impacto: number): Severidad {
  return riskLevelToSeveridad(calculateRiskLevel(probabilidad, impacto));
}

/** Escala de la matriz de hallazgos: cinco niveles según probabilidad por impacto, con sus colores. */
export type NivelMatriz = 'Muy Bajo' | 'Bajo' | 'Medio' | 'Alto' | 'Extremo';
export const COLOR_NIVEL: Record<NivelMatriz, { fondo: string; texto: string }> = {
  'Muy Bajo': { fondo: '#FFFFFF', texto: '#000000' },
  Bajo: { fondo: '#92D050', texto: '#000000' },
  Medio: { fondo: '#FFC000', texto: '#000000' },
  Alto: { fondo: '#FF0000', texto: '#000000' },
  Extremo: { fondo: '#C00000', texto: '#FFFFFF' },
};
export function nivelMatriz(probabilidad: number, impacto: number): NivelMatriz {
  const riesgo = calculateRiskScore(probabilidad, impacto);
  return riesgo <= 2 ? 'Muy Bajo' : riesgo <= 4 ? 'Bajo' : riesgo <= 9 ? 'Medio' : riesgo < 20 ? 'Alto' : 'Extremo';
}
