import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AuthProvider, { useAuth } from '@/components/auth/AuthProvider';
import { ServidorDePrueba } from '../servidor-de-prueba';

const abrir = () => renderHook(() => useAuth(), { wrapper: ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider> });

describe('sesión', () => {
  let servidor: ServidorDePrueba;
  beforeEach(async () => { servidor = await ServidorDePrueba.crear(); vi.stubGlobal('fetch', servidor.fetch); });
  afterEach(() => vi.unstubAllGlobals());

  it('empieza sin nadie, entra y sale', async () => {
    const { result } = abrir();
    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.usuario).toBeNull();

    await act(() => result.current.entrar('auditor@example.com', 'auditoria2026'));
    expect(result.current.usuario?.nombre).toBe('Felipe Morales');
    await act(() => result.current.salir());
    expect(result.current.usuario).toBeNull();
    expect(servidor.sesion).toBeUndefined();
  });

  it('dice por qué no entró', async () => {
    const { result } = abrir();
    await waitFor(() => expect(result.current.cargando).toBe(false));
    await expect(result.current.entrar('auditor@example.com', 'no es')).rejects.toThrow('El correo o la contraseña no coinciden.');
  });

  it('los permisos salen del rol en el expediente, y cerrado nadie edita', async () => {
    const { result } = abrir();
    const miembro = { uid: 'u', correo: 'a@example.com', nombre: 'A', organizacion: '', rol: 'auditor_lider' as const, activo: true };
    const permisos = () => [result.current.canEditAuditWork, result.current.canRegisterResponse, result.current.canManageMembers];
    expect(permisos()).toEqual([false, false, false]);
    act(() => result.current.setCaseMembership(miembro));
    expect(permisos()).toEqual([true, true, true]);
    act(() => result.current.setCaseMembership(miembro, true));
    expect(permisos()).toEqual([false, false, true]);
    act(() => result.current.setCaseMembership({ ...miembro, rol: 'auditado' }));
    expect(permisos()).toEqual([false, true, false]);
    await waitFor(() => expect(result.current.cargando).toBe(false));
  });

  it('avisa si el servidor no responde y deja reintentar', async () => {
    servidor.caido = true;
    const { result } = abrir();
    await waitFor(() => expect(result.current.error).toBe('No hay conexión con el servidor.'));
    servidor.caido = false;
    act(() => result.current.reintentar());
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});
