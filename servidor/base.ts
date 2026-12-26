import { Pool, type PoolClient } from 'pg';
import type { Caso, Movimiento, RolUsuario, UsuarioSesion } from '@/lib/types';
import { MAX_MOVIMIENTOS, type Almacen, type ArchivoGuardado, type Cuenta, type Membresia } from '@/nucleo/almacen';

const ESQUEMA = `
create table if not exists cuentas (
  id text primary key, correo text not null unique, nombre text not null, organizacion text not null, clave text not null,
  creada timestamptz not null default now());
create table if not exists sesiones (
  hash text primary key, uid text not null references cuentas on delete cascade, vence timestamptz not null);
create index if not exists sesiones_uid on sesiones (uid);
create table if not exists casos (
  id text primary key, datos jsonb not null, revision integer not null default 1,
  creado timestamptz not null default now(), cambiado timestamptz not null default now());
create table if not exists miembros (
  caso text not null references casos on delete cascade, uid text not null references cuentas, rol text not null,
  activo boolean not null, organizacion text not null, orden bigserial, primary key (caso, uid));
create index if not exists miembros_uid on miembros (uid);
create table if not exists movimientos (
  orden bigserial primary key, caso text not null references casos on delete cascade, datos jsonb not null);
create index if not exists movimientos_caso on movimientos (caso, orden desc);
create table if not exists archivos (
  id text primary key, caso text not null references casos on delete cascade, nombre text not null, tipo text not null,
  tamano integer not null, hash text not null, subido_por text not null, fecha text not null, datos bytea not null);
create index if not exists archivos_caso on archivos (caso);
`;

export class AlmacenPostgres implements Almacen {
  private constructor(private pool: Pool, private cliente?: PoolClient) {}

  static async abrir(url: string) {
    const pool = new Pool({ connectionString: url, max: 10 });
    pool.on('error', error => console.error('[base]', error.message));
    const almacen = new AlmacenPostgres(pool);
    await almacen.transaccion(async a => {
      const q = (a as AlmacenPostgres);
      await q.sql('select pg_advisory_xact_lock(20260526)'); // dos arranques a la vez no crean las tablas dos veces
      await q.cliente!.query(ESQUEMA);
      await q.sql('delete from sesiones where vence < now()');
    });
    return almacen;
  }

  cerrar() { return this.pool.end(); }

  private async sql<F extends object>(texto: string, valores: unknown[] = []) {
    return (this.cliente ?? this.pool).query<F>(texto, valores);
  }
  private async uno<F extends object>(texto: string, valores: unknown[]) {
    return (await this.sql<F>(texto, valores)).rows[0] ?? null;
  }

  async transaccion<T>(hacer: (almacen: Almacen) => Promise<T>): Promise<T> {
    const cliente = await this.pool.connect();
    let roto: Error | undefined;
    try {
      await cliente.query('begin');
      const resultado = await hacer(new AlmacenPostgres(this.pool, cliente));
      await cliente.query('commit');
      return resultado;
    } catch (error) {
      await cliente.query('rollback').catch(e => { roto = e; });
      throw error;
    } finally {
      cliente.release(roto);
    }
  }

  cuentaPorCorreo(correo: string) { return this.uno<Cuenta>('select id, correo, nombre, organizacion, clave from cuentas where correo = $1', [correo]); }
  cuenta(id: string) { return this.uno<Cuenta>('select id, correo, nombre, organizacion, clave from cuentas where id = $1', [id]); }
  async crearCuenta(c: Cuenta) {
    const r = await this.sql('insert into cuentas (id, correo, nombre, organizacion, clave) values ($1,$2,$3,$4,$5) on conflict (correo) do nothing',
      [c.id, c.correo, c.nombre, c.organizacion, c.clave]);
    return r.rowCount === 1;
  }
  async cambiarClave(id: string, clave: string) { await this.sql('update cuentas set clave = $2 where id = $1', [id, clave]); }

  async crearSesion(hash: string, uid: string, vence: Date) { await this.sql('insert into sesiones values ($1,$2,$3)', [hash, uid, vence]); }
  sesion(hash: string) {
    return this.uno<UsuarioSesion>(`select c.id, c.nombre, c.correo, c.organizacion from sesiones s join cuentas c on c.id = s.uid
      where s.hash = $1 and s.vence > now()`, [hash]);
  }
  async borrarSesion(hash: string) { await this.sql('delete from sesiones where hash = $1', [hash]); }
  async borrarSesionesDe(uid: string) { await this.sql('delete from sesiones where uid = $1', [uid]); }

  async casosDe(uid: string) {
    return (await this.sql<{ caso: Caso; rol: RolUsuario }>(`select c.datos as caso, m.rol from miembros m join casos c on c.id = m.caso
      where m.uid = $1 and m.activo order by c.id desc`, [uid])).rows;
  }
  async numeros() { return (await this.sql<{ id: string }>('select id from casos')).rows.map(r => r.id); }
  async crearCaso(caso: Caso) {
    return (await this.sql('insert into casos (id, datos) values ($1,$2) on conflict do nothing', [caso.id, JSON.stringify(caso)])).rowCount === 1;
  }
  caso(id: string, bloquear = false) {
    return this.uno<{ caso: Caso; revision: number }>(`select datos as caso, revision from casos where id = $1 ${bloquear ? 'for update' : ''}`, [id]);
  }
  async guardarCaso(caso: Caso, revision: number) {
    await this.sql('update casos set datos = $2, revision = $3, cambiado = now() where id = $1', [caso.id, JSON.stringify(caso), revision]);
  }
  async borrarCaso(id: string) { await this.sql('delete from casos where id = $1', [id]); }

  async miembros(casoId: string) {
    return (await this.sql<Membresia & { correo: string; nombre: string }>(`select m.uid, m.rol, m.activo, m.organizacion, c.correo, c.nombre
      from miembros m join cuentas c on c.id = m.uid where m.caso = $1 order by m.orden`, [casoId])).rows;
  }
  miembro(casoId: string, uid: string) {
    return this.uno<Membresia>('select uid, rol, activo, organizacion from miembros where caso = $1 and uid = $2', [casoId, uid]);
  }
  async guardarMiembro(casoId: string, m: Membresia) {
    await this.sql(`insert into miembros (caso, uid, rol, activo, organizacion) values ($1,$2,$3,$4,$5)
      on conflict (caso, uid) do update set rol = $3, activo = $4, organizacion = $5`, [casoId, m.uid, m.rol, m.activo, m.organizacion]);
  }

  async anotar(casoId: string, m: Movimiento) { await this.sql('insert into movimientos (caso, datos) values ($1,$2)', [casoId, JSON.stringify(m)]); }
  async movimientos(casoId: string) {
    return (await this.sql<{ datos: Movimiento }>(`select datos from movimientos where caso = $1 order by orden desc limit ${MAX_MOVIMIENTOS}`, [casoId])).rows.map(r => r.datos);
  }

  async guardarArchivo(a: ArchivoGuardado, datos: Uint8Array) {
    await this.sql('insert into archivos values ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [a.id, a.casoId, a.nombre, a.tipo, a.tamano, a.hash, a.subidoPor, a.fecha, Buffer.from(datos)]);
  }
  archivo(casoId: string, id: string) {
    return this.uno<ArchivoGuardado>(`select id, caso as "casoId", nombre, tipo, tamano, hash, subido_por as "subidoPor", fecha
      from archivos where caso = $1 and id = $2`, [casoId, id]);
  }
  async datosArchivo(casoId: string, id: string) {
    return (await this.uno<{ datos: Buffer }>('select datos from archivos where caso = $1 and id = $2', [casoId, id]))?.datos ?? null;
  }
}
