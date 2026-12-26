import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const routes = [
  '/casos/2026-014',
  '/casos/2026-014/evidencias',
  '/casos/2026-014/hallazgos',
  '/casos/2026-014/hallazgos/ficha?id=H-001',
  '/casos/2026-014/hallazgos/defensa?id=H-001',
  '/casos/2026-014/tablero',
  '/casos/2026-014/kanban',
  '/casos/2026-014/timeline',
  '/casos/2026-014/aseguramiento',
  '/casos/2026-014/marcos',
  '/casos/2026-014/informe',
  '/marcos',
  '/marcos/cobit',
];

const responsiveRoutes = ['/', '/casos', ...routes];
const responsiveViewports = [
  { width: 360, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
});

async function gotoReady(page: Page, route: string) {
  await page.goto(route);
  if (route.startsWith('/casos/2026-014')) {
    await expect(page.getByRole('button', { name: 'Restaurar demo original' })).toBeEnabled();
  }
}

test('rutas principales cargan sin consola rota ni overflow horizontal', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', message => {
    const text = message.text();
    if (message.type() === 'error' && !text.includes('/_next/webpack-hmr')) consoleErrors.push(text);
  });

  for (const route of routes) {
    await gotoReady(page, route);
    await expect(page.locator('body')).toContainText(/True Audit|Auditoría|Hallazgos|Evidencias|Tablero|Marcos|Informe/);

    const health = await page.evaluate(() => {
      const unnamedButtons = [...document.querySelectorAll('button')].filter(button => {
        const label = button.textContent?.trim() || button.getAttribute('aria-label') || button.getAttribute('title');
        return !label;
      }).length;

      return {
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
        unnamedButtons,
        bodyTextLength: (document.body.textContent ?? '').trim().length,
      };
    });

    expect(health.bodyTextLength).toBeGreaterThan(80);
    expect(health.overflowX).toBe(false);
    expect(health.unnamedButtons).toBe(0);
  }

  expect(consoleErrors).toEqual([]);
});

for (const viewport of responsiveViewports) test(`las pantallas entran a ${viewport.width}px`, async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', message => {
    const text = message.text();
    if (message.type() === 'error' && !text.includes('/_next/webpack-hmr')) {
      consoleErrors.push(`${page.url()}: ${text}`);
    }
  });

  await page.setViewportSize(viewport);

  for (const route of responsiveRoutes) {
    await gotoReady(page, route);

    const health = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyTextLength: (document.body.textContent ?? '').trim().length,
    }));

    expect(health.bodyTextLength, `${route} @ ${viewport.width}px`).toBeGreaterThan(30);
    expect(
      health.overflowX,
      `${route} @ ${viewport.width}px genera overflow horizontal: ${health.scrollWidth}/${health.clientWidth}`,
    ).toBe(false);
  }

  expect(consoleErrors).toEqual([]);
});

test('portada mobile no superpone hero ni tarjetas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Auditoría de sistemas con trazabilidad total' })).toBeVisible();

  const health = await page.evaluate(() => {
    const h1 = document.querySelector('h1')?.getBoundingClientRect();
    const firstCard = document.querySelector('article')?.getBoundingClientRect();
    const overflowing = [...document.body.querySelectorAll('*')]
      .filter(element => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && (rect.left < -2 || rect.right > window.innerWidth + 2);
      })
      .map(element => element.tagName.toLowerCase());

    return {
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      articleCount: document.querySelectorAll('article').length,
      firstCardBelowHero: Boolean(h1 && firstCard && firstCard.top > h1.bottom),
      h1InsideViewport: Boolean(h1 && h1.left >= 0 && h1.right <= window.innerWidth),
      overflowing,
    };
  });

  expect(health.overflowX).toBe(false);
  expect(health.articleCount).toBe(6);
  expect(health.firstCardBelowHero).toBe(true);
  expect(health.h1InsideViewport).toBe(true);
  expect(health.overflowing).toEqual([]);
});

test('flujo MVP permite crear evidencia y hallazgo en modo auditor', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/evidencias');
  await page.getByRole('button', { name: 'Nueva evidencia' }).click();
  await expect(page.getByRole('heading', { name: 'Ficha documental' })).toBeVisible();
  await page.getByLabel('Tipo').selectOption('checklist');
  await page.getByLabel(/T.tulo/).fill('Checklist de privilegios de usuario');
  await page.getByLabel(/Descripci.n/).fill('Revisión manual de cuentas privilegiadas contra la política vigente.');
  await page.getByLabel('Fuente').fill('Mesa de seguridad TI');
  await page.getByRole('button', { name: 'Guardar evidencia' }).click();

  await expect(page.getByRole('heading', { name: 'Checklist de privilegios de usuario' })).toBeVisible();

  await gotoReady(page, '/casos/2026-014/hallazgos');
  await page.getByRole('button', { name: 'Nuevo hallazgo' }).click();
  await page.getByLabel(/T.tulo/).fill('Cuentas privilegiadas sin revisión formal');
  await page.getByLabel(/Condici.n/).fill('Se identificaron cuentas con privilegios elevados sin evidencia de revisión periódica.');
  await page.getByLabel('Criterio').fill('COBIT PO7 y COSO actividades de control requieren roles definidos y supervisión.');
  await page.getByLabel('Causa').fill('No existe calendario formal de revisión de accesos privilegiados.');
  await page.getByLabel('Efecto').fill('Incremento de riesgo de uso indebido de privilegios.');
  await page.getByLabel(/Conclusi.n/).fill('El control requiere formalización y evidencia de ejecución.');
  await page.getByLabel(/Recomendaci.n/).fill('Implantar revisión trimestral con aprobación del responsable de TI.');
  await page.getByLabel('Probabilidad').fill('4');
  await page.getByLabel('Impacto').fill('4');
  await page.getByRole('button', { name: 'Guardar hallazgo' }).click();

  await expect(page.getByText('Cuentas privilegiadas sin revisión formal')).toBeVisible();
  expect(await page.getByText('Riesgo alto').count()).toBeGreaterThan(0);
});

test('rol auditado registra respuesta y modo demo bloquea edición', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/hallazgos/ficha?id=H-001');
  await page.getByLabel('Seleccionar rol de sesión').selectOption('auditado');
  await expect(page.getByLabel('Seleccionar rol de sesión')).toHaveValue('auditado');
  await page.getByRole('button', { name: 'Registrar respuesta del auditado' }).click();
  await page.getByLabel('Argumento del banco').fill('El banco acepta parcialmente el hallazgo y presenta un plan de prueba integral.');
  await expect(page.getByLabel('Comentario del auditor')).toBeDisabled();
  await page.getByRole('button', { name: 'Guardar respuesta' }).click();

  await expect(page.getByText('Acepta en parte')).toBeVisible();
  await expect(page.getByText('Auditor: Pendiente')).toBeVisible();

  await page.getByLabel('Seleccionar rol de sesión').selectOption('demo');
  await gotoReady(page, '/casos/2026-014/hallazgos');
  await expect(page.getByRole('button', { name: 'Nuevo hallazgo' })).toBeDisabled();
});

test('tablero e informe exponen trazabilidad y exportación', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/aseguramiento');
  await expect(page.getByText('Semáforo de sustentación')).toBeVisible();
  await expect(page.getByText('Mapa de cobertura COBIT / COSO / RGSI')).toBeVisible();

  await gotoReady(page, '/casos/2026-014/marcos');
  await expect(page.getByText('Marcos normativos del caso')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Sustento' }).first()).toBeVisible();

  await gotoReady(page, '/casos/2026-014/hallazgos/defensa?id=H-001');
  await expect(page.getByRole('heading', { name: 'Defensa del hallazgo' })).toBeVisible();
  await expect(page.getByText('Trazabilidad textual')).toBeVisible();

  await gotoReady(page, '/casos/2026-014/tablero');
  await expect(page.locator('.forensic-board')).toHaveCount(1);
  await expect(page.getByText('Tablero forense')).toBeVisible();
  expect(await page.locator('.board-node').count()).toBeGreaterThan(5);

  const boardBackground = await page.locator('.forensic-board').evaluate(element => getComputedStyle(element).backgroundColor);
  expect(boardBackground).not.toBe('rgb(255, 255, 255)');

  await gotoReady(page, '/casos/2026-014/informe');
  await expect(page.getByRole('button', { name: 'Descargar informe PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar fichas PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar matriz Excel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir / Guardar PDF' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Aseguramiento del Expediente' })).toBeVisible();
  await expect(page.getByText('Bitácora de razonamiento del tablero')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conclusiones' })).toBeVisible();
});

test('tablero permite crear nodos y conectar con relación guiada', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/tablero');
  await page.getByRole('button', { name: 'Restaurar demo original' }).click();
  await page.getByRole('button', { name: 'Crear figura' }).click();
  await page.getByTestId('case-board-canvas').click({ position: { x: 800, y: 300 } });
  await page.getByLabel('Título de nodo').fill('Nodo de prueba E2E');
  await page.getByLabel('Código de nodo').fill('E2E-001');
  await page.getByRole('button', { name: 'Crear nodo' }).click();
  await expect(page.getByTestId('case-board-canvas').getByText('Nodo de prueba E2E')).toBeVisible();

  await page.getByLabel('Seleccionar tipo de relación').selectOption('mitiga');
  await page.getByRole('button', { name: 'Conectar' }).click();
  await page.locator('.board-node').filter({ hasText: 'Nodo de prueba E2E' }).click();
  await page.locator('.board-node').filter({ hasText: 'H-001' }).click({ force: true });
  await expect(page.getByTestId('case-board-canvas').getByText('MITIGA')).toBeVisible();
  await page.getByLabel('Justificación de relación').fill('Esta relación documenta una decisión de prueba para la bitácora del tablero.');
  await page.getByLabel('Estado de relación').selectOption('validada');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Bitácora de razonamiento')).toBeVisible();
  await expect(page.locator('p').filter({ hasText: 'decisión de prueba' })).toBeVisible();

  await gotoReady(page, '/casos/2026-014/timeline');
  await expect(page.getByText('Decisiones del tablero')).toBeVisible();
  await expect(page.locator('article').filter({ hasText: 'decisión de prueba' })).toBeVisible();
});

test('kanban cambia estado al mover tarjeta de hallazgo', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/kanban');
  const card = page.getByTestId('kanban-card-H-003');
  const target = page.getByTestId('kanban-column-respondido');
  await target.evaluate(element => element.scrollIntoView({ block: 'nearest', inline: 'center' }));
  const cardBox = await card.boundingBox();
  const targetBox = await target.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(targetBox).not.toBeNull();

  await page.mouse.move(cardBox!.x + cardBox!.width / 2, cardBox!.y + cardBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 80, { steps: 14 });
  await page.mouse.up();
  await expect(target).toContainText('H-003');
});

test('informe descarga PDFs y matriz Excel', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/informe');

  const informeDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar informe PDF' }).click();
  expect((await informeDownload).suggestedFilename()).toMatch(/informe-final-2026-014\.pdf$/);

  const fichasDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar fichas PDF' }).click();
  expect((await fichasDownload).suggestedFilename()).toMatch(/fichas-hallazgo-2026-014\.pdf$/);

  const matrizDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar matriz Excel' }).click();
  expect((await matrizDownload).suggestedFilename()).toMatch(/matriz-cobit-2026-014\.xlsx$/);
});

test('un hallazgo nuevo sigue ahí al recargar y tiene su propia ficha', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/hallazgos');
  await page.getByRole('button', { name: 'Nuevo hallazgo' }).click();
  await page.getByLabel('Título').fill('Respaldos sin prueba de lectura');
  await page.getByRole('button', { name: 'Guardar hallazgo' }).click();
  await expect(page.getByText('Respaldos sin prueba de lectura').first()).toBeVisible();

  await page.reload();
  await expect(page.getByText('Respaldos sin prueba de lectura').first()).toBeVisible();
  const id = await page.evaluate(() => {
    const caso = JSON.parse(localStorage.getItem('true-audit:case:2026-014') ?? '{}');
    return caso.hallazgos.at(-1).id as string;
  });
  await gotoReady(page, `/casos/2026-014/hallazgos/ficha?id=${id}`);
  await expect(page.getByRole('heading', { name: 'Respaldos sin prueba de lectura' })).toBeVisible();
});
