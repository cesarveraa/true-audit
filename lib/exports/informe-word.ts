/** Informe final y ficha de equipo en Word, con la estructura que se entrega en la materia. */
import {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, Packer, PageBreak, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun,
  VerticalAlign, WidthType,
} from 'docx';
import { getCriterioById } from '@/lib/frameworks';
import { calculateRiskScore, nivelMatriz } from '@/lib/risk';
import type { Caso, Hallazgo } from '@/lib/types';
import { finalConclusion, findingCriteriaText, findingEvidenceText, hallazgosVigentes, NOTA_FORMATO } from './report-data';

const ANCHO = 9026; // ancho útil de una hoja A4 con márgenes de 2,54 cm, en vigésimos de punto
const CELESTE = '00A6D6';
const AZUL_SUAVE = 'D9E8F5';

const fecha = (iso?: string) => iso ? iso.slice(0, 10).split('-').reverse().join('/') : 'Por definir';
const romana = ['I', 'II', 'III', 'IV', 'V', 'VI'];

function parrafo(texto: string, opciones: { negrita?: boolean; centro?: boolean; tam?: number; antes?: number; despues?: number } = {}) {
  return new Paragraph({
    alignment: opciones.centro ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
    spacing: { before: opciones.antes ?? 0, after: opciones.despues ?? 120, line: 300 },
    children: texto.split('\n').map((linea, i) => new TextRun({ text: linea, bold: opciones.negrita, size: opciones.tam, break: i ? 1 : 0 })),
  });
}
const titulo = (texto: string, nivel: 1 | 2 = 1, enHojaNueva = false) => new Paragraph({
  pageBreakBefore: enHojaNueva,
  heading: nivel === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, keepNext: true,
  spacing: { before: nivel === 1 ? 280 : 360, after: 120 }, children: [new TextRun({ text: texto, bold: true })],
});
const conNombre = (nombre: string, texto: string) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: 300 }, children: [new TextRun({ text: `${nombre}: `, bold: true }), new TextRun(texto)],
});

function celda(texto: string, ancho: number, o: { negrita?: boolean; centro?: boolean; fondo?: string; columnas?: number } = {}) {
  return new TableCell({
    width: { size: ancho, type: WidthType.DXA }, columnSpan: o.columnas, verticalAlign: VerticalAlign.CENTER,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: o.fondo ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fondo } : undefined,
    children: texto.split('\n').map(linea => new Paragraph({ alignment: o.centro ? AlignmentType.CENTER : AlignmentType.LEFT, children: [new TextRun({ text: linea, bold: o.negrita })] })),
  });
}
function tabla(filas: TableCell[][], anchos: number[]) {
  const linea = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
  return new Table({
    width: { size: ANCHO, type: WidthType.DXA }, columnWidths: anchos,
    borders: { top: linea, bottom: linea, left: linea, right: linea, insideHorizontal: linea, insideVertical: linea },
    rows: filas.map(children => new TableRow({ cantSplit: true, children })),
  });
}
const datos = (filas: Array<[string, string]>, fondo?: string) =>
  tabla(filas.map(([a, b]) => [celda(a, 3200, { negrita: true, fondo }), celda(b || ' ', ANCHO - 3200)]), [3200, ANCHO - 3200]);

const riesgo = (h: Hallazgo) => ({ valor: calculateRiskScore(h.probabilidad, h.impacto), nivel: nivelMatriz(h.probabilidad, h.impacto) });

function secciones(h: Hallazgo, caso: Caso, n: number) {
  const { valor, nivel } = riesgo(h);
  const campo = (nombre: string, texto: string) => [
    new Paragraph({ keepNext: true, spacing: { before: 60 }, children: [new TextRun({ text: nombre, bold: true })] }),
    ...(texto || 'Por completar.').split('\n').map(linea => parrafo(linea)),
  ];
  return [
    titulo(`Hallazgo No. ${n}: ${h.titulo}`, 2),
    ...campo('Condición', h.condicion),
    ...campo('Criterio', [findingCriteriaText(h), h.criterio].filter(Boolean).join('\n')),
    ...campo('Causa', h.causa),
    ...campo('Efecto', h.efecto),
    ...campo('Conclusión', h.conclusion),
    conNombre('Nivel de Riesgo', `Probabilidad ${h.probabilidad}; Impacto ${h.impacto}; Riesgo ${valor}; Nivel ${nivel}`),
    conNombre('Recomendación', h.recomendacion || 'Por completar.'),
    conNombre('Evidencia documental', findingEvidenceText(caso, h) || 'Sin evidencia vinculada.'),
  ];
}

function fichaHallazgo(h: Hallazgo, caso: Caso, n: number) {
  const { valor, nivel } = riesgo(h);
  const cobit = h.criterios.map(getCriterioById).filter(c => c?.marco === 'COBIT');
  const lista = (textos: Array<string | undefined>) => [...new Set(textos.filter(Boolean))].join('\n') || ' ';
  const [a, b, c] = [2300, 5226, 1500];
  const fila = (nombre: string, texto: string) => [celda(nombre, a, { negrita: true }), celda(texto || ' ', b + c, { columnas: 2 })];
  const bloque = (nombre: string, texto: string) => [
    [celda(nombre, ANCHO, { negrita: true, centro: true, columnas: 3 })], [celda(texto || ' ', ANCHO, { columnas: 3 })], [celda(' ', ANCHO, { columnas: 3 })],
  ];
  return [
    titulo(`Anexo ${n}: Ficha de Hallazgo H${n}`, 1, true),
    tabla([
      [celda(caso.banco, a + b, { negrita: true, columnas: 2 }), celda(`R/PT: P${n}`, c, { negrita: true })],
      [celda('Hallazgos de la Auditoría', a + b, { negrita: true, centro: true, columnas: 2 }), celda(`H${n}`, c, { centro: true })],
      fila('Dominio', lista(cobit.map(x => x?.dominio))),
      fila('Proceso', lista(cobit.map(x => x && `${x.codigo}: ${x.nombre}`))),
      fila('Objetivo de Control', lista(cobit.map(x => x?.descripcion))),
      fila('Riesgos Asociados', h.efecto),
      ...bloque('Descripción', h.condicion),
      ...bloque('Recomendación', h.recomendacion),
      ...bloque('Causa', h.causa),
      ...bloque('Nivel del Riesgo', `Probabilidad ${h.probabilidad}\nImpacto ${h.impacto}\nRiesgo ${valor}\nNivel ${nivel}`).slice(0, 2),
    ], [a, b, c]),
    parrafo('Pruebas:', { negrita: true, antes: 200 }),
    parrafo(findingEvidenceText(caso, h) || 'Sin evidencia vinculada.'),
  ];
}

function documento(caso: Caso, children: Array<Paragraph | Table>, fuente: string) {
  return new Document({
    creator: 'True Audit', title: `${caso.titulo} (${caso.numero})`,
    styles: {
      default: {
        document: { run: { font: fuente, size: 22 } },
        heading1: { run: { font: fuente, size: 24, color: '000000' } },
        heading2: { run: { font: fuente, size: 22, color: '000000' } },
      },
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], size: 18 })] }),
            new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: NOTA_FORMATO, italics: true, size: 14, color: '555555' })] }),
          ],
        }),
      },
      children,
    }],
  });
}

export function renderInformeWord(caso: Caso): Promise<Blob> {
  const hallazgos = hallazgosVigentes(caso);
  const lider = caso.auditores[0];
  const encabezados = ['ALCANCE', 'METODOLOGÍA DE EVALUACIÓN', 'ASPECTOS RELEVANTES', 'HALLAZGOS DE AUDITORÍA', 'CONCLUSIONES'].map((t, i) => `${romana[i]}. ${t}`);
  const sinRespuesta = hallazgos.filter(h => h.estadoRespuesta === 'pendiente').length;
  const evidencias = caso.evidencias.filter(e => !e.descartada).length;
  return Packer.toBlob(documento(caso, [
    parrafo('Auditoría de Sistemas', { negrita: true, centro: true, tam: 28, antes: 1200, despues: 2400 }),
    parrafo('INFORME FINAL', { negrita: true, centro: true, tam: 40, despues: 600 }),
    parrafo(caso.titulo, { centro: true, tam: 26, despues: 600 }),
    parrafo('Integrantes:', { negrita: true, centro: true }),
    ...caso.auditores.map(a => parrafo(a.nombre, { centro: true, despues: 40 })),
    parrafo(`Fecha de entrega: ${fecha(caso.fechaCierre ?? new Date().toISOString())}`, { negrita: true, centro: true, antes: 300 }),
    new Paragraph({ children: [new PageBreak()] }),
    parrafo(`Organización auditada: ${caso.banco}`, { negrita: true }),
    datos([
      ['Líder de Auditoría', lider?.nombre ?? ''],
      ['Auditor de Sistemas', caso.auditores.slice(1).map(a => a.nombre).join(', ')],
      ['Objetivo:', caso.objetivo], ['Tipo de Informe:', 'Final'],
      ['Fecha de apertura:', fecha(caso.fechaInicio)], ['Fecha de presentación:', fecha(caso.fechaCierre)],
    ], AZUL_SUAVE),
    titulo(encabezados[0]), parrafo(caso.alcance || 'Por completar.'),
    titulo(encabezados[1]), parrafo(caso.metodologia || 'Por completar.'),
    titulo(encabezados[2]),
    parrafo(`Se consolidaron ${hallazgos.length} hallazgos a partir de ${evidencias} evidencias. ${sinRespuesta ? `${sinRespuesta} están pendientes de respuesta del auditado.` : 'Todos tienen respuesta del auditado.'}`),
    titulo(encabezados[3]),
    ...(hallazgos.length ? hallazgos.flatMap((h, i) => secciones(h, caso, i + 1)) : [parrafo('No se registraron hallazgos.')]),
    titulo(encabezados[4]), parrafo(finalConclusion(caso)),
    ...hallazgos.flatMap((h, i) => fichaHallazgo(h, caso, i + 1)),
  ], 'Cambria'));
}

export function renderFichaEquipoWord(caso: Caso): Promise<Blob> {
  const criterios = [...new Set(hallazgosVigentes(caso).flatMap(h => h.criterios))].map(getCriterioById).filter(c => c !== undefined);
  const alcance = [caso.alcance, ...(['COBIT', 'COSO', 'RGSI'] as const).flatMap(marco => {
    const propios = criterios.filter(c => c.marco === marco);
    return propios.length ? [`Alcance ${marco}:`, ...propios.map(c => `- ${c.codigo}: ${c.nombre}`)] : [];
  })].filter(Boolean).join('\n');
  const anchos = [2600, 4426, 2000];
  return Packer.toBlob(documento(caso, [
    parrafo('FICHA EQUIPO DE\nAUDITORÍA DE SISTEMAS', { negrita: true, centro: true, tam: 26, despues: 300 }),
    datos([
      ['EQUIPO AUDITOR DE SISTEMAS', caso.auditores.map(a => a.nombre).join(', ')], ['Objetivos de control (Alcance):', alcance], ['Tipo de Informe:', 'Informe Final'],
      ['Nombre Banco auditado', caso.banco], ['Fecha de apertura:', fecha(caso.fechaInicio)], ['Fecha de cierre:', fecha(caso.fechaCierre)],
    ]),
    parrafo('I.   EQUIPO DE AUDITORÍA DE SISTEMAS', { negrita: true, antes: 360 }),
    tabla([
      ['Nombre completo', 'Actividades realizadas', 'Firma'].map((t, i) => celda(t, anchos[i], { negrita: true, centro: true, fondo: CELESTE })),
      ...caso.auditores.map((a, i) => [celda(`${i + 1}. ${a.nombre}`, anchos[0], { negrita: true }), celda(a.rol, anchos[1]), celda('\n\n', anchos[2])]),
    ], anchos),
  ], 'Arial'));
}
