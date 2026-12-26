import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { renderFichasHallazgoPdf, renderInformeFinalPdf } from '@/lib/exports/pdf-documents';
import { renderMatrizCobitXlsx } from '@/lib/exports/matriz-cobit';
import { caso2026014 } from '@/lib/mock-data';

async function inicio(blob: Blob) {
  return Buffer.from(await blob.arrayBuffer()).subarray(0, 5).toString('latin1');
}

describe('exportes académicos', () => {
  it('genera el informe y las fichas en PDF', async () => {
    const informe = await renderInformeFinalPdf(caso2026014);
    expect(informe.type).toBe('application/pdf');
    expect(await inicio(informe)).toBe('%PDF-');

    const fichas = await renderFichasHallazgoPdf(caso2026014);
    expect(await inicio(fichas)).toBe('%PDF-');
    expect(fichas.size).toBeGreaterThan(1000);
  });

  it('la matriz COBIT conserva encabezados, merges y fórmulas de riesgo', async () => {
    const archivo = await renderMatrizCobitXlsx(caso2026014);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await archivo.arrayBuffer());
    const sheet = workbook.getWorksheet('Grupo N');

    expect(sheet).toBeDefined();
    expect(sheet?.getCell('G4').value).toBe('EVALUACIÓN DE RIESGOS - MATRIZ DE HALLAZGOS DE AUDITORÍA INFORMÁTICA');
    expect(sheet?.getCell('B1').value).toBe('GRUPO No:');
    expect(sheet?.getCell('B7').value).toBe('HALLAZGO');
    expect(sheet?.getCell('G7').value).toBe('CRITERIO');
    expect(sheet?.getCell('L8').formula).toBe('J8*K8');
    expect(sheet?.getCell('M8').formula).toContain('IF(L8<=2');
    expect(sheet?.getCell('B8').isMerged).toBe(true);
    expect(sheet?.getCell('B8').note).toContain('Evidencias asociadas');
  });
});
