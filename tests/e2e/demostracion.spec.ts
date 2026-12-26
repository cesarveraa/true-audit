import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const routes = [
  '/casos/2026-014',
  '/casos/2026-014/evidencias',
  '/casos/2026-014/hallazgos',
  '/casos/2026-014/hallazgos/ficha?id=H-001',
  '/casos/2026-014/hallazgos/defensa?id=H-001',
  '/casos/2026-014/tablero',
  '/casos/2026-014/matriz',
  '/casos/2026-014/kanban',
  '/casos/2026-014/timeline',
  '/casos/2026-014/aseguramiento',
  '/casos/2026-014/marcos',
  '/casos/2026-014/informe',
  '/casos/2026-014/usuarios',
  '/casos/2026-014/movimientos',
  '/marcos',
  '/marcos/cobit',
  '/cuenta',
];

const responsiveRoutes = ['/', '/casos', ...routes];
const responsiveViewports = [
  { width: 360, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];

async function gotoReady(page: Page, route: string) {
  await page.goto(route);
  if (route.startsWith('/casos/2026-014')) {
    await expect(page.getByTestId('guardado')).toBeVisible({ timeout: 15_000 });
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

test('la portada deja armar un hallazgo y la matriz se escribe sola', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dibuja la auditoría y entrega el informe' })).toBeVisible();
  const matriz = page.getByRole('region', { name: 'Matriz de hallazgos del ejemplo' });
  await expect(matriz.getByText('COBIT PO2')).toHaveCount(0);

  // Arrastrar desde el borde del hallazgo hasta el criterio.
  const hallazgo = page.locator('[data-nodo="M-H-002"]');
  await hallazgo.hover();
  const [puerto, criterio] = [await hallazgo.locator('[data-puerto]').last().boundingBox(), await page.locator('[data-nodo="M-COBIT-PO2"]').boundingBox()];
  await page.mouse.move(puerto!.x + puerto!.width / 2, puerto!.y + puerto!.height / 2);
  await page.mouse.down();
  await page.mouse.move(criterio!.x + criterio!.width / 2, criterio!.y + criterio!.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(matriz.getByText('COBIT PO2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Une el hallazgo con el criterio COBIT PO2' })).toBeDisabled();

  await page.getByRole('button', { name: 'Probabilidad 4, impacto 5: Extremo' }).click();
  await expect(matriz.getByText('Extremo')).toBeVisible();
  await page.getByRole('button', { name: 'Reiniciar' }).click();
  await expect(matriz.getByText('Medio')).toBeVisible();
});

test('la portada descarga la matriz de ejemplo', async ({ page }) => {
  await page.goto('/');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar en Excel' }).click();
  expect((await descarga).suggestedFilename()).toBe('matriz-cobit-2026-014.xlsx');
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

test('rol auditado registra respuesta y el lector no edita', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/hallazgos/ficha?id=H-001');
  await page.getByLabel('Seleccionar rol de sesión').selectOption('banco@example.com');
  await expect(page.getByLabel('Seleccionar rol de sesión')).toHaveValue('banco@example.com');
  await page.getByRole('button', { name: 'Registrar respuesta del auditado' }).click();
  await page.getByLabel('Argumento del banco').fill('El banco acepta parcialmente el hallazgo y presenta un plan de prueba integral.');
  await expect(page.getByLabel('Comentario del auditor')).toBeDisabled();
  await page.getByRole('button', { name: 'Guardar respuesta' }).click();

  await expect(page.getByText('Acepta en parte')).toBeVisible();
  await expect(page.getByText('Auditor: Pendiente')).toBeVisible();

  await page.getByLabel('Seleccionar rol de sesión').selectOption('lector@example.com');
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
  expect(await page.locator('.board-node').count()).toBeGreaterThan(5);
  await expect(page.getByRole('region', { name: 'Matriz en vivo' })).toBeVisible();

  await gotoReady(page, '/casos/2026-014/informe');
  await expect(page.getByRole('button', { name: 'Descargar informe PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar fichas PDF' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar matriz Excel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Imprimir / Guardar PDF' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Aseguramiento del Expediente' })).toBeVisible();
  await expect(page.getByText('Bitácora de razonamiento del tablero')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conclusiones' })).toBeVisible();
});

test('una pieza nueva entra al expediente, a la matriz y se une con su justificación', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/tablero');
  const lienzo = page.getByTestId('case-board-canvas');
  await page.getByRole('button', { name: 'Agregar hallazgo' }).dragTo(lienzo, { targetPosition: { x: 420, y: 60 } });
  await page.getByLabel('Título de la pieza').fill('Hallazgo de prueba');
  const nuevo = page.locator('.board-node').filter({ hasText: 'H-007' });
  await expect(nuevo).toContainText('Hallazgo de');
  const fila = page.getByRole('region', { name: 'Matriz en vivo' }).locator('[data-hallazgo="H-007"]');
  await expect(fila.getByLabel('Título de H-007')).toHaveValue('Hallazgo de prueba');

  // Lo que se escribe en la matriz se ve en las propiedades, y al revés.
  await fila.getByLabel('Causa de H-007').fill('Nadie revisa la lista.');
  await expect(page.getByLabel('Causa', { exact: true })).toHaveValue('Nadie revisa la lista.');
  await page.getByRole('button', { name: 'Probabilidad 5, impacto 5: Extremo' }).click();
  await expect(fila.getByText('Extremo')).toBeVisible();

  await page.getByRole('button', { name: 'Conectar' }).click();
  await page.locator('[data-nodo="N-EVD-003"]').click();
  await nuevo.click();
  await expect(page.getByLabel('Tipo de relación')).toHaveValue('respalda');
  await page.getByLabel('Tipo de relación').selectOption('mitiga');
  await page.getByLabel('Justificación de relación').fill('Esta relación documenta una decisión de prueba para la bitácora del tablero.');
  await page.getByLabel('Estado de relación').selectOption('validada');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Bitácora de razonamiento')).toBeVisible();
  await expect(page.getByTestId('guardado')).toHaveText(/Guardado/);

  await gotoReady(page, '/casos/2026-014/timeline');
  await expect(page.locator('article').filter({ hasText: 'decisión de prueba' })).toBeVisible();
  await gotoReady(page, '/casos/2026-014/hallazgos/ficha?id=H-007');
  await expect(page.getByText('EVD-003').first()).toBeVisible();
});

test('un problema lleva a su pieza, y quitarla del diagrama no borra el registro', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/tablero');
  await page.getByRole('button', { name: /H-003 no tiene respuesta/ }).click();
  await expect(page.getByLabel('Título de la pieza')).toHaveValue(/Contrato cloud/);
  await page.getByRole('button', { name: 'Quitar del diagrama' }).click();
  await expect(page.locator('[data-nodo="N-H-003"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Poner H-003 en el diagrama' }).click();
  await expect(page.locator('.board-node').filter({ hasText: 'H-003' })).toHaveCount(1);
  await expect(page.getByText(/Vínculos \([1-9]/)).toBeVisible(); // vuelve con sus líneas
});

test('el lector ve el modelo y la matriz sin poder cambiarlos', async ({ page }) => {
  await gotoReady(page, '/casos/2026-014/matriz');
  await page.getByLabel('Seleccionar rol de sesión').selectOption('lector@example.com');
  await expect(page.getByRole('button', { name: 'Agregar hallazgo' })).toHaveCount(0);
  await expect(page.getByLabel('Condición de H-001')).toHaveAttribute('readonly');
  await gotoReady(page, '/casos/2026-014/tablero');
  await expect(page.getByRole('button', { name: 'Conectar' })).toHaveCount(0);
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

  for (const [boton, archivo] of [['Descargar informe Word', 'informe-2026-014.docx'], ['Descargar ficha del equipo', 'ficha-equipo-2026-014.docx']]) {
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: boton }).click();
    expect((await descarga).suggestedFilename()).toBe(archivo);
  }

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

  await expect(page.getByTestId('guardado')).toHaveText(/Guardado/);
  await page.reload();
  await expect(page.getByText('Respaldos sin prueba de lectura').first()).toBeVisible();
  await gotoReady(page, '/casos/2026-014/hallazgos/ficha?id=H-007');
  await expect(page.getByRole('heading', { name: 'Respaldos sin prueba de lectura' })).toBeVisible();

  await gotoReady(page, '/casos/2026-014');
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Restaurar demo original' }).click()]);
  await gotoReady(page, '/casos/2026-014/hallazgos');
  await expect(page.getByText('Respaldos sin prueba de lectura')).toHaveCount(0);
});

test('un expediente nuevo empieza vacío, y todas sus pantallas abren', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errores.push(`${page.url()}: ${m.text()}`); });
  await page.goto('/casos');
  await page.getByRole('button', { name: 'Nuevo expediente' }).click();
  await page.getByLabel('Título de la auditoría').fill('Auditoría de contraseñas');
  await page.getByLabel('Entidad auditada').fill('Cooperativa Inventada');
  await page.getByLabel('Periodo').fill('Q3 2026');
  await page.getByRole('button', { name: 'Abrir expediente' }).click();
  await expect(page.getByRole('heading', { name: 'Auditoría de contraseñas' })).toBeVisible();
  await expect(page).toHaveURL(/\/casos\/2026-015/);

  for (const route of routes.filter(r => r.startsWith('/casos/2026-014'))) {
    await gotoReady(page, route.replace('2026-014', '2026-015'));
    expect(await page.locator('body').innerText(), route).not.toMatch(/NaN|undefined|Infinity|Invalid Date/);
  }
  await page.goto('/casos/2026-015/informe');
  for (const nombre of ['Descargar informe PDF', 'Exportar matriz Excel']) {
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: nombre }).click();
    await descarga;
  }
  expect(errores).toEqual([]);
});
