import type { Criterio, Marco } from './types';

export const criteriosCobit: Criterio[] = [
  {
    id: 'COBIT-PO1',
    marco: 'COBIT',
    dominio: 'Planificar y Organizar',
    codigo: 'PO1',
    nombre: 'Definir un plan estratégico de TI',
    descripcion:
      'Verifica que la estrategia de TI esté alineada al negocio, aprobada por la dirección y traducida en planes, responsables, presupuesto y seguimiento.',
  },
  {
    id: 'COBIT-PO2',
    marco: 'COBIT',
    dominio: 'Planificar y Organizar',
    codigo: 'PO2',
    nombre: 'Definir la arquitectura de información',
    descripcion:
      'Evalúa que la información crítica, sus propietarios, dependencias y reglas de protección estén identificadas para soportar confidencialidad, integridad y disponibilidad.',
  },
  {
    id: 'COBIT-PO3',
    marco: 'COBIT',
    dominio: 'Planificar y Organizar',
    codigo: 'PO3',
    nombre: 'Determinar la dirección tecnológica',
    descripcion:
      'Revisa que las decisiones tecnológicas, plataformas críticas y controles de continuidad respondan a una dirección formal y gestionada.',
  },
  {
    id: 'COBIT-PO4',
    marco: 'COBIT',
    dominio: 'Planificar y Organizar',
    codigo: 'PO4',
    nombre: 'Definir procesos, organización y relaciones de TI',
    descripcion:
      'Evalúa la estructura de gobierno de TI, roles, comités, responsabilidades y formalización de decisiones relevantes para el control interno.',
  },
  {
    id: 'COBIT-PO7',
    marco: 'COBIT',
    dominio: 'Planificar y Organizar',
    codigo: 'PO7',
    nombre: 'Administrar recursos humanos de TI',
    descripcion:
      'Revisa que el personal de TI cuente con competencias, responsabilidades y asignaciones vigentes para operar y recuperar servicios críticos.',
  },
  {
    id: 'COBIT-ME2',
    marco: 'COBIT',
    dominio: 'Monitorear y Evaluar',
    codigo: 'ME2',
    nombre: 'Monitorear y evaluar el control interno',
    descripcion:
      'Evalúa que existan revisiones, pruebas, seguimiento de hallazgos y monitoreo formal del sistema de control interno de TI.',
  },
];

export const criteriosCoso: Criterio[] = [
  {
    id: 'COSO-AMBIENTE-CONTROL',
    marco: 'COSO',
    dominio: 'Ambiente de control',
    codigo: 'Ambiente de control',
    nombre: 'Compromiso, estructura y responsabilidades de control',
    descripcion:
      'Evalúa tono de la dirección, estructura organizacional, responsabilidades y autoridad para ejecutar controles de TI.',
  },
  {
    id: 'COSO-EVALUACION-RIESGOS',
    marco: 'COSO',
    dominio: 'Evaluación de riesgos',
    codigo: 'Evaluación de riesgos',
    nombre: 'Identificación y valoración de riesgos de TI',
    descripcion:
      'Revisa que la entidad identifique y valore riesgos que afectan objetivos, continuidad, cumplimiento y confiabilidad de la información.',
  },
  {
    id: 'COSO-ACTIVIDADES-CONTROL',
    marco: 'COSO',
    dominio: 'Actividades de control',
    codigo: 'Actividades de control',
    nombre: 'Controles que mitigan riesgos identificados',
    descripcion:
      'Evalúa políticas, procedimientos, validaciones, aprobaciones, revisiones y controles técnicos aplicados a procesos de TI.',
  },
  {
    id: 'COSO-INFORMACION-COMUNICACION',
    marco: 'COSO',
    dominio: 'Información y comunicación',
    codigo: 'Información y comunicación',
    nombre: 'Comunicación interna y externa sobre controles',
    descripcion:
      'Verifica que información relevante de controles, incidentes, comités y respuestas sea comunicada y documentada oportunamente.',
  },
  {
    id: 'COSO-SUPERVISION',
    marco: 'COSO',
    dominio: 'Supervisión',
    codigo: 'Supervisión',
    nombre: 'Seguimiento y evaluaciones del control interno',
    descripcion:
      'Revisa evaluaciones continuas o independientes y seguimiento de deficiencias hasta su corrección o aceptación formal.',
  },
];

export const criteriosRgsi: Criterio[] = [
  {
    id: 'RGSI-S2',
    marco: 'RGSI',
    dominio: 'Sección 2',
    codigo: 'Sección 2',
    nombre: 'Planificación y organización de TI',
    descripcion:
      'Criterios normativos sobre planificación, gobierno, comités, roles, responsabilidades y organización de la función de tecnología.',
  },
  {
    id: 'RGSI-S6',
    marco: 'RGSI',
    dominio: 'Sección 6',
    codigo: 'Sección 6',
    nombre: 'Operaciones de TI',
    descripcion:
      'Criterios normativos sobre operación, continuidad, respaldos, recuperación, monitoreo y procesamiento confiable de servicios tecnológicos.',
  },
  {
    id: 'RGSI-S11',
    marco: 'RGSI',
    dominio: 'Sección 11',
    codigo: 'Sección 11',
    nombre: 'Servicios y contratos con terceros',
    descripcion:
      'Criterios normativos sobre contratación, niveles de servicio, continuidad, confidencialidad, seguimiento y derecho de auditoría sobre terceros.',
  },
  {
    id: 'RGSI-S12',
    marco: 'RGSI',
    dominio: 'Sección 12',
    codigo: 'Sección 12',
    nombre: 'Rol de auditoría interna',
    descripcion:
      'Criterios normativos sobre revisión independiente de sistemas de información, seguimiento de observaciones y reporte de deficiencias de control.',
  },
];

export const todosLosCriterios: Criterio[] = [
  ...criteriosCobit,
  ...criteriosCoso,
  ...criteriosRgsi,
];

export function getCriterioById(id: string): Criterio | undefined {
  return todosLosCriterios.find(c => c.id === id);
}

export function getCriteriosByMarco(marco: string): Criterio[] {
  return todosLosCriterios.filter(c => c.marco === marco);
}

// ─── Metadatos de marco (fuente única) ───────────────────────────────
// El alcance del expediente usa COBIT 4.1 (procesos PO/ME), COSO 2013
// (cinco componentes) y RGSI (secciones aplicables). Las pantallas NO deben
// declarar dominios a mano: se derivan del catálogo real con getDominiosByMarco.

export interface MarcoMeta {
  id: Marco;
  slug: string;
  sigla: Marco;
  version: string;
  descripcion: string;
  accent: string;
}

export const marcosMeta: MarcoMeta[] = [
  {
    id: 'COBIT',
    slug: 'cobit',
    sigla: 'COBIT',
    version: 'COBIT 4.1',
    descripcion:
      'Marco de control y gobierno de TI. Aporta el criterio de proceso (dominios Planificar y Organizar y Monitorear y Evaluar) para sustentar hallazgos de control interno informático.',
    accent: '#6FA8D8',
  },
  {
    id: 'COSO',
    slug: 'coso',
    sigla: 'COSO',
    version: 'COSO 2013',
    descripcion:
      'Modelo de control interno. Aporta el criterio por componentes: ambiente de control, evaluación de riesgos, actividades de control, información y comunicación, y supervisión.',
    accent: '#9E80D8',
  },
  {
    id: 'RGSI',
    slug: 'rgsi',
    sigla: 'RGSI',
    version: 'RGSI',
    descripcion:
      'Reglamento para la gestión de seguridad de la información en entidades financieras. Aporta el criterio normativo por secciones aplicables a los sistemas de información.',
    accent: '#D8A437',
  },
];

export function getMarcoMeta(slugOrId: string): MarcoMeta | undefined {
  const key = slugOrId.toLowerCase();
  return marcosMeta.find(m => m.slug === key || m.id.toLowerCase() === key);
}

export interface DominioResumen {
  dominio: string;
  criterios: Criterio[];
}

/** Dominios reales presentes en el catálogo de un marco, en orden de aparición. */
export function getDominiosByMarco(marco: Marco): DominioResumen[] {
  const out: DominioResumen[] = [];
  for (const criterio of getCriteriosByMarco(marco)) {
    const dominio = criterio.dominio?.trim() || 'Sin dominio';
    const existente = out.find(d => d.dominio === dominio);
    if (existente) existente.criterios.push(criterio);
    else out.push({ dominio, criterios: [criterio] });
  }
  return out;
}
