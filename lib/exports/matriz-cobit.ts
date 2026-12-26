import ExcelJS from 'exceljs';
import { COLOR_NIVEL, type NivelMatriz } from '@/lib/risk';
import type { Caso } from '@/lib/types';
import { findingCriteriaText, findingEvidenceText, findingResponseText, hallazgosVigentes, NOTA_FORMATO } from './report-data';

// Medidas, tipografías y colores de la matriz de hallazgos que usa la materia. No es un estilo libre: es el formato.
const ANCHOS = [4, 52, 2, 2, 2, 11, 30, 34, 30, 4, 4, 8, 12, 34];
const COLUMNAS = ['No.', 'HALLAZGO', '', '', '', '', 'CRITERIO', 'CAUSA / EFECTO', 'CONCLUSIÓN', 'P', 'I', 'RIESGO', 'NIVEL RIESGO', 'RECOMENDACIÓN'];
const CELESTE = 'FF00A6D6';
const borde: Partial<ExcelJS.Borders> = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
const relleno = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb }, bgColor: { argb } });

export async function renderMatrizCobitXlsx(caso: Caso): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'True Audit';
  workbook.created = new Date();
  const hoja = workbook.addWorksheet('Grupo N', {
    pageSetup: { paperSize: 9 as ExcelJS.PaperSize, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ state: 'frozen', ySplit: 7 }],
  });
  hoja.columns = ANCHOS.map(width => ({ width }));

  for (const rango of ['C1:G1', 'C2:N2', 'C3:N3', 'G4:N4', 'G5:N5', 'B7:F7']) hoja.mergeCells(rango);
  const poner = (celda: string, valor: string, negrita: boolean) => {
    hoja.getCell(celda).value = valor;
    hoja.getCell(celda).font = { name: 'Calibri', size: 11, bold: negrita };
    hoja.getCell(celda).alignment = { wrapText: true, vertical: 'middle' };
  };
  poner('B1', 'GRUPO No:', true);
  poner('C1', caso.auditores[0]?.rol ? `Equipo de ${caso.auditores[0].nombre}` : 'Equipo auditor', false);
  poner('H1', 'Grupo auditado', true);
  poner('I1', caso.banco, false);
  poner('B2', 'Nombres y Apellidos:', true);
  poner('C2', caso.auditores.map(a => a.nombre).join(', '), false);
  poner('B3', 'Alcance:', true);
  poner('C3', caso.alcance, false);
  poner('G4', 'EVALUACIÓN DE RIESGOS - MATRIZ DE HALLAZGOS DE AUDITORÍA INFORMÁTICA', true);
  poner('G5', NOTA_FORMATO, false);
  hoja.getCell('G5').font = { name: 'Calibri', size: 10, italic: true };
  for (const fila of [1, 2, 3]) hoja.getRow(fila).height = fila === 3 && caso.alcance.length > 220 ? 45 : 28.5;

  hoja.getRow(7).values = COLUMNAS;
  hoja.getRow(7).height = 27.75;
  for (let col = 1; col <= 14; col++) {
    const celda = hoja.getRow(7).getCell(col);
    celda.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF000000' } };
    celda.fill = relleno(CELESTE);
    celda.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    celda.border = borde;
  }

  const hallazgos = hallazgosVigentes(caso);
  hallazgos.forEach((h, i) => {
    const n = 8 + i;
    hoja.mergeCells(`B${n}:F${n}`);
    const fila = hoja.getRow(n);
    fila.height = 165;
    fila.getCell('A').value = i + 1;
    fila.getCell('B').value = `${h.titulo}\n${h.condicion}`;
    fila.getCell('B').note = `Evidencias asociadas: ${findingEvidenceText(caso, h)}\nRespuesta del auditado: ${findingResponseText(caso, h)}`;
    fila.getCell('G').value = [findingCriteriaText(h), h.criterio].filter(Boolean).join('\n');
    fila.getCell('H').value = `Causa: ${h.causa}\nEfecto: ${h.efecto}`;
    fila.getCell('I').value = h.conclusion;
    fila.getCell('J').value = h.probabilidad;
    fila.getCell('K').value = h.impacto;
    fila.getCell('L').value = { formula: `J${n}*K${n}` };
    fila.getCell('M').value = {
      formula: `IF(L${n}<=2,"Muy Bajo",IF(AND(L${n}>=3,L${n}<=4),"Bajo",IF(AND(L${n}>=5,L${n}<=9),"Medio",IF(AND(L${n}>9,L${n}<20),"Alto",IF(L${n}>=20,"Extremo","Valores errados")))))`,
    };
    fila.getCell('N').value = h.recomendacion;
    for (let col = 1; col <= 14; col++) {
      const centrada = col === 1 || (col >= 10 && col <= 13);
      const celda = fila.getCell(col);
      celda.font = { name: 'Arial', size: 10, bold: centrada };
      celda.border = borde;
      celda.alignment = { vertical: 'middle', horizontal: centrada ? 'center' : 'left', wrapText: true };
    }
  });

  if (hallazgos.length) {
    hoja.addConditionalFormatting({
      ref: `M8:M${7 + hallazgos.length}`,
      rules: (Object.entries(COLOR_NIVEL) as Array<[NivelMatriz, { fondo: string; texto: string }]>).filter(([nivel]) => nivel !== 'Muy Bajo').map(([nivel, c], i) => ({
        type: 'cellIs', operator: 'equal', priority: i + 1, formulae: [`"${nivel}"`],
        style: { fill: relleno(c.fondo.replace('#', 'FF')), font: { color: { argb: c.texto.replace('#', 'FF') } } },
      })),
    });
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
