import type { Caso, Movimiento } from '@/lib/types';
import { MAX_MOVIMIENTOS, type Almacen, type ArchivoGuardado, type Cuenta, type Membresia } from './almacen';

export interface Estado {
  cuentas: Cuenta[];
  sesiones: Record<string, { uid: string; vence: number }>;
  casos: Record<string, { caso: Caso; revision: number }>;
  miembros: Record<string, Membresia[]>;
  movimientos: Record<string, Movimiento[]>;
  archivos: Array<ArchivoGuardado & { datos: Uint8Array }>;
}

export const estadoVacio = (): Estado => ({ cuentas: [], sesiones: {}, casos: {}, miembros: {}, movimientos: {}, archivos: [] });

const copia = <T>(valor: T): T => structuredClone(valor);

/** Guarda en memoria. `alGuardar` recibe el estado después de cada cambio; la demostración lo escribe en el navegador. */
export class AlmacenMemoria implements Almacen {
  private cola: Promise<unknown> = Promise.resolve();

  constructor(private estado: Estado = estadoVacio(), private alGuardar: (estado: Estado) => Promise<void> = async () => {}) {}

  /** De a una por vez. Si algo falla, vuelve a como estaba. */
  transaccion<T>(hacer: (almacen: Almacen) => Promise<T>): Promise<T> {
    const turno = this.cola.then(async () => {
      const { archivos, ...resto } = this.estado;
      const antes = { ...copia(resto), archivos: [...archivos] };
      try {
        const resultado = await hacer(this);
        await this.alGuardar(this.estado);
        return resultado;
      } catch (error) {
        this.estado = antes;
        throw error;
      }
    });
    this.cola = turno.catch(() => {});
    return turno;
  }

  async cuentaPorCorreo(correo: string) { return copia(this.estado.cuentas.find(c => c.correo === correo) ?? null); }
  async cuenta(id: string) { return copia(this.estado.cuentas.find(c => c.id === id) ?? null); }
  async crearCuenta(cuenta: Cuenta) {
    if (this.estado.cuentas.some(c => c.correo === cuenta.correo)) return false;
    this.estado.cuentas.push(copia(cuenta));
    return true;
  }
  async cambiarClave(id: string, clave: string) {
    const cuenta = this.estado.cuentas.find(c => c.id === id);
    if (cuenta) cuenta.clave = clave;
  }

  async crearSesion(hash: string, uid: string, vence: Date) { this.estado.sesiones[hash] = { uid, vence: vence.getTime() }; }
  async sesion(hash: string) {
    const s = this.estado.sesiones[hash];
    const c = s && s.vence > Date.now() ? this.estado.cuentas.find(x => x.id === s.uid) : null;
    return c ? { id: c.id, nombre: c.nombre, correo: c.correo, organizacion: c.organizacion } : null;
  }
  async borrarSesion(hash: string) { delete this.estado.sesiones[hash]; }
  async borrarSesionesDe(uid: string) {
    for (const [hash, s] of Object.entries(this.estado.sesiones)) if (s.uid === uid) delete this.estado.sesiones[hash];
  }

  async casosDe(uid: string) {
    return Object.entries(this.estado.miembros).flatMap(([id, miembros]) => {
      const m = miembros.find(x => x.uid === uid && x.activo);
      return m ? [{ caso: copia(this.estado.casos[id].caso), rol: m.rol }] : [];
    }).sort((a, b) => a.caso.id < b.caso.id ? 1 : -1);
  }
  async numeros() { return Object.keys(this.estado.casos); }
  async crearCaso(caso: Caso) {
    if (this.estado.casos[caso.id]) return false;
    this.estado.casos[caso.id] = { caso: copia(caso), revision: 1 };
    this.estado.miembros[caso.id] = [];
    this.estado.movimientos[caso.id] = [];
    return true;
  }
  async caso(id: string) { return copia(this.estado.casos[id] ?? null); }
  async guardarCaso(caso: Caso, revision: number) { this.estado.casos[caso.id] = { caso: copia(caso), revision }; }
  async borrarCaso(id: string) {
    delete this.estado.casos[id];
    delete this.estado.miembros[id];
    delete this.estado.movimientos[id];
    this.estado.archivos = this.estado.archivos.filter(a => a.casoId !== id);
  }

  async miembros(casoId: string) {
    return (this.estado.miembros[casoId] ?? []).map(m => {
      const c = this.estado.cuentas.find(x => x.id === m.uid)!;
      return { ...m, correo: c.correo, nombre: c.nombre };
    });
  }
  async miembro(casoId: string, uid: string) { return copia(this.estado.miembros[casoId]?.find(m => m.uid === uid) ?? null); }
  async guardarMiembro(casoId: string, membresia: Membresia) {
    const lista = this.estado.miembros[casoId];
    const i = lista.findIndex(m => m.uid === membresia.uid);
    if (i < 0) lista.push(copia(membresia));
    else lista[i] = copia(membresia);
  }

  async anotar(casoId: string, movimiento: Movimiento) { this.estado.movimientos[casoId].unshift(copia(movimiento)); }
  async movimientos(casoId: string) { return copia((this.estado.movimientos[casoId] ?? []).slice(0, MAX_MOVIMIENTOS)); }

  async guardarArchivo(archivo: ArchivoGuardado, datos: Uint8Array) { this.estado.archivos.push({ ...archivo, datos }); }
  async archivo(casoId: string, id: string) {
    const a = this.estado.archivos.find(x => x.casoId === casoId && x.id === id);
    return a ? { id: a.id, casoId, nombre: a.nombre, tipo: a.tipo, tamano: a.tamano, hash: a.hash, subidoPor: a.subidoPor, fecha: a.fecha } : null;
  }
  async datosArchivo(casoId: string, id: string) { return this.estado.archivos.find(a => a.casoId === casoId && a.id === id)?.datos ?? null; }
}
