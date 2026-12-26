import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import AuthProvider from '@/components/auth/AuthProvider';
import CaseDataProvider, { useCaseData } from '@/components/data/CaseDataProvider';
import { caso2026014 } from '@/lib/mock-data';

function abrir() {
  return renderHook(() => useCaseData(), {
    wrapper: ({ children }) => (
      <AuthProvider>
        <CaseDataProvider initialCaso={caso2026014}>{children}</CaseDataProvider>
      </AuthProvider>
    ),
  });
}

describe('datos del expediente', () => {
  beforeEach(() => window.localStorage.clear());

  it('dos cambios seguidos se guardan los dos', async () => {
    const { result } = abrir();
    await waitFor(() => expect(result.current.isHydrated).toBe(true));

    act(() => {
      result.current.updateHallazgoStatus('H-001', 'cerrado');
      result.current.updateHallazgoStatus('H-002', 'cerrado');
    });

    const estados = result.current.caso.hallazgos.slice(0, 2).map(h => h.estado);
    expect(estados).toEqual(['cerrado', 'cerrado']);
  });

  it('lo guardado se recupera al volver a abrir y se puede restaurar', async () => {
    const primera = abrir();
    await waitFor(() => expect(primera.result.current.isHydrated).toBe(true));
    act(() => primera.result.current.updateHallazgoStatus('H-003', 'descartado'));
    primera.unmount();

    const segunda = abrir();
    await waitFor(() => expect(segunda.result.current.isHydrated).toBe(true));
    const estado = () => segunda.result.current.caso.hallazgos.find(h => h.id === 'H-003')?.estado;
    expect(estado()).toBe('descartado');

    act(() => segunda.result.current.resetDemo());
    expect(estado()).toBe(caso2026014.hallazgos.find(h => h.id === 'H-003')?.estado);
  });
});
