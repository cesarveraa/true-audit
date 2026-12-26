'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { Aviso, Espera } from '@/components/auth/Acceso';
import { ErrorApi, mensajeDe, pedir } from '@/lib/cliente/api';
import { ES_DEMO } from '@/lib/cliente/modo';
import type {
  Caso, ConexionTablero, Evidencia, EstadoHallazgo, EstadoRevisionEvidencia, Hallazgo, MiembroCaso, NodoTablero, RespuestaAuditado, TipoRelacion,
} from '@/lib/types';
import * as reglas from '@/nucleo/expediente';

type Cambio = (caso: Caso) => Caso;
export type EstadoGuardado = 'guardado' | 'guardando' | 'sin-conexion';

interface CaseDataContextValue {
  caso: Caso;
  revision: number;
  estadoGuardado: EstadoGuardado;
  updateCaso: (cambio: Cambio) => void;
  upsertEvidencia: (input: reglas.EvidenceInput, options?: { addToBoard?: boolean }) => Evidencia;
  discardEvidencia: (id: string) => void;
  updateEvidenciaStatus: (id: string, estadoRevision: EstadoRevisionEvidencia) => void;
  upsertHallazgo: (input: reglas.FindingInput, options?: { addToBoard?: boolean }) => Hallazgo;
  discardHallazgo: (id: string) => void;
  /** Cambia solo esos campos, sobre lo que el registro tenga en ese momento. */
  editarHallazgo: (id: string, cambio: Partial<Hallazgo>) => void;
  editarEvidencia: (id: string, cambio: Partial<Evidencia>) => void;
  updateHallazgoStatus: (id: string, estado: EstadoHallazgo) => void;
  upsertRespuestaAuditado: (input: reglas.ResponseInput) => RespuestaAuditado;
  updateBoardNodes: (nodos: NodoTablero[]) => void;
  addBoardNode: (input: reglas.BoardNodeInput) => NodoTablero;
  crearPieza: (input: Parameters<typeof reglas.crearPieza>[1]) => NodoTablero;
  ordenarDiagrama: () => void;
  updateBoardNode: (id: string, patch: Partial<NodoTablero>) => void;
  deleteBoardNode: (id: string) => void;
  addBoardConnection: (desde: string, hacia: string, etiqueta: TipoRelacion, options?: Partial<reglas.BoardConnectionInput>) => ConexionTablero;
  updateBoardConnection: (id: string, patch: Partial<ConexionTablero>) => void;
  deleteBoardConnection: (id: string) => void;
}

const CaseDataContext = createContext<CaseDataContextValue | null>(null);

const ESPERA_GUARDAR = 400;
const ESPERA_REINTENTO = 5000;
const CADA_CUANTO_MIRAR = 5000;

/**
 * El expediente abierto. Cada cambio se ve al instante y se envía enseguida.
 * Si otra persona guardó antes, los cambios propios se repiten sobre su versión, así no se pierde ninguno.
 */
export default function CaseDataProvider({ caseId, children }: { caseId: string; children: React.ReactNode }) {
  const { usuario, setCaseMembership, olvidarSesion, antesDeSalirRef, rol } = useAuth();
  const router = useRouter();
  const [caso, setCaso] = useState<Caso | null>(null);
  const [revision, setRevision] = useState(0);
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoGuardado>('guardado');
  const [aviso, setAviso] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);

  const casoRef = useRef<Caso | null>(null);
  const revisionRef = useRef(0);
  const pendientes = useRef<Cambio[]>([]);
  const enviando = useRef(false);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uid = usuario?.id;

  /** Toma la versión del servidor y le vuelve a aplicar lo que todavía no se envió. */
  const ponerBase = useCallback((base: Caso, nuevaRevision: number) => {
    revisionRef.current = nuevaRevision;
    casoRef.current = pendientes.current.reduce((actual, cambio) => cambio(actual), base);
    setRevision(nuevaRevision);
    setCaso(casoRef.current);
  }, []);

  const cargar = useCallback(async (soloSiCambio: boolean) => {
    const r = await pedir<{ igual?: true; caso: Caso; revision: number; miembro: MiembroCaso }>('GET', `/casos/${caseId}${soloSiCambio ? `?revision=${revisionRef.current}` : ''}`);
    // Si mientras tanto se empezó a guardar, manda lo que responda ese guardado.
    if (!r.igual && !(soloSiCambio && enviando.current)) ponerBase(r.caso, r.revision);
    setCaseMembership(r.miembro, casoRef.current?.estado === 'cerrado');
  }, [caseId, ponerBase, setCaseMembership]);

  const programar = useRef<(demora: number) => void>(() => {});
  const enviar = useCallback(async () => {
    if (enviando.current || !pendientes.current.length || !casoRef.current) return;
    enviando.current = true;
    setEstadoGuardado('guardando');
    let demora = 0;
    try {
      const cuantos = pendientes.current.length;
      const r = await pedir<{ caso: Caso; revision: number }>('PUT', `/casos/${caseId}`, { cuerpo: { caso: casoRef.current, revision: revisionRef.current } });
      pendientes.current.splice(0, cuantos);
      ponerBase(r.caso, r.revision);
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 409 && error.datos.caso) {
        ponerBase(error.datos.caso as Caso, error.datos.revision as number);
      } else if (error instanceof ErrorApi && (error.estado === 0 || error.estado >= 500) && error.estado !== 507) {
        demora = ESPERA_REINTENTO;
      } else {
        // El servidor lo rechazó: insistir no sirve. Se vuelve a lo guardado y se dice por qué.
        pendientes.current = [];
        setAviso(mensajeDe(error));
        if (error instanceof ErrorApi && error.estado === 401) olvidarSesion();
        else await cargar(false).catch(() => {});
      }
    } finally {
      enviando.current = false;
    }
    setEstadoGuardado(demora ? 'sin-conexion' : pendientes.current.length ? 'guardando' : 'guardado');
    if (pendientes.current.length) programar.current(demora);
  }, [caseId, cargar, olvidarSesion, ponerBase]);

  useEffect(() => {
    programar.current = demora => {
      if (reloj.current) clearTimeout(reloj.current);
      reloj.current = setTimeout(() => void enviar(), demora);
    };
  }, [enviar]);

  // Antes de cambiar de cuenta se termina de guardar con la actual.
  useEffect(() => {
    antesDeSalirRef.current = async () => {
      for (let i = 0; i < 30 && pendientes.current.length; i++) {
        if (enviando.current) await new Promise(listo => setTimeout(listo, 100));
        else await enviar();
      }
    };
    return () => { antesDeSalirRef.current = null; };
  }, [antesDeSalirRef, enviar]);

  // Abrir el expediente. Al salir se envía lo que falte.
  useEffect(() => {
    if (!uid) return;
    let vigente = true;
    cargar(false).then(() => { if (vigente) setFalla(null); }, error => {
      if (!vigente) return;
      if (error instanceof ErrorApi && error.estado === 401) olvidarSesion();
      else setFalla(mensajeDe(error));
    });
    return () => { vigente = false; void enviar(); setCaseMembership(null); };
  }, [cargar, enviar, olvidarSesion, setCaseMembership, uid]);

  // Ver lo que hacen los demás.
  useEffect(() => {
    if (!uid || ES_DEMO) return;
    const mirar = () => {
      if (document.visibilityState !== 'visible' || enviando.current || !casoRef.current) return;
      cargar(true).catch(error => {
        if (!(error instanceof ErrorApi)) return;
        if (error.estado === 401) olvidarSesion();
        if (error.estado === 404) { casoRef.current = null; setCaso(null); setFalla(error.message); }
      });
    };
    const cada = setInterval(mirar, CADA_CUANTO_MIRAR);
    document.addEventListener('visibilitychange', mirar);
    return () => { clearInterval(cada); document.removeEventListener('visibilitychange', mirar); };
  }, [cargar, olvidarSesion, uid]);

  useEffect(() => {
    const avisar = (event: BeforeUnloadEvent) => {
      if (!pendientes.current.length) return;
      event.preventDefault();
      void enviar();
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [enviar]);

  const aplicar = useCallback((cambio: Cambio) => {
    if (!casoRef.current) return;
    pendientes.current.push(cambio);
    casoRef.current = cambio(casoRef.current);
    setCaso(casoRef.current);
    setEstadoGuardado('guardando');
    setAviso(null);
    programar.current(ESPERA_GUARDAR);
  }, []);
  /** Para los cambios que además devuelven lo que guardaron. */
  const poner = useCallback(<T,>(cambio: (caso: Caso) => [Caso, T]): T => {
    let puesto!: T;
    aplicar(actual => { const [nuevo, item] = cambio(actual); puesto = item; return nuevo; });
    return puesto;
  }, [aplicar]);

  const acciones = useMemo<Omit<CaseDataContextValue, 'caso' | 'revision' | 'estadoGuardado'>>(() => ({
    updateCaso: aplicar,
    upsertEvidencia: (input, options) => poner(c => reglas.ponerEvidencia(c, input, options?.addToBoard)),
    discardEvidencia: id => aplicar(c => reglas.cambiarEstadoEvidencia(c, id, 'descartada')),
    updateEvidenciaStatus: (id, estado) => aplicar(c => reglas.cambiarEstadoEvidencia(c, id, estado)),
    upsertHallazgo: (input, options) => poner(c => reglas.ponerHallazgo(c, input, options?.addToBoard)),
    discardHallazgo: id => aplicar(c => reglas.cambiarEstadoHallazgo(c, id, 'descartado')),
    editarHallazgo: (id, cambio) => aplicar(c => { const h = c.hallazgos.find(x => x.id === id); return h ? reglas.ponerHallazgo(c, { ...h, ...cambio, id })[0] : c; }),
    editarEvidencia: (id, cambio) => aplicar(c => { const e = c.evidencias.find(x => x.id === id); return e ? reglas.ponerEvidencia(c, { ...e, ...cambio, id })[0] : c; }),
    updateHallazgoStatus: (id, estado) => aplicar(c => reglas.cambiarEstadoHallazgo(c, id, estado)),
    upsertRespuestaAuditado: input => poner(c => reglas.ponerRespuesta(c, input)),
    updateBoardNodes: nodos => aplicar(c => reglas.moverNodos(c, nodos)),
    addBoardNode: input => poner(c => reglas.ponerNodo(c, input)),
    crearPieza: input => poner(c => reglas.crearPieza(c, input)),
    ordenarDiagrama: () => aplicar(reglas.ordenarDiagrama),
    updateBoardNode: (id, patch) => aplicar(c => ({ ...c, nodosTablero: c.nodosTablero.map(n => n.id === id ? { ...n, ...patch, id } : n) })),
    deleteBoardNode: id => aplicar(c => reglas.quitarNodo(c, id)),
    addBoardConnection: (desde, hacia, etiqueta, options) => poner(c => reglas.ponerConexion(c, desde, hacia, etiqueta, rol ?? 'auditor', options)),
    updateBoardConnection: (id, patch) => aplicar(c => ({ ...c, conexionesTablero: c.conexionesTablero.map(x => x.id === id ? { ...x, ...patch, id } : x) })),
    deleteBoardConnection: id => aplicar(c => reglas.quitarConexion(c, id)),
  }), [rol, aplicar, poner]);
  const value = useMemo(() => caso && { caso, revision, estadoGuardado, ...acciones }, [caso, revision, estadoGuardado, acciones]);

  if (falla && !caso) {
    return <Aviso titulo="No se pudo abrir el expediente" texto={falla} accion={{ texto: 'Ver mis expedientes', hacer: () => router.push('/casos') }} />;
  }
  if (!caso) return <Espera texto="Abriendo expediente" />;

  const mensaje = aviso ?? (estadoGuardado === 'sin-conexion' ? 'No hay conexión con el servidor. Tus cambios siguen aquí y se enviarán solos; no cierres esta página.' : null);
  return (
    <CaseDataContext.Provider value={value}>
      {mensaje && (
        <div role="alert" className="fixed bottom-4 right-4 z-[80] max-w-sm border border-vermilion/55 bg-surface p-4 text-sm leading-relaxed text-ink shadow-2xl">
          {mensaje}
          {aviso && <button type="button" onClick={() => setAviso(null)} className="mt-3 block border border-rule px-3 py-1.5 text-xs hover:border-signal">Entendido</button>}
        </div>
      )}
      {children}
    </CaseDataContext.Provider>
  );
}

export function useCaseData() {
  const context = useContext(CaseDataContext);
  if (!context) throw new Error('useCaseData must be used inside CaseDataProvider');
  return context;
}
