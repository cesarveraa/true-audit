import { act, renderHook, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AuthProvider, { useAuth } from '@/components/auth/AuthProvider';
import CaseDataProvider, { useCaseData } from '@/components/data/CaseDataProvider';
import type { Caso } from '@/lib/types';
import { ServidorDePrueba } from '../servidor-de-prueba';

vi.mock('next/navigation', () => { const router = { push: vi.fn() }; return { useRouter: () => router }; });

const RUTA = '/casos/2026-014';
type Guardado = { caso: Caso; revision: number };

function Entrar({ correo, children }: { correo: string; children: ReactNode }) {
  const { entrar, usuario, cargando } = useAuth();
  useEffect(() => { if (!cargando && !usuario) void entrar(correo, 'auditoria2026'); }, [cargando, correo, entrar, usuario]);
  return usuario ? <CaseDataProvider caseId="2026-014">{children}</CaseDataProvider> : null;
}
async function abrir(correo = 'auditor@example.com') {
  const vista = renderHook(() => useCaseData(), {
    wrapper: ({ children }) => <AuthProvider><Entrar correo={correo}>{children}</Entrar></AuthProvider>,
  });
  await waitFor(() => expect(vista.result.current?.caso).toBeDefined());
  return vista;
}

describe('datos del expediente', () => {
  let servidor: ServidorDePrueba;
  let lider: ServidorDePrueba;
  beforeEach(async () => {
    servidor = await ServidorDePrueba.crear();
    lider = servidor.otroNavegador();
    await lider.pedir('POST', '/sesion', { correo: 'lider@example.com', clave: 'auditoria2026' });
    vi.stubGlobal('fetch', servidor.fetch);
  });
  afterEach(() => vi.unstubAllGlobals());
  const enServidor = () => lider.pedir<Guardado>('GET', RUTA);
  const estado = (caso: Caso, id: string) => caso.hallazgos.find(h => h.id === id)?.estado;

  it('dos cambios seguidos se ven enseguida y se guardan los dos', async () => {
    const { result } = await abrir();
    act(() => {
      result.current.updateHallazgoStatus('H-001', 'cerrado');
      result.current.updateHallazgoStatus('H-002', 'cerrado');
    });
    expect([estado(result.current.caso, 'H-001'), estado(result.current.caso, 'H-002')]).toEqual(['cerrado', 'cerrado']);
    expect(result.current.estadoGuardado).toBe('guardando');
    await waitFor(() => expect(result.current.estadoGuardado).toBe('guardado'));
    const { caso, revision } = await enServidor();
    expect([estado(caso, 'H-001'), estado(caso, 'H-002'), revision]).toEqual(['cerrado', 'cerrado', 2]);
  });

  it('si dos personas guardan a la vez, quedan los cambios de las dos', async () => {
    const { result } = await abrir();
    const { caso, revision } = await enServidor();
    await lider.pedir('PUT', RUTA, { caso: { ...caso, objetivo: 'Lo escribió el líder' }, revision });
    act(() => { result.current.updateHallazgoStatus('H-003', 'cerrado'); });
    await waitFor(() => expect(result.current.estadoGuardado).toBe('guardado'));
    expect(result.current.caso.objetivo).toBe('Lo escribió el líder');
    const final = await enServidor();
    expect([final.caso.objetivo, estado(final.caso, 'H-003')]).toEqual(['Lo escribió el líder', 'cerrado']);
  });

  it('dos hallazgos creados a la vez no chocan de código', async () => {
    const { result } = await abrir();
    const { caso, revision } = await enServidor();
    const nuevo = { ...caso.hallazgos[0], id: 'H-007', numero: 'H-007', titulo: 'Del líder' };
    await lider.pedir('PUT', RUTA, { caso: { ...caso, hallazgos: [...caso.hallazgos, nuevo] }, revision });
    act(() => { result.current.upsertHallazgo({ ...caso.hallazgos[0], id: undefined, numero: 'H-007', titulo: 'Del auditor' }); });
    await waitFor(() => expect(result.current.estadoGuardado).toBe('guardado'));
    expect((await enServidor()).caso.hallazgos.slice(-2).map(h => [h.id, h.titulo])).toEqual([['H-007', 'Del líder'], ['H-008', 'Del auditor']]);
  });

  it('sin conexión el cambio espera y se envía solo al volver', async () => {
    const { result } = await abrir();
    servidor.caido = true;
    act(() => { result.current.updateHallazgoStatus('H-001', 'cerrado'); });
    await waitFor(() => expect(result.current.estadoGuardado).toBe('sin-conexion'));
    expect(estado(result.current.caso, 'H-001')).toBe('cerrado');
    servidor.caido = false;
    await waitFor(() => expect(result.current.estadoGuardado).toBe('guardado'), { timeout: 8000 });
    expect(estado((await enServidor()).caso, 'H-001')).toBe('cerrado');
  }, 12_000);

  it('si el servidor rechaza un cambio, la pantalla vuelve a lo guardado', async () => {
    const { result } = await abrir('lector@example.com');
    const antes = estado(result.current.caso, 'H-001');
    act(() => { result.current.updateHallazgoStatus('H-001', 'cerrado'); });
    await waitFor(() => expect(estado(result.current.caso, 'H-001')).toBe(antes));
    expect(result.current.estadoGuardado).toBe('guardado');
  });

  it('salir de la página no pierde el último cambio', async () => {
    const vista = await abrir();
    act(() => { vista.result.current.updateHallazgoStatus('H-001', 'cerrado'); });
    vista.unmount();
    await waitFor(async () => expect(estado((await enServidor()).caso, 'H-001')).toBe('cerrado'));
  });
});
