// Solo entra en la versión con servidor: la demostración se compila sin los archivos «.servidor.ts» (ver next.config.ts).
import type { NextRequest } from 'next/server';
import { atender, DIAS_SESION, MAX_ARCHIVO } from '@/nucleo/api';
import { cargarEjemplos } from '@/nucleo/ejemplos';
import { AlmacenPostgres } from '@/servidor/base';

export const dynamic = 'force-dynamic';

const COOKIE = 'true_audit_sesion';
const MAX_JSON = 8 * 1024 * 1024;
const CON_EJEMPLOS = process.env.EJEMPLOS === '1';

let abierto: Promise<AlmacenPostgres> | null = null;
function almacen() {
  abierto ??= AlmacenPostgres.abrir(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/postgres')
    .then(async a => { if (CON_EJEMPLOS) await cargarEjemplos(a); return a; })
    .catch(error => { abierto = null; throw error; }); // la base puede tardar en arrancar: se reintenta en el siguiente pedido
  return abierto;
}

/** Lee el cuerpo sin pasar del límite, aunque no diga cuánto mide. */
async function leerCuerpo(request: Request, limite: number): Promise<Uint8Array | null> {
  const partes: Uint8Array[] = [];
  let total = 0;
  for await (const parte of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    total += parte.length;
    if (total > limite) return null;
    partes.push(parte);
  }
  return new Uint8Array(Buffer.concat(partes));
}

async function manejar(request: NextRequest) {
  const url = new URL(request.url);
  const ruta = url.pathname.replace(/^\/api/, '').replace(/\/$/, '');
  const metodo = request.method;
  try {
    if (ruta === '/salud') { await (await almacen()).numeros(); return Response.json({ bien: true }); }

    // Otra página no puede hacer cambios usando la sesión de quien la visita.
    const origen = request.headers.get('origin');
    if (metodo !== 'GET' && origen && new URL(origen).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))) {
      return Response.json({ error: 'Ese pedido viene de otra página.' }, { status: 403 });
    }

    const sube = metodo === 'POST' && ruta.endsWith('/archivos');
    let cuerpo: unknown, datos: Uint8Array | undefined;
    if (metodo !== 'GET') {
      const leido = await leerCuerpo(request, sube ? MAX_ARCHIVO : MAX_JSON);
      if (!leido) return Response.json({ error: sube ? 'El archivo pesa más de 20 MB.' : 'Son demasiados datos.' }, { status: 413 });
      if (sube) datos = leido;
      else if (leido.length) {
        try { cuerpo = JSON.parse(new TextDecoder().decode(leido)); } catch { return Response.json({ error: 'El pedido no se entiende.' }, { status: 400 }); }
      }
    }

    const r = await atender(await almacen(), { metodo, ruta, consulta: url.searchParams, cuerpo, datos, sesion: request.cookies.get(COOKIE)?.value },
      { ejemplos: CON_EJEMPLOS, registroAbierto: process.env.REGISTRO !== '0' });

    const cabeceras = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    if (r.sesion !== undefined) {
      const segura = request.headers.get('x-forwarded-proto') === 'https' || url.protocol === 'https:' ? '; Secure' : '';
      cabeceras.set('set-cookie', `${COOKIE}=${r.sesion ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${r.sesion ? DIAS_SESION * 86_400 : 0}${segura}`);
    }
    if (r.descarga) {
      // Siempre como descarga: un archivo subido nunca se abre dentro de la página.
      cabeceras.set('content-type', r.descarga.tipo);
      cabeceras.set('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(r.descarga.nombre)}`);
      cabeceras.set('content-security-policy', "default-src 'none'; sandbox");
      return new Response(new Uint8Array(r.descarga.datos), { status: r.estado, headers: cabeceras });
    }
    return Response.json(r.cuerpo, { status: r.estado, headers: cabeceras });
  } catch (error) {
    console.error(`[api] ${metodo} ${ruta}`, error);
    return Response.json({ error: 'Algo falló en el servidor. Prueba otra vez.' }, { status: 500 });
  }
}

export { manejar as GET, manejar as POST, manejar as PUT, manejar as PATCH, manejar as DELETE };
