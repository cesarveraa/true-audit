import Link from 'next/link';
import Problemas from '@/components/modelador/Problemas';
import Documentos from '@/components/portada/Documentos';
import MiniModelo from '@/components/portada/MiniModelo';
import SiteHeader from '@/components/shell/SiteHeader';
import { detectTraceabilityGaps } from '@/lib/audit-analysis';
import { ES_DEMO } from '@/lib/cliente/modo';
import { caso2026014 } from '@/lib/mock-data';

const problemas = detectTraceabilityGaps(caso2026014).filter(p => p.hallazgoId || p.evidenciaId).slice(0, 5);

const ROLES = [
  ['Auditor líder', 'Edita todo, agrega personas, define roles y cierra el expediente.'],
  ['Auditor', 'Registra evidencias y hallazgos, y arma el modelo.'],
  ['Auditado', 'Responde cada hallazgo: acepta, acepta en parte o no acepta.'],
  ['Lector', 'Consulta el expediente sin cambiarlo.'],
];

const FRANJA = 'mx-auto w-full max-w-[1200px] px-4 sm:px-6';

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-paper">
      <SiteHeader />
      <main>
        <section className={`${FRANJA} pb-16 pt-10 sm:pt-14`}>
          <div className="mb-8 grid items-end gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <h1 className="max-w-[17ch] text-[clamp(2.1rem,5.2vw,3.9rem)] font-bold leading-[1.02] [font-stretch:120%]">Dibuja la auditoría y entrega el informe</h1>
            <div>
              <p className="max-w-[56ch] text-lg leading-relaxed text-ink-soft">
                True Audit es un modelador para auditorías de sistemas. Conectas evidencias, hallazgos y criterios en un diagrama, y la matriz y el informe se escriben con eso.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={ES_DEMO ? '/casos/2026-014/tablero' : '/casos'} className="boton boton-lleno min-h-11 px-5 text-base">{ES_DEMO ? 'Abrir el modelo de ejemplo' : 'Abrir mis expedientes'}</Link>
                {ES_DEMO && <Link href="/casos" className="boton min-h-11 px-5 text-base">Empezar uno vacío</Link>}
              </div>
            </div>
          </div>
          <MiniModelo />
        </section>

        <section className="border-y border-rule bg-surface py-16">
          <div className={FRANJA}>
            <h2 className="max-w-[26ch] text-3xl font-bold [font-stretch:112%]">Los documentos salen listos para presentar</h2>
            <p className="mb-8 mt-3 max-w-[65ch] text-ink-soft">Estos son los del expediente de ejemplo, de un banco inventado. Descárgalos y ábrelos.</p>
            <Documentos />
          </div>
        </section>

        <section className={`${FRANJA} grid gap-10 py-16 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <h2 className="max-w-[22ch] text-3xl font-bold [font-stretch:112%]">Avisa lo que falta antes de que lo pregunten</h2>
            <p className="mt-3 max-w-[60ch] text-ink-soft">
              Cada cambio vuelve a revisar el modelo: hallazgos sin evidencia, sin criterio o sin respuesta, y evidencias que no sostienen nada. Al tocar un aviso, el diagrama te lleva a esa pieza.
            </p>
            <div className="mt-6 border border-rule-strong bg-surface"><Problemas problemas={problemas} /></div>
          </div>
          <div>
            <h2 className="max-w-[22ch] text-3xl font-bold [font-stretch:112%]">Cada persona entra con su papel</h2>
            <p className="mt-3 max-w-[60ch] text-ink-soft">El equipo trabaja sobre el mismo expediente, y queda registrado quién cambió qué y cuándo.</p>
            <dl className="mt-6 border-t border-rule-strong">
              {ROLES.map(([rol, puede]) => (
                <div key={rol} className="grid gap-x-4 border-b border-rule-strong py-3 sm:grid-cols-[130px_1fr]"><dt className="font-semibold">{rol}</dt><dd className="text-ink-soft">{puede}</dd></div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-ink-soft">Los criterios vienen de <Link href="/marcos" className="font-semibold text-signal underline">COBIT 4.1, COSO 2013 y RGSI</Link>.</p>
          </div>
        </section>

        <section className="bg-cyan-sheet text-black">
          <div className={`${FRANJA} grid gap-6 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16`}>
            <h2 className="text-3xl font-bold [font-stretch:112%]">Con los formatos de la Ing. Lourdes Peredo</h2>
            <div className="max-w-[65ch] space-y-3 leading-relaxed">
              <p>
                La matriz de hallazgos, las fichas y la estructura del informe siguen los formatos de la Mgr. Ing. Lourdes Peredo Quiroga, docente de Auditoría de Sistemas en la carrera de Ingeniería de Sistemas
                de la Universidad Católica Boliviana «San Pablo», La Paz.
              </p>
              <p>Los formatos son de su propiedad intelectual y su uso está autorizado solo para estudiantes de la UCB. Cada documento que sale de aquí lo indica.</p>
            </div>
          </div>
        </section>
      </main>
      <footer className={`${FRANJA} flex flex-wrap justify-between gap-x-8 gap-y-2 py-8 text-sm text-ink-soft`}>
        <p>Hecho por Cesar Vera, Christian Mendoza y Jhulianna Tarqui.</p>
        <a href="https://github.com/cesarveraa/true-audit" className="font-semibold text-signal underline">Código en GitHub</a>
      </footer>
    </div>
  );
}
