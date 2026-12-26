'use client';

import { useAuth } from '@/components/auth/AuthProvider';
import { useCaseData } from '@/components/data/CaseDataProvider';
import { useDocumentos } from '@/components/data/useDocumentos';
import Matriz from '@/components/modelador/Matriz';
import { DOCUMENTOS } from '@/lib/cliente/documentos';

export default function MatrizClient() {
  const { caso, editarHallazgo, upsertHallazgo } = useCaseData();
  const { canEditAuditWork } = useAuth();
  const { generando, error, generar } = useDocumentos(caso);
  const matriz = DOCUMENTOS.find(d => d.id === 'matriz')!;
  const agregar = () => upsertHallazgo({
    numero: '', titulo: 'Hallazgo nuevo', condicion: '', criterio: '', causa: '', efecto: '', conclusion: '', probabilidad: 3, impacto: 3, recomendacion: '',
    respuestaBanco: null, estadoRespuesta: 'pendiente', criterios: [], evidencias: [], estado: 'abierto', fechaEmision: new Date().toISOString().slice(0, 10),
  }, { addToBoard: true });

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div>
          <h1 className="font-display text-xl font-bold">Matriz de hallazgos</h1>
          <p className="text-sm text-ink-soft">{canEditAuditWork ? 'Escribe sobre la tabla. Es la misma que se exporta a Excel.' : 'La misma tabla que se exporta a Excel.'}</p>
        </div>
        <div className="flex gap-2">
          {canEditAuditWork && <button type="button" onClick={agregar} className="boton">Agregar hallazgo</button>}
          <button type="button" onClick={() => void generar(matriz)} disabled={generando !== null} className="boton">{generando ? 'Generando…' : 'Descargar Excel'}</button>
        </div>
        {error && <p role="alert" className="w-full text-sm text-vermilion">{error}</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto border-t border-rule-strong bg-white p-3 sm:p-5">
        <Matriz caso={caso} puedeEditar={canEditAuditWork} onEditar={editarHallazgo} encabezado />
      </div>
    </div>
  );
}
