import { describe, expect, it } from 'vitest';
import { caso2026014 as caso } from '@/lib/mock-data';
import type { Caso } from '@/lib/types';
import { borraRegistros, describirCambio, estable } from '@/nucleo/cambios';
import { esquemaCaso, idsRepetidos, recalcular } from '@/nucleo/esquema';
import * as reglas from '@/nucleo/expediente';

describe('qué cambió en el expediente', () => {
  it('el orden de las claves no cuenta como cambio', () => {
    const alReves = Object.fromEntries(Object.entries(caso).reverse()) as unknown as Caso;
    expect(estable(alReves)).toBe(estable(caso));
    expect(describirCambio(caso, alReves)).toBeNull();
  });

  it('cuenta en palabras lo que se hizo', () => {
    const nuevo = reglas.ponerEvidencia(caso, { titulo: 'Acta de comité', tipo: 'acta', descripcion: '', fecha: '2026-06-01', fuente: 'Secretaría', hallazgos: ['H-001'] })[0];
    const id = nuevo.evidencias.at(-1)!.id;
    expect(describirCambio(caso, nuevo)).toEqual({ resumen: `Nueva evidencia ${id}: Acta de comité`, entidad: id });

    const cerrado = reglas.cambiarEstadoHallazgo(caso, 'H-003', 'cerrado');
    expect(describirCambio(caso, cerrado)?.resumen).toMatch(/^H-003 pasó a/);

    const movido = reglas.moverNodos(caso, caso.nodosTablero.map((n, i) => i ? n : { ...n, x: n.x + 30 }));
    expect(describirCambio(caso, movido)).toEqual({ resumen: 'Tablero: 1 nodo movido', entidad: 'tablero' });
  });

  it('nota cuando desaparece un registro', () => {
    expect(borraRegistros(caso, { ...caso, hallazgos: caso.hallazgos.slice(1) })).toBe('hallazgos');
    expect(borraRegistros(caso, { ...caso, nodosTablero: [] })).toBeNull();
  });
});

describe('qué se acepta guardar', () => {
  it('el expediente de ejemplo pasa entero, sin perder nada', () => {
    expect(estable(esquemaCaso.parse(caso))).toBe(estable(caso));
    expect(idsRepetidos(caso)).toBeNull();
  });

  it('el riesgo se calcula: no vale el que mande la página', () => {
    const h = { ...caso.hallazgos[0], probabilidad: 1, impacto: 1, severidad: 'critico' as const };
    expect(recalcular({ ...caso, hallazgos: [h] }).hallazgos[0]).toMatchObject({ nivelRiesgo: 'bajo', severidad: 'bajo' });
  });

  it('dos registros no pueden compartir código', () => {
    expect(idsRepetidos({ ...caso, evidencias: [caso.evidencias[0], caso.evidencias[0]] })).toBeTruthy();
  });
});
