import { describe, expect, it } from 'vitest';
import { caso2026014 as caso } from '@/lib/mock-data';
import { nivelMatriz } from '@/lib/risk';
import * as reglas from '@/nucleo/expediente';

const linea = (c: typeof caso, a: string, b: string) => c.conexionesTablero.filter(x => [x.desde, x.hacia].includes(a) && [x.desde, x.hacia].includes(b));

describe('el diagrama y el expediente son lo mismo', () => {
  const [conEvidencia, nodoE] = reglas.crearPieza(caso, { tipo: 'documento', titulo: 'Contrato de soporte', x: 0, y: 0 });
  const [conAmbos, nodoH] = reglas.crearPieza(conEvidencia, { tipo: 'hallazgo', titulo: 'Soporte sin acuerdo de servicio', x: 0, y: 0 });

  it('poner una pieza crea su registro', () => {
    expect(conAmbos.evidencias.at(-1)).toMatchObject({ id: nodoE.refId, titulo: 'Contrato de soporte', tipo: 'documento' });
    expect(conAmbos.hallazgos.at(-1)).toMatchObject({ id: nodoH.refId, titulo: 'Soporte sin acuerdo de servicio', evidencias: [], criterios: [] });
    expect(conAmbos.nodosTablero.filter(n => n.refId === nodoE.refId)).toHaveLength(1);
  });

  it('trazar la línea vincula, y quitarla desvincula', () => {
    const [unido, c] = reglas.ponerConexion(conAmbos, nodoE.id, nodoH.id, 'respalda', 'auditor');
    expect(unido.hallazgos.at(-1)!.evidencias).toEqual([nodoE.refId]);
    expect(unido.evidencias.at(-1)!.hallazgos).toEqual([nodoH.refId]);
    const [doble, otra] = reglas.ponerConexion(unido, nodoE.id, nodoH.id, 'origina', 'auditor');
    expect(reglas.quitarConexion(doble, otra.id).hallazgos.at(-1)!.evidencias).toEqual([nodoE.refId]);
    expect(reglas.quitarConexion(unido, c.id).hallazgos.at(-1)!.evidencias).toEqual([]);
  });

  it('un criterio puesto en el diagrama se aplica al hallazgo al conectarlo, y no se repite', () => {
    const [conCriterio, n] = reglas.crearPieza(conAmbos, { tipo: 'criterio', titulo: '', refId: 'COBIT-PO1', x: 0, y: 0 });
    expect(reglas.crearPieza(conCriterio, { tipo: 'criterio', titulo: '', refId: 'COBIT-PO1', x: 9, y: 9 })[0]).toBe(conCriterio);
    expect(reglas.ponerConexion(conCriterio, nodoH.id, n.id, 'incumple', 'auditor')[0].hallazgos.at(-1)!.criterios).toEqual(['COBIT-PO1']);
  });

  it('vincular desde la ficha dibuja la línea, y desvincular la borra', () => {
    const h = conAmbos.hallazgos.at(-1)!;
    const unido = reglas.ponerHallazgo(conAmbos, { ...h, evidencias: [nodoE.refId] })[0];
    expect(linea(unido, nodoE.id, nodoH.id)).toHaveLength(1);
    expect(linea(reglas.ponerHallazgo(unido, { ...h, evidencias: [] })[0], nodoE.id, nodoH.id)).toHaveLength(0);
  });

  it('lo que se quita del diagrama sigue en el expediente, y vuelve con sus líneas', () => {
    const sin = reglas.quitarNodo(caso, 'N-H-001');
    expect(sin.hallazgos).toEqual(caso.hallazgos);
    const [otraVez, nodo] = reglas.crearPieza(sin, { tipo: 'hallazgo', titulo: '', refId: 'H-001', x: 0, y: 0 });
    const lineas = otraVez.conexionesTablero.filter(c => c.desde === nodo.id || c.hacia === nodo.id);
    const h = caso.hallazgos.find(x => x.id === 'H-001')!;
    const enDiagrama = [...h.evidencias, ...h.criterios].filter(ref => caso.nodosTablero.some(n => n.refId === ref));
    expect(lineas).toHaveLength(enDiagrama.length);
    expect(otraVez.hallazgos).toEqual(caso.hallazgos);
  });

  it('ordenar no encima piezas ni pierde ninguna', () => {
    const { nodosTablero } = reglas.ordenarDiagrama(conAmbos);
    expect(nodosTablero).toHaveLength(conAmbos.nodosTablero.length);
    for (const [i, a] of nodosTablero.entries()) for (const b of nodosTablero.slice(i + 1)) {
      expect(Math.abs(a.x - b.x) >= 200 || Math.abs(a.y - b.y) >= 90, `${a.refId} sobre ${b.refId}`).toBe(true);
    }
  });
});

it('el nivel sigue los rangos de la matriz', () => {
  expect([[1, 2], [1, 3], [2, 2], [1, 5], [3, 3], [2, 5], [4, 4], [4, 5], [5, 5]].map(([p, i]) => nivelMatriz(p, i)))
    .toEqual(['Muy Bajo', 'Bajo', 'Bajo', 'Medio', 'Medio', 'Alto', 'Alto', 'Extremo', 'Extremo']);
});
