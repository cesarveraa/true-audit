import { etiqueta } from '@/lib/etiquetas';
import { getCriterioById } from '@/lib/frameworks';
import { buildRelationReasoningLog, calculateFindingSupport, calculateFrameworkCoverage } from '@/lib/audit-analysis';
import { nivelMatriz } from '@/lib/risk';
import type { Caso, Hallazgo } from '@/lib/types';

export function findingCriteriaText(hallazgo: Hallazgo): string {
  const criteria = hallazgo.criterios
    .map(id => getCriterioById(id))
    .filter(Boolean)
    .map(criterio => `${criterio?.marco} ${criterio?.codigo}`)
    .join('; ');
  return criteria || hallazgo.criterio;
}

export function findingEvidenceText(caso: Caso, hallazgo: Hallazgo): string {
  return hallazgo.evidencias
    .map(id => {
      const evidencia = caso.evidencias.find(item => item.id === id);
      return evidencia ? `${id} - ${evidencia.titulo}` : id;
    })
    .join('; ');
}

export function findingResponseText(caso: Caso, hallazgo: Hallazgo): string {
  const responses = caso.respuestasAuditado
    .filter(respuesta => respuesta.hallazgoId === hallazgo.id)
    .map(respuesta => `${etiqueta(respuesta.postura)}: ${respuesta.argumento}`)
    .join('; ');
  return responses || hallazgo.respuestaBanco || 'Sin respuesta registrada.';
}

/** Lo que dice la matriz original. Se conserva en cada archivo que use el formato. */
export const NOTA_FORMATO = 'Documento de propiedad intelectual por Mgr. Ing. Lourdes Peredo Quiroga (se autoriza el uso solo para estudiantes de UCB)';

export const hallazgosVigentes = (caso: Caso) => caso.hallazgos.filter(h => !h.descartado && h.estado !== 'descartado');

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function finalConclusion(caso: Caso): string {
  const vigentes = hallazgosVigentes(caso);
  if (!vigentes.length) return `Con la revisión realizada, el equipo auditor no registró hallazgos vigentes en ${caso.banco}.`;
  const altos = vigentes.filter(h => ['Alto', 'Extremo'].includes(nivelMatriz(h.probabilidad, h.impacto)));
  const pendientes = vigentes.filter(h => h.estadoRespuesta === 'pendiente').length;
  const prioridad = altos.length ? ` Conviene atender primero: ${altos.map(h => `${h.titulo.replace(/\.$/, '')} (${h.numero})`).join('; ')}.` : '';
  return `Con base en la revisión documental, las pruebas y el contraste con los criterios aplicados, el equipo auditor concluye que ${caso.banco} presenta ${cuantos(vigentes.length, 'hallazgo vigente', 'hallazgos vigentes')}, ${altos.length} de riesgo alto o extremo y ${pendientes} sin respuesta formal.${prioridad}`;
}

export function findingSupportText(caso: Caso, hallazgo: Hallazgo): string {
  const support = calculateFindingSupport(caso, hallazgo);
  const missing = support.missingItems.map(item => item.label).join(', ');
  return `${support.score}% - ${support.statusLabel}${missing ? `. Pendiente: ${missing}.` : '. Sin faltantes materiales.'}`;
}

export function assuranceSummaryText(caso: Caso): string {
  const activeFindings = caso.hallazgos.filter(hallazgo => !hallazgo.descartado && hallazgo.estado !== 'descartado');
  const support = activeFindings.map(hallazgo => calculateFindingSupport(caso, hallazgo));
  const avgSupport = support.length > 0
    ? Math.round(support.reduce((sum, item) => sum + item.score, 0) / support.length)
    : 0;
  const defendible = support.filter(item => item.status === 'defendible').length;
  const coverage = calculateFrameworkCoverage(caso);

  return `Aseguramiento del expediente: sustentación media ${avgSupport}%, ${defendible} de ${support.length} hallazgos defendibles y ${coverage.summary.covered} de ${coverage.summary.total} criterios normativos cubiertos. Esta medición evalúa completitud, trazabilidad y cobertura documental; no reemplaza el juicio profesional del auditor.`;
}

export function relationReasoningText(caso: Caso, limit = 5): string {
  const entries = buildRelationReasoningLog(caso);
  if (entries.length === 0) {
    return 'Bitácora de razonamiento: no hay justificaciones de relaciones registradas en el tablero.';
  }

  const sample = entries
    .slice(0, limit)
    .map(entry => `${entry.connection.id} (${entry.relationLabel}) ${entry.sourceLabel} -> ${entry.targetLabel}: ${entry.detalle}`)
    .join(' | ');

  return `Bitácora de razonamiento del tablero: ${entries.length} decisiones registradas. ${sample}`;
}
