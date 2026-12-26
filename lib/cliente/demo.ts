/** La demostración: la misma API de `nucleo/`, con los datos en el navegador de quien la prueba. */
import type { ArchivoGuardado } from '@/nucleo/almacen';
import { AlmacenMemoria, estadoVacio, type Estado } from '@/nucleo/almacen-memoria';
import { atender, type Pedido, type Respuesta } from '@/nucleo/api';
import { cargarEjemplos } from '@/nucleo/ejemplos';
import { ErrorApi } from './api';
import { ANIO_DEMO, CASOS_DEMO } from './modo';

const SESION = 'true-audit:sesion';
const NOMBRE_BASE = 'true-audit';

// Si el navegador no deja guardar (por ejemplo, en una ventana privada), se sigue en memoria.
const enMemoria = new Map<string, unknown>();
let base: Promise<IDBDatabase | null> | null = null;

function abrir() {
  base ??= new Promise(listo => {
    try {
      const pedido = indexedDB.open(NOMBRE_BASE, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore('datos');
      pedido.onsuccess = () => listo(pedido.result);
      pedido.onerror = () => listo(null);
    } catch { listo(null); }
  });
  return base;
}

async function guardado<T>(clave: string): Promise<T | undefined> {
  const db = await abrir();
  if (!db) return enMemoria.get(clave) as T | undefined;
  return new Promise((listo, falla) => {
    const r = db.transaction('datos').objectStore('datos').get(clave);
    r.onsuccess = () => listo(r.result);
    r.onerror = () => falla(r.error);
  });
}

async function escribir(hacer: (almacen: { put(valor: unknown, clave: string): unknown; clear(): unknown }) => void) {
  const db = await abrir();
  if (!db) return hacer({ put: (valor, clave) => enMemoria.set(clave, structuredClone(valor)), clear: () => enMemoria.clear() });
  await new Promise<void>((listo, falla) => {
    const t = db.transaction('datos', 'readwrite');
    hacer(t.objectStore('datos'));
    t.oncomplete = () => listo();
    t.onerror = t.onabort = () => falla(new ErrorApi(507, 'El navegador no tiene más espacio. Restaura la demostración o usa un archivo más liviano.'));
  });
}

/** Los archivos van aparte: así un cambio en el expediente no vuelve a escribirlos. */
class AlmacenNavegador extends AlmacenMemoria {
  constructor(estado: Estado) { super(estado, nuevo => escribir(s => s.put(nuevo, 'estado'))); }
  async guardarArchivo(archivo: ArchivoGuardado, datos: Uint8Array) {
    await escribir(s => s.put(datos, `archivo:${archivo.id}`));
    await super.guardarArchivo(archivo, new Uint8Array());
  }
  async datosArchivo(casoId: string, id: string) {
    return await this.archivo(casoId, id) ? await guardado<Uint8Array>(`archivo:${id}`) ?? null : null;
  }
}

/** De a un pedido por vez, también entre pestañas, y siempre desde lo último guardado. */
async function conAlmacen<T>(hacer: (almacen: AlmacenNavegador) => Promise<T>): Promise<T> {
  const trabajo = async () => {
    const estado = await guardado<Estado>('estado');
    const almacen = new AlmacenNavegador(estado ?? estadoVacio());
    if (!estado) await cargarEjemplos(almacen, 1000);
    return hacer(almacen);
  };
  return navigator.locks ? await navigator.locks.request('true-audit', trabajo) as T : trabajo();
}

async function resolver(pedido: Pedido): Promise<Respuesta> {
  const r = await conAlmacen(a => atender(a, { ...pedido, sesion: localStorage.getItem(SESION) ?? undefined },
    { ejemplos: true, anio: ANIO_DEMO, maxCasos: CASOS_DEMO.length }));
  if (r.sesion) localStorage.setItem(SESION, r.sesion);
  if (r.sesion === null) localStorage.removeItem(SESION);
  return r;
}

export async function atenderDemo(metodo: string, ruta: string, cuerpo?: unknown, archivo?: File) {
  const [camino, consulta] = ruta.split('?');
  const r = await resolver({
    metodo, ruta: camino, consulta: new URLSearchParams(consulta),
    cuerpo: cuerpo === undefined ? undefined : JSON.parse(JSON.stringify(cuerpo)),
    datos: archivo ? new Uint8Array(await archivo.arrayBuffer()) : undefined,
  });
  return { estado: r.estado, datos: (r.cuerpo ?? {}) as Record<string, unknown> };
}

export async function archivoDemo(casoId: string, id: string) {
  const r = await resolver({ metodo: 'GET', ruta: `/casos/${casoId}/archivos/${id}` });
  if (!r.descarga) throw new ErrorApi(r.estado, String((r.cuerpo as { error?: string })?.error));
  return new Blob([r.descarga.datos as BlobPart], { type: r.descarga.tipo });
}

export async function restaurarDemo() {
  const trabajo = () => escribir(s => { s.clear(); });
  if (navigator.locks) await navigator.locks.request('true-audit', trabajo);
  else await trabajo();
  localStorage.removeItem(SESION);
}
