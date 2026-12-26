import { BASE, ES_DEMO } from './modo';

export class ErrorApi extends Error {
  /** estado 0: no hubo respuesta. */
  constructor(readonly estado: number, mensaje: string, readonly datos: Record<string, unknown> = {}) { super(mensaje); }
}

type Opciones = { cuerpo?: unknown; archivo?: File };

export async function pedir<T = Record<string, unknown>>(metodo: string, ruta: string, { cuerpo, archivo }: Opciones = {}): Promise<T> {
  let estado: number;
  let datos: Record<string, unknown>;
  if (ES_DEMO) {
    const { atenderDemo } = await import('./demo');
    ({ estado, datos } = await atenderDemo(metodo, ruta, cuerpo, archivo));
  } else {
    const [camino, consulta] = ruta.split('?');
    try {
      const r = await fetch(`${BASE}/api${camino}/${consulta ? `?${consulta}` : ''}`, {
        method: metodo, cache: 'no-store',
        headers: archivo ? { 'content-type': 'application/octet-stream' } : cuerpo === undefined ? {} : { 'content-type': 'application/json' },
        body: archivo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
      });
      estado = r.status;
      datos = await r.json();
    } catch {
      throw new ErrorApi(0, 'No hay conexión con el servidor.');
    }
  }
  if (estado >= 400) throw new ErrorApi(estado, String(datos.error ?? 'Algo falló. Prueba otra vez.'), datos);
  return datos as T;
}

export const mensajeDe = (error: unknown) => error instanceof ErrorApi ? error.message : 'Algo falló. Prueba otra vez.';

export async function descargarArchivo(casoId: string, id: string, nombre: string) {
  let blob: Blob;
  if (ES_DEMO) {
    const { archivoDemo } = await import('./demo');
    blob = await archivoDemo(casoId, id);
  } else {
    const r = await fetch(`${BASE}/api/casos/${casoId}/archivos/${id}/`).catch(() => null);
    if (!r) throw new ErrorApi(0, 'No hay conexión con el servidor.');
    if (!r.ok) throw new ErrorApi(r.status, (await r.json().catch(() => ({}))).error ?? 'No se pudo descargar.');
    blob = await r.blob();
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
