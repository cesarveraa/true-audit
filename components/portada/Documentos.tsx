'use client';

import Image, { type StaticImageData } from 'next/image';
import { useDocumentos } from '@/components/data/useDocumentos';
import { DOCUMENTOS } from '@/lib/cliente/documentos';
import { caso2026014 } from '@/lib/mock-data';
import equipo from '@/public/documentos/equipo.webp';
import fichas from '@/public/documentos/fichas.webp';
import informe from '@/public/documentos/informe.webp';
import matriz from '@/public/documentos/matriz.webp';

const HOJAS: Array<[id: string, imagen: StaticImageData, texto: string, alt: string]> = [
  ['informe-word', informe, 'Alcance, metodología, aspectos relevantes, hallazgos y conclusiones, con una ficha por hallazgo como anexo.', 'Página del informe de auditoría en Word'],
  ['fichas', fichas, 'Dominio, proceso, objetivo de control, riesgo y pruebas de cada hallazgo.', 'Ficha de hallazgo H1'],
  ['equipo', equipo, 'Alcance por marco, integrantes, actividades y espacio para firmar.', 'Ficha del equipo auditor'],
];

export default function Documentos() {
  const { generando, error, generar } = useDocumentos(caso2026014);
  const boton = (id: string) => {
    const d = DOCUMENTOS.find(x => x.id === id)!;
    return <button type="button" className="boton" disabled={generando !== null} onClick={() => void generar(d)}>{generando === id ? 'Generando…' : `Descargar en ${d.formato}`}</button>;
  };
  return (
    <div>
      <figure className="border border-rule-strong bg-white">
        <Image src={matriz} alt="Matriz de hallazgos exportada a Excel" className="h-auto w-full" />
        <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-4 py-3">
          <span className="max-w-2xl text-sm"><b>Matriz de hallazgos.</b> El riesgo y su nivel van con fórmulas y colores, así que la hoja se puede seguir trabajando en Excel.</span>{boton('matriz')}
        </figcaption>
      </figure>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        {HOJAS.map(([id, imagen, texto, alt]) => (
          <figure key={id} className="flex flex-col">
            <div className="h-72 overflow-hidden border border-rule-strong bg-white"><Image src={imagen} alt={alt} className="h-auto w-full" /></div>
            <figcaption className="mt-3 flex flex-1 flex-col items-start justify-between gap-3 text-sm">
              <span><b>{DOCUMENTOS.find(d => d.id === id)!.nombre}.</b> {texto}</span>{boton(id)}
            </figcaption>
          </figure>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-vermilion">{error}</p>}
    </div>
  );
}
