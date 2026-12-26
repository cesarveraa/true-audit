/** Dónde se guarda todo. Hay dos: PostgreSQL en el servidor y el navegador en la demostración. */
import type { Caso, MiembroCaso, Movimiento, RolUsuario, UsuarioSesion } from '@/lib/types';

export type Cuenta = UsuarioSesion & { clave: string };
export type Membresia = { uid: string; rol: RolUsuario; activo: boolean; organizacion: string };
export type ArchivoGuardado = { id: string; casoId: string; nombre: string; tipo: string; tamano: number; hash: string; subidoPor: string; fecha: string };
export type CasoGuardado = { caso: Caso; revision: number };

export interface Almacen {
  cuentaPorCorreo(correo: string): Promise<Cuenta | null>;
  cuenta(id: string): Promise<Cuenta | null>;
  /** false si ese correo ya tiene cuenta. */
  crearCuenta(cuenta: Cuenta): Promise<boolean>;
  cambiarClave(id: string, clave: string): Promise<void>;

  crearSesion(hash: string, uid: string, vence: Date): Promise<void>;
  sesion(hash: string): Promise<UsuarioSesion | null>;
  borrarSesion(hash: string): Promise<void>;
  borrarSesionesDe(uid: string): Promise<void>;

  casosDe(uid: string): Promise<Array<{ caso: Caso; rol: RolUsuario }>>;
  numeros(): Promise<string[]>;
  /** false si ese número ya se usó. */
  crearCaso(caso: Caso): Promise<boolean>;
  /** Con `bloquear`, nadie más lo cambia hasta que termine la transacción. */
  caso(id: string, bloquear?: boolean): Promise<CasoGuardado | null>;
  guardarCaso(caso: Caso, revision: number): Promise<void>;
  borrarCaso(id: string): Promise<void>;

  miembros(casoId: string): Promise<MiembroCaso[]>;
  miembro(casoId: string, uid: string): Promise<Membresia | null>;
  guardarMiembro(casoId: string, membresia: Membresia): Promise<void>;

  anotar(casoId: string, movimiento: Movimiento): Promise<void>;
  movimientos(casoId: string): Promise<Movimiento[]>;

  guardarArchivo(archivo: ArchivoGuardado, datos: Uint8Array): Promise<void>;
  archivo(casoId: string, id: string): Promise<ArchivoGuardado | null>;
  datosArchivo(casoId: string, id: string): Promise<Uint8Array | null>;

  /** Todo lo que haga la función se guarda junto, o no se guarda nada. */
  transaccion<T>(hacer: (almacen: Almacen) => Promise<T>): Promise<T>;
}

export const MAX_MOVIMIENTOS = 500;
