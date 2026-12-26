import { AlmacenMemoria } from '@/nucleo/almacen-memoria';
import { atender } from '@/nucleo/api';
import { cargarEjemplos } from '@/nucleo/ejemplos';

/** La API de verdad detrás de un `fetch` falso, sin red. Cada persona tiene su propio navegador. */
export class ServidorDePrueba {
  sesion?: string;
  caido = false;
  private constructor(readonly almacen: AlmacenMemoria) {}

  static async crear() {
    const almacen = new AlmacenMemoria();
    await cargarEjemplos(almacen, 1000);
    return new ServidorDePrueba(almacen);
  }
  otroNavegador() { return new ServidorDePrueba(this.almacen); }

  fetch = async (direccion: string | URL | Request, opciones: RequestInit = {}) => {
    if (this.caido) throw new TypeError('sin red');
    const url = new URL(String(direccion), 'http://prueba');
    const r = await atender(this.almacen, {
      metodo: opciones.method ?? 'GET', ruta: url.pathname.replace(/^\/api/, '').replace(/\/$/, ''), consulta: url.searchParams,
      cuerpo: opciones.body ? JSON.parse(String(opciones.body)) : undefined, sesion: this.sesion,
    }, { ejemplos: true });
    if (r.sesion !== undefined) this.sesion = r.sesion ?? undefined;
    return Response.json(r.cuerpo, { status: r.estado });
  };

  async pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    return (await this.fetch(`/api${ruta}`, { method: metodo, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) })).json();
  }
}
