import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';

// Cada prueba abre su propio expediente con cuentas nuevas, así se pueden correr a la vez y sobre una base usada.
const marca = () => Math.random().toString(36).slice(2, 9);
const CLAVE = 'clave de prueba';
const guardado = (page: Page) => expect(page.getByTestId('guardado')).toHaveText(/Guardado/);

async function crearCuenta(page: Page, nombre: string, correo: string) {
  await page.goto('/casos/');
  await page.getByRole('button', { name: 'Crear una cuenta' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel(/^Contraseña/).fill(CLAVE);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByText('Todavía no participas en ningún expediente')).toBeVisible();
}
async function abrirExpediente(page: Page, titulo: string) {
  await page.getByRole('button', { name: 'Nuevo expediente' }).click();
  await page.getByLabel('Título de la auditoría').fill(titulo);
  await page.getByLabel('Entidad auditada').fill('Cooperativa Inventada');
  await page.getByLabel('Periodo').fill('Q3 2026');
  await page.getByRole('button', { name: 'Abrir expediente' }).click();
  await page.waitForURL(/\/casos\/\d{4}-\d+/);
  return new URL(page.url()).pathname.replace(/\/$/, '');
}
async function invitar(page: Page, ruta: string, nombre: string, correo: string, rol: string) {
  await page.goto(`${ruta}/usuarios/`);
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Contraseña temporal').fill(CLAVE);
  await page.locator('form').getByLabel(/^Rol/).selectOption(rol);
  await page.getByRole('button', { name: 'Crear usuario y asignar rol' }).click();
  await expect(page.getByRole('cell', { name: correo })).toBeVisible();
}
async function entrar(browser: Browser, correo: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/casos/');
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel(/^Contraseña/).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Expedientes de Auditoría' })).toBeVisible();
  return page;
}
async function nuevoHallazgo(page: Page, titulo: string) {
  await page.getByRole('button', { name: 'Nuevo hallazgo' }).click();
  await page.getByLabel('Título').fill(titulo);
  await page.getByRole('button', { name: 'Guardar hallazgo' }).click();
}

test('dos personas trabajan a la vez y cada una ve lo de la otra', async ({ page, browser }) => {
  const m = marca();
  await crearCuenta(page, 'Lucía Líder', `lucia-${m}@example.com`);
  const ruta = await abrirExpediente(page, `Accesos ${m}`);
  await invitar(page, ruta, 'Omar Auditor', `omar-${m}@example.com`, 'auditor');

  const omar = await entrar(browser, `omar-${m}@example.com`);
  await Promise.all([page, omar].map(p => p.goto(`${ruta}/hallazgos/`)));
  await Promise.all([nuevoHallazgo(page, 'Hallazgo de Lucía'), nuevoHallazgo(omar, 'Hallazgo de Omar')]);
  for (const p of [page, omar]) {
    await guardado(p);
    await expect(p.getByText('Hallazgo de Lucía').first()).toBeVisible({ timeout: 12_000 });
    await expect(p.getByText('Hallazgo de Omar').first()).toBeVisible({ timeout: 12_000 });
  }

  await page.goto(`${ruta}/movimientos/`);
  await expect(page.getByRole('cell', { name: /Nuevo hallazgo H-00\d: Hallazgo de Omar/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: /Creó la cuenta de Omar Auditor/ })).toBeVisible();

  // El auditor no administra; sin acceso, deja de ver el expediente.
  await expect(omar.getByRole('link', { name: /Movimientos/ })).toHaveCount(0);
  await page.goto(`${ruta}/usuarios/`);
  await page.getByRole('row', { name: /Omar Auditor/ }).getByRole('button', { name: 'Desactivar' }).click();
  await expect(omar.getByText('Ese expediente no existe o no tienes acceso.')).toBeVisible({ timeout: 12_000 });
  await omar.context().close();
});

test('un archivo de evidencia se sube y el auditado lo baja igual', async ({ page, browser }, info) => {
  const m = marca();
  await crearCuenta(page, 'Lucía Líder', `lucia-${m}@example.com`);
  const ruta = await abrirExpediente(page, `Archivos ${m}`);
  const contenido = Buffer.from(Array.from({ length: 300_000 }, (_, i) => (i * 31) % 256));

  await page.goto(`${ruta}/evidencias/`);
  await page.getByRole('button', { name: 'Nueva evidencia' }).click();
  await page.getByLabel(/T.tulo/).fill('Acta firmada');
  await page.locator('input[type=file]').setInputFiles({ name: 'acta ñandú.pdf', mimeType: 'application/pdf', buffer: contenido });
  await page.getByRole('button', { name: 'Guardar evidencia' }).click();
  await expect(page.getByText('acta ñandú.pdf').first()).toBeVisible();
  await guardado(page);
  await invitar(page, ruta, 'Berta Banco', `berta-${m}@example.com`, 'auditado');

  const berta = await entrar(browser, `berta-${m}@example.com`);
  await berta.goto(`${ruta}/evidencias/`);
  await berta.getByText('Acta firmada').first().click();
  const descarga = berta.waitForEvent('download');
  await berta.getByRole('button', { name: 'Descargar' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('acta ñandú.pdf');
  const donde = info.outputPath('bajado');
  await archivo.saveAs(donde);
  const huella = (b: Buffer) => createHash('sha256').update(b).digest('hex');
  expect(huella(readFileSync(donde))).toBe(huella(contenido));

  // La dirección directa pide sesión y nunca se abre dentro de la página.
  const { caso } = await (await berta.request.get(`/api${ruta}/`)).json();
  const directa = `/api${ruta}/archivos/${caso.evidencias[0].archivoAdjunto.referencia}/`;
  const respuesta = await berta.request.get(directa);
  expect(respuesta.headers()['content-disposition']).toMatch(/^attachment/);
  expect(respuesta.headers()['content-security-policy']).toContain("default-src 'none'");
  const nadie = await browser.newContext();
  expect((await nadie.request.get(new URL(directa, page.url()).href)).status()).toBe(401);
  await nadie.close();
  await berta.context().close();
});

test('el auditado responde, el auditor decide y el líder cierra', async ({ page, browser }) => {
  const m = marca();
  await crearCuenta(page, 'Lucía Líder', `lucia-${m}@example.com`);
  const ruta = await abrirExpediente(page, `Respuestas ${m}`);
  await page.goto(`${ruta}/hallazgos/`);
  await nuevoHallazgo(page, 'Contraseñas compartidas');
  await guardado(page);
  await invitar(page, ruta, 'Berta Banco', `berta-${m}@example.com`, 'auditado');

  const berta = await entrar(browser, `berta-${m}@example.com`);
  await berta.goto(`${ruta}/hallazgos/ficha/?id=H-001`);
  await berta.getByRole('button', { name: 'Registrar respuesta del auditado' }).click();
  await berta.getByLabel('Argumento del banco').fill('Se cambian este mes.');
  await berta.getByRole('button', { name: 'Guardar respuesta' }).click();
  await guardado(berta);
  await expect(berta.getByRole('button', { name: 'Revisar' })).toHaveCount(0);

  await page.goto(`${ruta}/hallazgos/ficha/?id=H-001`);
  await expect(page.getByText('Se cambian este mes.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Revisar' }).click();
  await page.getByLabel('Comentario del auditor').fill('Se revisa en agosto.');
  await page.getByRole('button', { name: 'Guardar respuesta' }).click();
  await guardado(page);

  await page.goto(`${ruta}/`);
  await page.getByRole('button', { name: 'Cerrar expediente' }).click();
  await guardado(page);
  await berta.goto(`${ruta}/hallazgos/ficha/?id=H-001`);
  await expect(berta.getByText('Se revisa en agosto.')).toBeVisible();
  await expect(berta.getByRole('button', { name: 'Registrar respuesta del auditado' })).toBeDisabled();
  await berta.context().close();

  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Eliminar para siempre' })).toBeDisabled();
  await page.getByLabel(/para confirmar/).fill(ruta.split('/').at(-1)!);
  await page.getByRole('button', { name: 'Eliminar para siempre' }).click();
  await expect(page.getByText('Todavía no participas en ningún expediente')).toBeVisible();
});

test('la sesión: contraseña nueva, salir y volver a entrar', async ({ page }) => {
  const correo = `eva-${marca()}@example.com`;
  await crearCuenta(page, 'Eva', correo);
  const cookie = (await page.context().cookies()).find(c => c.name === 'true_audit_sesion');
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

  await page.getByTitle('Tu cuenta').click();
  await page.getByLabel('Contraseña actual').fill(CLAVE);
  await page.getByLabel(/Contraseña nueva/).fill('otra clave larga');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect(page.getByText('Contraseña cambiada.')).toBeVisible();
  await page.getByRole('button', { name: 'Salir' }).click();

  await page.goto('/casos/');
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel(/^Contraseña/).fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('El correo o la contraseña no coinciden.')).toBeVisible();
  await page.getByLabel(/^Contraseña/).fill('otra clave larga');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Todavía no participas en ningún expediente')).toBeVisible();
});

test('otra página no puede hacer cambios con tu sesión', async ({ request }) => {
  const r = await request.post('/api/sesion/', { headers: { origin: 'https://otra.example' }, data: { correo: 'lider@example.com', clave: 'auditoria2026' } });
  expect(r.status()).toBe(403);
});
